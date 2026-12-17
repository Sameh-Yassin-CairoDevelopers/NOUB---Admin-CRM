import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  AppUserAccount,
  ArchiveActionType,
  ArchiveDecisionLogItem,
  ArchiveQuestionItem,
  AuditLogRecord,
  CompanyApprovedRecord,
  CompanySettings,
  FutureProjectGroup,
  FutureProjectRecord,
  HistoricalArchiveItem,
  TaskAssignmentRecord,
  UnifiedTaskStatus,
  UserRoleCategory,
  UserWorkspaceResetItem,
  ViewId,
} from '../types/crm';
import { hashPassword, verifyPassword, generateSessionToken, type SessionRecord } from './cryptoAuth';
import { extractAllHistoricalArchive } from './archiveExtractor';
import {
  applyAutomatedCrmDistribution,
  applyStrictLeastPrivilegeRbacMigration,
  cleanAndRenumberTopics,
  ensurePartnerEcosystemSeeds,
  organizeAndRenumberCompanyRecords,
  resolveStrictRoleAccessForAccount,
} from './autoDistributor';
import { ensureAllOperationalSeeds, migrate4BTasksAndFactualApps } from './operationalSeeds';
import { isItemDismissedByUserAnswers } from './userAnswersIngestion';
import { isolateNon4BToFutureProjects } from './futureProjectsIsolation';

export interface StoredUser extends Omit<AppUserAccount, 'password'> {
  passwordHash: string;
  passwordSalt: string;
}

export interface CrmRuntimeDatabase {
  schemaVersion: number;
  rbacVersion?: number;
  deliverablesMigrated4BVersion?: number;
  fourBOnlyIsolationVersion?: number;
  phase1ScopeCleanupVersion?: number;
  phase1Memo2OwnerApprovalVersion?: number;
  phase2DataCleanupVersion?: number;
  phase3IdentityAndOrderCleanupVersion?: number;
  phase4RosterUpdateVersion?: number;
  phase5OwnerBriefingSyncVersion?: number;
  phase6Brand4BSyncVersion?: number;
  phase7LaunchDate21JanSyncVersion?: number;
  phase8PdfApprovedCrmSyncVersion?: number;
  phase9AcademicCleanSyncVersion?: number;
  phase10ZeroStaticCopySyncVersion?: number;
  phase11MasterConsolidationVersion?: number;
  phase12SamehSoleSuperAdminVersion?: number;
  infraTimelineSeedVersion?: number;
  legacyQuestionsPurged?: boolean;
  companySettings: CompanySettings;
  users: StoredUser[];
  sessions: Record<string, SessionRecord>;
  taskAssignments: TaskAssignmentRecord[];
  companyApprovedRecords: CompanyApprovedRecord[];
  historicalArchiveItems: HistoricalArchiveItem[];
  archiveQuestions: ArchiveQuestionItem[];
  archiveDecisionLogs: ArchiveDecisionLogItem[];
  userWorkspaceResets: UserWorkspaceResetItem[];
  auditLogs: AuditLogRecord[];
  tables: Record<string, Array<Record<string, any>>>;
  ownerBriefingOverrides?: Record<string, string>;
  archiveExtractedAt: string | null;
}

export function getCairoTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function syncScheduledTaskTransitions(db: CrmRuntimeDatabase): boolean {
  const todayIso = getCairoTodayIso();
  const now = new Date().toISOString();
  let changed = false;

  for (const t of db.taskAssignments || []) {
    const effectiveStart = (t.deferredUntil || t.startDate || '').trim();
    if (
      t.status === 'لم يبدأ' &&
      /^\d{4}-\d{2}-\d{2}$/.test(effectiveStart) &&
      effectiveStart <= todayIso
    ) {
      t.status = 'جاري';
      t.autoStartedAt = t.autoStartedAt || now;
      t.updatedAt = now;
      changed = true;
    }
    if (typeof t.progressPct !== 'number') {
      const checklist = Array.isArray(t.checklistItems) ? t.checklistItems : [];
      if (t.status === 'مكتمل') {
        t.progressPct = 100;
      } else if (checklist.length > 0) {
        const done = checklist.filter((c) => c.done).length;
        t.progressPct = Math.round((done / checklist.length) * 100);
      } else {
        t.progressPct = 0;
      }
      changed = true;
    }
  }
  return changed;
}

const RUNTIME_DIR = path.resolve(process.cwd(), 'database/runtime');
const STORE_FILE = path.join(RUNTIME_DIR, 'crm_store.json');

type RealtimeListener = (event: { type: string; entity: string; companyId: string; at: string }) => void;
const listeners = new Set<RealtimeListener>();

