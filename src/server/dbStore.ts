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
  'dash-charts',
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
  'wanted_domains',
];

function buildCleanCompanySettings(): CompanySettings {
  const now = new Date().toISOString();
  return {
    id: 'default',
    companyId: 'default-company',
    companyName: 'NOUB-CRM',
    companyTagline: 'نظام إدارة علاقات العملاء والمؤسسات مفتوح المصدر',
    legalName: '',
    taxId: '',
    commercialRegister: '',
    primaryDomain: '',
    hqLabel: '',
    currencyCode: 'EGP',
    timezone: 'Africa/Cairo',
    logoUrl: '',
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

function persistStore(db: CrmRuntimeDatabase) {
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
    displayLabel: String(params.displayLabel || 'المشرف العام للنظام').trim(),
    adminNote: 'Super Admin — الصلاحية الكاملة للأرشيف المركزي وإعادة التأسيس',
    jobTitle: 'المشرف العام',
    department: 'الإدارة العليا',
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