export function subscribeRealtime(listener: RealtimeListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitRealtimeEvent(type: string, entity: string, companyId = 'default-company') {
  const payload = { type, entity, companyId, at: new Date().toISOString() };
  for (const listener of listeners) {
    try {
      listener(payload);
    } catch {
      // ignore disconnected listeners
    }
  }
}

export const ALL_STANDARD_VIEWS: ViewId[] = [
  'dash',
  'dash-alerts',
  'task-routing',
  'documents',
  'legal-workspace',
  'ops-workspace',
  'cs-workspace',
  'approvals',
  'app-workspace',
  'eco-4b',
  'eco-4b-b2b',
  'org-hub',
  'org-sop',
  'org-external',
  'marketing',
  'marketing-budget',
  'partners',
  'partner-inspections',
  'partner-accounts',
  'apps',
  'deliverables',
  'team',
  'hardware_assets',
  'telecom_lines',
  'domains',
  'providers',
  'sites',
  'payments',
];

export const ALL_SUPERADMIN_VIEWS: ViewId[] = [
  ...ALL_STANDARD_VIEWS,
  'archive-c',
  'archive-questions',
  'company-setup',
  'permissions',
  'settings',
  'settings-sync',
  'settings-alerts',
  'settings-audit',
  'handover',
  'floorplan',
  'rack',
  'broadnet-sms',
  'eco-infra',
  'eco-finance',
  'eco-ledger',
  'future-projects',
  'api_keys',
];

function buildCleanCompanySettings(): CompanySettings {
  const now = new Date().toISOString();
  return {
    id: 'default',
    companyId: 'default-company',
    companyName: 'مشاوير للمنصات الرقمية',
    companyTagline: 'منصة إدارة 4B الموحدة والعمليات والمالية ومقر المعادي',
    legalName: 'مشاوير للمنصات الرقمية',
    taxId: '',
    commercialRegister: '',
    primaryDomain: '',
    hqLabel: '',
    currencyCode: 'EGP',
    timezone: 'Africa/Cairo',
    logoUrl: '/assets/aistudio/4B_2b153a4a.png',
    departments: [],
    branches: [],
    projects: [],
    initialized: false,
    legacyZeroedAt: now,
    updatedBy: '',
    updatedAt: now,
  };
}

function createEmptyDb(): CrmRuntimeDatabase {
  const extracted = extractAllHistoricalArchive('default-company');
  return {
    schemaVersion: 2,
    phase1Memo2OwnerApprovalVersion: 1,
    phase6Brand4BSyncVersion: 2,
    phase7LaunchDate21JanSyncVersion: 1,
    phase8PdfApprovedCrmSyncVersion: 1,
    phase9AcademicCleanSyncVersion: 1,
    phase10ZeroStaticCopySyncVersion: 1,
    phase11MasterConsolidationVersion: 1,
    phase12SamehSoleSuperAdminVersion: 1,
    companySettings: buildCleanCompanySettings(),
    users: [],
    sessions: {},
    taskAssignments: [],
    companyApprovedRecords: [],
    historicalArchiveItems: extracted.items,
    archiveQuestions: extracted.questions,
    archiveDecisionLogs: [],
    userWorkspaceResets: [],
    auditLogs: [],
    tables: {
      apps: [],
      deliverables: [],
      team: [],
      hardware_assets: [],
      telecom_lines: [],
      domains: [],
      wanted_domains: [],
      providers: [],
      api_keys: [],
      sites: [],
      payments: [],
      suppliers: [],
      invoices: [],
      payment_schedule: [],
      sla_agreements: [],
      backup_jobs: [],
      documents: [],
      legal_records: [],
      operations_cases: [],
      ledger_entries: [],
      approval_requests: [],
      marketing_topics: [],
      partners_4b: [],
      partner_vehicle_inspections: [],
      tourism_suppliers: [],
      decisions_log: [],
      floor_plan: [],
      meshawir_rack_devices: [],
      meshawir_rack_ports: [],
      future_projects: [],
      infra_handover_timeline: [],
      sop_stages: [],
      marketing_tranches: [],
    },
    archiveExtractedAt: new Date().toISOString(),
  };
}

let memoryStore: CrmRuntimeDatabase | null = null;

export function persistStore(db: CrmRuntimeDatabase) {
  fs.mkdirSync(RUNTIME_DIR, { recursive: true });
  const tmpFile = `${STORE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
}

export function getStore(): CrmRuntimeDatabase {
  if (memoryStore) return memoryStore;
  if (fs.existsSync(STORE_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as CrmRuntimeDatabase;
      const alreadyDistributed =
        Array.isArray(parsed.users) &&
        parsed.users.length > 0 &&
        ((parsed.taskAssignments || []).length > 0 || (parsed.companyApprovedRecords || []).length > 0);

      if (alreadyDistributed || parsed.legacyQuestionsPurged) {
        parsed.legacyQuestionsPurged = true;
        parsed.archiveQuestions = [];
        parsed.historicalArchiveItems = [];
      } else if (!Array.isArray(parsed.historicalArchiveItems) || parsed.historicalArchiveItems.length === 0) {
        const extracted = extractAllHistoricalArchive(parsed.companySettings?.companyId || 'default-company');
        parsed.historicalArchiveItems = extracted.items;
        parsed.archiveQuestions = extracted.questions;
        parsed.archiveExtractedAt = new Date().toISOString();
      }

      // Ensure newly added infrastructure tables exist on loaded runtime DB
      parsed.tables = parsed.tables || {};
      if (!Array.isArray(parsed.tables.floor_plan)) parsed.tables.floor_plan = [];
      if (!Array.isArray(parsed.tables.meshawir_rack_devices)) parsed.tables.meshawir_rack_devices = [];
      if (!Array.isArray(parsed.tables.meshawir_rack_ports)) parsed.tables.meshawir_rack_ports = [];

      // Zero-trace enforcement on runtime DB load: strip any dismissed/duplicate/cancelled item
      parsed.taskAssignments = (parsed.taskAssignments || []).filter(
        (t) =>
          !isItemDismissedByUserAnswers({
            id: t.sourceArchiveId || t.id,
            sourceReference: t.sourceQuestionId,
            title: t.taskTitle,
          })
      );
      parsed.companyApprovedRecords = (parsed.companyApprovedRecords || []).filter(
        (r) =>
          !isItemDismissedByUserAnswers({
            id: r.sourceArchiveId || r.id,
            sourceReference: r.sourceQuestionId,
            title: r.title,
          })
      );
      // Organize & sequentially number company records if unnumbered yet
      if (parsed.companyApprovedRecords.some((r) => !r.recordNumber)) {
        parsed.companyApprovedRecords = organizeAndRenumberCompanyRecords(parsed.companyApprovedRecords);
      }

      if (Array.isArray(parsed.tables.marketing_topics)) {
        parsed.tables.marketing_topics = parsed.tables.marketing_topics.filter(
          (mt) => !isItemDismissedByUserAnswers({ id: mt.id, title: mt.title })
        );
        if (parsed.tables.marketing_topics.some((mt) => /^\[(Q\d+|q-|تحقق)|^الموضوع\s+\d+:/.test(String(mt.title || '')))) {
          parsed.tables.marketing_topics = cleanAndRenumberTopics(parsed.tables.marketing_topics as any);
        }
      }
      if (!Array.isArray(parsed.tables.partners_4b)) parsed.tables.partners_4b = [];
      if (!Array.isArray(parsed.tables.partner_vehicle_inspections)) {
        parsed.tables.partner_vehicle_inspections = [];
      }
      if (!Array.isArray(parsed.tables.future_projects)) {
        parsed.tables.future_projects = [];
      }
      if (!Array.isArray(parsed.tables.infra_handover_timeline)) {
        parsed.tables.infra_handover_timeline = [];
      }

      const effectiveCompanyId = parsed.companySettings?.companyId || 'default-company';
      ensureAllOperationalSeeds(parsed, effectiveCompanyId);

      // If workspace already initialized, ensure partners & permissions stay up to date
      if (Array.isArray(parsed.users) && parsed.users.length > 0) {
        ensurePartnerEcosystemSeeds(parsed, effectiveCompanyId);
        applyStrictLeastPrivilegeRbacMigration(parsed);
        for (const u of parsed.users) {
          if (u.mustChangePassword && !u.isSuperAdmin && u.accountType === 'internal') {
            u.mustChangePassword = false;
          }
        }
        migrate4BTasksAndFactualApps(parsed);
      } else {
        migrate4BTasksAndFactualApps(parsed);
      }

      if ((parsed.fourBOnlyIsolationVersion || 0) < 1) {
        isolateNon4BToFutureProjects(parsed);
      }

      // Phase 1 Cleanup: strip excluded view IDs, legacy duplicate/placeholder invoices, and excluded tourism table data
      const excludedViewIds = new Set<string>([
        'tourism',
        'tourism-car-rental',
        'tourism-agencies',
        'tourism-airlines',
        'tourism-hotels',
        'tourism-transport',
        'tourism-concierge',
        'master-registry',
        'questions-100',
        'joint-tasks',
        'eco-verification',
        'eco-overview',
        'eco-4b-stages',
        'eco-wikala-daro',
      ]);
      for (const u of parsed.users || []) {
        if (Array.isArray(u.allowedViews)) {
          const next = new Set<string>();
          for (const v of u.allowedViews as string[]) {
            if (v === 'eco-overview') next.add('eco-4b');
            else if (v === 'eco-4b-stages') next.add('app-workspace');
            else if (!excludedViewIds.has(v)) next.add(v);
          }
          u.allowedViews = Array.from(next) as ViewId[];
        }
        if (Array.isArray(u.exportableViews)) {
          u.exportableViews = (u.exportableViews as string[]).filter((v) => !excludedViewIds.has(v)) as ViewId[];
        }
      }
      parsed.tables.tourism_suppliers = [];
      if ((parsed.phase1ScopeCleanupVersion || 0) < 1) {
        const confirmedDuplicateOrPlaceholderInvoiceIds = new Set([
          'inv-vodafone-5g',
          'qt-we-l3vpn',
          'qt-we-cloud-waf',
          'qt-we-ssl-vpn-po',
        ]);
        if (Array.isArray(parsed.tables.invoices)) {
          parsed.tables.invoices = parsed.tables.invoices.filter(
            (inv) => !confirmedDuplicateOrPlaceholderInvoiceIds.has(String(inv.id || ''))
          );
        }
        parsed.phase1ScopeCleanupVersion = 1;
      }

      if ((parsed.phase1Memo2OwnerApprovalVersion || 0) < 1) {
        applyPhase1Memo2OwnerApprovalNormalization(parsed);
      }

      if ((parsed.phase2DataCleanupVersion || 0) < 1) {
        applyPhase2DataCleanup(parsed);
      }

      if ((parsed.phase3IdentityAndOrderCleanupVersion || 0) < 2) {
        applyPhase3IdentityAndOrderCleanup(parsed);
      }

      if ((parsed.phase4RosterUpdateVersion || 0) < 1) {
        applyPhase4RosterUpdate(parsed);
      }

      if ((parsed.phase5OwnerBriefingSyncVersion || 0) < 2) {
        applyPhase5OwnerBriefingSync(parsed);
      }

      if ((parsed.phase6Brand4BSyncVersion || 0) < 2) {
        applyPhase6Brand4BSync(parsed);
      }

      if ((parsed.phase7LaunchDate21JanSyncVersion || 0) < 1) {
        applyPhase7LaunchDate21JanSync(parsed);
      }

      if ((parsed.phase8PdfApprovedCrmSyncVersion || 0) < 1) {
        applyPhase8PdfApprovedCrmSync(parsed);
      }

      if ((parsed.phase9AcademicCleanSyncVersion || 0) < 1) {
        applyPhase9AcademicCleanSync(parsed);
      }

      if ((parsed.phase10ZeroStaticCopySyncVersion || 0) < 1) {
        applyPhase10ZeroStaticCopySync(parsed);
      }

      if ((parsed.phase11MasterConsolidationVersion || 0) < 1) {
        applyPhase11MasterConsolidation(parsed);
      }

      if ((parsed.phase12SamehSoleSuperAdminVersion || 0) < 1) {
        applyPhase12SamehSoleSuperAdmin(parsed);
      }

      syncScheduledTaskTransitions(parsed);
      memoryStore = parsed;
      persistStore(memoryStore);
      return memoryStore;
    } catch {
      // recreate cleanly if corrupted
    }
  }
  memoryStore = createEmptyDb();
  persistStore(memoryStore);
  return memoryStore;
}

export function sanitizeUser(u: StoredUser): AppUserAccount {
  const { passwordHash: _h, passwordSalt: _s, ...rest } = u;
  return {
    ...rest,
    password: '',
  };
}

export function isSuperAdminUser(user: Pick<StoredUser, 'isSuperAdmin' | 'roleCategory' | 'rolePreset'> | null | undefined): boolean {
  if (!user) return false;
  return Boolean(user.isSuperAdmin || user.roleCategory === 'super_admin');
}

export function needsInitialAdminSetup(): boolean {
  const db = getStore();
  return !db.users.some((u) => isSuperAdminUser(u) && u.active);
}

export function setupInitialSuperAdmin(params: {
  username: string;
  password: string;
  displayLabel?: string;
  companyName?: string;
}): { user: AppUserAccount; token: string } {
  const db = getStore();
  if (db.users.some((u) => isSuperAdminUser(u) && u.active)) {
    throw new Error('حساب المشرف العام مُنشأ بالفعل.');
  }
  const cleanUsername = String(params.username || '').trim().toLowerCase();
  if (cleanUsername.length < 3) {
    throw new Error('اسم المستخدم يجب أن لا يقل عن 3 أحرف.');
  }
  if (!params.password || params.password.length < 8) {
    throw new Error('كلمة المرور يجب أن لا تقل عن 8 أحرف.');
  }

  const { hash, salt } = hashPassword(params.password);
  const now = new Date().toISOString();
  const companyId = db.companySettings.companyId || 'default-company';

  if (params.companyName && params.companyName.trim()) {
    db.companySettings.companyName = params.companyName.trim();
    db.companySettings.initialized = true;
    db.companySettings.updatedBy = cleanUsername;
    db.companySettings.updatedAt = now;
  }

  const superAdmin: StoredUser = {
    id: `usr-sa-${crypto.randomUUID().slice(0, 8)}`,
    username: cleanUsername,
    displayLabel: String(params.displayLabel || 'مشرف عام (النظام)').trim(),
    adminNote: 'حساب النظام الاعتباري — الصلاحية الكاملة لإعداد النظام وتوزيع الصلاحيات',
    jobTitle: 'حساب النظام الاعتباري',
    department: 'إدارة النظام',
    accountType: 'internal',
    rolePreset: 'owner_exec',
    roleCategory: 'super_admin',
    isSuperAdmin: true,
    companyId,
    operationalZeroedAt: now,
    active: true,
    mustChangePassword: false,
    allowedViews: [...ALL_SUPERADMIN_VIEWS],
    exportableViews: [...ALL_SUPERADMIN_VIEWS],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: true,
    canApproveFinancials: true,
    granularActions: [
      'view',
      'create',
      'edit',
      'delete',
      'approve',
      'reject',
      'assign',
      'export',
      'import',
      'download',
      'upload',
      'print',
      'archive',
      'restore',
      'share',
      'manage_permissions',
    ],
    passwordHash: hash,
    passwordSalt: salt,
    updated_at: now,
  };

  db.users.push(superAdmin);

  // Execute clean initial consolidation & role-based distribution automatically
  applyAutomatedCrmDistribution(db, superAdmin);

  const token = generateSessionToken();
  db.sessions[token] = {
    token,
    userId: superAdmin.id,
    companyId,
    roleCategory: 'super_admin',
    isSuperAdmin: true,
    createdAt: now,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString(),
  };

  appendAudit(db, 'app_users', superAdmin.id, 'INSERT', null, sanitizeUser(superAdmin), superAdmin.displayLabel);
  persistStore(db);
  emitRealtimeEvent('auth', 'setup', companyId);

  return { user: sanitizeUser(superAdmin), token };
}

export function triggerAutomatedDistribution(actor: StoredUser) {
  if (!isSuperAdminUser(actor)) {
    throw new Error('فقط المشرف العام يملك صلاحية تشغيل التوزيع التلقائي الموحد.');
  }
  const db = getStore();
  const summary = applyAutomatedCrmDistribution(db, actor);
  persistStore(db);
  emitRealtimeEvent('auto_distribute', 'all', db.companySettings.companyId);
  return summary;
}

export function triggerFutureProjectsIsolationScan(actor: StoredUser) {
  if (!isSuperAdminUser(actor) && actor.roleCategory !== 'admin') {
    throw new Error('فقط المشرف العام أو الإدارة يملك صلاحية فحص وعزل المشاريع المستقبلية.');
  }
  const db = getStore();
  const res = isolateNon4BToFutureProjects(db);
  appendAudit(db, 'future_projects', 'isolate-scan', 'UPDATE', null, res, actor.displayLabel);
  persistStore(db);
  const companyId = db.companySettings.companyId || 'default-company';
  emitRealtimeEvent('update', 'future_projects', companyId);
  emitRealtimeEvent('update', 'task_assignments', companyId);
  emitRealtimeEvent('update', 'company_approved_records', companyId);
  emitRealtimeEvent('update', 'company_settings', companyId);
  return {
    ...res,
    futureProjects: db.tables.future_projects || [],
  };
}

export function authenticateUser(username: string, password: string): { user: AppUserAccount; token: string } {
  const db = getStore();
  const normalized = String(username || '').trim().toLowerCase();
  const user = db.users.find((u) => u.username.toLowerCase() === normalized);
  if (!user || !user.active) {
    throw new Error('اسم المستخدم أو كلمة المرور غير صحيحة.');
  }
  if (!verifyPassword(password, user.passwordHash, user.passwordSalt)) {
    throw new Error('اسم المستخدم أو كلمة المرور غير صحيحة.');
  }

  const now = new Date().toISOString();
  const token = generateSessionToken();
  db.sessions[token] = {
    token,
    userId: user.id,
    companyId: user.companyId || db.companySettings.companyId || 'default-company',
    roleCategory: user.roleCategory || (user.isSuperAdmin ? 'super_admin' : 'employee'),
    isSuperAdmin: isSuperAdminUser(user),
    createdAt: now,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString(),
  };
  persistStore(db);

  return { user: sanitizeUser(user), token };
}

export interface QuickLoginAccountSummary {
  id: string;
  username: string;
  displayLabel: string;
  department: string;
  jobTitle: string;
  rolePreset: AppUserAccount['rolePreset'];
  roleCategory: AppUserAccount['roleCategory'];
  isSuperAdmin: boolean;
  accountType: 'internal' | 'external_partner';
  linkedPartnerId?: string;
  linkedPartnerCode?: string;
  voipExt?: string;
}

export function isQuickLoginEnabled(): boolean {
  if (process.env.ALLOW_DEMO_QUICK_LOGIN === 'false') return false;
  return !needsInitialAdminSetup();
}

export function listQuickLoginAccounts(): QuickLoginAccountSummary[] {
  if (!isQuickLoginEnabled()) return [];
  const db = getStore();
  return db.users
    .filter((u) => u.active)
    .map((u) => ({
      id: u.id,
      username: u.username,
      displayLabel: u.displayLabel,
      department: u.department || '',
      jobTitle: u.jobTitle || '',
      rolePreset: u.rolePreset,
      roleCategory: u.roleCategory || (u.isSuperAdmin ? 'super_admin' : 'employee'),
      isSuperAdmin: isSuperAdminUser(u),
      accountType: u.rolePreset === 'field_partner' ? 'external_partner' : 'internal',
      linkedPartnerId: u.linkedPartnerId,
      linkedPartnerCode: u.linkedPartnerCode,
      voipExt: u.voipExt,
    }));
}

export function issueQuickSandboxLogin(
  userIdOrUsername: string
): { user: AppUserAccount; token: string } {
  if (!isQuickLoginEnabled()) {
    throw new Error('الدخول السريع لحسابات التجربة معطل في إعدادات البيئة الحالية.');
  }
  const db = getStore();
  const key = String(userIdOrUsername || '').trim().toLowerCase();
  const user = db.users.find(
    (u) => u.active && (u.id.toLowerCase() === key || u.username.toLowerCase() === key)
  );
  if (!user) {
    throw new Error('حساب التجربة غير موجود أو معطل.');
  }

  const now = new Date().toISOString();
  const token = generateSessionToken();
  const companyId = user.companyId || db.companySettings.companyId || 'default-company';
  db.sessions[token] = {
    token,
    userId: user.id,
    companyId,
    roleCategory: user.roleCategory || (user.isSuperAdmin ? 'super_admin' : 'employee'),
    isSuperAdmin: isSuperAdminUser(user),
    createdAt: now,
    expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString(),
  };
  appendAudit(
    db,
    'app_users',
    user.id,
    'UPDATE',
    null,
    { quickSandboxLogin: true, username: user.username },
    user.displayLabel
  );
  persistStore(db);

  return { user: sanitizeUser(user), token };
}

export function changeOwnAccountPassword(
  actor: StoredUser,
  newPassword: string
): AppUserAccount {
  const clean = String(newPassword || '').trim();
  if (clean.length < 8) {
    throw new Error('كلمة المرور يجب أن لا تقل عن 8 أحرف أو أرقام.');
  }
  const db = getStore();
  const target = db.users.find((u) => u.id === actor.id && u.active);
  if (!target) {
    throw new Error('الحساب غير موجود.');
  }
  const { hash, salt } = hashPassword(clean);
  target.passwordHash = hash;
  target.passwordSalt = salt;
  target.mustChangePassword = false;
  target.updated_at = new Date().toISOString();
  appendAudit(
    db,
    'app_users',
    target.id,
    'UPDATE',
    null,
    { passwordChangedSelf: true },
    target.displayLabel
  );
  persistStore(db);
  emitRealtimeEvent('update', 'app_users', target.companyId || 'default-company');
  return sanitizeUser(target);
}

export function resolveSessionUser(token: string | null): StoredUser | null {
  if (!token) return null;
  const db = getStore();
  const sess = db.sessions[token];
  if (!sess) return null;
  if (new Date(sess.expiresAt).getTime() <= Date.now()) {
    delete db.sessions[token];
    persistStore(db);
    return null;
  }
  const user = db.users.find((u) => u.id === sess.userId && u.active);
  return user || null;
}

export function revokeSession(token: string | null) {
  if (!token) return;
  const db = getStore();
  if (db.sessions[token]) {
    delete db.sessions[token];
    persistStore(db);
  }
}

export function createOrUpdateUserAccount(
  actor: StoredUser,
  payload: Partial<AppUserAccount> & { username: string; password?: string; roleCategory?: UserRoleCategory }
): AppUserAccount {
  const db = getStore();
  const now = new Date().toISOString();
  const companyId = actor.companyId || db.companySettings.companyId || 'default-company';
  const cleanUsername = String(payload.username || '').trim().toLowerCase();
  if (!cleanUsername) throw new Error('اسم المستخدم مطلوب.');

  const existingIdx = db.users.findIndex((u) =>
    payload.id ? u.id === payload.id : u.username.toLowerCase() === cleanUsername
  );

  const requestedCategory: UserRoleCategory =
    payload.roleCategory || (existingIdx >= 0 ? db.users[existingIdx].roleCategory || 'employee' : 'employee');

  if (requestedCategory === 'super_admin' && !isSuperAdminUser(actor)) {
    throw new Error('فقط المشرف العام يمكنه إنشاء أو تعديل حساب مشرف عام.');
  }

  const resolvedPreset =
    payload.rolePreset ||
    (requestedCategory === 'super_admin'
      ? 'owner_exec'
      : requestedCategory === 'admin'
        ? 'admin'
        : requestedCategory === 'sales_manager'
          ? 'app_4b_lead'
          : requestedCategory === 'team_lead'
            ? 'ops'
            : 'cs');
  const resolvedDefaultAccess = resolveStrictRoleAccessForAccount({
    username: cleanUsername,
    rolePreset: resolvedPreset,
    roleCategory: requestedCategory,
    department: payload.department,
    isSuperAdmin: requestedCategory === 'super_admin',
    canViewCosts: payload.canViewCosts,
    canViewAdminDetails: requestedCategory === 'super_admin' || requestedCategory === 'admin',
    canExport: payload.canExport,
  });
  const defaultViews: ViewId[] =
    requestedCategory === 'employee' && !payload.rolePreset
      ? ['dash', 'task-routing', 'settings']
      : resolvedDefaultAccess.allowedViews;

  if (existingIdx >= 0) {
    const prev = db.users[existingIdx];
    let passwordHash = prev.passwordHash;
    let passwordSalt = prev.passwordSalt;
    if (payload.password && payload.password.trim().length >= 8) {
      const hashed = hashPassword(payload.password.trim());
      passwordHash = hashed.hash;
      passwordSalt = hashed.salt;
    }

    const updated: StoredUser = {
      ...prev,
      ...payload,
      id: prev.id,
      username: cleanUsername,
      companyId,
      roleCategory: requestedCategory,
      isSuperAdmin: requestedCategory === 'super_admin',
      allowedViews: payload.allowedViews?.length ? payload.allowedViews : prev.allowedViews,
      passwordHash,
      passwordSalt,
      updated_at: now,
    };
    db.users[existingIdx] = updated;
    appendAudit(db, 'app_users', updated.id, 'UPDATE', sanitizeUser(prev), sanitizeUser(updated), actor.displayLabel);
    persistStore(db);
    emitRealtimeEvent('update', 'app_users', companyId);
    return sanitizeUser(updated);
  }

  if (!payload.password || payload.password.trim().length < 8) {
    throw new Error('كلمة المرور مطلوبة (8 أحرف على الأقل) عند إنشاء مستخدم جديد.');
  }
  const { hash, salt } = hashPassword(payload.password.trim());
  const created: StoredUser = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    username: cleanUsername,
    displayLabel: String(payload.displayLabel || cleanUsername).trim(),
    adminNote: String(payload.adminNote || '').trim(),
    jobTitle: String(payload.jobTitle || '').trim(),
    department: String(payload.department || '').trim(),
    accountType: payload.accountType || 'internal',
    rolePreset: payload.rolePreset || (requestedCategory === 'sales_manager' ? 'ops' : requestedCategory === 'team_lead' ? 'ops' : 'custom'),
    roleCategory: requestedCategory,
    isSuperAdmin: requestedCategory === 'super_admin',
    companyId,
    operationalZeroedAt: now,
    active: payload.active !== false,
    mustChangePassword: Boolean(payload.mustChangePassword),
    allowedViews: payload.allowedViews?.length ? payload.allowedViews : defaultViews,
    exportableViews: payload.exportableViews || defaultViews,
    canAdd: payload.canAdd ?? (requestedCategory !== 'employee'),
    canEdit: payload.canEdit ?? (requestedCategory !== 'employee'),
    canExport: payload.canExport ?? (requestedCategory === 'super_admin' || requestedCategory === 'admin'),
    canViewCosts: payload.canViewCosts ?? (requestedCategory === 'super_admin' || requestedCategory === 'admin'),
    canViewAdminDetails: requestedCategory === 'super_admin' || requestedCategory === 'admin',
    canApproveFinancials: payload.canApproveFinancials ?? false,
    viewPermissions: payload.viewPermissions || {},
    permissionOverrides: Array.isArray(payload.permissionOverrides) ? payload.permissionOverrides : [],
    granularActions: Array.isArray(payload.granularActions) ? payload.granularActions : undefined,
    passwordHash: hash,
    passwordSalt: salt,
    updated_at: now,
  };

  db.users.push(created);
  // Zero workspace proof log on new non-superadmin accounts
  if (!isSuperAdminUser(created)) {
    db.userWorkspaceResets.push({
      id: `rst-${crypto.randomUUID().slice(0, 8)}`,
      companyId,
      userId: created.id,
      username: created.username,
      roleCategory: requestedCategory,
      clearedTaskCount: 0,
      archivedLegacyCount: db.historicalArchiveItems.length,
      resetReason: 'Clean zero-legacy account initialization',
      resetBy: actor.displayLabel,
      resetAt: now,
    });
  }
  appendAudit(db, 'app_users', created.id, 'INSERT', null, sanitizeUser(created), actor.displayLabel);
  persistStore(db);
  emitRealtimeEvent('insert', 'app_users', companyId);
  return sanitizeUser(created);
}

export function zeroAllNonAdminWorkspaces(actor: StoredUser): { resetsCount: number; clearedTasks: number } {
  if (!isSuperAdminUser(actor)) {
    throw new Error('فقط المشرف العام يملك صلاحية تصفير مساحات المستخدمين.');
  }
  const db = getStore();
  const now = new Date().toISOString();
  const companyId = db.companySettings.companyId || 'default-company';
  let clearedTasks = 0;

  // Move any active tasks assigned to non-superadmin users back into Archive Class C if not already archived
  const remainingTasks: TaskAssignmentRecord[] = [];
  for (const t of db.taskAssignments) {
    if (t.assignedToSuperadmin) {
      remainingTasks.push(t);
    } else {
      clearedTasks += 1;
      db.historicalArchiveItems.unshift({
        id: `arc-c-rst-${crypto.randomUUID().slice(0, 8)}`,
        companyId,
        reviewCode: 'C',
        sourceType: 'supabase_live',
        sourceName: 'تصفير مساحات العمل',
        sourceReference: `task_reset:${t.id}`,
        historicalDate: now.slice(0, 10),
        previousStatus: t.status,
        previousOwner: t.assigneeName,
        category: `مهام مؤرشفة بالتصفير · ${t.category}`,
        itemKind: 'task',
        title: t.taskTitle,
        description: t.notificationNote || 'تم نقلها للأرشيف المركزي أثناء تصفير حسابات المستخدمين.',
        rawPayload: t,
        conflictGroupId: null,
        duplicateGroupId: null,
        mergedIntoId: null,
        mergedSources: [],
        availabilityStatus: 'available',
        reviewState: 'pending_review',
        linkedTaskIds: [],
        linkedCompanyRecordId: null,
        decisionNote: 'نقلت من حساب مستخدم أثناء التصفير',
        decidedBy: actor.displayLabel,
        decidedAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  db.taskAssignments = remainingTasks;

  let resetsCount = 0;
  db.users.forEach((u) => {
    if (!isSuperAdminUser(u)) {
      u.operationalZeroedAt = now;
      resetsCount += 1;
      db.userWorkspaceResets.push({
        id: `rst-${crypto.randomUUID().slice(0, 8)}`,
        companyId,
        userId: u.id,
        username: u.username,
        roleCategory: u.roleCategory || 'employee',
        clearedTaskCount: clearedTasks,
        archivedLegacyCount: db.historicalArchiveItems.length,
        resetReason: 'تصفير مساحات المستخدمين ومديري المبيعات ومديري الفرق ونقل البيانات للأرشيف المركزي',
        resetBy: actor.displayLabel,
        resetAt: now,
      });
    }
  });

  db.companySettings.legacyZeroedAt = now;
  db.companySettings.updatedAt = now;
  persistStore(db);
  emitRealtimeEvent('reset', 'workspaces', companyId);
  return { resetsCount, clearedTasks };
}

function reindexApprovedRecordsSequentially(records: CompanyApprovedRecord[]): CompanyApprovedRecord[] {
  return records.map((r, i) => ({
    ...r,
    recordNumber: i + 1,
    sortOrder: i + 1,
  }));
}

export function upsertCompanyApprovedRecord(
  actor: StoredUser,
  input: Partial<CompanyApprovedRecord> & { id?: string }
): CompanyApprovedRecord {
  const db = getStore();
  const now = new Date().toISOString();
  const companyId = actor.companyId || db.companySettings.companyId || 'default-company';
  const validSections = new Set([
    'identity',
    'departments',
    'employees',
    'apps',
    'partners',
    'finance',
    'legal',
    'infrastructure',
    'governance',
  ]);
  const section = validSections.has(String(input.section))
    ? (input.section as CompanyApprovedRecord['section'])
    : 'governance';

  db.companyApprovedRecords.sort((a, b) => (a.recordNumber || 9999) - (b.recordNumber || 9999));

  if (input.id) {
    const idx = db.companyApprovedRecords.findIndex((r) => r.id === input.id);
    if (idx >= 0) {
      const prev = db.companyApprovedRecords[idx];
      const requestedNum =
        typeof input.recordNumber === 'number' && Number.isFinite(input.recordNumber)
          ? Math.max(1, Math.min(db.companyApprovedRecords.length, Math.round(input.recordNumber)))
          : null;
      const updated: CompanyApprovedRecord = {
        ...prev,
        section: input.section ? section : prev.section,
        title: typeof input.title === 'string' && input.title.trim() ? input.title.trim() : prev.title,
        valueSummary: typeof input.valueSummary === 'string' ? input.valueSummary.trim() : prev.valueSummary,
        structuredData:
          input.structuredData && typeof input.structuredData === 'object'
            ? input.structuredData
            : prev.structuredData,
        updatedAt: now,
      };
      if (requestedNum !== null && requestedNum - 1 !== idx) {
        const nextList = [...db.companyApprovedRecords];
        nextList.splice(idx, 1);
        nextList.splice(requestedNum - 1, 0, updated);
        db.companyApprovedRecords = reindexApprovedRecordsSequentially(nextList);
      } else {
        db.companyApprovedRecords[idx] = {
          ...updated,
          recordNumber: prev.recordNumber || idx + 1,
          sortOrder: prev.sortOrder || idx + 1,
        };
      }
      const saved = db.companyApprovedRecords.find((r) => r.id === updated.id) || updated;
      appendAudit(db, 'company_approved_records', saved.id, 'UPDATE', prev, saved, actor.displayLabel);
      persistStore(db);
      emitRealtimeEvent('update', 'company_approved_records', companyId);
      return saved;
    }
  }

  const assignedIdx =
    typeof input.recordNumber === 'number' && Number.isFinite(input.recordNumber)
      ? Math.max(0, Math.min(db.companyApprovedRecords.length, Math.round(input.recordNumber) - 1))
      : db.companyApprovedRecords.length;
  const created: CompanyApprovedRecord = {
    id: input.id || `cmp-rec-${crypto.randomUUID().slice(0, 8)}`,
    companyId,
    recordNumber: assignedIdx + 1,
    sortOrder: assignedIdx + 1,
    section,
    title: String(input.title || 'بيان شركة جديد').trim(),
    valueSummary: String(input.valueSummary || '').trim(),
    structuredData:
      input.structuredData && typeof input.structuredData === 'object' ? input.structuredData : {},
    sourceArchiveId: null,
    sourceQuestionId: null,
    approvedBy: actor.displayLabel,
    approvedAt: now,
    updatedAt: now,
  };
  const nextList = [...db.companyApprovedRecords];
  nextList.splice(assignedIdx, 0, created);
  db.companyApprovedRecords = reindexApprovedRecordsSequentially(nextList);
  const finalCreated = db.companyApprovedRecords.find((r) => r.id === created.id) || created;
  appendAudit(db, 'company_approved_records', finalCreated.id, 'INSERT', null, finalCreated, actor.displayLabel);
  persistStore(db);
  emitRealtimeEvent('insert', 'company_approved_records', companyId);
  return finalCreated;
}

export function reorderCompanyApprovedRecords(
  actor: StoredUser,
  input: {
    recordId?: string;
    direction?: 'up' | 'down';
    targetNumber?: number;
    orderedIds?: string[];
  }
): CompanyApprovedRecord[] {
  const db = getStore();
  const companyId = actor.companyId || db.companySettings.companyId || 'default-company';
  const sorted = [...db.companyApprovedRecords].sort(
    (a, b) => (a.recordNumber || 9999) - (b.recordNumber || 9999)
  );

  if (Array.isArray(input.orderedIds) && input.orderedIds.length > 0) {
    const byId = new Map(sorted.map((r) => [r.id, r]));
    const nextList: CompanyApprovedRecord[] = [];
    const seen = new Set<string>();
    for (const id of input.orderedIds) {
      const found = byId.get(id);
      if (found && !seen.has(id)) {
        nextList.push(found);
        seen.add(id);
      }
    }
    for (const r of sorted) {
      if (!seen.has(r.id)) nextList.push(r);
    }
    db.companyApprovedRecords = reindexApprovedRecordsSequentially(nextList);
  } else if (input.recordId) {
    const idx = sorted.findIndex((r) => r.id === input.recordId);
    if (idx < 0) {
      throw new Error('البند المطلوب إعادة ترتيبه غير موجود.');
    }
    const nextList = [...sorted];
    let targetIdx = idx;
    if (input.direction === 'up') {
      targetIdx = Math.max(0, idx - 1);
    } else if (input.direction === 'down') {
      targetIdx = Math.min(nextList.length - 1, idx + 1);
    } else if (typeof input.targetNumber === 'number' && Number.isFinite(input.targetNumber)) {
      targetIdx = Math.max(0, Math.min(nextList.length - 1, Math.round(input.targetNumber) - 1));
    }
    if (targetIdx !== idx) {
      const [moved] = nextList.splice(idx, 1);
      nextList.splice(targetIdx, 0, { ...moved, updatedAt: new Date().toISOString() });
    }
    db.companyApprovedRecords = reindexApprovedRecordsSequentially(nextList);
  }

  persistStore(db);
  emitRealtimeEvent('update', 'company_approved_records', companyId);
  return db.companyApprovedRecords;
}

export function renumberCompanyApprovedRecords(actor: StoredUser): CompanyApprovedRecord[] {
  const db = getStore();
  const companyId = actor.companyId || db.companySettings.companyId || 'default-company';
  db.companyApprovedRecords = organizeAndRenumberCompanyRecords(db.companyApprovedRecords);
  persistStore(db);
  emitRealtimeEvent('update', 'company_approved_records', companyId);
  return db.companyApprovedRecords;
}

const VALID_FUTURE_GROUPS = new Set<FutureProjectGroup>([
  'daro',
  'wikala',
  'kuwait_subsidiary',
  'future_ideas',
]);

export function moveCompanyApprovedRecordsToFuture(
  actor: StoredUser,
  input: {
    recordIds: string[];
    projectGroup?: FutureProjectGroup;
  }
): {
  movedCount: number;
  records: CompanyApprovedRecord[];
  futureProjects: FutureProjectRecord[];
} {
  const db = getStore();
  const companyId = actor.companyId || db.companySettings.companyId || 'default-company';
  const idsSet = new Set(
    (Array.isArray(input.recordIds) ? input.recordIds : [])
      .map((x) => String(x || '').trim())
      .filter(Boolean)
  );
  if (idsSet.size === 0) {
    throw new Error('يرجى تحديد بند واحد على الأقل لنقله إلى المشاريع المستقبلية.');
  }
  const targetGroup: FutureProjectGroup =
    input.projectGroup && VALID_FUTURE_GROUPS.has(input.projectGroup)
      ? input.projectGroup
      : 'kuwait_subsidiary';

  if (!Array.isArray(db.tables.future_projects)) {
    db.tables.future_projects = [];
  }
  const futureList = db.tables.future_projects as FutureProjectRecord[];
  const existingKeys = new Set(futureList.map((f) => `${f.sourceSection}:${f.sourceId}`));
  const now = new Date().toISOString();

  const sortedRecords = [...db.companyApprovedRecords].sort(
    (a, b) => (a.recordNumber || 9999) - (b.recordNumber || 9999)
  );
  const kept: CompanyApprovedRecord[] = [];
  let movedCount = 0;

  for (const rec of sortedRecords) {
    if (idsSet.has(rec.id)) {
      const dedupKey = `approved_record:${rec.id}`;
      if (!existingKeys.has(dedupKey)) {
        const futureItem: FutureProjectRecord = {
          id: `fp-apr-${rec.id}`,
          company_id: rec.companyId || companyId,
          projectGroup: targetGroup,
          sourceSection: 'approved_record',
          sourceId: rec.id,
          title: rec.title,
          details: rec.valueSummary || '',
          owner: rec.approvedBy || actor.displayLabel,
          status: 'منقول من بيانات الشركة المعتمدة',
          isolatedAt: now,
          originalPayload: rec,
          updated_at: now,
        };
        futureList.unshift(futureItem);
        existingKeys.add(dedupKey);
        appendAudit(
          db,
          'company_approved_records',
          rec.id,
          'UPDATE',
          rec,
          { movedToFutureGroup: targetGroup, futureItemId: futureItem.id },
          actor.displayLabel
        );
      }
      movedCount += 1;
    } else {
      kept.push(rec);
    }
  }

  if (movedCount === 0) {
    throw new Error('لم يتم العثور على البنود المحددة في سجل الشركة.');
  }

  db.companyApprovedRecords = reindexApprovedRecordsSequentially(kept);
  db.tables.future_projects = futureList;
  persistStore(db);
  emitRealtimeEvent('update', 'company_approved_records', companyId);
  emitRealtimeEvent('update', 'future_projects', companyId);

  return {
    movedCount,
    records: db.companyApprovedRecords,
    futureProjects: futureList,
  };
}

export function restoreFutureProjectToApprovedRecord(
  actor: StoredUser,
  futureId: string
): {
  restoredRecord: CompanyApprovedRecord;
  records: CompanyApprovedRecord[];
  futureProjects: FutureProjectRecord[];
} {
  const db = getStore();
  const companyId = actor.companyId || db.companySettings.companyId || 'default-company';
  if (!Array.isArray(db.tables.future_projects)) {
    db.tables.future_projects = [];
  }
  const futureList = db.tables.future_projects as FutureProjectRecord[];
  const idx = futureList.findIndex((f) => String(f.id) === String(futureId));
  if (idx < 0) {
    throw new Error('العنصر غير موجود في قائمة المشاريع المستقبلية.');
  }
  const fp = futureList[idx];
  const orig = (fp.originalPayload || {}) as Partial<CompanyApprovedRecord>;
  const now = new Date().toISOString();
  const restoredId = String(orig.id || fp.sourceId || `cmp-rec-${crypto.randomUUID().slice(0, 8)}`);

  if (!db.companyApprovedRecords.some((r) => r.id === restoredId)) {
    const validSections = new Set([
      'identity',
      'departments',
      'employees',
      'apps',
      'partners',
      'finance',
      'legal',
      'infrastructure',
      'governance',
    ]);
    const section = validSections.has(String(orig.section))
      ? (orig.section as CompanyApprovedRecord['section'])
      : 'governance';
    const nextRec: CompanyApprovedRecord = {
      id: restoredId,
      companyId: orig.companyId || companyId,
      recordNumber: db.companyApprovedRecords.length + 1,
      sortOrder: db.companyApprovedRecords.length + 1,
      section,
      title: String(orig.title || fp.title || 'بيان شركة مستعاد').trim(),
      valueSummary: String(orig.valueSummary ?? fp.details ?? '').trim(),
      structuredData: orig.structuredData && typeof orig.structuredData === 'object' ? orig.structuredData : {},
      sourceArchiveId: orig.sourceArchiveId ?? null,
      sourceQuestionId: orig.sourceQuestionId ?? null,
      approvedBy: orig.approvedBy || fp.owner || actor.displayLabel,
      approvedAt: orig.approvedAt || now,
      updatedAt: now,
    };
    db.companyApprovedRecords.push(nextRec);
    db.companyApprovedRecords = reindexApprovedRecordsSequentially(db.companyApprovedRecords);
  }

  futureList.splice(idx, 1);
  db.tables.future_projects = futureList;
  const restoredRecord =
    db.companyApprovedRecords.find((r) => r.id === restoredId) ||
    db.companyApprovedRecords[db.companyApprovedRecords.length - 1];

  appendAudit(
    db,
    'future_projects',
    futureId,
    'UPDATE',
    fp,
    { restoredApprovedRecordId: restoredRecord.id },
    actor.displayLabel
  );
  persistStore(db);
  emitRealtimeEvent('update', 'company_approved_records', companyId);
  emitRealtimeEvent('update', 'future_projects', companyId);

  return {
    restoredRecord,
    records: db.companyApprovedRecords,
    futureProjects: futureList,
  };
}

export function getTasksForUser(user: StoredUser): TaskAssignmentRecord[] {
  const db = getStore();
  if (syncScheduledTaskTransitions(db)) {
    persistStore(db);
  }
  const companyId = user.companyId || db.companySettings.companyId || 'default-company';
  const scoped = db.taskAssignments.filter((t) => (t.companyId || 'default-company') === companyId);
  if (isSuperAdminUser(user) || user.roleCategory === 'admin') {
    return scoped;
  }
  // Regular users, sales managers, and team leads ONLY see tasks explicitly assigned to them
  return scoped.filter(
    (t) =>
      t.assigneeUserId === user.id ||
      (Array.isArray(t.assigneeUserIds) && t.assigneeUserIds.includes(user.id))
  );
}

export function splitTaskAssignment(
  actor: StoredUser,
  sourceTaskId: string,
  input: {
    itemIds: string[];
    mode: 'new_task' | 'existing_task';
    targetTaskId?: string;
    newTaskTitle?: string;
    newCategory?: string;
    newPriority?: 'حرجة' | 'عالية' | 'متوسطة';
    assigneeUserIds?: string[];
    startDate?: string | null;
    dueDate?: string | null;
    notificationNote?: string;
    keepInSource?: boolean;
  }
): { sourceTask: TaskAssignmentRecord; targetTask: TaskAssignmentRecord; movedCount: number } {
  const db = getStore();
  const sourceIdx = db.taskAssignments.findIndex((t) => t.id === sourceTaskId);
  if (sourceIdx < 0) {
    throw new Error('المهمة المصدر غير موجودة.');
  }
  const sourceTask = db.taskAssignments[sourceIdx];
  const isOwnerOrAdmin =
    isSuperAdminUser(actor) ||
    actor.roleCategory === 'admin' ||
    sourceTask.assigneeUserId === actor.id ||
    (Array.isArray(sourceTask.assigneeUserIds) && sourceTask.assigneeUserIds.includes(actor.id));
  if (!isOwnerOrAdmin) {
    throw new Error('غير مصرح بتقسيم هذه المهمة.');
  }

  const checklist = Array.isArray(sourceTask.checklistItems) ? sourceTask.checklistItems : [];
  const selectedIdSet = new Set(Array.isArray(input.itemIds) ? input.itemIds : []);
  const itemsToMove = checklist.filter((c) => selectedIdSet.has(c.id));
  if (itemsToMove.length === 0) {
    throw new Error('يرجى تحديد بند واحد على الأقل لنقله أو تقسيمه.');
  }

  const now = new Date().toISOString();
  const companyId = sourceTask.companyId || actor.companyId || 'default-company';
  let targetTask: TaskAssignmentRecord;

  if (input.mode === 'existing_task') {
    if (!input.targetTaskId || input.targetTaskId === sourceTask.id) {
      throw new Error('يرجى اختيار مهمة هدف صالحة لنقل البنود إليها.');
    }
    const targetIdx = db.taskAssignments.findIndex((t) => t.id === input.targetTaskId);
    if (targetIdx < 0) {
      throw new Error('المهمة الهدف غير موجودة.');
    }
    targetTask = db.taskAssignments[targetIdx];
    const existingTargetChecklist = Array.isArray(targetTask.checklistItems) ? targetTask.checklistItems : [];
    const existingIds = new Set(existingTargetChecklist.map((c) => c.id));
    const appended = itemsToMove.map((item) =>
      existingIds.has(item.id)
        ? { ...item, id: `${item.id}-mv-${crypto.randomUUID().slice(0, 4)}` }
        : { ...item }
    );
    targetTask.checklistItems = [...existingTargetChecklist, ...appended];
    targetTask.updatedAt = now;
  } else {
    const requestedIds = Array.isArray(input.assigneeUserIds) && input.assigneeUserIds.length > 0
      ? input.assigneeUserIds
      : sourceTask.assigneeUserIds?.length
        ? sourceTask.assigneeUserIds
        : [sourceTask.assigneeUserId];
    const recipients = requestedIds
      .map((uid) => db.users.find((u) => u.id === uid))
      .filter((u): u is StoredUser => Boolean(u));
    const resolvedIds = recipients.length > 0 ? recipients.map((r) => r.id) : [actor.id];
    const resolvedName =
      recipients.length > 0 ? recipients.map((r) => r.displayLabel).join(' + ') : actor.displayLabel;

    targetTask = {
      id: `tsk-phase-${crypto.randomUUID().slice(0, 8)}`,
      companyId,
      sourceArchiveId: sourceTask.sourceArchiveId || null,
      sourceQuestionId: sourceTask.sourceQuestionId || null,
      redefinedFromTaskId: sourceTask.id,
      assignedToSuperadmin: resolvedIds.every((id) => {
        const u = db.users.find((usr) => usr.id === id);
        return isSuperAdminUser(u);
      }),
      assigneeUserIds: resolvedIds,
      assigneeUserId: resolvedIds[0],
      assigneeName: resolvedName,
      assignedBy: actor.displayLabel,
      taskTitle: String(input.newTaskTitle || `${sourceTask.taskTitle} — مرحلة مقسمة`).trim().slice(0, 320),
      category: String(input.newCategory || sourceTask.category || 'متابعة تنفيذية').trim().slice(0, 120),
      priority: input.newPriority || sourceTask.priority || 'عالية',
      status: 'لم يبدأ',
      notificationNote:
        String(input.notificationNote || '').trim() ||
        `مرحلة مقسمة من (${sourceTask.taskTitle}) وتضم ${itemsToMove.length} بنداً.`,
      checklistItems: itemsToMove.map((it) => ({ ...it })),
      startDate: input.startDate || null,
      dueDate: input.dueDate || sourceTask.dueDate || null,
      createdAt: now,
      updatedAt: now,
    };
    db.taskAssignments.unshift(targetTask);
  }

  if (!input.keepInSource) {
    sourceTask.checklistItems = checklist.filter((c) => !selectedIdSet.has(c.id));
    sourceTask.updatedAt = now;
  }

  appendAudit(
    db,
    'task_assignments',
    sourceTask.id,
    'UPDATE',
    null,
    { splitMovedCount: itemsToMove.length, targetTaskId: targetTask.id, mode: input.mode },
    actor.displayLabel
  );
  persistStore(db);
  emitRealtimeEvent('update', 'task_assignments', companyId);

  return { sourceTask, targetTask, movedCount: itemsToMove.length };
}

export function executeArchiveAction(
  actor: StoredUser,
  archiveItemId: string,
  input: {
    actionType: ArchiveActionType;
    decisionNote?: string;
    taskTitle?: string;
    taskCategory?: string;
    priority?: 'حرجة' | 'عالية' | 'متوسطة';
    assigneeUserIds?: string[];
    newStatus?: UnifiedTaskStatus;
    targetTaskId?: string;
    companySection?: CompanyApprovedRecord['section'];
    duplicateIds?: string[];
    questionId?: string;
  }
): {
  archiveItem: HistoricalArchiveItem;
  createdTasks: TaskAssignmentRecord[];
  approvedRecord?: CompanyApprovedRecord;
  decisionLog: ArchiveDecisionLogItem;
} {
  if (!isSuperAdminUser(actor)) {
    throw new Error('فقط المشرف العام يمكنه تنفيذ إجراءات الأرشيف المركزي.');
  }
  const db = getStore();
  const idx = db.historicalArchiveItems.findIndex((i) => i.id === archiveItemId);
  if (idx < 0) {
    throw new Error('البند الأرشيفي غير موجود.');
  }

  const item = db.historicalArchiveItems[idx];
  const beforeSnapshot = { ...item };
  const now = new Date().toISOString();
  const companyId = actor.companyId || db.companySettings.companyId || 'default-company';
  const note = String(input.decisionNote || '').trim();
  const createdTasks: TaskAssignmentRecord[] = [];
  let approvedRecord: CompanyApprovedRecord | undefined;
  const targetAssigneeIds: string[] = Array.isArray(input.assigneeUserIds) ? input.assigneeUserIds : [];

  const createTaskForAssignees = (opts: {
    userIds: string[];
    superadminPersonal?: boolean;
    redefinedFrom?: string | null;
    reactivated?: boolean;
    status?: UnifiedTaskStatus;
  }) => {
    const title = String(input.taskTitle || item.title).trim();
    const category = String(input.taskCategory || item.category).trim();
    const priority = input.priority || 'عالية';

    if (opts.superadminPersonal) {
      const t: TaskAssignmentRecord = {
        id: `tsk-${crypto.randomUUID().slice(0, 8)}`,
        companyId,
        sourceArchiveId: item.id,
        sourceQuestionId: input.questionId || null,
        redefinedFromTaskId: opts.redefinedFrom || null,
        assignedToSuperadmin: true,
        assigneeUserIds: [actor.id],
        assigneeUserId: actor.id,
        assigneeName: `${actor.displayLabel} (مهمة شخصية للمشرف العام)`,
        assignedBy: actor.displayLabel,
        taskTitle: title,
        category,
        priority,
        status: opts.status || 'لم يبدأ',
        notificationNote: note || `منبثقة عن الأرشيف (${item.id})`,
        reactivatedCount: opts.reactivated ? 1 : 0,
        reactivatedAt: opts.reactivated ? now : null,
        createdAt: now,
        updatedAt: now,
      };
      db.taskAssignments.unshift(t);
      createdTasks.push(t);
      item.linkedTaskIds = Array.from(new Set([...item.linkedTaskIds, t.id]));
      return;
    }

    const recipients = opts.userIds
      .map((uid) => db.users.find((u) => u.id === uid))
      .filter((u): u is StoredUser => Boolean(u));

    if (recipients.length === 0) {
      throw new Error('يرجى اختيار موظف واحد على الأقل لإسناد المهمة.');
    }

    if (recipients.length === 1) {
      const target = recipients[0];
      const t: TaskAssignmentRecord = {
        id: `tsk-${crypto.randomUUID().slice(0, 8)}`,
        companyId,
        sourceArchiveId: item.id,
        sourceQuestionId: input.questionId || null,
        redefinedFromTaskId: opts.redefinedFrom || null,
        assignedToSuperadmin: false,
        assigneeUserIds: [target.id],
        assigneeUserId: target.id,
        assigneeName: target.displayLabel,
        assignedBy: actor.displayLabel,
        taskTitle: title,
        category,
        priority,
        status: opts.status || 'لم يبدأ',
        notificationNote: note || `مهمة معتمدة من الأرشيف (${item.id})`,
        reactivatedCount: opts.reactivated ? 1 : 0,
        reactivatedAt: opts.reactivated ? now : null,
        createdAt: now,
        updatedAt: now,
      };
      db.taskAssignments.unshift(t);
      createdTasks.push(t);
      item.linkedTaskIds = Array.from(new Set([...item.linkedTaskIds, t.id]));
    } else {
      // Create a unified task entry carrying multi-assignee array AND readable display list
      const t: TaskAssignmentRecord = {
        id: `tsk-${crypto.randomUUID().slice(0, 8)}`,
        companyId,
        sourceArchiveId: item.id,
        sourceQuestionId: input.questionId || null,
        redefinedFromTaskId: opts.redefinedFrom || null,
        assignedToSuperadmin: false,
        assigneeUserIds: recipients.map((r) => r.id),
        assigneeUserId: recipients[0].id,
        assigneeName: recipients.map((r) => r.displayLabel).join(' + '),
        assignedBy: actor.displayLabel,
        taskTitle: title,
        category,
        priority,
        status: opts.status || 'لم يبدأ',
        notificationNote: note || `مهمة جماعية من الأرشيف (${item.id})`,
        reactivatedCount: opts.reactivated ? 1 : 0,
        reactivatedAt: opts.reactivated ? now : null,
        createdAt: now,
        updatedAt: now,
      };
      db.taskAssignments.unshift(t);
      createdTasks.push(t);
      item.linkedTaskIds = Array.from(new Set([...item.linkedTaskIds, t.id]));
    }
  };

  switch (input.actionType) {
    case 'approve_company_info':
    case 'move_to_company_definition': {
      const section = input.companySection || 'identity';
      approvedRecord = {
        id: `cmp-rec-${crypto.randomUUID().slice(0, 8)}`,
        companyId,
        section,
        title: String(input.taskTitle || item.title),
        valueSummary: note || item.description || item.title,
        structuredData: {
          sourceArchiveId: item.id,
          sourceName: item.sourceName,
          sourceReference: item.sourceReference,
          rawPayload: item.rawPayload,
        },
        sourceArchiveId: item.id,
        sourceQuestionId: input.questionId || null,
        approvedBy: actor.displayLabel,
        approvedAt: now,
        updatedAt: now,
      };
      db.companyApprovedRecords.unshift(approvedRecord);
      item.linkedCompanyRecordId = approvedRecord.id;
      item.reviewState = 'approved_company_info';
      db.companySettings.initialized = true;
      db.companySettings.updatedAt = now;
      break;
    }
    case 'convert_to_new_task': {
      if (targetAssigneeIds.length > 0) {
        createTaskForAssignees({ userIds: targetAssigneeIds });
      } else {
        createTaskForAssignees({ userIds: [actor.id], superadminPersonal: true });
      }
      item.reviewState = 'converted_to_task';
      break;
    }
    case 'redefine_old_task': {
      createTaskForAssignees({
        userIds: targetAssigneeIds.length > 0 ? targetAssigneeIds : [actor.id],
        superadminPersonal: targetAssigneeIds.length === 0,
        redefinedFrom: input.targetTaskId || item.sourceReference,
      });
      item.reviewState = 'redefined_task';
      break;
    }
    case 'assign_single_user': {
      createTaskForAssignees({ userIds: targetAssigneeIds.slice(0, 1) });
      item.reviewState = 'assigned';
      break;
    }
    case 'assign_multi_users': {
      createTaskForAssignees({ userIds: targetAssigneeIds });
      item.reviewState = 'assigned';
      break;
    }
    case 'assign_superadmin_personal': {
      createTaskForAssignees({ userIds: [actor.id], superadminPersonal: true });
      item.reviewState = 'assigned';
      break;
    }
    case 'cancel_task': {
      item.reviewState = 'cancelled';
      db.taskAssignments.forEach((t) => {
        if (t.id === input.targetTaskId || t.sourceArchiveId === item.id) {
          t.status = 'ملغي';
          t.cancellationReason = note || 'إلغاء بقرار المشرف العام';
          t.updatedAt = now;
        }
      });
      break;
    }
    case 'reactivate_task': {
      item.reviewState = 'reactivated';
      const existingLinked = db.taskAssignments.find(
        (t) => t.id === input.targetTaskId || t.sourceArchiveId === item.id
      );
      if (existingLinked) {
        existingLinked.status = 'لم يبدأ';
        existingLinked.reactivatedCount = (existingLinked.reactivatedCount || 0) + 1;
        existingLinked.reactivatedAt = now;
        existingLinked.updatedAt = now;
        if (targetAssigneeIds.length > 0) {
          const users = targetAssigneeIds
            .map((id) => db.users.find((u) => u.id === id))
            .filter((u): u is StoredUser => Boolean(u));
          if (users.length > 0) {
            existingLinked.assigneeUserIds = users.map((u) => u.id);
            existingLinked.assigneeUserId = users[0].id;
            existingLinked.assigneeName = users.map((u) => u.displayLabel).join(' + ');
            existingLinked.assignedToSuperadmin = users.every((u) => isSuperAdminUser(u));
          }
        }
        createdTasks.push(existingLinked);
      } else {
        createTaskForAssignees({
          userIds: targetAssigneeIds.length > 0 ? targetAssigneeIds : [actor.id],
          superadminPersonal: targetAssigneeIds.length === 0,
          reactivated: true,
        });
      }
      break;
    }
    case 'update_task_status': {
      const nextStatus: UnifiedTaskStatus = input.newStatus || 'جاري';
      db.taskAssignments.forEach((t) => {
        if (t.id === input.targetTaskId || t.sourceArchiveId === item.id) {
          t.status = nextStatus;
          t.updatedAt = now;
        }
      });
      item.reviewState = nextStatus === 'ملغي' ? 'cancelled' : 'assigned';
      break;
    }
    case 'merge_duplicates': {
      const dupIds = Array.isArray(input.duplicateIds)
        ? input.duplicateIds.filter((id) => id !== item.id)
        : [];
      const sourcesList = [...item.mergedSources];
      if (!sourcesList.some((s) => s.id === item.id)) {
        sourcesList.push({
          id: item.id,
          sourceName: item.sourceName,
          sourceReference: item.sourceReference,
        });
      }
      for (const did of dupIds) {
        const dItem = db.historicalArchiveItems.find((x) => x.id === did);
        if (dItem) {
          if (!sourcesList.some((s) => s.id === dItem.id)) {
            sourcesList.push({
              id: dItem.id,
              sourceName: dItem.sourceName,
              sourceReference: dItem.sourceReference,
            });
          }
          dItem.mergedIntoId = item.id;
          dItem.reviewState = 'merged';
          dItem.decidedBy = actor.displayLabel;
          dItem.decidedAt = now;
          dItem.updatedAt = now;
        }
      }
      item.mergedSources = sourcesList;
      item.reviewState = 'merged';
      break;
    }
    case 'defer_for_later': {
      item.reviewState = 'deferred';
      break;
    }
    case 'mark_unapproved': {
      item.reviewState = 'rejected_unapproved';
      break;
    }
    case 'record_superadmin_decision': {
      item.reviewState = item.reviewState === 'pending_review' ? 'approved_company_info' : item.reviewState;
      break;
    }
  }

  if (note) {
    item.decisionNote = note;
  }
  item.decidedBy = actor.displayLabel;
  item.decidedAt = now;
  item.updatedAt = now;

  const decisionLog: ArchiveDecisionLogItem = {
    id: `dl-${crypto.randomUUID().slice(0, 8)}`,
    companyId,
    archiveItemId: item.id,
    questionId: input.questionId || null,
    actionType: input.actionType,
    actorUserId: actor.id,
    actorName: actor.displayLabel,
    decisionNote: note,
    targetTaskIds: createdTasks.map((t) => t.id),
    targetAssigneeIds,
    beforeSnapshot,
    afterSnapshot: { ...item },
    createdAt: now,
  };
  db.archiveDecisionLogs.unshift(decisionLog);

  appendAudit(
    db,
    'historical_archive_items',
    item.id,
    'UPDATE',
    beforeSnapshot,
    item,
    actor.displayLabel
  );
  persistStore(db);
  emitRealtimeEvent('action', 'historical_archive_items', companyId);

  return { archiveItem: item, createdTasks, approvedRecord, decisionLog };
}

export function answerArchiveQuestion(
  actor: StoredUser,
  questionId: string,
  input: {
    selectedOptions: string[];
    answerText?: string;
    chosenAction?: ArchiveActionType;
    assigneeUserIds?: string[];
    taskTitle?: string;
    companySection?: CompanyApprovedRecord['section'];
  }
): {
  question: ArchiveQuestionItem;
  createdTasks: TaskAssignmentRecord[];
  approvedRecord?: CompanyApprovedRecord;
} {
  if (!isSuperAdminUser(actor)) {
    throw new Error('فقط المشرف العام يمكنه حسم أسئلة الأرشيف.');
  }
  const db = getStore();
  const q = db.archiveQuestions.find((item) => item.id === questionId);
  if (!q) {
    throw new Error('السؤال غير موجود.');
  }
  const now = new Date().toISOString();
  const companyId = actor.companyId || db.companySettings.companyId || 'default-company';
  q.selectedOptions = Array.isArray(input.selectedOptions) ? input.selectedOptions : [];
  q.answerText = String(input.answerText || q.selectedOptions.join(' | ')).trim();
  q.chosenAction = input.chosenAction || 'record_superadmin_decision';
  q.answered = true;
  q.answeredBy = actor.displayLabel;
  q.answeredAt = now;
  q.updatedAt = now;

  const createdTasks: TaskAssignmentRecord[] = [];
  let approvedRecord: CompanyApprovedRecord | undefined;

  const primaryArchiveId = q.relatedArchiveIds[0];
  if (primaryArchiveId && input.chosenAction) {
    const res = executeArchiveAction(actor, primaryArchiveId, {
      actionType: input.chosenAction,
      decisionNote: `قرار سؤال #${q.questionNumber}: ${q.answerText}`,
      taskTitle: input.taskTitle || `${q.questionText.slice(0, 140)} — ${q.answerText.slice(0, 80)}`,
      taskCategory: q.sectionTitle,
      assigneeUserIds: input.assigneeUserIds,
      companySection: input.companySection,
      questionId: q.id,
    });
    createdTasks.push(...res.createdTasks);
    approvedRecord = res.approvedRecord;
    q.resultingTaskIds = Array.from(new Set([...q.resultingTaskIds, ...createdTasks.map((t) => t.id)]));
    if (approvedRecord) {
      q.resultingCompanyRecordId = approvedRecord.id;
    }
  } else {
    const action = q.chosenAction || 'record_superadmin_decision';
    if (action === 'approve_company_info' || action === 'move_to_company_definition') {
      approvedRecord = {
        id: `cmp-rec-${crypto.randomUUID().slice(0, 8)}`,
        companyId,
        section: input.companySection || 'governance',
        title: String(input.taskTitle || q.questionText.slice(0, 180)),
        valueSummary: q.answerText || q.selectedOptions.join(' | '),
        structuredData: { sourceQuestionId: q.id, sectionTitle: q.sectionTitle },
        sourceArchiveId: null,
        sourceQuestionId: q.id,
        approvedBy: actor.displayLabel,
        approvedAt: now,
        updatedAt: now,
      };
      db.companyApprovedRecords.unshift(approvedRecord);
      q.resultingCompanyRecordId = approvedRecord.id;
      db.companySettings.initialized = true;
      db.companySettings.updatedAt = now;
    } else if (
      action === 'convert_to_new_task' ||
      action === 'redefine_old_task' ||
      action === 'assign_single_user' ||
      action === 'assign_multi_users' ||
      action === 'assign_superadmin_personal' ||
      action === 'reactivate_task'
    ) {
      const requestedIds = Array.isArray(input.assigneeUserIds) ? input.assigneeUserIds : [];
      const recipients = requestedIds
        .map((uid) => db.users.find((u) => u.id === uid))
        .filter((u): u is StoredUser => Boolean(u));
      const isPersonal = action === 'assign_superadmin_personal' || recipients.length === 0;
      const t: TaskAssignmentRecord = {
        id: `tsk-${crypto.randomUUID().slice(0, 8)}`,
        companyId,
        sourceArchiveId: null,
        sourceQuestionId: q.id,
        redefinedFromTaskId: null,
        assignedToSuperadmin: isPersonal,
        assigneeUserIds: isPersonal ? [actor.id] : recipients.map((u) => u.id),
        assigneeUserId: isPersonal ? actor.id : recipients[0].id,
        assigneeName: isPersonal ? `${actor.displayLabel} (مهمة شخصية للمشرف العام)` : recipients.map((u) => u.displayLabel).join(' + '),
        assignedBy: actor.displayLabel,
        taskTitle: String(input.taskTitle || `${q.questionText.slice(0, 140)} — ${q.answerText.slice(0, 80)}`),
        category: q.sectionTitle,
        priority: 'عالية',
        status: 'لم يبدأ',
        notificationNote: `منبثقة عن سؤال #${q.questionNumber}: ${q.answerText}`,
        reactivatedCount: action === 'reactivate_task' ? 1 : 0,
        reactivatedAt: action === 'reactivate_task' ? now : null,
        createdAt: now,
        updatedAt: now,
      };
      db.taskAssignments.unshift(t);
      createdTasks.push(t);
      q.resultingTaskIds = Array.from(new Set([...q.resultingTaskIds, t.id]));
    }

    db.archiveDecisionLogs.unshift({
      id: `dl-${crypto.randomUUID().slice(0, 8)}`,
      companyId,
      archiveItemId: primaryArchiveId || null,
      questionId: q.id,
      actionType: action,
      actorUserId: actor.id,
      actorName: actor.displayLabel,
      decisionNote: q.answerText,
      targetTaskIds: createdTasks.map((t) => t.id),
      targetAssigneeIds: input.assigneeUserIds || [],
      createdAt: now,
    });
  }

  persistStore(db);
  emitRealtimeEvent('answer', 'archive_question_bank', companyId);
  return { question: q, createdTasks, approvedRecord };
}

export function convertTaskToDeliverables(
  actor: StoredUser,
  input: {
    taskId: string;
    appId: string;
    stage: string;
    checklistItemIds?: string[];
    owner?: string;
    status?: string;
    progressPct?: number;
    removeFromTask?: boolean;
  }
): {
  createdDeliverables: Array<Record<string, any>>;
  removedTask: boolean;
  updatedTask: TaskAssignmentRecord | null;
} {
  if (!isSuperAdminUser(actor) && actor.roleCategory !== 'admin') {
    throw new Error('تحويل المهام إلى بنود مسار استلام متاح للمشرف العام أو الإدارة فقط.');
  }
  const db = getStore();
  const taskIdx = db.taskAssignments.findIndex((t) => t.id === input.taskId);
  if (taskIdx < 0) {
    throw new Error('المهمة المطلوبة غير موجودة.');
  }
  const task = db.taskAssignments[taskIdx];
  const companyId = task.companyId || actor.companyId || db.companySettings.companyId || 'default-company';
  const apps = Array.isArray(db.tables.apps) ? db.tables.apps : [];
  const targetAppId = String(input.appId || '').trim() || 'app-4b-unified';
  if (apps.length > 0 && !apps.some((a) => String(a.id) === targetAppId)) {
    throw new Error('التطبيق الهدف غير موجود.');
  }
  const targetStage = String(input.stage || '').trim() || 'التطوير';
  if (!Array.isArray(db.tables.deliverables)) db.tables.deliverables = [];

  const checklist = Array.isArray(task.checklistItems) ? task.checklistItems : [];
  const requestedIds = Array.isArray(input.checklistItemIds) ? input.checklistItemIds.filter(Boolean) : [];
  const selectedIdSet = new Set(requestedIds);
  const matchedChecklist =
    checklist.length > 0 && selectedIdSet.size > 0
      ? checklist.filter((c) => selectedIdSet.has(c.id))
      : checklist.length > 0 && requestedIds.length === 0
        ? checklist
        : [];

  const clampPct = (val: unknown, fallback: number): number => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(100, Math.round(n)));
  };

  const now = new Date().toISOString();
  const owner = String(input.owner || task.assigneeName || actor.displayLabel).trim().slice(0, 140);
  const createdDeliverables: Array<Record<string, any>> = [];
  const removeFromTask = input.removeFromTask !== false;

  if (matchedChecklist.length > 0) {
    for (const chk of matchedChecklist) {
      const basePct = chk.done
        ? 100
        : typeof input.progressPct === 'number'
          ? clampPct(input.progressPct, 0)
          : task.status === 'مكتمل'
            ? 100
            : task.status === 'جاري'
              ? 40
              : 0;
      const derivedStatus =
        input.status && ['لم يبدأ', 'جاري', 'تم الاستلام'].includes(input.status)
          ? input.status
          : basePct >= 100
            ? 'تم الاستلام'
            : basePct > 0
              ? 'جاري'
              : 'لم يبدأ';
      const finalPct = derivedStatus === 'تم الاستلام' ? 100 : derivedStatus === 'لم يبدأ' && basePct === 100 ? 0 : basePct;
      const record: Record<string, any> = {
        id: `dlv-conv-${crypto.randomUUID().slice(0, 8)}`,
        app_id: targetAppId,
        stage: targetStage,
        item: String(chk.text || task.taskTitle).trim().slice(0, 320),
        owner,
        status: derivedStatus,
        progress_pct: finalPct,
        acceptance: finalPct >= 100 ? 'اجتاز' : 'لم يُختبر',
        end_date: task.dueDate || '',
        notes: `محوّل من مهمة (${task.taskTitle}) بواسطة ${actor.displayLabel}`,
        company_id: companyId,
        created_at: now,
        updated_at: now,
      };
      db.tables.deliverables.push(record);
      createdDeliverables.push(record);
    }
  } else {
    const basePct =
      typeof input.progressPct === 'number'
        ? clampPct(input.progressPct, 0)
        : task.status === 'مكتمل'
          ? 100
          : typeof task.progressPct === 'number' && task.progressPct > 0
            ? clampPct(task.progressPct, 25)
            : task.status === 'جاري'
              ? 25
              : 0;
    const derivedStatus =
      input.status && ['لم يبدأ', 'جاري', 'تم الاستلام'].includes(input.status)
        ? input.status
        : basePct >= 100
          ? 'تم الاستلام'
          : basePct > 0
            ? 'جاري'
            : 'لم يبدأ';
    const finalPct = derivedStatus === 'تم الاستلام' ? 100 : derivedStatus === 'لم يبدأ' && basePct === 100 ? 0 : basePct;
    const record: Record<string, any> = {
      id: `dlv-conv-${crypto.randomUUID().slice(0, 8)}`,
      app_id: targetAppId,
      stage: targetStage,
      item: String(task.taskTitle || 'بند استلام').trim().slice(0, 320),
      owner,
      status: derivedStatus,
      progress_pct: finalPct,
      acceptance: finalPct >= 100 ? 'اجتاز' : 'لم يُختبر',
      end_date: task.dueDate || '',
      notes: task.notificationNote
        ? `محوّل من مهمة: ${task.notificationNote}`
        : `محوّل من مهمة (${task.id}) بواسطة ${actor.displayLabel}`,
      company_id: companyId,
      created_at: now,
      updated_at: now,
    };
    db.tables.deliverables.push(record);
    createdDeliverables.push(record);
  }

  let removedTask = false;
  let updatedTask: TaskAssignmentRecord | null = task;

  if (removeFromTask) {
    if (matchedChecklist.length > 0 && checklist.length > matchedChecklist.length) {
      const movedIds = new Set(matchedChecklist.map((c) => c.id));
      task.checklistItems = checklist.filter((c) => !movedIds.has(c.id));
      task.updatedAt = now;
      updatedTask = task;
    } else {
      db.taskAssignments.splice(taskIdx, 1);
      removedTask = true;
      updatedTask = null;
    }
  }

  appendAudit(
    db,
    'deliverables',
    createdDeliverables.map((d) => d.id).join(','),
    'INSERT',
    null,
    {
      convertedFromTaskId: task.id,
      appId: targetAppId,
      stage: targetStage,
      count: createdDeliverables.length,
      removedTask,
    },
    actor.displayLabel
  );
  persistStore(db);
  emitRealtimeEvent('update', 'deliverables', companyId);
  emitRealtimeEvent('update', 'task_assignments', companyId);

  return { createdDeliverables, removedTask, updatedTask };
}

export function convertDeliverableToTask(
  actor: StoredUser,
  deliverableId: string,
  input: {
    taskTitle?: string;
    category?: string;
    priority?: 'حرجة' | 'عالية' | 'متوسطة';
    assigneeUserIds?: string[];
    dueDate?: string | null;
    notificationNote?: string;
    removeDeliverable?: boolean;
  }
): {
  task: TaskAssignmentRecord;
  removedDeliverableId: string | null;
} {
  if (!isSuperAdminUser(actor) && actor.roleCategory !== 'admin') {
    throw new Error('تحويل بند الاستلام إلى مهمة متاح للمشرف العام أو الإدارة فقط.');
  }
  const db = getStore();
  if (!Array.isArray(db.tables.deliverables)) db.tables.deliverables = [];
  const dlvIdx = db.tables.deliverables.findIndex((d) => String(d.id) === String(deliverableId));
  if (dlvIdx < 0) {
    throw new Error('بند الاستلام المطلوب غير موجود.');
  }
  const dlv = db.tables.deliverables[dlvIdx];
  const companyId = String(dlv.company_id || actor.companyId || db.companySettings.companyId || 'default-company');

  const requestedIds = Array.isArray(input.assigneeUserIds) ? input.assigneeUserIds.filter(Boolean) : [];
  const validUsers = requestedIds
    .map((uid) => db.users.find((u) => u.id === uid && u.active))
    .filter((u): u is StoredUser => Boolean(u));
  const resolvedIds = validUsers.length > 0 ? validUsers.map((u) => u.id) : [actor.id];
  const resolvedName =
    validUsers.length > 0 ? validUsers.map((u) => u.displayLabel).join(' + ') : actor.displayLabel;

  const rawPct = Number(dlv.progress_pct);
  const progressPct = Number.isFinite(rawPct)
    ? Math.max(0, Math.min(100, Math.round(rawPct)))
    : dlv.status === 'تم الاستلام'
      ? 100
      : dlv.status === 'جاري'
        ? 50
        : 0;
  const status: UnifiedTaskStatus =
    progressPct >= 100 || dlv.status === 'تم الاستلام'
      ? 'مكتمل'
      : progressPct > 0 || dlv.status === 'جاري'
        ? 'جاري'
        : 'لم يبدأ';

  const now = new Date().toISOString();
  const appLabel =
    dlv.app_id === 'app-4b-unified'
      ? '4B'
      : dlv.app_id === 'app-daro'
        ? 'دارو DARO'
        : dlv.app_id === 'app-wikala'
          ? 'وكالة WIKALA'
          : String(dlv.app_id || 'تطبيق');

  const task: TaskAssignmentRecord = {
    id: `tsk-dlv-${crypto.randomUUID().slice(0, 8)}`,
    companyId,
    sourceArchiveId: null,
    sourceQuestionId: null,
    redefinedFromTaskId: null,
    assignedToSuperadmin: resolvedIds.every((id) => {
      const u = db.users.find((usr) => usr.id === id);
      return isSuperAdminUser(u);
    }),
    assigneeUserIds: resolvedIds,
    assigneeUserId: resolvedIds[0],
    assigneeName: resolvedName,
    assignedBy: actor.displayLabel,
    taskTitle: String(input.taskTitle || dlv.item || 'مهمة محولة من مسار الاستلام').trim().slice(0, 320),
    category: String(input.category || `${appLabel} — ${dlv.stage || 'متابعة التطبيقات'}`).trim().slice(0, 120),
    priority: input.priority === 'حرجة' || input.priority === 'متوسطة' ? input.priority : 'عالية',
    status,
    progressPct,
    notificationNote:
      String(input.notificationNote || '').trim() ||
      `محوّلة من مسار استلام (${appLabel} / ${dlv.stage || '-'}) — ${dlv.notes || ''}`.trim(),
    dueDate: input.dueDate !== undefined ? input.dueDate : dlv.end_date || null,
    createdAt: now,
    updatedAt: now,
  };

  db.taskAssignments.unshift(task);
  const removeDeliverable = input.removeDeliverable !== false;
  let removedDeliverableId: string | null = null;
  if (removeDeliverable) {
    db.tables.deliverables.splice(dlvIdx, 1);
    removedDeliverableId = String(dlv.id);
  }

  appendAudit(
    db,
    'task_assignments',
    task.id,
    'INSERT',
    null,
    { convertedFromDeliverableId: dlv.id, removedDeliverableId },
    actor.displayLabel
  );
  persistStore(db);
  emitRealtimeEvent('update', 'deliverables', companyId);
  emitRealtimeEvent('update', 'task_assignments', companyId);

  return { task, removedDeliverableId };
}

function appendAudit(
  db: CrmRuntimeDatabase,
  tableName: string,
  recordId: string,
  action: 'INSERT' | 'UPDATE' | 'DELETE',
  oldValues: Record<string, any> | null,
  newValues: Record<string, any> | null,
  changedBy: string
) {
  db.auditLogs.unshift({
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    table_name: tableName,
    record_id: recordId,
    action,
    old_values: oldValues,
    new_values: newValues,
    changed_by: changedBy,
    changed_at: new Date().toISOString(),
  });
  if (db.auditLogs.length > 2000) {
    db.auditLogs.length = 2000;
  }
}

export function saveStore() {
  const db = getStore();
  persistStore(db);
}

export function exportFullRuntimeBackup(): Record<string, any> {
  const db = getStore();
  // Exclude live session tokens and password hashes from portable JSON export; keep safe user structure
  return {
    exportedAt: new Date().toISOString(),
    schemaVersion: db.schemaVersion,
    companySettings: db.companySettings,
    users: db.users.map(({ passwordHash: _h, passwordSalt: _s, ...u }) => u),
    taskAssignments: db.taskAssignments,
    companyApprovedRecords: db.companyApprovedRecords,
    historicalArchiveItems: db.historicalArchiveItems,
    archiveQuestions: db.archiveQuestions,
    archiveDecisionLogs: db.archiveDecisionLogs,
    userWorkspaceResets: db.userWorkspaceResets,
    auditLogs: db.auditLogs,
    tables: db.tables,
  };
}

export function restoreFromRuntimeBackup(
  actor: StoredUser,
  snapshot: Record<string, any>
): { restoredArchiveCount: number; restoredTasksCount: number; restoredQuestionsCount: number } {
  if (!isSuperAdminUser(actor)) {
    throw new Error('فقط المشرف العام يملك صلاحية الاستعادة من النسخة الاحتياطية.');
  }
  const db = getStore();
  if (snapshot.companySettings && typeof snapshot.companySettings === 'object') {
    db.companySettings = { ...db.companySettings, ...snapshot.companySettings };
  }
  if (Array.isArray(snapshot.taskAssignments)) {
    db.taskAssignments = snapshot.taskAssignments;
  }
  if (Array.isArray(snapshot.companyApprovedRecords)) {
    db.companyApprovedRecords = snapshot.companyApprovedRecords;
  }
  if (Array.isArray(snapshot.historicalArchiveItems)) {
    db.historicalArchiveItems = snapshot.historicalArchiveItems;
  }
  if (Array.isArray(snapshot.archiveQuestions)) {
    db.archiveQuestions = snapshot.archiveQuestions;
  }
  if (Array.isArray(snapshot.archiveDecisionLogs)) {
    db.archiveDecisionLogs = snapshot.archiveDecisionLogs;
  }
  if (snapshot.tables && typeof snapshot.tables === 'object') {
    db.tables = { ...db.tables, ...snapshot.tables };
  }
  appendAudit(db, 'system_backup', 'restore', 'UPDATE', null, { restoredAt: new Date().toISOString() }, actor.displayLabel);
  persistStore(db);
  emitRealtimeEvent('restore', 'all', db.companySettings.companyId);
  return {
    restoredArchiveCount: db.historicalArchiveItems.length,
    restoredTasksCount: db.taskAssignments.length,
    restoredQuestionsCount: db.archiveQuestions.length,
  };
}

export function exportQuestionBankAnswers(actor: StoredUser): Record<string, any> {
  if (!isSuperAdminUser(actor)) {
    throw new Error('فقط المشرف العام يملك صلاحية تصدير إجابات بنك الأسئلة.');
  }
  const db = getStore();
  const answeredQuestions = db.archiveQuestions.filter((q) => q.answered);
  return {
    exportType: 'NOUB_QUESTION_BANK_ANSWERS_V1',
    exportedAt: new Date().toISOString(),
    exportedBy: actor.displayLabel,
    summary: {
      totalQuestions: db.archiveQuestions.length,
      answeredCount: answeredQuestions.length,
      pendingCount: db.archiveQuestions.length - answeredQuestions.length,
      approvedCompanyRecordsCount: db.companyApprovedRecords.length,
      createdTasksCount: db.taskAssignments.length,
      decisionLogsCount: db.archiveDecisionLogs.length,
    },
    companySettings: db.companySettings,
    questions: db.archiveQuestions,
    approvedCompanyRecords: db.companyApprovedRecords,
    taskAssignments: db.taskAssignments,
    archiveDecisionLogs: db.archiveDecisionLogs,
  };
}

export function importQuestionBankAnswers(
  actor: StoredUser,
  payload: Record<string, any>
): { importedAnswers: number; approvedRecordsCount: number; tasksCount: number } {
  if (!isSuperAdminUser(actor)) {
    throw new Error('فقط المشرف العام يملك صلاحية استيراد إجابات بنك الأسئلة.');
  }
  const db = getStore();
  const incomingQuestions = Array.isArray(payload.questions) ? payload.questions : [];
  if (incomingQuestions.length === 0) {
    throw new Error('الملف لا يحتوي على قائمة أسئلة صالحة.');
  }

  const incomingById = new Map<string, any>();
  for (const iq of incomingQuestions) {
    if (iq && typeof iq.id === 'string') {
      incomingById.set(iq.id, iq);
    }
  }

  let importedAnswers = 0;
  for (const q of db.archiveQuestions) {
    const match = incomingById.get(q.id);
    if (!match) continue;
    if (match.answered || (Array.isArray(match.selectedOptions) && match.selectedOptions.length > 0) || match.answerText) {
      q.selectedOptions = Array.isArray(match.selectedOptions) ? match.selectedOptions : [];
      q.answerText = typeof match.answerText === 'string' ? match.answerText : '';
      q.chosenAction = match.chosenAction || q.chosenAction || null;
      q.answered = Boolean(match.answered);
      q.answeredBy = typeof match.answeredBy === 'string' ? match.answeredBy : actor.displayLabel;
      q.answeredAt = match.answeredAt || new Date().toISOString();
      q.resultingTaskIds = Array.isArray(match.resultingTaskIds) ? match.resultingTaskIds : q.resultingTaskIds;
      q.resultingCompanyRecordId = match.resultingCompanyRecordId || q.resultingCompanyRecordId || null;
      q.updatedAt = new Date().toISOString();
      if (q.answered) importedAnswers += 1;
    }
  }

  if (payload.companySettings && typeof payload.companySettings === 'object') {
    db.companySettings = { ...db.companySettings, ...payload.companySettings };
  }

  if (Array.isArray(payload.approvedCompanyRecords)) {
    const existingIds = new Set(db.companyApprovedRecords.map((r) => r.id));
    for (const rec of payload.approvedCompanyRecords) {
      if (rec && typeof rec.id === 'string' && !existingIds.has(rec.id)) {
        db.companyApprovedRecords.push(rec);
        existingIds.add(rec.id);
      }
    }
  }

  if (Array.isArray(payload.taskAssignments)) {
    const existingTaskIds = new Set(db.taskAssignments.map((t) => t.id));
    for (const t of payload.taskAssignments) {
      if (t && typeof t.id === 'string' && !existingTaskIds.has(t.id)) {
        db.taskAssignments.push(t);
        existingTaskIds.add(t.id);
      }
    }
  }

  if (Array.isArray(payload.archiveDecisionLogs)) {
    const existingLogIds = new Set(db.archiveDecisionLogs.map((l) => l.id));
    for (const l of payload.archiveDecisionLogs) {
      if (l && typeof l.id === 'string' && !existingLogIds.has(l.id)) {
        db.archiveDecisionLogs.push(l);
        existingLogIds.add(l.id);
      }
    }
  }

  appendAudit(
    db,
    'archive_question_bank',
    'import',
    'UPDATE',
    null,
    { importedAnswers },
    actor.displayLabel
  );
  persistStore(db);
  emitRealtimeEvent('import_answers', 'archive_question_bank', db.companySettings.companyId);

  return {
    importedAnswers,
    approvedRecordsCount: db.companyApprovedRecords.length,
    tasksCount: db.taskAssignments.length,
  };
}

function sqlStr(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  const cleaned = String(val).replace(/\0/g, '').replace(/'/g, "''");
  return `'${cleaned}'`;
}

function sqlJson(val: unknown): string {
  const raw = JSON.stringify(val ?? null).replace(/\0/g, '').replace(/'/g, "''");
  return `'${raw}'::jsonb`;
}

function sqlBool(val: unknown): string {
  return val ? 'TRUE' : 'FALSE';
}

function sqlTs(val: unknown): string {
  if (!val || typeof val !== 'string' || !val.trim()) return 'NULL';
  return `${sqlStr(val)}::timestamptz`;
}

export const HARDWARE_INVOICE_IDS = new Set<string>([
  'inv-digital-dreams-4310',
  'inv-qts-1169',
  'inv-qts-1172',
  'inv-qts-1219',
  'inv-qts-1226',
  'inv-qts-1227',
  'inv-redline-15947',
  'inv-redline-126',
  'inv-redline-134',
  'inv-redline-140',
  'inv-techno-1660',
  'inv-techno-5355',
  'inv-raneen-40',
  'inv-tiba-0076',
  'inv-menshawy-1096',
  'inv-vodafone-748994',
  'inv-friends-cctv',
]);

export const SERVICE_CLOUD_INVOICE_IDS = new Set<string>([
  'inv-we-e2359364',
  'inv-broadnet-2026-668',
  'inv-ec-host1',
  'inv-ec-domain',
]);

export const ANNUAL_CONTRACT_INVOICE_IDS = new Set<string>([
  'inv-we-l3vpn',
  'inv-we-cloud-waf',
]);

export function resolveInvoiceCategory(inv: Record<string, any>): 'hardware_equipment' | 'service_cloud' | 'annual_contract_po' | 'other' {
  const id = String(inv?.id || '');
  if (HARDWARE_INVOICE_IDS.has(id)) return 'hardware_equipment';
  if (SERVICE_CLOUD_INVOICE_IDS.has(id)) return 'service_cloud';
  if (ANNUAL_CONTRACT_INVOICE_IDS.has(id)) return 'annual_contract_po';
  if (inv?.invoiceCategory) return inv.invoiceCategory;
  const txt = `${inv?.title || ''} ${inv?.notes || ''} ${inv?.invoice_no || ''}`.toLowerCase();
  if (/(سنوي|contract|أمر توريد|l3vpn|waf|po-we)/.test(txt)) return 'annual_contract_po';
  if (/(سيرفر|كابين|باتش|سويتش|شاش|لابتوب|كمبيوتر|ماك|كاميرا|سنترال|طابع|مكتبي|سبوت|تجهيز|خشب|ستائر|كهربا|نجار|ألوميتال|راوتر|cctv|dell|hp|cisco|mikrotik|grandstream|hikvision|rack|laptop|workstation)/.test(txt)) {
    return 'hardware_equipment';
  }
  if (/(استضاف|دومين|نطاق|إنترنت|فايبر|اتصالات|سحاب|cloud|domain|host|broadnet|we )/.test(txt)) {
    return 'service_cloud';
  }
  return 'other';
}

export function applyPhase1Memo2OwnerApprovalNormalization(db: CrmRuntimeDatabase): void {
  db.tables = db.tables || {};
  const resetApprovalFields = (row: Record<string, any>) => ({
    ...row,
    ownerApprovalStatus: 'pending_owner_approval',
    ownerApprovedBy: null,
    ownerApprovedAt: null,
    ownerApprovalNote: null,
  });

  if (Array.isArray(db.tables.invoices)) {
    db.tables.invoices = db.tables.invoices.map((inv) => ({
      ...resetApprovalFields(inv),
      invoiceCategory: resolveInvoiceCategory(inv),
    }));
  }
  if (Array.isArray(db.tables.ledger_entries)) {
    db.tables.ledger_entries = db.tables.ledger_entries.map((entry) => resetApprovalFields(entry));
  }
  if (Array.isArray(db.tables.payments)) {
    db.tables.payments = db.tables.payments.map((pay) => resetApprovalFields(pay));
  }

  db.phase1Memo2OwnerApprovalVersion = 1;
}

export function applyPhase2DataCleanup(db: CrmRuntimeDatabase): void {
  db.tables = db.tables || {};

  // 1. Clean non-4B references inside active 4B providers while keeping real provider entries intact
  if (Array.isArray(db.tables.providers)) {
    db.tables.providers = db.tables.providers.map((p) => {
      if (p.id === 'prov-broadnet') {
        return {
          ...p,
          category: 'رسائل OTP وبث محلي لتطبيق 4B والشركة',
          cost: '10k OTP + 10k Bulk = 5,399.04 ج.م (InstaPay #901178292895) · Senders: 4B / EPL / BROADNET',
        };
      }
      if (p.id === 'prov-github-mashweer') {
        return {
          ...p,
          status: 'نشط — مستودعات تطبيق 4B الموحد',
        };
      }
      if (p.id === 'prov-figma-design') {
        return {
          ...p,
          status: '95% مكتمل لتطبيق 4B الموحد',
        };
      }
      return p;
    });
  }

  // 2. Clean non-4B mentions inside active decision dec-029
  if (Array.isArray(db.tables.decisions_log)) {
    db.tables.decisions_log = db.tables.decisions_log.map((dec) => {
      if (dec.id === 'dec-029') {
        const cleanText = 'تجديد mashawer.com.eg لسنتين وتثبيت نطاقات منظومة 4B والشركة في النظام';
        return {
          ...dec,
          suggested_option: cleanText,
          selected_option: cleanText,
          selected_options: [cleanText],
          options: [
            cleanText,
            'تكليف الإدارة المالية والشؤون القانونية بحسم التجديد والتوثيق',
          ],
        };
      }
      return dec;
    });
  }

  // 3. Deduplicate & clarify identical generic titles in future_projects
  if (Array.isArray(db.tables.future_projects)) {
    const seenFp = new Set<string>();
    const cleanedFp: Array<Record<string, any>> = [];
    for (const item of db.tables.future_projects) {
      let next = { ...item };
      if (next.id === 'fp-task_checklist-TASK-M8-chk-q26-013-scope') {
        next.title = 'تثبيت البريد الرسمي للمطورين لمنصات التوسع المستقبلية (WIKALA وDARO)';
      } else if (next.id === 'fp-task_checklist-TASK-M8-chk-ver-17-scope') {
        next.title = 'خطة التدشين التسويقي المؤجلة لمنصتي WIKALA وDARO';
      }
      const dedupeKey = `${String(next.title || '').trim().toLowerCase()}||${String(next.details || '').trim().toLowerCase()}`;
      if (seenFp.has(dedupeKey)) continue;
      seenFp.add(dedupeKey);
      cleanedFp.push(next);
    }
    db.tables.future_projects = cleanedFp;
  }

  // 4. Normalize merged views (dash-charts -> dash, wanted_domains -> domains) on existing user permissions
  for (const u of db.users || []) {
    if (Array.isArray(u.allowedViews)) {
      const next = new Set<string>();
      for (const v of u.allowedViews as string[]) {
        if (v === 'dash-charts') next.add('dash');
        else if (v === 'wanted_domains') next.add('domains');
        else next.add(v);
      }
      u.allowedViews = Array.from(next) as ViewId[];
    }
    if (Array.isArray(u.exportableViews)) {
      const nextExp = new Set<string>();
      for (const v of u.exportableViews as string[]) {
        if (v === 'dash-charts') nextExp.add('dash');
        else if (v === 'wanted_domains') nextExp.add('domains');
        else nextExp.add(v);
      }
      u.exportableViews = Array.from(nextExp) as ViewId[];
    }
  }

  db.phase2DataCleanupVersion = 1;
}

function cleanPhase3Text(input: string): string {
  const token = '__KEEP_ASHRAF_ZAKI__';
  let out = input.replace(/أشرف زكي/g, token);

  // Clean Sameh engineering prefixes and surname
  out = out.replace(/للمندس سامح|للمهندس سامح/g, 'لسامح');
  out = out.replace(/المهندس سامح ياسين|مهندس سامح ياسين|م\/\s*سامح ياسين|م\.\s*سامح ياسين/g, 'سامح');
  out = out.replace(/المهندس سامح|مهندس سامح|م\/\s*سامح|م\.\s*سامح/g, 'سامح');
  out = out.replace(/سامح ياسين/g, 'سامح');

  // Remove internal finance Ashraf (preserving Ashraf Zaki)
  out = out.replace(/هاني\s*وأشرف\s*و/g, 'هاني و');
  out = out.replace(/وهاني\s*وأشرف/g, 'وهاني');
  out = out.replace(/هاني\s*وأشرف/g, 'هاني');
  out = out.replace(/أشرف\s*وهاني/g, 'هاني');
  out = out.replace(/وأشرف\s*/g, '');
  out = out.replace(/،\s*أشرف(?![\u0600-\u06FF])/g, '');
  out = out.replace(/أشرف،\s*/g, '');
  out = out.replace(/من أشرف/g, 'من الإدارة المالية');
  out = out.replace(/سقف أشرف،?\s*/g, 'سقف ');
  out = out.replace(/^أشرف$/g, 'هاني');

  // Remove former CS Bassam
  out = out.replace(/بسام\s*و/g, 'خدمة العملاء و');
  out = out.replace(/وبسام/g, 'وخدمة العملاء');
  out = out.replace(/،\s*بسام/g, '، خدمة العملاء');
  out = out.replace(/بسام،\s*/g, 'خدمة العملاء، ');
  out = out.replace(/^بسام$/g, 'خدمة العملاء والكول سنتر');
  out = out.replace(/بسام/g, 'خدمة العملاء');

  return out.replace(new RegExp(token, 'g'), 'أشرف زكي');
}

function deepCleanPhase3Value(val: any): any {
  if (typeof val === 'string') return cleanPhase3Text(val);
  if (Array.isArray(val)) return val.map(deepCleanPhase3Value);
  if (val && typeof val === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = deepCleanPhase3Value(v);
    }
    return out;
  }
  return val;
}

const CORP_DEPT_ORDER: Record<string, number> = {
  'الإدارة التنفيذية': 1,
  'الإدارة المالية': 2,
  'الشؤون القانونية': 3,
  'إدارة العمليات': 4,
  'التسويق والدعاية': 5,
  'التسويق والحملات': 5,
  'إدارة التكنولوجيا': 6,
  'خدمة العملاء': 7,
  'إدارة النظام': 90,
};

export function applyPhase3IdentityAndOrderCleanup(db: CrmRuntimeDatabase): void {
  const removedIds = new Set(['admin-ashraf', 'support-team-5']);
  const removedUsernames = new Set(['ashraf', 'bassam']);

  // 1. Remove Ashraf & Bassam user accounts and invalidate any sessions belonging to them
  const removedMatchedIds = new Set<string>(removedIds);
  for (const u of db.users || []) {
    if (removedIds.has(u.id) || removedUsernames.has(String(u.username || '').toLowerCase())) {
      removedMatchedIds.add(u.id);
    }
  }
  db.users = (db.users || []).filter((u) => !removedMatchedIds.has(u.id));
  if (db.sessions && typeof db.sessions === 'object') {
    for (const [tok, sess] of Object.entries(db.sessions)) {
      if (sess && removedMatchedIds.has(sess.userId)) {
        delete db.sessions[tok];
      }
    }
  }

  // 2. Normalize identities & departments on remaining users
  for (const u of db.users) {
    if (isSuperAdminUser(u) || u.roleCategory === 'super_admin') {
      u.displayLabel = 'مشرف عام (النظام)';
      u.department = 'إدارة النظام';
      u.jobTitle = 'حساب النظام الاعتباري';
      u.adminNote = 'حساب النظام الاعتباري (غير مصنف ضمن الموظفين أو الإدارة العليا)';
      continue;
    }
    if (u.id === 'eng-sameh' || String(u.username || '').toLowerCase() === 'sameh') {
      u.displayLabel = 'سامح';
      u.department = 'إدارة التكنولوجيا';
      u.jobTitle = 'إدارة التكنولوجيا';
    } else if (u.id === 'eng-mohanad' || String(u.username || '').toLowerCase() === 'mohanad') {
      u.department = 'إدارة التكنولوجيا';
    }
  }

  // 3. Reorder users: internal human employees by standard corporate department order -> superAdmin at end of internal -> external partners
  db.users.sort((a, b) => {
    const aPartner = a.accountType === 'external_partner' || a.rolePreset === 'field_partner' ? 2 : 0;
    const bPartner = b.accountType === 'external_partner' || b.rolePreset === 'field_partner' ? 2 : 0;
    if (aPartner !== bPartner) return aPartner - bPartner;

    const aSa = isSuperAdminUser(a) || a.roleCategory === 'super_admin' ? 1 : 0;
    const bSa = isSuperAdminUser(b) || b.roleCategory === 'super_admin' ? 1 : 0;
    if (aSa !== bSa) return aSa - bSa;

    const aOrder = CORP_DEPT_ORDER[String(a.department || '').trim()] ?? 50;
    const bOrder = CORP_DEPT_ORDER[String(b.department || '').trim()] ?? 50;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return 0;
  });

  // 4. Fix companySettings.departments corporate order (Finance, Legal, Ops, Marketing BEFORE IT)
  if (db.companySettings) {
    db.companySettings.departments = [
      { id: 'dept-exec', name: 'الإدارة التنفيذية' },
      { id: 'dept-fin', name: 'الإدارة المالية' },
      { id: 'dept-legal', name: 'الشؤون القانونية' },
      { id: 'dept-ops', name: 'إدارة العمليات' },
      { id: 'dept-mkt', name: 'التسويق والدعاية' },
      { id: 'dept-tech', name: 'إدارة التكنولوجيا' },
      { id: 'dept-cs', name: 'خدمة العملاء' },
    ];
  }

  // 5. Clean db.tables.team (remove Bassam, normalize Sameh, order cleanly)
  if (Array.isArray(db.tables?.team)) {
    db.tables.team = db.tables.team
      .filter((row) => row.id !== 'tm-4b-bassam' && String(row.person || '').trim() !== 'بسام')
      .map((row) => {
        if (row.id === 'tm-4b-sameh' || String(row.person || '').includes('سامح')) {
          return {
            ...row,
            level: 'إدارة التكنولوجيا',
            person: 'سامح',
            title: 'إدارة التكنولوجيا',
          };
        }
        if (row.id === 'tm-4b-fahd') {
          return {
            ...row,
            level: 'الإدارة التنفيذية',
            title: 'الإدارة التنفيذية والاعتمادات',
          };
        }
        if (row.id === 'tm-4b-mowaffaq' || row.id === 'tm-4b-amr') {
          return { ...row, level: 'إدارة العمليات' };
        }
        if (row.id === 'tm-4b-emad' || row.id === 'tm-4b-obeid' || row.id === 'tm-4b-mohanad') {
          return { ...row, level: 'إدارة التكنولوجيا' };
        }
        return row;
      });
  }

  // 6. Clean taskAssignments assignee arrays & strings (including checklistItems)
  const superAdminUser = db.users.find((u) => isSuperAdminUser(u));
  const fallbackAdminId = superAdminUser?.id || 'usr-sa-5b9ee041';
  if (Array.isArray(db.taskAssignments)) {
    db.taskAssignments = db.taskAssignments.map((t) => {
      const nextIds = Array.isArray(t.assigneeUserIds)
        ? t.assigneeUserIds.filter((uid) => !removedMatchedIds.has(uid))
        : undefined;
      let nextPrimary = t.assigneeUserId;
      if (removedMatchedIds.has(nextPrimary)) {
        nextPrimary = (nextIds && nextIds[0]) || fallbackAdminId;
      }
      return {
        ...deepCleanPhase3Value(t),
        assigneeUserId: nextPrimary,
        assigneeUserIds: nextIds,
      };
    });
  }

  // 7. Deep clean runtime tables & archive collections & auditLogs (preserving partner contact أشرف زكي)
  if (db.tables && typeof db.tables === 'object') {
    for (const key of Object.keys(db.tables)) {
      if (key === 'partners_4b' || key === 'partner_vehicle_inspections') continue;
      if (Array.isArray(db.tables[key])) {
        db.tables[key] = db.tables[key].map((row) => deepCleanPhase3Value(row));
      }
    }
  }
  if (Array.isArray(db.archiveQuestions)) {
    db.archiveQuestions = db.archiveQuestions.map((q) => deepCleanPhase3Value(q));
  }
  if (Array.isArray(db.companyApprovedRecords)) {
    db.companyApprovedRecords = db.companyApprovedRecords.map((r) => deepCleanPhase3Value(r));
  }
  if (Array.isArray(db.historicalArchiveItems)) {
    db.historicalArchiveItems = db.historicalArchiveItems.map((h) => deepCleanPhase3Value(h));
  }
  if (Array.isArray(db.auditLogs)) {
    db.auditLogs = db.auditLogs.map((a) => deepCleanPhase3Value(a));
  }

  db.phase3IdentityAndOrderCleanupVersion = 2;
}

export function applyPhase4RosterUpdate(db: CrmRuntimeDatabase): void {
  const companyId = db.companySettings?.companyId || 'default-company';
  const now = new Date().toISOString();

  // 1. Add Mohamed Ashraf in Marketing & Advertising if not already present
  const hasMAshraf = (db.users || []).some(
    (u) => u.id === 'mkt-m-ashraf' || String(u.username || '').toLowerCase() === 'm.ashraf'
  );
  if (!hasMAshraf && Array.isArray(db.users)) {
    const tempSecret = crypto.randomBytes(18).toString('hex');
    const { hash, salt } = hashPassword(tempSecret);
    const resolvedAccess = resolveStrictRoleAccessForAccount({
      id: 'mkt-m-ashraf',
      username: 'm.ashraf',
      rolePreset: 'marketing_sub',
      roleCategory: 'employee',
      department: 'التسويق والدعاية',
      canViewCosts: false,
      canViewAdminDetails: false,
      canExport: false,
    });
    db.users.push({
      id: 'mkt-m-ashraf',
      companyId,
      username: 'm.ashraf',
      passwordHash: hash,
      passwordSalt: salt,
      mustChangePassword: false,
      displayLabel: 'محمد أشرف',
      adminNote: 'مسؤول الدعاية والإعلان إلى جانب محمد محسن',
      jobTitle: 'مسؤول الدعاية والإعلان',
      department: 'التسويق والدعاية',
      accountType: 'internal',
      rolePreset: 'marketing_sub',
      roleCategory: 'employee',
      isSuperAdmin: false,
      operationalZeroedAt: null,
      active: true,
      allowedViews: resolvedAccess.allowedViews,
      exportableViews: resolvedAccess.exportableViews,
      canAdd: true,
      canEdit: false,
      canExport: false,
      canViewCosts: false,
      canViewAdminDetails: false,
      canApproveFinancials: false,
      updated_at: now,
    });
  }

  // 2. Ensure owner-briefing access on Super Admin, Fahd, and Sameh + sort users cleanly
  for (const u of db.users || []) {
    const uname = String(u.username || '').toLowerCase();
    if (
      isSuperAdminUser(u) ||
      u.roleCategory === 'super_admin' ||
      uname === 'fahd' ||
      uname === 'sameh'
    ) {
      u.allowedViews = Array.from(new Set([...(u.allowedViews || []), 'owner-briefing'])) as ViewId[];
      u.exportableViews = Array.from(
        new Set([...(u.exportableViews || []), 'owner-briefing'])
      ) as ViewId[];
    }
  }

  (db.users || []).sort((a, b) => {
    const aPartner = a.accountType === 'external_partner' || a.rolePreset === 'field_partner' ? 2 : 0;
    const bPartner = b.accountType === 'external_partner' || b.rolePreset === 'field_partner' ? 2 : 0;
    if (aPartner !== bPartner) return aPartner - bPartner;

    const aSa = isSuperAdminUser(a) || a.roleCategory === 'super_admin' ? 1 : 0;
    const bSa = isSuperAdminUser(b) || b.roleCategory === 'super_admin' ? 1 : 0;
    if (aSa !== bSa) return aSa - bSa;

    const aOrder = CORP_DEPT_ORDER[String(a.department || '').trim()] ?? 50;
    const bOrder = CORP_DEPT_ORDER[String(b.department || '').trim()] ?? 50;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return 0;
  });

  // 3. Synchronize db.tables.team with complete appointed & pending-hire roster
  db.tables = db.tables || {};
  db.tables.team = [
    {
      id: 'tm-4b-fahd',
      app_id: 'app-4b-unified',
      level: 'الإدارة التنفيذية',
      person: 'فهد',
      party: 'شركتنا',
      title: 'الإدارة التنفيذية والاعتمادات',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-hany',
      app_id: 'app-4b-unified',
      level: 'الإدارة المالية',
      person: 'هاني',
      party: 'شركتنا',
      title: 'المدير المالي',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-mostafa-legal',
      app_id: 'app-4b-unified',
      level: 'الشؤون القانونية',
      person: 'محمد مصطفى',
      party: 'شركتنا',
      title: 'المستشار القانوني والتراخيص',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-mowaffaq',
      app_id: 'app-4b-unified',
      level: 'إدارة العمليات',
      person: 'موفق',
      party: 'شركتنا',
      title: 'إدارة العمليات والتنفيذ الميداني واستقطاب الكباتن',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-amr',
      app_id: 'app-4b-unified',
      level: 'إدارة العمليات',
      person: 'عمرو',
      party: 'شركتنا',
      title: 'قائد تشغيل الأسطول وتطبيق 4B',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-omar-da',
      app_id: 'app-4b-unified',
      level: 'إدارة العمليات',
      person: 'عمر',
      party: 'شركتنا',
      title: 'تحليل البيانات (Data Analysis)',
      job_status: 'غير معيّن بعد',
      company_id: companyId,
    },
    {
      id: 'tm-4b-ali-sc',
      app_id: 'app-4b-unified',
      level: 'إدارة العمليات',
      person: 'علي',
      party: 'شركتنا',
      title: 'سوبر كابتن ميداني خارجي (Super Captain)',
      job_status: 'دور ميداني مساند',
      company_id: companyId,
    },
    {
      id: 'tm-4b-mohsen',
      app_id: 'app-4b-unified',
      level: 'التسويق والدعاية',
      person: 'محمد محسن',
      party: 'شركتنا',
      title: 'إدارة التسويق والحملات والدعاية',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-m-ashraf',
      app_id: 'app-4b-unified',
      level: 'التسويق والدعاية',
      person: 'محمد أشرف',
      party: 'شركتنا',
      title: 'مسؤول الدعاية والإعلان',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-emad',
      app_id: 'app-4b-unified',
      level: 'إدارة التكنولوجيا',
      person: 'عماد',
      party: 'شركتنا',
      title: 'مهندس النظم والبنية التحتية والشبكات والسنترال',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-sameh',
      app_id: 'app-4b-unified',
      level: 'إدارة التكنولوجيا',
      person: 'سامح',
      party: 'شركتنا',
      title: 'إدارة التكنولوجيا',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-obeid',
      app_id: 'app-4b-unified',
      level: 'إدارة التكنولوجيا',
      person: 'أحمد عبيد',
      party: 'شركتنا',
      title: 'الدعم التقني وفحص النسخ والتجارب الميدانية',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-mohanad',
      app_id: 'app-4b-unified',
      level: 'إدارة التكنولوجيا',
      person: 'مهند هشام رشاد',
      party: 'شركتنا',
      title: 'مهندس برمجيات React.js / Next.js وتكنولوجيا المعلومات',
      job_status: 'على قائمة التعيينات',
      company_id: companyId,
    },
    {
      id: 'tm-4b-cs-mostafa',
      app_id: 'app-4b-unified',
      level: 'خدمة العملاء',
      person: 'مصطفى',
      party: 'شركتنا',
      title: 'مدير الكول سنتر (Call Center Manager)',
      job_status: 'غير معيّن بعد',
      company_id: companyId,
    },
    {
      id: 'tm-4b-cs-safaa',
      app_id: 'app-4b-unified',
      level: 'خدمة العملاء',
      person: 'صفاء',
      party: 'شركتنا',
      title: 'خدمة العملاء (Call Center Agent)',
      job_status: 'على قائمة التعيينات',
      company_id: companyId,
    },
    {
      id: 'tm-4b-cs-ahd',
      app_id: 'app-4b-unified',
      level: 'خدمة العملاء',
      person: 'عهد',
      party: 'شركتنا',
      title: 'خدمة العملاء (Call Center Agent)',
      job_status: 'على قائمة التعيينات',
      company_id: companyId,
    },
    {
      id: 'tm-4b-cs-khaled',
      app_id: 'app-4b-unified',
      level: 'خدمة العملاء',
      person: 'خالد',
      party: 'شركتنا',
      title: 'خدمة العملاء (Call Center Agent)',
      job_status: 'غير معيّن بعد',
      company_id: companyId,
    },
  ];

  db.phase4RosterUpdateVersion = 1;
}

export function applyPhase5OwnerBriefingSync(db: CrmRuntimeDatabase) {
  const companyId = db.companySettings?.companyId || 'default-company';
  db.tables = db.tables || {};

  // 1. Update 4B app progress metrics (Design 90%, Build 85%)
  if (Array.isArray(db.tables.apps)) {
    db.tables.apps = db.tables.apps.map((app) =>
      app.id === 'app-4b-unified'
        ? {
            ...app,
            design_pct: 90,
            build_pct: 85,
          }
        : app
    );
  }

  // 2. Keep ONLY Mokattam & Perfect field partners and their inspections/accounts
  const allowedPartnerIds = new Set(['prt-mokattam-001', 'prt-perfect-002']);
  const removedPartnerUserIds = new Set([
    'acc-partner-alqasr',
    'acc-partner-nilewash',
    'acc-partner-alrowad',
  ]);

  if (Array.isArray(db.tables.partners_4b)) {
    db.tables.partners_4b = db.tables.partners_4b.filter((p) =>
      allowedPartnerIds.has(String(p.id || ''))
    );
  }
  if (Array.isArray(db.tables.partner_vehicle_inspections)) {
    db.tables.partner_vehicle_inspections = db.tables.partner_vehicle_inspections.filter((i) =>
      allowedPartnerIds.has(String(i.partnerId || ''))
    );
  }

  db.users = (db.users || [])
    .filter((u) => !removedPartnerUserIds.has(u.id))
    .map((u) => {
      if (u.id === 'admin-hany' || u.username === 'hany') {
        return { ...u, voipExt: '200' };
      }
      if (u.id === 'ops-mowaffaq' || u.username === 'mowaffaq') {
        return { ...u, jobTitle: 'قائد التشغيل الميداني', voipExt: '701' };
      }
      if (u.id === 'ops-amr' || u.username === 'amr') {
        return { ...u, jobTitle: 'قائد أسطول 4B', voipExt: '700' };
      }
      if (u.id === 'eng-sameh' || u.username === 'sameh') {
        return { ...u, voipExt: '400' };
      }
      if (u.id === 'eng-emad' || u.username === 'emad') {
        return { ...u, voipExt: '401' };
      }
      if (u.id === 'eng-obeid' || u.username === 'a.obeid') {
        return { ...u, voipExt: '402' };
      }
      if (u.id === 'eng-mohanad' || u.username === 'mohanad') {
        return { ...u, voipExt: '403' };
      }
      return u;
    });

  // Sort IT users so Sameh appears before Emad
  const userSortWeight = (u: StoredUser) => {
    if (u.id === 'eng-sameh' || u.username === 'sameh') return 1;
    if (u.id === 'eng-emad' || u.username === 'emad') return 2;
    if (u.id === 'eng-obeid' || u.username === 'a.obeid') return 3;
    if (u.id === 'eng-mohanad' || u.username === 'mohanad') return 4;
    return 0;
  };
  const DEPT_ORDER_P5: Record<string, number> = {
    'الإدارة التنفيذية': 1,
    'الإدارة المالية': 2,
    'الشؤون القانونية': 3,
    'إدارة العمليات': 4,
    'التسويق والدعاية': 5,
    'إدارة التكنولوجيا': 6,
    'خدمة العملاء': 7,
  };
  db.users.sort((a, b) => {
    const aPartner = a.accountType === 'external_partner' || a.rolePreset === 'field_partner' ? 2 : 0;
    const bPartner = b.accountType === 'external_partner' || b.rolePreset === 'field_partner' ? 2 : 0;
    if (aPartner !== bPartner) return aPartner - bPartner;
    const aSa = isSuperAdminUser(a) || a.roleCategory === 'super_admin' ? 1 : 0;
    const bSa = isSuperAdminUser(b) || b.roleCategory === 'super_admin' ? 1 : 0;
    if (aSa !== bSa) return aSa - bSa;
    const aOrder = DEPT_ORDER_P5[String(a.department || '').trim()] ?? 50;
    const bOrder = DEPT_ORDER_P5[String(b.department || '').trim()] ?? 50;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return userSortWeight(a) - userSortWeight(b);
  });

  // 3. Add Mohamed Zidan Chartered Accountant office to external suppliers if missing
  if (!Array.isArray(db.tables.suppliers)) db.tables.suppliers = [];
  if (!db.tables.suppliers.some((s) => s.id === 'sup-zeidan-audit')) {
    db.tables.suppliers.push({
      id: 'sup-zeidan-audit',
      name: 'مكتب أ/ محمد زيدان (المحاسب القانوني للشركة)',
      category: 'استشارات محاسبية وضريبية',
      contact_name: 'أ/ محمد زيدان',
      phone: '',
      email: '',
      tax_id: '',
      notes: 'المحاسب القانوني المعيّن للشركة — شؤون الضرائب والميزانيات والمراجعة القانونية (بأجر/رسوم ثابتة).',
      company_id: companyId,
    });
  }

  // 4. Sync db.tables.team (Sameh before Emad, Legal & Chartered Accountant offices, full roster)
  db.tables.team = [
    {
      id: 'tm-4b-fahd',
      app_id: 'app-4b-unified',
      level: 'الإدارة التنفيذية',
      person: 'فهد',
      party: 'شركتنا',
      title: 'الإدارة التنفيذية والاعتمادات',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-hany',
      app_id: 'app-4b-unified',
      level: 'الإدارة المالية',
      person: 'هاني',
      party: 'شركتنا',
      title: 'المدير المالي',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-mostafa-legal',
      app_id: 'app-4b-unified',
      level: 'الشؤون القانونية',
      person: 'مكتب أ/ محمد مصطفى',
      party: 'شركتنا',
      title: 'المستشار القانوني والتراخيص (مكتب معيّن بأجر ثابت)',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-zeidan-audit',
      app_id: 'app-4b-unified',
      level: 'المحاسبة القانونية',
      person: 'مكتب أ/ محمد زيدان',
      party: 'شركتنا',
      title: 'المحاسب القانوني للشركة والضرائب والميزانيات (مكتب معيّن بأجر ثابت)',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-mowaffaq',
      app_id: 'app-4b-unified',
      level: 'إدارة العمليات',
      person: 'موفق',
      party: 'شركتنا',
      title: 'قائد التشغيل الميداني',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-amr',
      app_id: 'app-4b-unified',
      level: 'إدارة العمليات',
      person: 'عمرو',
      party: 'شركتنا',
      title: 'قائد أسطول 4B',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-omar-da',
      app_id: 'app-4b-unified',
      level: 'إدارة العمليات',
      person: 'عمر',
      party: 'شركتنا',
      title: 'تحليل البيانات — إدارة العمليات (تحت إدارة موفق)',
      job_status: 'غير معيّن بعد',
      company_id: companyId,
    },
    {
      id: 'tm-4b-ali-sc',
      app_id: 'app-4b-unified',
      level: 'إدارة العمليات',
      person: 'علي',
      party: 'شركتنا',
      title: 'سوبر كابتن ميداني خارجي (Super Captain)',
      job_status: 'دور ميداني مساند',
      company_id: companyId,
    },
    {
      id: 'tm-4b-mohsen',
      app_id: 'app-4b-unified',
      level: 'التسويق والدعاية',
      person: 'محمد محسن',
      party: 'شركتنا',
      title: 'إدارة التسويق والحملات والدعاية',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-m-ashraf',
      app_id: 'app-4b-unified',
      level: 'التسويق والدعاية',
      person: 'محمد أشرف',
      party: 'شركتنا',
      title: 'مسؤول الدعاية والإعلان',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-sameh',
      app_id: 'app-4b-unified',
      level: 'إدارة التكنولوجيا',
      person: 'سامح',
      party: 'شركتنا',
      title: 'إدارة التكنولوجيا',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-emad',
      app_id: 'app-4b-unified',
      level: 'إدارة التكنولوجيا',
      person: 'عماد',
      party: 'شركتنا',
      title: 'مهندس النظم والبنية التحتية والشبكات والسنترال',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-obeid',
      app_id: 'app-4b-unified',
      level: 'إدارة التكنولوجيا',
      person: 'أحمد عبيد',
      party: 'شركتنا',
      title: 'الدعم التقني وفحص النسخ والتجارب الميدانية',
      job_status: 'معيّن فعلياً',
      company_id: companyId,
    },
    {
      id: 'tm-4b-mohanad',
      app_id: 'app-4b-unified',
      level: 'إدارة التكنولوجيا',
      person: 'مهند هشام رشاد',
      party: 'شركتنا',
      title: 'مهندس برمجيات React.js / Next.js وتكنولوجيا المعلومات',
      job_status: 'على قائمة التعيينات',
      company_id: companyId,
    },
    {
      id: 'tm-4b-cs-mostafa',
      app_id: 'app-4b-unified',
      level: 'خدمة العملاء',
      person: 'مصطفى',
      party: 'شركتنا',
      title: 'مدير الكول سنتر (Call Center Manager)',
      job_status: 'غير معيّن بعد',
      company_id: companyId,
    },
    {
      id: 'tm-4b-cs-safaa',
      app_id: 'app-4b-unified',
      level: 'خدمة العملاء',
      person: 'صفاء',
      party: 'شركتنا',
      title: 'خدمة العملاء (Call Center Agent)',
      job_status: 'على قائمة التعيينات',
      company_id: companyId,
    },
    {
      id: 'tm-4b-cs-ahd',
      app_id: 'app-4b-unified',
      level: 'خدمة العملاء',
      person: 'عهد',
      party: 'شركتنا',
      title: 'خدمة العملاء (Call Center Agent)',
      job_status: 'على قائمة التعيينات',
      company_id: companyId,
    },
    {
      id: 'tm-4b-cs-khaled',
      app_id: 'app-4b-unified',
      level: 'خدمة العملاء',
      person: 'خالد',
      party: 'شركتنا',
      title: 'خدمة العملاء (Call Center Agent)',
      job_status: 'غير معيّن بعد',
      company_id: companyId,
    },
  ];

  db.phase5OwnerBriefingSyncVersion = 2;
}

export function applyPhase6Brand4BSync(db: CrmRuntimeDatabase) {
  const officialName = 'مشاوير للمنصات الرقمية';
  const officialLogo = '/assets/aistudio/4B_2b153a4a.png';
  const now = new Date().toISOString();

  db.companySettings = {
    ...db.companySettings,
    companyName: officialName,
    legalName: officialName,
    logoUrl: officialLogo,
    updatedAt: now,
  };

  if (db.ownerBriefingOverrides && typeof db.ownerBriefingOverrides === 'object') {
    delete db.ownerBriefingOverrides['s1.companyName'];
    for (const k of Object.keys(db.ownerBriefingOverrides)) {
      if (k.endsWith('.footerLeft') || k.startsWith('s6.asset.')) {
        delete db.ownerBriefingOverrides[k];
      }
    }
  }

  db.phase6Brand4BSyncVersion = 2;
}

export function applyPhase7LaunchDate21JanSync(db: CrmRuntimeDatabase) {
  if (db.ownerBriefingOverrides && typeof db.ownerBriefingOverrides === 'object') {
    for (const [k, v] of Object.entries(db.ownerBriefingOverrides)) {
      if (typeof v === 'string' && v.includes('15 يناير')) {
        db.ownerBriefingOverrides[k] = v.replace(/15 يناير/g, '21 يناير');
      }
    }
  }

  if (Array.isArray(db.tables?.apps)) {
    db.tables.apps = db.tables.apps.map((app) =>
      String(app.id || '') === 'app-4b-unified'
        ? { ...app, launch_date: '2027-01-21', updated_at: new Date().toISOString() }
        : app
    );
  }

  db.phase7LaunchDate21JanSyncVersion = 1;
}

export function applyPhase8PdfApprovedCrmSync(db: CrmRuntimeDatabase) {
  const companyId = db.companySettings?.companyId || 'default-company';
  const now = new Date().toISOString();
  db.tables = db.tables || {};

  // 1. Complete verified employee fields (VoIP extensions, official emails, assigned devices, verified phones)
  const userEnrichments: Record<
    string,
    {
      jobTitle?: string;
      voipExt?: string;
      phone?: string;
      zohoEmail?: string;
      assignedDevice?: string;
      adminNote?: string;
    }
  > = {
    'investor-abu-khaled': {
      jobTitle: 'الإدارة التنفيذية والشريك المؤسس',
      voipExt: '100',
      adminNote: 'الإدارة التنفيذية والاعتمادات العليا للمجموعة · Wave 100',
    },
    'admin-hany': {
      jobTitle: 'المدير المالي',
      voipExt: '200',
      zohoEmail: 'finance@mashawer.com.eg',
      assignedDevice: 'لابتوب Dell 3550',
      adminNote: 'المدير المالي واعتماد الفواتير والضرائب والتسويات · نطاق Wave 200، 201–202+',
    },
    'lawyer-mostafa': {
      jobTitle: 'المستشار القانوني والتراخيص (مكتب أ/ محمد مصطفى)',
      voipExt: '300',
      adminNote: 'مكتب أ/ محمد مصطفى — المستشار القانوني والتراخيص بأجر ثابت · تم استكمال ترخيص LTRA بنسبة 100% · Wave 300',
    },
    'ops-mowaffaq': {
      jobTitle: 'قائد التشغيل الميداني',
      voipExt: '701',
      zohoEmail: 'support@mashawer.com.eg',
      assignedDevice: 'لابتوب Dell 3550',
      adminNote: 'قائد التشغيل الميداني واستقطاب الكباتن والدعم · Wave 701',
    },
    'ops-amr': {
      jobTitle: 'قائد أسطول 4B',
      voipExt: '700',
      zohoEmail: 'operations@mashawer.com.eg',
      assignedDevice: 'لابتوب Dell 3550',
      adminNote: 'قائد أسطول 4B وتشغيل التطبيق والشركاء · Wave 700',
    },
    'mkt-mohsen': {
      jobTitle: 'مدير التسويق والحملات',
      adminNote: 'إدارة التسويق والحملات والدعاية',
    },
    'mkt-m-ashraf': {
      jobTitle: 'مسؤول الدعاية والإعلان',
      adminNote: 'مسؤول الدعاية والإعلان والحملات',
    },
    'eng-sameh': {
      jobTitle: 'إدارة التكنولوجيا',
      voipExt: '400',
      zohoEmail: 'admin@mashawer.com.eg, info@mashawer.com.eg',
      assignedDevice: 'لابتوب HP ZBook + محطة عمل HP Z440 #2 (بمكتب التكنولوجيا)',
      adminNote: 'إدارة التكنولوجيا والأنظمة وبريد الإدارة الرسمي · Wave 400',
    },
    'eng-emad': {
      jobTitle: 'مهندس النظم والبنية التحتية والشبكات والسنترال',
      voipExt: '401',
      assignedDevice: 'محطة عمل HP Z440 #1 (بمكتب التكنولوجيا — Proxmox VE)',
      adminNote: 'إدارة الراك 27U والشبكة والفايروول ER8411 والسنترال 604A · Wave 401',
    },
    'eng-obeid': {
      jobTitle: 'الدعم التقني وفحص النسخ والتجارب الميدانية',
      voipExt: '402',
      assignedDevice: 'جهاز مكتبي Dell OptiPlex',
      adminNote: 'الدعم التقني وفحص النسخ والتجارب الميدانية · Wave 402',
    },
    'eng-mohanad': {
      jobTitle: 'مهندس برمجيات React.js / Next.js وتكنولوجيا المعلومات',
      voipExt: '403',
      phone: '01141842910',
      zohoEmail: 'mohandhisham4@gmail.com',
      adminNote: 'على قائمة التعيينات · بكالوريوس علوم الحاسب جامعة عين شمس 2025 · Wave 403',
    },
  };

  db.users = (db.users || []).map((u) => {
    const patch = userEnrichments[u.id];
    if (!patch) return u;
    return {
      ...u,
      jobTitle: patch.jobTitle || u.jobTitle,
      voipExt: patch.voipExt || u.voipExt,
      phone: u.phone || patch.phone,
      zohoEmail: patch.zohoEmail || u.zohoEmail,
      assignedDevice: patch.assignedDevice || u.assignedDevice,
      adminNote: patch.adminNote || u.adminNote,
      updated_at: now,
    };
  });

  // 2. Pre-provision candidate / standby roles from PDF Slides 5 & 7 with active: false
  //    (visible in Employees/Permissions & Org Governance with exact Wave extensions, hidden from active quick-login)
  const standbySpecs: Array<{
    id: string;
    username: string;
    displayLabel: string;
    department: string;
    jobTitle: string;
    voipExt: string;
    adminNote: string;
  }> = [
    {
      id: 'cand-omar-da',
      username: 'c.omar',
      displayLabel: 'عمر',
      department: 'إدارة العمليات',
      jobTitle: 'محلل بيانات (Data Analysis) — تحت إدارة موفق',
      voipExt: '702',
      adminNote: 'مرشح / غير معيّن بعد — تحويلة Wave 702 (تُفعّل عند المباشرة)',
    },
    {
      id: 'cand-ali-sc',
      username: 'c.ali',
      displayLabel: 'علي',
      department: 'إدارة العمليات',
      jobTitle: 'سوبر كابتن ميداني خارجي (Super Captain)',
      voipExt: '703',
      adminNote: 'دور ميداني مساند ضمن إدارة العمليات — تحويلة Wave 703 (تُفعّل عند المباشرة)',
    },
    {
      id: 'cand-cs-mostafa',
      username: 'c.mostafa',
      displayLabel: 'مصطفى',
      department: 'خدمة العملاء',
      jobTitle: 'مدير الكول سنتر (Call Center Manager)',
      voipExt: '500',
      adminNote: 'مرشح / غير معيّن بعد — تحويلة Wave 500 (تُفعّل عند المباشرة)',
    },
    {
      id: 'cand-cs-safaa',
      username: 'c.safaa',
      displayLabel: 'صفاء',
      department: 'خدمة العملاء',
      jobTitle: 'خدمة العملاء (Call Center Agent)',
      voipExt: '501',
      adminNote: 'على قائمة التعيينات — تحويلة Wave 501 (تُفعّل عند المباشرة)',
    },
    {
      id: 'cand-cs-ahd',
      username: 'c.ahd',
      displayLabel: 'عهد',
      department: 'خدمة العملاء',
      jobTitle: 'خدمة العملاء (Call Center Agent)',
      voipExt: '502',
      adminNote: 'على قائمة التعيينات — تحويلة Wave 502 (تُفعّل عند المباشرة)',
    },
    {
      id: 'cand-cs-khaled',
      username: 'c.khaled',
      displayLabel: 'خالد',
      department: 'خدمة العملاء',
      jobTitle: 'خدمة العملاء (Call Center Agent)',
      voipExt: '503',
      adminNote: 'مرشح / غير معيّن بعد — تحويلة Wave 503 (تُفعّل عند المباشرة)',
    },
  ];

  for (const cand of standbySpecs) {
    const existing = db.users.find(
      (u) => u.id === cand.id || u.username.toLowerCase() === cand.username.toLowerCase()
    );
    if (existing) {
      existing.jobTitle = cand.jobTitle;
      existing.voipExt = cand.voipExt;
      existing.department = cand.department;
      existing.adminNote = cand.adminNote;
      existing.updated_at = now;
      continue;
    }
    const tempSecret = crypto.randomBytes(18).toString('hex');
    const { hash, salt } = hashPassword(tempSecret);
    const resolved = resolveStrictRoleAccessForAccount({
      id: cand.id,
      username: cand.username,
      rolePreset: 'cs',
      roleCategory: 'employee',
      department: cand.department,
      canViewCosts: false,
      canViewAdminDetails: false,
      canExport: false,
    });
    db.users.push({
      id: cand.id,
      companyId,
      username: cand.username,
      passwordHash: hash,
      passwordSalt: salt,
      mustChangePassword: true,
      displayLabel: cand.displayLabel,
      jobTitle: cand.jobTitle,
      department: cand.department,
      accountType: 'internal',
      rolePreset: 'cs',
      roleCategory: 'employee',
      isSuperAdmin: false,
      voipExt: cand.voipExt,
      adminNote: cand.adminNote,
      operationalZeroedAt: now,
      active: false,
      allowedViews: resolved.allowedViews,
      exportableViews: [],
      canAdd: false,
      canEdit: false,
      canExport: false,
      canViewCosts: false,
      canViewAdminDetails: false,
      canApproveFinancials: false,
      updated_at: now,
    });
  }

  // Re-sort users cleanly: appointed active staff by dept order -> standby candidates -> partners -> super admins
  const deptWeight: Record<string, number> = {
    'الإدارة التنفيذية': 1,
    'الإدارة المالية': 2,
    'الشؤون القانونية': 3,
    'إدارة العمليات': 4,
    'التسويق والدعاية': 5,
    'إدارة التكنولوجيا': 6,
    'خدمة العملاء': 7,
  };
  const staffSubOrder = (u: StoredUser) => {
    if (u.id === 'ops-mowaffaq') return 1;
    if (u.id === 'ops-amr') return 2;
    if (u.id === 'eng-sameh') return 1;
    if (u.id === 'eng-emad') return 2;
    if (u.id === 'eng-obeid') return 3;
    if (u.id === 'eng-mohanad') return 4;
    return u.active ? 5 : 20;
  };
  db.users.sort((a, b) => {
    const aPartner = a.accountType === 'external_partner' || a.rolePreset === 'field_partner' ? 2 : 0;
    const bPartner = b.accountType === 'external_partner' || b.rolePreset === 'field_partner' ? 2 : 0;
    if (aPartner !== bPartner) return aPartner - bPartner;
    const aSa = isSuperAdminUser(a) || a.roleCategory === 'super_admin' ? 1 : 0;
    const bSa = isSuperAdminUser(b) || b.roleCategory === 'super_admin' ? 1 : 0;
    if (aSa !== bSa) return aSa - bSa;
    if (a.active !== b.active) return a.active ? -1 : 1;
    const aDept = deptWeight[String(a.department || '').trim()] ?? 50;
    const bDept = deptWeight[String(b.department || '').trim()] ?? 50;
    if (aDept !== bDept) return aDept - bDept;
    return staffSubOrder(a) - staffSubOrder(b);
  });

  // 3. Enrich db.tables.team with Wave extensions, official contacts, and assigned hardware
  db.tables.team = [
    {
      id: 'tm-4b-fahd',
      app_id: 'app-4b-unified',
      level: 'الإدارة التنفيذية',
      person: 'فهد',
      party: 'شركتنا',
      title: 'الإدارة التنفيذية والاعتمادات',
      job_status: 'معيّن فعلياً',
      voip_ext: '100',
      contact: 'سنترال المقر (0225177224 · تحويلة 100)',
      assigned_device: 'عهدة الإدارة التنفيذية',
      duties: 'الإشراف العام واعتمادات الميزانية والتعاقدات',
      company_id: companyId,
    },
    {
      id: 'tm-4b-hany',
      app_id: 'app-4b-unified',
      level: 'الإدارة المالية',
      person: 'هاني',
      party: 'شركتنا',
      title: 'المدير المالي',
      job_status: 'معيّن فعلياً',
      voip_ext: '200 (ونطاق 201–202+)',
      contact: 'finance@mashawer.com.eg',
      assigned_device: 'لابتوب Dell 3550',
      duties: 'المدير المالي واعتماد الفواتير والضرائب والتسويات',
      company_id: companyId,
    },
    {
      id: 'tm-4b-mostafa-legal',
      app_id: 'app-4b-unified',
      level: 'الشؤون القانونية',
      person: 'مكتب أ/ محمد مصطفى',
      party: 'شركتنا',
      title: 'المستشار القانوني والتراخيص (مكتب معيّن بأجر ثابت)',
      job_status: 'معيّن فعلياً',
      voip_ext: '300',
      contact: 'تحويلة Wave 300',
      assigned_device: '—',
      duties: 'تراخيص LTRA (مكتمل 100%) والعقود القانونية',
      company_id: companyId,
    },
    {
      id: 'tm-4b-zeidan-audit',
      app_id: 'app-4b-unified',
      level: 'المحاسبة القانونية',
      person: 'مكتب أ/ محمد زيدان',
      party: 'شركتنا',
      title: 'المحاسب القانوني للشركة والضرائب والميزانيات (مكتب معيّن بأجر ثابت)',
      job_status: 'معيّن فعلياً',
      voip_ext: '—',
      contact: 'عبر الإدارة المالية',
      assigned_device: '—',
      duties: 'الميزانيات العمومية والإقرارات الضريبية والفحص القانوني',
      company_id: companyId,
    },
    {
      id: 'tm-4b-mowaffaq',
      app_id: 'app-4b-unified',
      level: 'إدارة العمليات',
      person: 'موفق',
      party: 'شركتنا',
      title: 'قائد التشغيل الميداني',
      job_status: 'معيّن فعلياً',
      voip_ext: '701',
      contact: 'support@mashawer.com.eg',
      assigned_device: 'لابتوب Dell 3550',
      duties: 'قائد التشغيل الميداني واستقطاب الكباتن والدعم',
      company_id: companyId,
    },
    {
      id: 'tm-4b-amr',
      app_id: 'app-4b-unified',
      level: 'إدارة العمليات',
      person: 'عمرو',
      party: 'شركتنا',
      title: 'قائد أسطول 4B',
      job_status: 'معيّن فعلياً',
      voip_ext: '700',
      contact: 'operations@mashawer.com.eg',
      assigned_device: 'لابتوب Dell 3550',
      duties: 'قائد أسطول 4B وتشغيل التطبيق والشركاء',
      company_id: companyId,
    },
    {
      id: 'tm-4b-omar-da',
      app_id: 'app-4b-unified',
      level: 'إدارة العمليات',
      person: 'عمر',
      party: 'شركتنا',
      title: 'تحليل البيانات — إدارة العمليات (تحت إدارة موفق)',
      job_status: 'غير معيّن بعد',
      voip_ext: '702',
      contact: 'تحويلة Wave 702 (عند المباشرة)',
      assigned_device: '—',
      duties: 'تحليل بيانات التشغيل والكباتن تحت إدارة موفق',
      company_id: companyId,
    },
    {
      id: 'tm-4b-ali-sc',
      app_id: 'app-4b-unified',
      level: 'إدارة العمليات',
      person: 'علي',
      party: 'شركتنا',
      title: 'سوبر كابتن ميداني خارجي (Super Captain)',
      job_status: 'دور ميداني مساند',
      voip_ext: '703',
      contact: 'تحويلة Wave 703 (عند المباشرة)',
      assigned_device: '—',
      duties: 'المتابعة الميدانية للكباتن وفحص الجودة بالشارع',
      company_id: companyId,
    },
    {
      id: 'tm-4b-mohsen',
      app_id: 'app-4b-unified',
      level: 'التسويق والدعاية',
      person: 'محمد محسن',
      party: 'شركتنا',
      title: 'إدارة التسويق والحملات والدعاية',
      job_status: 'معيّن فعلياً',
      voip_ext: '—',
      contact: 'تنسيق مباشر مع الإدارة العليا',
      assigned_device: '—',
      duties: 'خطة الحملات التسويقية وهوية تطبيق 4B',
      company_id: companyId,
    },
    {
      id: 'tm-4b-m-ashraf',
      app_id: 'app-4b-unified',
      level: 'التسويق والدعاية',
      person: 'محمد أشرف',
      party: 'شركتنا',
      title: 'مسؤول الدعاية والإعلان',
      job_status: 'معيّن فعلياً',
      voip_ext: '—',
      contact: 'ضمن فريق التسويق والدعاية',
      assigned_device: '—',
      duties: 'إعلانات الميديا والمطبوعات وحملات الإطلاق',
      company_id: companyId,
    },
    {
      id: 'tm-4b-sameh',
      app_id: 'app-4b-unified',
      level: 'إدارة التكنولوجيا',
      person: 'سامح',
      party: 'شركتنا',
      title: 'إدارة التكنولوجيا',
      job_status: 'معيّن فعلياً',
      voip_ext: '400',
      contact: 'admin@mashawer.com.eg, info@mashawer.com.eg',
      assigned_device: 'لابتوب HP ZBook + محطة عمل HP Z440 #2 (بمكتب التكنولوجيا)',
      duties: 'إدارة التكنولوجيا والأنظمة وبريد الإدارة الرسمي',
      company_id: companyId,
    },
    {
      id: 'tm-4b-emad',
      app_id: 'app-4b-unified',
      level: 'إدارة التكنولوجيا',
      person: 'عماد',
      party: 'شركتنا',
      title: 'مهندس النظم والبنية التحتية والشبكات والسنترال',
      job_status: 'معيّن فعلياً',
      voip_ext: '401',
      contact: 'تحويلة Wave 401',
      assigned_device: 'محطة عمل HP Z440 #1 (بمكتب التكنولوجيا — Proxmox VE)',
      duties: 'إدارة الراك 27U والشبكة والفايروول ER8411 والسنترال 604A',
      company_id: companyId,
    },
    {
      id: 'tm-4b-obeid',
      app_id: 'app-4b-unified',
      level: 'إدارة التكنولوجيا',
      person: 'أحمد عبيد',
      party: 'شركتنا',
      title: 'الدعم التقني وفحص النسخ والتجارب الميدانية',
      job_status: 'معيّن فعلياً',
      voip_ext: '402',
      contact: 'تحويلة Wave 402',
      assigned_device: 'جهاز مكتبي Dell OptiPlex',
      duties: 'الدعم التقني وفحص النسخ والتجارب الميدانية',
      company_id: companyId,
    },
    {
      id: 'tm-4b-mohanad',
      app_id: 'app-4b-unified',
      level: 'إدارة التكنولوجيا',
      person: 'مهند هشام رشاد',
      party: 'شركتنا',
      title: 'مهندس برمجيات React.js / Next.js وتكنولوجيا المعلومات',
      job_status: 'على قائمة التعيينات',
      voip_ext: '403',
      contact: '01141842910 · mohandhisham4@gmail.com',
      assigned_device: 'مقترح محطة عمل ضمن توسعة التكنولوجيا',
      duties: 'تطوير واجهات React / Next.js ودعم تكنولوجيا المعلومات',
      company_id: companyId,
    },
    {
      id: 'tm-4b-cs-mostafa',
      app_id: 'app-4b-unified',
      level: 'خدمة العملاء',
      person: 'مصطفى',
      party: 'شركتنا',
      title: 'مدير الكول سنتر (Call Center Manager)',
      job_status: 'غير معيّن بعد',
      voip_ext: '500',
      contact: 'تحويلة Wave 500 (عند المباشرة)',
      assigned_device: 'بانتظار استكمال سماعات وأجهزة الكول سنتر',
      duties: 'إدارة مركز الاتصال والرد على شكاوى العملاء والكباتن',
      company_id: companyId,
    },
    {
      id: 'tm-4b-cs-safaa',
      app_id: 'app-4b-unified',
      level: 'خدمة العملاء',
      person: 'صفاء',
      party: 'شركتنا',
      title: 'خدمة العملاء (Call Center Agent)',
      job_status: 'على قائمة التعيينات',
      voip_ext: '501',
      contact: 'تحويلة Wave 501 (عند المباشرة)',
      assigned_device: 'بانتظار استكمال سماعات وأجهزة الكول سنتر',
      duties: 'خدمة العملاء ومتابعة التذاكر والمكالمات الواردة',
      company_id: companyId,
    },
    {
      id: 'tm-4b-cs-ahd',
      app_id: 'app-4b-unified',
      level: 'خدمة العملاء',
      person: 'عهد',
      party: 'شركتنا',
      title: 'خدمة العملاء (Call Center Agent)',
      job_status: 'على قائمة التعيينات',
      voip_ext: '502',
      contact: 'تحويلة Wave 502 (عند المباشرة)',
      assigned_device: 'بانتظار استكمال سماعات وأجهزة الكول سنتر',
      duties: 'خدمة العملاء ومتابعة التذاكر والمكالمات الواردة',
      company_id: companyId,
    },
    {
      id: 'tm-4b-cs-khaled',
      app_id: 'app-4b-unified',
      level: 'خدمة العملاء',
      person: 'خالد',
      party: 'شركتنا',
      title: 'خدمة العملاء (Call Center Agent)',
      job_status: 'غير معيّن بعد',
      voip_ext: '503',
      contact: 'تحويلة Wave 503 (عند المباشرة)',
      assigned_device: 'بانتظار استكمال سماعات وأجهزة الكول سنتر',
      duties: 'خدمة العملاء ومتابعة التذاكر والمكالمات الواردة',
      company_id: companyId,
    },
  ];

  // 4. Reconcile db.tables.hardware_assets against PDF Slides 3 & 6
  const existingHwById = new Map<string, Record<string, any>>(
    (db.tables.hardware_assets || []).map((r) => [String(r.id || ''), r])
  );
  const hwPatches: Record<string, Partial<Record<string, any>>> = {
    'hw-tplink-er8411': {
      location: 'غرفة السيرفرات — راك Perla 27U',
      location_room: 'غرفة السيرفرات المصفحة',
      assigned_to: 'عماد (إدارة التكنولوجيا)',
      status: 'يعمل بالموقع',
      verified_exists: true,
      verification_note: 'مؤكد بالعرض التنفيذي (الشريحة 3 و6): يعمل بالراك مع خطّي أرضي و2× ADSL وVodafone 5G',
    },
    'hw-grandstream-604a': {
      location: 'غرفة السيرفرات — راك Perla 27U (192.168.30.1)',
      location_room: 'غرفة السيرفرات المصفحة',
      assigned_to: 'عماد (إدارة التكنولوجيا)',
      status: 'يعمل بالموقع',
      verified_exists: true,
      verification_note: 'مؤكد بالعرض التنفيذي: يشغل تطبيق Wave وترابط الخط الأرضي 0225177224',
    },
    'hw-dell-r640': {
      location: 'غرفة السيرفرات — راك Perla 27U',
      location_room: 'غرفة السيرفرات المصفحة',
      assigned_to: 'إدارة التكنولوجيا (سامح / عماد)',
      status: 'يعمل بالموقع',
      verified_exists: true,
      verification_note: 'مؤكد بالعرض التنفيذي: يعمل داخل غرفة السيرفرات والراك 27U',
    },
    'hw-hp-z440-1': {
      name: 'محطة عمل HP Z440 #1 (Proxmox VE)',
      location: 'مكتب التكنولوجيا (خارج الراك)',
      location_room: 'مكتب إدارة التكنولوجيا',
      assigned_to: 'عماد',
      status: 'عهدة موظف',
      verified_exists: true,
      verification_note: 'مصحح ومؤكد بالعرض التنفيذي (الشريحة 6): بمكتب التكنولوجيا مع عماد وليس داخل الراك',
    },
    'hw-hp-z440-2': {
      name: 'محطة عمل HP Z440 #2 (3 شاشات)',
      location: 'مكتب التكنولوجيا (خارج الراك)',
      location_room: 'مكتب إدارة التكنولوجيا',
      assigned_to: 'سامح',
      assigned_email: 'admin@mashawer.com.eg',
      status: 'عهدة موظف',
      verified_exists: true,
      verification_note: 'مصحح ومؤكد بالعرض التنفيذي (الشريحة 6): بمكتب التكنولوجيا مع سامح وليس داخل الراك',
    },
    'hw-cisco-3850': {
      location: 'غرفة السيرفرات — راك Perla 27U',
      location_room: 'غرفة السيرفرات المصفحة',
      assigned_to: 'عماد (إدارة التكنولوجيا)',
      status: 'يعمل بالموقع',
      verified_exists: true,
      verification_note: 'مؤكد بالعرض التنفيذي: السويتش الرئيسي 48 منفذ داخل غرفة السيرفرات',
    },
    'hw-optiplex-x3': {
      name: 'جهاز مكتبي Dell OptiPlex 7060/7070',
      location: 'مكتب التكنولوجيا',
      location_room: 'مكتب إدارة التكنولوجيا',
      assigned_to: 'أحمد عبيد',
      status: 'عهدة موظف',
      verified_exists: true,
      verification_note: 'مؤكد بالعرض التنفيذي (الشريحة 6): عهدة أحمد عبيد للدعم التقني والتجارب الميدانية',
    },
    'hw-hp-m404n': {
      location: 'المقر الرئيسي — المعادي',
      location_room: 'منطقة الإدارة والاستقبال',
      assigned_to: 'الإدارة العامة',
      status: 'يعمل بالموقع',
      verified_exists: true,
      verification_note: 'طابعة المقر الرئيسية',
    },
    'hw-rack-perla-27u': {
      location: 'غرفة السيرفرات المصفحة',
      location_room: 'غرفة السيرفرات المصفحة',
      assigned_to: 'إدارة التكنولوجيا',
      status: 'يعمل بالموقع',
      verified_exists: true,
      verification_note: 'مؤكد بالعرض التنفيذي (الشريحة 3): راك Perla 27U و48 نقطة Cat6',
    },
    'hw-patch-panels-2x24': {
      location: 'غرفة السيرفرات — راك Perla 27U',
      location_room: 'غرفة السيرفرات المصفحة',
      assigned_to: 'إدارة التكنولوجيا',
      status: 'يعمل بالموقع',
      verified_exists: true,
      verification_note: 'مؤكد بالعرض التنفيذي (الشريحة 3): 48 نقطة Cat6 ممددة ومربوطة',
    },
    'hw-hikvision-nvr-4tb': {
      location: 'غرفة السيرفرات — راك Perla 27U',
      location_room: 'غرفة السيرفرات المصفحة',
      assigned_to: 'إدارة التكنولوجيا',
      status: 'يعمل بالموقع',
      verified_exists: true,
    },
    'hw-vodafone-5g-router': {
      name: 'راوتر Vodafone 5G (H153-381) + الشريحة #1 من 4 خطوط فودافون مشتراة',
      location: 'غرفة السيرفرات — مرتبط بـ ER8411 WAN2',
      location_room: 'غرفة السيرفرات المصفحة',
      assigned_to: 'إدارة التكنولوجيا',
      status: 'يعمل بالموقع',
      verified_exists: true,
      verification_note: 'مؤكد بالعرض التنفيذي (الشريحة 3 و6): يعمل كخط طوارئ وتوزيع أحمال',
    },
    'hw-ipook-tester-tools': {
      location: 'مكتب التكنولوجيا',
      location_room: 'مكتب إدارة التكنولوجيا',
      assigned_to: 'إدارة التكنولوجيا',
      status: 'يعمل بالموقع',
      verified_exists: true,
    },
    // Items explicitly flagged in PDF Slide 3 as NOT YET DELIVERED / PENDING
    'hw-cctv-16-cams': {
      status: 'قيد التوريد / لم تصل بعد',
      verified_exists: false,
      verification_note: 'حسب العرض التنفيذي (الشريحة 3): الكاميرات الأمنية لم تصل للمقر بعد',
    },
    'hw-zkteco-biometric': {
      status: 'قيد التوريد / لم تصل بعد',
      verified_exists: false,
      verification_note: 'حسب العرض التنفيذي (الشريحة 3): جهاز البصمة لم يصل للمقر بعد',
    },
    'hw-honeywell-fire-panel': {
      name: 'منظومة الإنذار وطفايات الحريق (Honeywell 8-Zone Fire Panel + طفايات)',
      status: 'قيد التوريد / لم تصل بعد',
      verified_exists: false,
      verification_note: 'حسب العرض التنفيذي (الشريحة 3): طفايات الحريق وأجهزة الإنذار لم تصل بعد',
    },
    'hw-ubiquiti-unifi-ap': {
      name: 'نقاط بث واي فاي لتغطية المقر (Access Points)',
      status: 'قيد التوريد / لم تصل بعد',
      verified_exists: false,
      verification_note: 'حسب العرض التنفيذي (الشريحة 3): نقاط Access Point لتغطية الواي فاي لم تصل بعد',
    },
    'hw-ups-1500va-pending': {
      status: 'قيد التوريد / لم تصل بعد',
      verified_exists: false,
      verification_note: 'حسب العرض التنفيذي (الشريحة 3 و11): الـ UPS لم يصل بعد ومدرج ضمن احتياجات التجهيز',
    },
  };

  const mergedHw: Array<Record<string, any>> = Array.from(existingHwById.values()).map((row) => {
    const patch = hwPatches[String(row.id || '')];
    return patch ? { ...row, ...patch, company_id: companyId } : row;
  });

  const additionalPdfHw: Array<Record<string, any>> = [
    {
      id: 'hw-laptop-dell3550-hany',
      asset_code: 'HQ-HW-19',
      name: 'لابتوب Dell 3550 — الإدارة المالية',
      category: 'لابتوب',
      specs: 'Dell Latitude / Vostro 3550 Business Laptop',
      location: 'مكتب الإدارة المالية',
      location_room: 'الإدارة المالية',
      assigned_to: 'هاني',
      assigned_email: 'finance@mashawer.com.eg',
      vendor: 'عهدة أصول الشركة',
      status: 'عهدة موظف',
      verified_exists: true,
      verification_note: 'مؤكد بالعرض التنفيذي (الشريحة 6): عهدة المدير المالي هاني + Wave 200',
      company_id: companyId,
    },
    {
      id: 'hw-laptop-dell3550-mowaffaq',
      asset_code: 'HQ-HW-20',
      name: 'لابتوب Dell 3550 — التشغيل الميداني',
      category: 'لابتوب',
      specs: 'Dell Latitude / Vostro 3550 Business Laptop',
      location: 'مكتب إدارة العمليات',
      location_room: 'إدارة العمليات',
      assigned_to: 'موفق',
      assigned_email: 'support@mashawer.com.eg',
      vendor: 'عهدة أصول الشركة',
      status: 'عهدة موظف',
      verified_exists: true,
      verification_note: 'مؤكد بالعرض التنفيذي (الشريحة 6): عهدة قائد التشغيل الميداني موفق + Wave 701',
      company_id: companyId,
    },
    {
      id: 'hw-laptop-dell3550-amr',
      asset_code: 'HQ-HW-21',
      name: 'لابتوب Dell 3550 — قيادة أسطول 4B',
      category: 'لابتوب',
      specs: 'Dell Latitude / Vostro 3550 Business Laptop',
      location: 'مكتب إدارة العمليات',
      location_room: 'إدارة العمليات (4B)',
      assigned_to: 'عمرو',
      assigned_email: 'operations@mashawer.com.eg',
      vendor: 'عهدة أصول الشركة',
      status: 'عهدة موظف',
      verified_exists: true,
      verification_note: 'مؤكد بالعرض التنفيذي (الشريحة 6): عهدة قائد أسطول 4B عمرو + Wave 700',
      company_id: companyId,
    },
    {
      id: 'hw-laptop-zbook-sameh',
      asset_code: 'HQ-HW-22',
      name: 'لابتوب HP ZBook Mobile Workstation',
      category: 'لابتوب',
      specs: 'HP ZBook Workstation Laptop',
      location: 'مكتب التكنولوجيا',
      location_room: 'مكتب إدارة التكنولوجيا',
      assigned_to: 'سامح',
      assigned_email: 'admin@mashawer.com.eg',
      vendor: 'عهدة أصول الشركة',
      status: 'عهدة موظف',
      verified_exists: true,
      verification_note: 'مؤكد بالعرض التنفيذي (الشريحة 3 و6): عهدة إدارة التكنولوجيا سامح مع Z440 #2 + Wave 400',
      company_id: companyId,
    },
    {
      id: 'hw-generator-pending',
      asset_code: 'HQ-HW-23',
      name: 'مولد كهرباء احتياطي (Generator) لطوارئ المقر وغرفة السيرفرات',
      category: 'طاقة وUPS',
      specs: 'تأمين استمرارية الكهرباء للمقر الرئيسي والراك 27U والسنترال',
      location: 'المقر الرئيسي (قيد التوريد)',
      location_room: 'المقر الرئيسي بالمعادي',
      assigned_to: 'بانتظار التوريد',
      vendor: 'قيد التحديد',
      status: 'قيد التوريد / لم تصل بعد',
      verified_exists: false,
      verification_note: 'حسب العرض التنفيذي (الشريحة 3 و11): لم يصل بعد ومطلوب قبل الإطلاق الكامل',
      company_id: companyId,
    },
    {
      id: 'hw-pc-expansion-pending',
      asset_code: 'HQ-HW-24',
      name: 'باقي أجهزة الكمبيوتر المكتبية للموظفين وخدمة العملاء (+5 PCs)',
      category: 'كمبيوتر PC / Workstation',
      specs: 'تجهيز مقاعد فريق خدمة العملاء والكول سنتر والتوسعة الوظيفية',
      location: 'القاعة الكبرى / الكول سنتر (قيد التوريد)',
      location_room: 'القاعة المفتوحة وخدمة العملاء',
      assigned_to: 'قيد التعيين / خدمة العملاء',
      vendor: 'قيد التحديد',
      status: 'قيد التوريد / لم تصل بعد',
      verified_exists: false,
      verification_note: 'حسب العرض التنفيذي (الشريحة 3): مطلوب لشراء باقي أجهزة الموظفين قبل التشغيل الكامل',
      company_id: companyId,
    },
    {
      id: 'hw-headsets-cs-pending',
      asset_code: 'HQ-HW-25',
      name: 'سماعات الرأس الاحترافية للكول سنتر (Call Center Headsets)',
      category: 'هاتف IP / سنترال',
      specs: 'USB / RJ9 Noise-Canceling Headsets متوافقة مع Wave 500–503',
      location: 'قسم خدمة العملاء (قيد التوريد)',
      location_room: 'مكاتب خدمة العملاء',
      assigned_to: 'فريق خدمة العملاء (500–503)',
      vendor: 'قيد التحديد',
      status: 'قيد التوريد / لم تصل بعد',
      verified_exists: false,
      verification_note: 'حسب العرض التنفيذي (الشريحة 3): مطلوبة لتشغيل تحويلات خدمة العملاء على Wave',
      company_id: companyId,
    },
  ];

  for (const item of additionalPdfHw) {
    if (!existingHwById.has(item.id)) {
      mergedHw.push(item);
    }
  }
  db.tables.hardware_assets = mergedHw;

  // 5. Align Vodafone 4 SIMs note in db.tables.telecom_lines with PDF Slide 6
  if (Array.isArray(db.tables.telecom_lines)) {
    db.tables.telecom_lines = db.tables.telecom_lines.map((ln) => {
      const id = String(ln.id || '');
      if (id === 'line-vf-5g-live') {
        return {
          ...ln,
          name: 'شريحة فودافون 5G (الشريحة #1 من 4 خطوط مشتراة)',
          notes: 'الشريحة الأولى داخل راوتر Vodafone 5G H153-381 كخط طوارئ وتوزيع أحمال',
        };
      }
      if (id === 'line-vf-oct-1' || id === 'line-vf-oct-2' || id === 'line-vf-oct-3') {
        const idxLabel = id.endsWith('1') ? '1/3' : id.endsWith('2') ? '2/3' : '3/3';
        return {
          ...ln,
          service: `WhatsApp Business & Meta Business (${idxLabel})`,
          notes: 'أحد الخطوط الـ 3 المشتراة والمخصصة لحسابات WhatsApp Business وMeta Business للتطبيقات (حسب العرض التنفيذي الشريحة 6).',
        };
      }
      return ln;
    });
  }

  db.phase8PdfApprovedCrmSyncVersion = 1;
}

export function applyPhase9AcademicCleanSync(db: CrmRuntimeDatabase): void {
  const companyId = db.companySettings?.companyId || 'default-company';

  // 1. Clean Company Settings identity & projects (only active 4B + Maadi HQ)
  if (db.companySettings) {
    db.companySettings.companyName = 'مشاوير للمنصات الرقمية';
    db.companySettings.companyTagline =
      'المنظومة الموحدة لإدارة تطبيق 4B والعمليات التشغيلية والمقر الرئيسي بالمعادي';
    db.companySettings.legalName = 'شركة مشاوير للمنصات الرقمية وخدمات النقل الذكي ذ.م.م';
    db.companySettings.commercialRegister = '662709268';
    db.companySettings.projects = [
      {
        id: 'proj-4b-unified',
        code: '4B',
        name: 'تطبيق 4B الموحد (الركاب والكباتن ولوحة العمليات)',
      },
      {
        id: 'proj-maadi-hq',
        code: 'MAADI-HQ',
        name: 'البنية التحتية وغرفة الخوادم بمقر المعادي',
      },
    ];
  }

  // 2. Purge all unapproved / postponed future projects & isolated archive backlog
  db.tables.future_projects = [];
  db.tables.tourism_suppliers = [];
  db.historicalArchiveItems = [];
  db.archiveQuestions = [];
  db.archiveDecisionLogs = [];

  // 3. Replace stale December / discussion-question marketing topics with clean approved 4B tracks
  db.tables.marketing_topics = [
    {
      id: 'mkt-4b-launch-21jan',
      company_id: companyId,
      title: 'خطة الإطلاق الرسمي لتطبيق 4B الموحد (21 يناير)',
      app_code: '4B',
      rollout_month: 'يناير 2027',
      owner: 'محمد محسن',
      status: 'معتمد للنشر',
      notes: 'تنسيق الحملة الإعلانية والافتتاحية بالتزامن مع موعد الإطلاق المعتمد في 21 يناير.',
    },
    {
      id: 'mkt-4b-brand-identity',
      company_id: companyId,
      title: 'توحيد الهوية البصرية لشعار 4B وإنتاج المقاطع التعريفية',
      app_code: '4B',
      rollout_month: 'يناير 2027',
      owner: 'محمد محسن',
      status: 'جاري التجهيز',
      notes: 'إعداد المواد البصرية والريلز الخاصة بميزة المزايدة العادلة وحماية الخصوصية.',
    },
    {
      id: 'mkt-4b-captains-onboard',
      company_id: companyId,
      title: 'حملة استقطاب الكباتن الأوائل وفحص الجاهزية الميدانية',
      app_code: '4B',
      rollout_month: 'يناير 2027',
      owner: 'عمرو وموفق',
      status: 'جاري التجهيز',
      notes: 'ربط تسجيل الكباتن الجدد عبر بوابة الشركاء الميدانيين (ورشة المقطم ومغسلة بيرفكت).',
    },
    {
      id: 'mkt-4b-b2b-vouchers',
      company_id: companyId,
      title: 'تسويق باقات الشركات والكوبونات مسبقة الدفع (B2B)',
      app_code: '4B',
      rollout_month: 'يناير 2027',
      owner: 'هاني ومحمد محسن',
      status: 'معتمد للنشر',
      notes: 'تجهيز عروض الرحلات مسبقة الدفع ورموز الاسترداد للشركات والمؤسسات المتعاقدة.',
    },
    {
      id: 'mkt-4b-social-cs',
      company_id: companyId,
      title: 'تشغيل منصات التواصل الاجتماعي وربطها بخدمة العملاء',
      app_code: '4B',
      rollout_month: 'يناير 2027',
      owner: 'بسام ومحمد محسن',
      status: 'جاري التجهيز',
      notes: 'توجيه رسائل واستفسارات الركاب والكباتن إلى فريق خدمة العملاء بمقر المعادي.',
    },
  ];

  // 4. Clean decisions_log: drop cancelled / superseded items and align wording cleanly
  if (Array.isArray(db.tables.decisions_log)) {
    const droppedDecisionIds = new Set(['dec-001', 'dec-021', 'dec-024']);
    const cleanedDecisions: Array<Record<string, any>> = [];
    const seenQNums = new Set<number>();

    for (const d of db.tables.decisions_log) {
      const id = String(d.id || '');
      if (droppedDecisionIds.has(id) || d.resolution_status === 'cancelled') continue;
      const qNum = Number(d.question_num || 0);
      if (qNum > 0 && seenQNums.has(qNum)) continue;
      if (qNum > 0) seenQNums.add(qNum);

      let nextRow: Record<string, any> = { ...d, resolution_status: 'answered' };
      if (id === 'dec-007') {
        nextRow = {
          ...nextRow,
          question_text: 'التاريخ المعتمد للإطلاق الرسمي لتطبيق 4B الموحد:',
          final_decision: 'الإطلاق الفعلي لتطبيق 4B الموحد في 21 يناير وفق خطة الجاهزية المعتمدة.',
          decision: 'الإطلاق الفعلي في 21 يناير 2027.',
        };
      }
      if (id === 'dec-023') {
        nextRow = {
          ...nextRow,
          question_text: 'البيانات الضريبية والسجل التجاري لشركة مشاوير للمنصات الرقمية:',
          final_decision: 'البطاقة الضريبية (757315518) والسجل التجاري (662709268) معتمدان بالملف الرسمي.',
        };
      }
      if (id === 'dec-030') {
        nextRow = {
          ...nextRow,
          question_text: 'هيكل الحسابات المعتمدة داخل منظومة 4B CRM وتوثيق السرية (NDA):',
          final_decision: 'اعتماد 11 حساباً للموظفين المعينين فعلياً مع إبقاء 6 مرشحين قيد الانتظار.',
        };
      }
      if (id === 'dec-031') {
        nextRow = {
          ...nextRow,
          question_text: 'خطة ترقيم تحويلات السنترال الداخلي Grandstream UCM6304A:',
          final_decision: 'التحويلات النشطة المعتمدة: 100 و200 و300 و400 و401 و500-503 و700-701.',
        };
      }
      cleanedDecisions.push(nextRow);
    }
    db.tables.decisions_log = cleanedDecisions;
  }

  // 5. Clean & deduplicate taskAssignments + trim obsolete checklist entries
  if (Array.isArray(db.taskAssignments)) {
    const blockedTaskIds = new Set([
      'TASK-M6',
      'tsk-reg-201',
      'tsk-reg-211',
      'tsk-reg-213',
      'tsk-reg-219',
      'tsk-reg-240',
      'tsk-reg-362',
      'tsk-reg-365',
      'tsk-jt-098',
      'tsk-jt-099',
      'tsk-q26-054',
      'tsk-q26-081',
      'tsk-q26-084',
      'tsk-conf-02',
      'tsk-conf-04',
      'tsk-exec-04',
      'tsk-inq-01',
      'tsk-inq-08',
      'tsk-arc-04',
    ]);
    const blockedTaskRegex = /^(tsk-dec-dec-|tsk-conf-|tsk-inq-|tsk-arc-)/i;
    const staleTextRegex = /(موضوع قابل للنقاش|التطبيقات الثلاثة|دارو|وكالة|DARO|WIKALA|ديسمبر 2026|المهندس محمد الحلو|\[تضارب\]|\[استفسار\]|\[مؤرشف\]|تجريبي)/i;

    const seenTitles = new Set<string>();
    const cleanedTasks: TaskAssignmentRecord[] = [];

    for (const rawTask of db.taskAssignments) {
      const id = String(rawTask.id || '');
      const cat = String(rawTask.category || '').trim();
      if (cat === 'أفكار ومواضيع نقاش') continue;
      if (blockedTaskIds.has(id) || blockedTaskRegex.test(id)) continue;

      let taskTitle = String(rawTask.taskTitle || '').trim();
      if (!taskTitle) continue;
      if (!id.startsWith('TASK-M') && staleTextRegex.test(taskTitle)) continue;

      // Strip planning/bracket prefixes cleanly
      taskTitle = taskTitle
        .replace(/^\[(Q26-\d+|q-\d+|تحقق|مهمة)\]\s*/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      if (id === 'TASK-M8') {
        taskTitle = 'خطة التدشين التسويقي لتطبيق 4B الموحد (إطلاق 21 يناير)';
      }

      const normKey = taskTitle.replace(/[\s\-_:]+/g, '').toLowerCase();
      if (seenTitles.has(normKey)) continue;
      seenTitles.add(normKey);

      let checklistItems = Array.isArray(rawTask.checklistItems) ? rawTask.checklistItems : [];
      if (checklistItems.length > 0) {
        const seenChk = new Set<string>();
        checklistItems = checklistItems
          .filter((c) => {
            const cText = String(c.text || '').trim();
            if (!cText) return false;
            if (/^\[(Q26-|q-|DEC-|تضارب|استفسار|تحقق)/i.test(cText)) return false;
            if (/(DARO|WIKALA|دارو|وكالة|التطبيقات الثلاثة|تجريبي|ديسمبر 2026)/i.test(cText)) return false;
            return true;
          })
          .map((c) => ({
            ...c,
            text: String(c.text || '')
              .replace(/^\[[^\]]+\]\s*/g, '')
              .replace(/\s+/g, ' ')
              .trim(),
          }))
          .filter((c) => {
            const k = c.text.toLowerCase();
            if (seenChk.has(k)) return false;
            seenChk.add(k);
            return true;
          });
      }

      const notificationNote = id.startsWith('TASK-M')
        ? `مهمة تشغيلية رئيسية تضم ${checklistItems.length} بند متابعة معتمد.`
        : String(rawTask.notificationNote || '')
            .replace(/\s*\|\s*المرجع:.*$/g, '')
            .replace(/وفق إجابات بنك الأسئلة المعتمدة/g, 'معتمدة إدارياً')
            .trim() || 'مهمة تشغيلية معتمدة';

      cleanedTasks.push({
        ...rawTask,
        taskTitle,
        notificationNote,
        checklistItems,
      });
    }

    db.taskAssignments = cleanedTasks;
  }

  // 6. Clean invoices: remove duplicate/tentative conflicting estimates and polish notes
  if (Array.isArray(db.tables.invoices)) {
    const dropInvoiceIds = new Set([
      'inv-qts-1219',
      'inv-redline-126',
      'inv-tiba-0076',
      'inv-menshawy-1096',
    ]);
    db.tables.invoices = db.tables.invoices
      .filter((inv) => !dropInvoiceIds.has(String(inv.id || '')))
      .map((inv) => {
        const id = String(inv.id || '');
        if (id === 'inv-qts-1169') {
          return {
            ...inv,
            title: 'فاتورة QTS الضريبية #1169 (تجهيزات ومعدات السيرفر)',
            notes: 'فاتورة مسجلة بسجل الضرائب ETA بقيمة 96,295.80 ج.م بتاريخ 2026-06-21.',
          };
        }
        if (id === 'inv-we-cloud-waf') {
          return {
            ...inv,
            title: 'أمر شراء WE السحابي + F5 WAF (#6078933 — الالتزام السنوي)',
            notes: 'التزام سحابي سنوي مفوتر دورياً عبر فواتير WE الرسمية (مثل #E-2359364).',
          };
        }
        return inv;
      });
  }

  // 7. Deduplicate & clean companyApprovedRecords
  if (Array.isArray(db.companyApprovedRecords)) {
    const seenRecs = new Set<string>();
    db.companyApprovedRecords = db.companyApprovedRecords
      .filter((r) => {
        const blob = `${r.title || ''} ${r.valueSummary || ''} ${JSON.stringify(r.structuredData || {})}`;
        if (/(DARO|WIKALA|دارو|وكالة|التطبيقات الثلاثة|NOUB-CRM|قابل للنقاش|تجريبي)/i.test(blob)) {
          return false;
        }
        const key = String(r.title || '').trim().toLowerCase();
        if (!key || seenRecs.has(key)) return false;
        seenRecs.add(key);
        return true;
      });
  }

  // 8. Clean wording inside providers, suppliers, backup_jobs, infra_handover_timeline
  if (Array.isArray(db.tables.providers)) {
    db.tables.providers = db.tables.providers.map((p) => {
      if (p.id === 'prov-supabase') {
        return { ...p, notes: 'نشط ومربوط بمنظومة 4B CRM وقاعدة البيانات الموحدة.' };
      }
      if (p.id === 'prov-figma-design') {
        return { ...p, notes: 'نسبة إنجاز التصاميم 90% لتطبيق 4B الموحد.' };
      }
      return p;
    });
  }

  if (Array.isArray(db.tables.suppliers)) {
    db.tables.suppliers = db.tables.suppliers.map((s) =>
      s.id === 'sup-menshawy'
        ? { ...s, notes: 'مورد مستلزمات ومهمات البنية التحتية.' }
        : s
    );
  }

  if (Array.isArray(db.tables.backup_jobs)) {
    db.tables.backup_jobs = db.tables.backup_jobs.map((b) => {
      if (b.id === 'bkp-4b-pg') {
        return { ...b, notes: 'نسخة احتياطية يومية تلقائية مع اختبار دوري للاستعادة قبل الإطلاق.' };
      }
      if (b.id === 'bkp-supabase-crm') {
        return { ...b, notes: 'نسخة احتياطية يومية من الجداول التشغيلية وسجلات المنظومة.' };
      }
      return b;
    });
  }

  if (Array.isArray(db.tables.infra_handover_timeline)) {
    db.tables.infra_handover_timeline = db.tables.infra_handover_timeline.map((step) => {
      if (step.id === 'infra-step-07') {
        return {
          ...step,
          title: 'تشغيل منظومة كاميرات Hikvision NVR 16ch والطابعة الشبكية والربط السلكي',
        };
      }
      if (step.id === 'infra-step-09') {
        return {
          ...step,
          title: 'استكمال توريد جهاز البصمة وAccess Points وUPS والمولد وسماعات الكول سنتر',
        };
      }
      return step;
    });
  }

  db.phase9AcademicCleanSyncVersion = 1;
}

export function applyPhase10ZeroStaticCopySync(db: CrmRuntimeDatabase): void {
  if (Array.isArray(db.taskAssignments)) {
    db.taskAssignments = db.taskAssignments.map((t) => {
      const note = String(t.notificationNote || '').trim();
      const isBoilerplateNote =
        !note ||
        /(تضم\s+\d+\s+بند|مهمة\s+(تشغيلية|مجمعة)\s+رئيسية|مهمة\s+مستقلة\s+معتمدة|التوزيع\s+المعتمد\s+في\s+بنك\s+الأسئلة)/i.test(
          note
        );
      const nextAssignedBy =
        t.assignedBy && String(t.assignedBy).includes('بنك الأسئلة')
          ? 'المشرف العام'
          : t.assignedBy;
      return {
        ...t,
        notificationNote: isBoilerplateNote ? '' : note,
        assignedBy: nextAssignedBy,
      };
    });
  }

  if (Array.isArray(db.tables?.apps)) {
    db.tables.apps = db.tables.apps.map((app) => ({
      ...app,
      description: 'تطبيق 4B الموحد للركاب والكباتن ولوحة العمليات',
      platforms: 'Android · iOS · Web Admin',
      status: String(app.status || '').includes('تجريبي') ? 'جاري — إطلاق 21 يناير' : app.status,
    }));
  }

  if (Array.isArray(db.tables?.deliverables)) {
    db.tables.deliverables = db.tables.deliverables.map((d) => ({
      ...d,
      notes: d.notes
        ? String(d.notes).replace(/مراحل الاستلام الخمس/g, 'مراحل الاستلام')
        : d.notes,
    }));
  }

  if (Array.isArray(db.tables?.telecom_lines)) {
    db.tables.telecom_lines = db.tables.telecom_lines.map((ln) => ({
      ...ln,
      notes: ln.notes
        ? String(ln.notes).replace(/(الـ?\s*3\s*شرائح|ثلاثة خطوط)/g, 'شرائح')
        : ln.notes,
    }));
  }

  db.phase10ZeroStaticCopySyncVersion = 1;
}

export function applyPhase11MasterConsolidation(db: CrmRuntimeDatabase): void {
  const companyId = db.companySettings?.companyId || 'default-company';
  const now = new Date().toISOString();

  const superAdmin =
    (db.users || []).find((u) => u.id === 'eng-sameh' || String(u.username || '').toLowerCase() === 'sameh') ||
    (db.users || []).find((u) => u.isSuperAdmin && u.active) ||
    (db.users || []).find((u) => u.roleCategory === 'super_admin');
  const saId = superAdmin?.id || 'eng-sameh';
  const saName = superAdmin?.displayLabel || 'سامح';

  if (!db.tables) db.tables = {} as any;

  // 1. Consolidate all tasks into 5 crisp master tasks assigned exclusively to Super Admin
  db.taskAssignments = [
    {
      id: 'TASK-CORE-01',
      companyId,
      taskTitle: 'تجهيز مقر المعادي والراك والشبكة والكاميرات والسنترال',
      category: 'البنية التحتية ومقر المعادي',
      assigneeUserId: saId,
      assigneeUserIds: [saId],
      assigneeName: saName,
      assignedBy: 'المشرف العام',
      assignedToSuperadmin: true,
      priority: 'عالية',
      status: 'مكتمل',
      progressPct: 80,
      startDate: '2026-08-01',
      dueDate: '2026-12-25',
      notificationNote: '',
      assigneeResponseNote: '',
      executionUpdates: [],
      checklistItems: [
        {
          id: 'chk-core-01-1',
          text: 'تأسيس مقر المعادي وغرفة السيرفر والراك 27U وسويتش Cisco 3850',
          done: true,
          completedBy: saName,
          completedAt: now,
        },
        {
          id: 'chk-core-01-2',
          text: 'تشغيل سيرفر Dell R640 ومحطات HP Z440 وشبكة المقر',
          done: true,
          completedBy: saName,
          completedAt: now,
        },
        {
          id: 'chk-core-01-3',
          text: 'تشغيل الإنترنت WE + فودافون 5G والسنترال 604A وكاميرات Hikvision',
          done: true,
          completedBy: saName,
          completedAt: now,
        },
        {
          id: 'chk-core-01-4',
          text: 'تفعيل WE Cloud وF5 WAF وSSL VPN وبريد Zoho والنطاق الرسمي',
          done: true,
          completedBy: saName,
          completedAt: now,
        },
        {
          id: 'chk-core-01-5',
          text: 'متبقي: استكمال UPS والبصمة وAccess Points وسماعات الكول سنتر',
          done: false,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'TASK-CORE-02',
      companyId,
      taskTitle: 'استلام تطبيق 4B والسورس كود والنشر بالمتاجر (21 يناير)',
      category: 'تطوير واستلام 4B',
      assigneeUserId: saId,
      assigneeUserIds: [saId],
      assigneeName: saName,
      assignedBy: 'المشرف العام',
      assignedToSuperadmin: true,
      priority: 'حرجة',
      status: 'جاري',
      progressPct: 25,
      startDate: '2026-10-01',
      dueDate: '2027-01-21',
      notificationNote: '',
      assigneeResponseNote: '',
      executionUpdates: [],
      checklistItems: [
        {
          id: 'chk-core-02-1',
          text: 'اعتماد الشاشات والهوية البصرية لتطبيق 4B الموحد',
          done: true,
          completedBy: saName,
          completedAt: now,
        },
        {
          id: 'chk-core-02-2',
          text: 'استلام السورس كود وملفات APK/AAB والتوثيق من قيمة تك',
          done: false,
        },
        {
          id: 'chk-core-02-3',
          text: 'ربط الدفع والرسائل والخرائط وCompreFace وLTRA واختبار الضغط',
          done: false,
        },
        {
          id: 'chk-core-02-4',
          text: 'رفع التطبيق على Google Play وApp Store للتدشين 21 يناير',
          done: false,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'TASK-CORE-03',
      companyId,
      taskTitle: 'ملف التراخيص وخطابات LTRA والعقود القانونية',
      category: 'الشؤون القانونية والتراخيص',
      assigneeUserId: saId,
      assigneeUserIds: [saId],
      assigneeName: saName,
      assignedBy: 'المشرف العام',
      assignedToSuperadmin: true,
      priority: 'حرجة',
      status: 'جاري',
      progressPct: 25,
      startDate: '2026-10-01',
      dueDate: '2027-01-15',
      notificationNote: '',
      assigneeResponseNote: '',
      executionUpdates: [],
      checklistItems: [
        {
          id: 'chk-core-03-1',
          text: 'استكمال ملف ترخيص النقل الذكي LTRA والتوافق التنظيمي',
          done: false,
        },
        {
          id: 'chk-core-03-2',
          text: 'توثيق عقود العمل والـ NDA ونقل الملكية الفكرية',
          done: false,
        },
        {
          id: 'chk-core-03-3',
          text: 'مراجعة الوضع القانوني والتسوية النهائية مع شركة قيمة تك',
          done: false,
        },
        {
          id: 'chk-core-03-4',
          text: 'اعتماد سياسة الخصوصية وشروط الاستخدام الرسمية',
          done: true,
          completedBy: saName,
          completedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'TASK-CORE-04',
      companyId,
      taskTitle: 'تشغيل الشركاء الميدانيين وباقات B2B والتسويق',
      category: 'التشغيل والشركاء والتسويق',
      assigneeUserId: saId,
      assigneeUserIds: [saId],
      assigneeName: saName,
      assignedBy: 'المشرف العام',
      assignedToSuperadmin: true,
      priority: 'عالية',
      status: 'جاري',
      progressPct: 33,
      startDate: '2026-11-01',
      dueDate: '2027-01-21',
      notificationNote: '',
      assigneeResponseNote: '',
      executionUpdates: [],
      checklistItems: [
        {
          id: 'chk-core-04-1',
          text: 'تفعيل مراكز الفحص الشريكة واعتماد مركبات الكباتن عبر CRM',
          done: true,
          completedBy: saName,
          completedAt: now,
        },
        {
          id: 'chk-core-04-2',
          text: 'إعداد عروض باقات B2B للشركات والمصانع (لامبادا وأوشن فودز)',
          done: false,
        },
        {
          id: 'chk-core-04-3',
          text: 'تدشين الحملة التسويقية والهوية والصفحات الرسمية لإطلاق 21 يناير',
          done: false,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'TASK-CORE-05',
      companyId,
      taskTitle: 'المراجعة المالية والفواتير والاشتراكات السحابية',
      category: 'الإدارة المالية والفواتير',
      assigneeUserId: saId,
      assigneeUserIds: [saId],
      assigneeName: saName,
      assignedBy: 'المشرف العام',
      assignedToSuperadmin: true,
      priority: 'عالية',
      status: 'جاري',
      progressPct: 33,
      startDate: '2026-10-01',
      dueDate: '2027-01-15',
      notificationNote: '',
      assigneeResponseNote: '',
      executionUpdates: [],
      checklistItems: [
        {
          id: 'chk-core-05-1',
          text: 'مطابقة الفواتير الضريبية والإيجارات والأصول الثابتة بالمقر',
          done: true,
          completedBy: saName,
          completedAt: now,
        },
        {
          id: 'chk-core-05-2',
          text: 'اعتماد وسيلة الدفع المؤسسية لاشتراكات المتاجر والسحابة والخرائط',
          done: false,
        },
        {
          id: 'chk-core-05-3',
          text: 'جدولة سداد مستحقات WE Cloud وF5 WAF وإعداد التقارير الضريبية',
          done: false,
        },
      ],
      createdAt: now,
      updatedAt: now,
    },
  ];

  // 2. Consolidate app-4b-unified deliverables to 10 crisp items (2 per stage x 5 stages)
  db.tables.deliverables = [
    {
      id: 'dlv-4b-01',
      app_id: 'app-4b-unified',
      stage: 'التخطيط والمتطلبات',
      item: 'اعتماد وثيقة المتطلبات PRD ودورة الرحلة',
      owner: 'المشرف العام',
      status: 'تم الاستلام',
      progress_pct: 100,
      acceptance: 'اجتاز',
      end_date: '2026-12-20',
      notes: '',
      company_id: companyId,
    },
    {
      id: 'dlv-4b-02',
      app_id: 'app-4b-unified',
      stage: 'التخطيط والمتطلبات',
      item: 'اعتماد تسعير الرحلات وهيكلة الأسطول والكباتن',
      owner: 'المشرف العام',
      status: 'تم الاستلام',
      progress_pct: 100,
      acceptance: 'اجتاز',
      end_date: '2026-12-20',
      notes: '',
      company_id: companyId,
    },
    {
      id: 'dlv-4b-03',
      app_id: 'app-4b-unified',
      stage: 'التصميم',
      item: 'اعتماد الهوية البصرية وشاشات الراكب والكابتن',
      owner: 'المشرف العام',
      status: 'تم الاستلام',
      progress_pct: 100,
      acceptance: 'اجتاز',
      end_date: '2026-12-20',
      notes: '',
      company_id: companyId,
    },
    {
      id: 'dlv-4b-04',
      app_id: 'app-4b-unified',
      stage: 'التصميم',
      item: 'اعتماد لوحة العمليات والنموذج التفاعلي',
      owner: 'المشرف العام',
      status: 'تم الاستلام',
      progress_pct: 100,
      acceptance: 'اجتاز',
      end_date: '2026-12-20',
      notes: '',
      company_id: companyId,
    },
    {
      id: 'dlv-4b-05',
      app_id: 'app-4b-unified',
      stage: 'التطوير',
      item: 'برمجة الواجهة الخلفية وقاعدة البيانات وGPS',
      owner: 'المشرف العام',
      status: 'جاري',
      progress_pct: 65,
      acceptance: 'لم يُختبر',
      end_date: '2027-01-05',
      notes: '',
      company_id: companyId,
    },
    {
      id: 'dlv-4b-06',
      app_id: 'app-4b-unified',
      stage: 'التطوير',
      item: 'تكامل الدفع والرسائل والخرائط وCompreFace وLTRA',
      owner: 'المشرف العام',
      status: 'جاري',
      progress_pct: 50,
      acceptance: 'لم يُختبر',
      end_date: '2027-01-10',
      notes: '',
      company_id: companyId,
    },
    {
      id: 'dlv-4b-07',
      app_id: 'app-4b-unified',
      stage: 'الاختبار والجودة',
      item: 'فحص الأمان واختبار الضغط والأداء الميداني',
      owner: 'المشرف العام',
      status: 'لم يبدأ',
      progress_pct: 0,
      acceptance: 'لم يُختبر',
      end_date: '2027-01-15',
      notes: '',
      company_id: companyId,
    },
    {
      id: 'dlv-4b-08',
      app_id: 'app-4b-unified',
      stage: 'الاختبار والجودة',
      item: 'استلام السورس كود وملفات APK/AAB والتوثيق',
      owner: 'المشرف العام',
      status: 'لم يبدأ',
      progress_pct: 0,
      acceptance: 'لم يُختبر',
      end_date: '2027-01-15',
      notes: '',
      company_id: companyId,
    },
    {
      id: 'dlv-4b-09',
      app_id: 'app-4b-unified',
      stage: 'الإطلاق والتشغيل',
      item: 'نشر التطبيق على Google Play وApp Store',
      owner: 'المشرف العام',
      status: 'لم يبدأ',
      progress_pct: 0,
      acceptance: 'لم يُختبر',
      end_date: '2027-01-18',
      notes: '',
      company_id: companyId,
    },
    {
      id: 'dlv-4b-10',
      app_id: 'app-4b-unified',
      stage: 'الإطلاق والتشغيل',
      item: 'التدشين التشغيلي الفعلي بتاريخ 21 يناير',
      owner: 'المشرف العام',
      status: 'لم يبدأ',
      progress_pct: 0,
      acceptance: 'لم يُختبر',
      end_date: '2027-01-21',
      notes: '',
      company_id: companyId,
    },
  ];
  db.deliverablesMigrated4BVersion = 2;

  // 3. Consolidate infra_handover_timeline into 6 crisp steps
  db.tables.infra_handover_timeline = [
    {
      id: 'infra-01',
      orderNum: 1,
      phaseTag: 'المرحلة 1 · التأسيس',
      title: 'تأسيس مقر المعادي وغرفة السيرفر والراك 27U وسويتش Cisco 3850',
      details: '',
      category: 'تأسيس_وغرفة',
      owner: 'المشرف العام',
      status: 'مكتمل',
      progressPct: 100,
      relatedAsset: 'Rack 27U · Cisco 3850',
      company_id: companyId,
      updated_at: now,
    },
    {
      id: 'infra-02',
      orderNum: 2,
      phaseTag: 'المرحلة 2 · الخوادم',
      title: 'تشغيل سيرفر Dell R640 ومحطات HP Z440 وأجهزة الموظفين',
      details: '',
      category: 'خوادم_وأجهزة',
      owner: 'المشرف العام',
      status: 'مكتمل',
      progressPct: 100,
      relatedAsset: 'Dell R640 · HP Z440',
      company_id: companyId,
      updated_at: now,
    },
    {
      id: 'infra-03',
      orderNum: 3,
      phaseTag: 'المرحلة 3 · الشبكات',
      title: 'تشغيل راوتر ER8411 وخطوط WE وStatic IP وفودافون 5G والشرائح',
      details: '',
      category: 'شبكات_واتصالات',
      owner: 'المشرف العام',
      status: 'مكتمل',
      progressPct: 100,
      relatedAsset: 'ER8411 · WE Fiber · 5G',
      company_id: companyId,
      updated_at: now,
    },
    {
      id: 'infra-04',
      orderNum: 4,
      phaseTag: 'المرحلة 4 · السنترال والأمان',
      title: 'تشغيل سنترال 604A وكاميرات Hikvision 16ch والطابعة الشبكية',
      details: '',
      category: 'سنترال_وأمان',
      owner: 'المشرف العام',
      status: 'مكتمل',
      progressPct: 100,
      relatedAsset: 'UCM6304A · Hikvision NVR',
      company_id: companyId,
      updated_at: now,
    },
    {
      id: 'infra-05',
      orderNum: 5,
      phaseTag: 'المرحلة 5 · السحابة والاستكمال',
      title: 'تفعيل WE Cloud وF5 WAF وZoho مع استكمال UPS والبصمة والسماعات',
      details: '',
      category: 'سحابة_ونطاقات',
      owner: 'المشرف العام',
      status: 'جاري',
      progressPct: 70,
      relatedAsset: 'WE Cloud · Zoho · UPS',
      company_id: companyId,
      updated_at: now,
    },
    {
      id: 'infra-06',
      orderNum: 6,
      phaseTag: 'المرحلة 6 · التسليم',
      title: 'اختبار الاستقرار وتوقيع محضر التسليم النهائي للمقر',
      details: '',
      category: 'تسليم_وتشغيل',
      owner: 'المشرف العام',
      status: 'لم يبدأ',
      progressPct: 0,
      relatedAsset: 'محضر الاستلام النهائي',
      company_id: companyId,
      updated_at: now,
    },
  ];
  db.infraTimelineSeedVersion = 2;

  // 4. Condense companyApprovedRecords to 10 verified fact cards
  const coreFacts: Array<{ section: CompanyApprovedRecord['section']; title: string; valueSummary: string }> = [
    {
      section: 'identity',
      title: 'الهوية التجارية والمقر',
      valueSummary: 'مشاوير للمنصات الرقمية — تطبيق 4B الموحد — مقر المعادي (إطلاق 21 يناير)',
    },
    {
      section: 'legal',
      title: 'السجل والبيانات الضريبية',
      valueSummary: 'شركة مشاوير للمنصات الرقمية — ملف ضريبي وسجل تجاري ومستندات معتمدة',
    },
    {
      section: 'apps',
      title: 'منظومة التطبيق الموحدة',
      valueSummary: 'تطبيق 4B الموحد للركاب والكباتن ولوحة العمليات (Android · iOS · Web)',
    },
    {
      section: 'infrastructure',
      title: 'البنية التحتية السحابية',
      valueSummary: 'WE Cloud (حساب E6248558) · F5 WAF · 7 رخص SSL VPN · Zoho Mail',
    },
    {
      section: 'infrastructure',
      title: 'عتاد مقر المعادي والشبكات',
      valueSummary: 'راك 27U · Cisco 3850 · Dell R640 · HP Z440 · Hikvision 16ch · سنترال 604A',
    },
    {
      section: 'infrastructure',
      title: 'خطوط الاتصال والإنترنت',
      valueSummary: 'راوتر ER8411 · WE Fiber/ADSL + Static IP · فودافون 5G · أرضي 0225177224',
    },
    {
      section: 'partners',
      title: 'بوابات الدفع والرسائل والخرائط',
      valueSummary: 'فوري / Paymob · BroadNet SMS · Google Maps API · Agora VoIP · Cloudinary',
    },
    {
      section: 'legal',
      title: 'الإطار التنظيمي والتعاقدي',
      valueSummary: 'ملف ترخيص LTRA (قانون 87/2018) · عقود قيمة تك · حقوق الملكية الفكرية',
    },
    {
      section: 'finance',
      title: 'الموقف المالي والفواتير',
      valueSummary: 'فواتير ضريبية مسجلة بسجل ETA وإيجارات مقر المعادي ومستحقات WE السنوية',
    },
    {
      section: 'governance',
      title: 'الحوكمة وإدارة التشغيل',
      valueSummary: 'إدارة مركزية عبر المشرف العام وصلاحيات فريق العمل والشركاء الميدانيين',
    },
  ];
  db.companyApprovedRecords = coreFacts.map((item, idx) => ({
    id: `rec-4b-${String(idx + 1).padStart(2, '0')}`,
    companyId,
    recordNumber: idx + 1,
    sortOrder: (idx + 1) * 10,
    section: item.section,
    title: item.title,
    valueSummary: item.valueSummary,
    structuredData: {},
    sourceArchiveId: null,
    sourceQuestionId: null,
    approvedBy: saName,
    approvedAt: now,
    updatedAt: now,
  }));

  // 5. Remove needs_review / conflicting / cancelled decisions and normalize remaining rows
  if (Array.isArray(db.tables.decisions_log)) {
    db.tables.decisions_log = db.tables.decisions_log
      .filter((d) => !d.needs_review && d.resolution_status !== 'cancelled' && d.id !== 'dec-001')
      .map((d) => ({
        ...d,
        assigned_to: 'المشرف العام',
        decided_by: 'المشرف العام',
        needs_review: false,
        review_note: '',
        question_text: String(d.question_text || '').replace(/\s+/g, ' ').trim(),
      }));
  }

  // 6. Clean hardcoded/stale benchmark numbers in providers, operations_cases & apps
  if (Array.isArray(db.tables.providers)) {
    db.tables.providers = db.tables.providers.map((p) => {
      if (p.id === 'prov-we-telecom') {
        return {
          ...p,
          notes: '3 خوادم سحابية 4B | F5 WAF + 7 SSL VPN (حساب E6248558) | فايبر + أرضي 0227549801 و 0225177224',
        };
      }
      if (p.id === 'prov-figma-design') {
        return {
          ...p,
          status: 'معتمد لتطبيق 4B الموحد',
          notes: 'ملف تصاميم وشاشات تطبيق 4B الموحد.',
        };
      }
      return p;
    });
  }

  if (Array.isArray(db.tables.operations_cases)) {
    db.tables.operations_cases = db.tables.operations_cases.map((c) => {
      if (c.id === 'ops-001') {
        return {
          ...c,
          title: 'تشغيل الاختبار الميداني الأول للكباتن في المعادي والمنيل',
        };
      }
      if (c.id === 'ops-002') {
        return {
          ...c,
          description: 'مطابقة عينات مسارات ميدانية واكتشاف الفروق قبل الإطلاق التجاري لتطبيق 4B.',
        };
      }
      return c;
    });
  }

  if (Array.isArray(db.tables.apps)) {
    db.tables.apps = [
      {
        id: 'app-4b-unified',
        project_id: 'proj-4b',
        name: '4B الموحد',
        description: 'تطبيق 4B الموحد للركاب والكباتن ولوحة العمليات',
        platforms: 'Android · iOS · Web Admin',
        start_date: '2026-09-01',
        launch_date: '2027-01-21',
        status: 'جاري — إطلاق 21 يناير',
        design_pct: 90,
        build_pct: 60,
        company_id: companyId,
      },
    ];
  }

  // 7. Purge archive clutter and isolated legacy placeholders
  db.archiveQuestions = [];
  db.historicalArchiveItems = [];
  db.archiveDecisionLogs = [];
  db.userWorkspaceResets = [];
  db.legacyQuestionsPurged = true;
  db.tables.future_projects = [];
  db.tables.tourism_suppliers = [];

  db.phase11MasterConsolidationVersion = 1;
}

export function applyPhase12SamehSoleSuperAdmin(db: CrmRuntimeDatabase): void {
  const companyId = db.companySettings?.companyId || 'default-company';
  const now = new Date().toISOString();
  const ALL_ACTIONS: import('../types/crm').PermissionAction[] = [
    'view',
    'create',
    'edit',
    'delete',
    'approve',
    'reject',
    'assign',
    'export',
    'import',
    'download',
    'upload',
    'print',
    'archive',
    'restore',
    'share',
    'manage_permissions',
  ];

  // 1. Remove the extra system account (zzz / usr-sa-5b9ee041 / usr-sa-zzz)
  if (Array.isArray(db.users)) {
    db.users = db.users.filter(
      (u) =>
        u.id !== 'usr-sa-5b9ee041' &&
        u.id !== 'usr-sa-zzz' &&
        String(u.username || '').toLowerCase() !== 'zzz' &&
        String(u.displayLabel || '').trim() !== 'مشرف عام (النظام)'
    );

    // Clear active sessions for removed zzz account
    if (db.sessions && typeof db.sessions === 'object') {
      for (const [tok, sess] of Object.entries(db.sessions)) {
        if (sess?.userId === 'usr-sa-5b9ee041' || sess?.userId === 'usr-sa-zzz') {
          delete db.sessions[tok];
        }
      }
    }

    // 2. Promote Sameh (eng-sameh) as SOLE Super Admin, lock all other accounts to strict view-only
    db.users = db.users.map((u) => {
      const isSameh = u.id === 'eng-sameh' || String(u.username || '').toLowerCase() === 'sameh';
      if (isSameh) {
        return {
          ...u,
          displayLabel: 'سامح',
          department: 'إدارة التكنولوجيا',
          jobTitle: 'المشرف العام ومدير النظام وإدارة التكنولوجيا',
          rolePreset: 'owner_exec',
          roleCategory: 'super_admin',
          isSuperAdmin: true,
          active: true,
          allowedViews: [...ALL_SUPERADMIN_VIEWS],
          exportableViews: [...ALL_SUPERADMIN_VIEWS],
          canAdd: true,
          canEdit: true,
          canExport: true,
          canViewCosts: true,
          canViewAdminDetails: true,
          canApproveFinancials: true,
          granularActions: ALL_ACTIONS,
          viewPermissions: undefined,
          adminNote: 'المشرف العام والمسؤول الأول والأخير عن النظام · Wave 400',
          updated_at: now,
        };
      }

      const nextRoleCategory = u.roleCategory === 'super_admin' ? 'admin' : u.roleCategory || 'employee';
      const nextRolePreset = u.rolePreset === 'owner_exec' ? 'admin' : u.rolePreset;
      const isExecutiveCostViewer =
        u.id === 'investor-abu-khaled' ||
        u.id === 'admin-hany' ||
        String(u.username || '').toLowerCase() === 'fahd' ||
        String(u.username || '').toLowerCase() === 'hany';

      const resolved = resolveStrictRoleAccessForAccount({
        id: u.id,
        username: u.username,
        rolePreset: nextRolePreset,
        roleCategory: nextRoleCategory,
        department: u.department,
        isSuperAdmin: false,
        canViewCosts: isExecutiveCostViewer,
        canViewAdminDetails: false,
        canExport: false,
      });

      const readOnlyViewPerms = Object.fromEntries(
        resolved.allowedViews.map((v) => [v, { view: true, add: false, edit: false }])
      );

      return {
        ...u,
        isSuperAdmin: false,
        roleCategory: nextRoleCategory,
        rolePreset: nextRolePreset,
        allowedViews: resolved.allowedViews,
        exportableViews: [],
        canAdd: false,
        canEdit: false,
        canExport: false,
        canViewCosts: isExecutiveCostViewer,
        canViewAdminDetails: false,
        canApproveFinancials: false,
        granularActions: ['view'],
        viewPermissions: readOnlyViewPerms,
        updated_at: now,
      };
    });
  }

  // 3. Reassign all consolidated tasks & records to Sameh (eng-sameh)
  const samehUser = (db.users || []).find(
    (u) => u.id === 'eng-sameh' || String(u.username || '').toLowerCase() === 'sameh'
  );
  const saId = samehUser?.id || 'eng-sameh';
  const saName = samehUser?.displayLabel || 'سامح';

  if (Array.isArray(db.taskAssignments)) {
    db.taskAssignments = db.taskAssignments.map((t) => ({
      ...t,
      companyId,
      assigneeUserId: saId,
      assigneeUserIds: [saId],
      assigneeName: saName,
      assignedBy: saName,
      assignedToSuperadmin: true,
      checklistItems: (t.checklistItems || []).map((c) => ({
        ...c,
        completedBy: c.done ? saName : c.completedBy,
      })),
      updatedAt: now,
    }));
  }

  if (Array.isArray(db.tables?.deliverables)) {
    db.tables.deliverables = db.tables.deliverables.map((d) => ({
      ...d,
      owner: saName,
    }));
  }

  if (Array.isArray(db.tables?.infra_handover_timeline)) {
    db.tables.infra_handover_timeline = db.tables.infra_handover_timeline.map((step) => ({
      ...step,
      owner: saName,
    }));
  }

  if (Array.isArray(db.companyApprovedRecords)) {
    db.companyApprovedRecords = db.companyApprovedRecords.map((r) => ({
      ...r,
      approvedBy: saName,
    }));
  }

  if (Array.isArray(db.tables?.decisions_log)) {
    db.tables.decisions_log = db.tables.decisions_log.map((dl) => ({
      ...dl,
      assigned_to: saName,
      decided_by: saName,
    }));
  }

  if (db.companySettings) {
    db.companySettings.updatedBy = saName;
    db.companySettings.updatedAt = now;
  }

  db.rbacVersion = 5;
  db.phase12SamehSoleSuperAdminVersion = 1;
}

export type OwnerApprovalTable = 'invoices' | 'ledger_entries' | 'payments';

export function approveOwnerFinancialRecord(
  actor: StoredUser,
  input: {
    table?: string;
    id?: string;
    decision?: 'approve' | 'reject' | 'reset';
    note?: string;
  }
): { table: OwnerApprovalTable; row: Record<string, any> } {
  if (!isSuperAdminUser(actor) && actor.roleCategory !== 'admin') {
    const err = new Error('فقط المالك أو الإدارة العليا يملك صلاحية اعتماد البنود المالية.');
    (err as any).statusCode = 403;
    throw err;
  }

  const table = String(input.table || '').trim() as OwnerApprovalTable;
  if (table !== 'invoices' && table !== 'ledger_entries' && table !== 'payments') {
    const err = new Error('الجدول المستهدف للاعتماد المالي غير مدعوم.');
    (err as any).statusCode = 400;
    throw err;
  }

  const recordId = String(input.id || '').trim();
  if (!recordId) {
    const err = new Error('معرّف السجل المالي مطلوب.');
    (err as any).statusCode = 400;
    throw err;
  }

  const decision = input.decision === 'reject' || input.decision === 'reset' ? input.decision : 'approve';
  const cleanNote = typeof input.note === 'string' && input.note.trim() ? input.note.trim().slice(0, 500) : null;

  const db = getStore();
  const companyId = actor.companyId || db.companySettings.companyId || 'default-company';
  const rows = db.tables[table] || [];
  const idx = rows.findIndex(
    (r) => String(r.id) === recordId && (r.company_id || r.companyId || 'default-company') === companyId
  );

  if (idx < 0) {
    const err = new Error('السجل المالي المطلوب اعتماده غير موجود.');
    (err as any).statusCode = 404;
    throw err;
  }

  const prev = rows[idx];
  const now = new Date().toISOString();
  const nextStatus =
    decision === 'approve'
      ? 'approved_by_owner'
      : decision === 'reject'
        ? 'rejected_by_owner'
        : 'pending_owner_approval';

  const updated: Record<string, any> = {
    ...prev,
    ownerApprovalStatus: nextStatus,
    ownerApprovedBy: decision === 'reset' ? null : actor.displayLabel,
    ownerApprovedAt: decision === 'reset' ? null : now,
    ownerApprovalNote: cleanNote ?? (decision === 'reset' ? null : prev.ownerApprovalNote ?? null),
    updated_at: now,
  };

  rows[idx] = updated;
  appendAudit(db, table, recordId, 'UPDATE', prev, updated, actor.displayLabel);
  persistStore(db);
  emitRealtimeEvent('update', table, companyId);

  return { table, row: updated };
}

export function buildPopulatedCleanSql(actor: StoredUser): { filename: string; sql: string; stats: Record<string, number> } {
  if (!isSuperAdminUser(actor)) {
    throw new Error("فقط المشرف العام يملك صلاحية توليد ملف SQL الكامل.");
  }
  const db = getStore();
  const baseSqlPath = path.resolve(process.cwd(), "database/clean_noub_crm_supabase.sql");
  const cleanSql = fs.existsSync(baseSqlPath) ? fs.readFileSync(baseSqlPath, "utf8") : "";

  return {
    filename: "noub_crm_supabase_clean_" + new Date().toISOString().slice(0, 10) + ".sql",
    sql: cleanSql,
    stats: {
      tasksCount: db.taskAssignments.length,
      approvedRecordsCount: db.companyApprovedRecords.length,
      invoicesCount: (db.tables.invoices || []).length,
      ledgerCount: (db.tables.ledger_entries || []).length,
      usersCount: db.users.length,
    },
  };
}

export function getOwnerBriefingOverrides(): Record<string, string> {
  const db = getStore();
  if (!db.ownerBriefingOverrides || typeof db.ownerBriefingOverrides !== 'object') {
    return {};
  }
  return { ...db.ownerBriefingOverrides };
}

export function saveOwnerBriefingOverrides(
  input: Record<string, unknown>,
  actorLabel = 'Admin'
): Record<string, string> {
  const db = getStore();
  const next: Record<string, string> = {};
  const entries = Object.entries(input || {}).slice(0, 600);
  for (const [k, v] of entries) {
    const key = String(k || '').trim();
    if (!key || key.length > 140) continue;
    if (typeof v !== 'string') continue;
    const cleaned = v.replace(/\r/g, '').slice(0, 2500);
    next[key] = cleaned;
  }
  const prev = db.ownerBriefingOverrides || {};
  db.ownerBriefingOverrides = next;
  appendAudit(db, 'owner_briefing_overrides', 'owner-briefing', 'UPDATE', prev, next, actorLabel);
  persistStore(db);
  emitRealtimeEvent('update', 'owner_briefing_overrides', db.companySettings?.companyId || 'default-company');
  return { ...next };
}
