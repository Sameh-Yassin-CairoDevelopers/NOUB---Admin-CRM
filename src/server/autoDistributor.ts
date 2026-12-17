import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  ArchiveQuestionItem,
  CompanyApprovedRecord,
  MarketingTopicItem,
  RolePreset,
  TaskAssignmentRecord,
  TaskChecklistItem,
  UserRoleCategory,
  ViewId,
} from '../types/crm';
import { hashPassword } from './cryptoAuth';
import type { CrmRuntimeDatabase, StoredUser } from './dbStore';
import {
  buildApprovedCompanyRecordsFromAnswers,
  buildDiscussionTopicsFromAnswers,
  buildMasterTasksFromAnswers,
  buildStandaloneTasksFromAnswers,
  getDismissedTitleKeys,
  getDismissedUids,
  loadUserAnswersData,
  normalizeAnswerTitleKey,
} from './userAnswersIngestion';
import { ensureAllOperationalSeeds, migrate4BTasksAndFactualApps } from './operationalSeeds';
import { isolateNon4BToFutureProjects } from './futureProjectsIsolation';
import {
  BACKUP_JOBS_SEED,
  DECISIONS_36_SEED,
  INVOICES_SEED,
  LEDGER_ENTRIES_SEED,
  PAYMENT_SCHEDULE_SEED,
  SLA_AGREEMENTS_SEED,
  SUPPLIERS_SEED,
} from '../data/qbitOperationalSeeds';
import {
  MARKETING_PENDING_TOPICS_SEED,
  MESHAWIR_ENTERPRISE,
  MESHAWIR_HARDWARE,
  MESHAWIR_LEASED_LINES,
  MESHAWIR_LEGAL_DOSSIERS,
  MESHAWIR_PROVIDERS,
  MESHAWIR_RACK_DEVICES,
  MESHAWIR_RACK_PORTS,
} from '../data/meshawirMasterData';
import { buildEditableMaadiFloorPlanState } from '../data/maadiFloorPlanData';
import {
  PARTNERS_SEED_LIST,
  PARTNER_ACCOUNTS_SEED_SPECS,
  PARTNER_INSPECTIONS_SEED_LIST,
} from '../data/partnersSeedData';

import {
  ALL_VIEW_IDS,
  ROLE_PRESET_TEMPLATES,
  expandDerivedAllowedViews,
} from '../lib/authPermissions';

interface TeamSeedSpec {
  id: string;
  username: string;
  displayLabel: string;
  department: string;
  jobTitle: string;
  rolePreset: RolePreset;
  roleCategory: UserRoleCategory;
  canAdd: boolean;
  canEdit: boolean;
  canExport: boolean;
  canViewCosts: boolean;
  canViewAdminDetails: boolean;
  canApproveFinancials?: boolean;
  voipExt?: string;
  phone?: string;
  zohoEmail?: string;
  assignedDevice?: string;
  adminNote?: string;
}

const TEAM_ROSTER_SPECS: TeamSeedSpec[] = [
  {
    id: 'investor-abu-khaled',
    username: 'fahd',
    displayLabel: 'فهد',
    department: 'الإدارة التنفيذية',
    jobTitle: 'الإدارة التنفيذية والشريك المؤسس',
    rolePreset: 'admin',
    roleCategory: 'admin',
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    voipExt: '100',
    adminNote: 'الإدارة التنفيذية والاعتمادات العليا للمجموعة · Wave 100',
  },
  {
    id: 'admin-hany',
    username: 'hany',
    displayLabel: 'هاني',
    department: 'الإدارة المالية',
    jobTitle: 'المدير المالي',
    rolePreset: 'cfo',
    roleCategory: 'team_lead',
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    voipExt: '200',
    zohoEmail: 'finance@mashawer.com.eg',
    assignedDevice: 'لابتوب Dell 3550',
    adminNote: 'المدير المالي واعتماد الفواتير والضرائب والتسويات · نطاق Wave 200، 201–202+',
  },
  {
    id: 'lawyer-mostafa',
    username: 'm.mostafa',
    displayLabel: 'محمد مصطفى',
    department: 'الشؤون القانونية',
    jobTitle: 'المستشار القانوني والتراخيص',
    rolePreset: 'legal',
    roleCategory: 'team_lead',
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    voipExt: '300',
    adminNote: 'مكتب أ/ محمد مصطفى — المستشار القانوني والتراخيص (مكتب معيّن بأجر ثابت) · Wave 300',
  },
  {
    id: 'ops-mowaffaq',
    username: 'mowaffaq',
    displayLabel: 'موفق',
    department: 'إدارة العمليات',
    jobTitle: 'قائد التشغيل الميداني',
    rolePreset: 'ops',
    roleCategory: 'team_lead',
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    voipExt: '701',
    zohoEmail: 'support@mashawer.com.eg',
    assignedDevice: 'لابتوب Dell 3550',
    adminNote: 'قائد التشغيل الميداني واستقطاب الكباتن والدعم · Wave 701',
  },
  {
    id: 'ops-amr',
    username: 'amr',
    displayLabel: 'عمرو',
    department: 'إدارة العمليات',
    jobTitle: 'قائد أسطول 4B',
    rolePreset: 'app_4b_ops',
    roleCategory: 'team_lead',
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    voipExt: '700',
    zohoEmail: 'operations@mashawer.com.eg',
    assignedDevice: 'لابتوب Dell 3550',
    adminNote: 'قائد أسطول 4B وتشغيل التطبيق والشركاء · Wave 700',
  },
  {
    id: 'mkt-mohsen',
    username: 'm.mohsen',
    displayLabel: 'محمد محسن',
    department: 'التسويق والدعاية',
    jobTitle: 'مدير التسويق والحملات',
    rolePreset: 'marketing_head',
    roleCategory: 'team_lead',
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    adminNote: 'إدارة التسويق والحملات والدعاية',
  },
  {
    id: 'mkt-m-ashraf',
    username: 'm.ashraf',
    displayLabel: 'محمد أشرف',
    department: 'التسويق والدعاية',
    jobTitle: 'مسؤول الدعاية والإعلان',
    rolePreset: 'marketing_sub',
    roleCategory: 'employee',
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    adminNote: 'مسؤول الدعاية والإعلان والحملات',
  },
  {
    id: 'eng-sameh',
    username: 'sameh',
    displayLabel: 'سامح',
    department: 'إدارة التكنولوجيا',
    jobTitle: 'المشرف العام ومدير النظام وإدارة التكنولوجيا',
    rolePreset: 'owner_exec',
    roleCategory: 'super_admin',
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: true,
    canApproveFinancials: true,
    voipExt: '400',
    zohoEmail: 'admin@mashawer.com.eg, info@mashawer.com.eg',
    assignedDevice: 'لابتوب HP ZBook + محطة عمل HP Z440 #2 (بمكتب التكنولوجيا)',
    adminNote: 'المشرف العام والمسؤول الأول والأخير عن النظام · Wave 400',
  },
  {
    id: 'eng-emad',
    username: 'emad',
    displayLabel: 'عماد',
    department: 'إدارة التكنولوجيا',
    jobTitle: 'مهندس النظم والبنية التحتية والشبكات والسنترال',
    rolePreset: 'it',
    roleCategory: 'team_lead',
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    voipExt: '401',
    assignedDevice: 'محطة عمل HP Z440 #1 (بمكتب التكنولوجيا — Proxmox VE)',
    adminNote: 'إدارة الراك 27U والشبكة والفايروول ER8411 والسنترال 604A · Wave 401',
  },
  {
    id: 'eng-obeid',
    username: 'a.obeid',
    displayLabel: 'أحمد عبيد',
    department: 'إدارة التكنولوجيا',
    jobTitle: 'الدعم التقني وفحص النسخ والتجارب الميدانية',
    rolePreset: 'it',
    roleCategory: 'employee',
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    voipExt: '402',
    assignedDevice: 'جهاز مكتبي Dell OptiPlex',
    adminNote: 'الدعم التقني وفحص النسخ والتجارب الميدانية · Wave 402',
  },
  {
    id: 'eng-mohanad',
    username: 'mohanad',
    displayLabel: 'مهند هشام رشاد',
    department: 'إدارة التكنولوجيا',
    jobTitle: 'مهندس برمجيات React.js / Next.js وتكنولوجيا المعلومات',
    rolePreset: 'it',
    roleCategory: 'employee',
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    voipExt: '403',
    phone: '01141842910',
    zohoEmail: 'mohandhisham4@gmail.com',
    adminNote: 'على قائمة التعيينات · بكالوريوس علوم الحاسب جامعة عين شمس 2025 · Wave 403',
  },
];

export function resolveStrictRoleAccessForAccount(params: {
  id?: string;
  username: string;
  rolePreset: RolePreset;
  roleCategory: UserRoleCategory;
  department?: string;
  isSuperAdmin?: boolean;
  canViewCosts?: boolean;
  canViewAdminDetails?: boolean;
  canExport?: boolean;
}): {
  allowedViews: ViewId[];
  exportableViews: ViewId[];
} {
  if (
    params.isSuperAdmin ||
    params.roleCategory === 'super_admin' ||
    params.id === 'eng-sameh' ||
    params.username.toLowerCase() === 'sameh'
  ) {
    return {
      allowedViews: [...ALL_VIEW_IDS],
      exportableViews: [...ALL_VIEW_IDS],
    };
  }
  if (params.rolePreset === 'field_partner') {
    return {
      allowedViews: ['partner-portal'],
      exportableViews: [],
    };
  }
  const tplKey =
    params.rolePreset !== 'custom' && ROLE_PRESET_TEMPLATES[params.rolePreset]
      ? params.rolePreset
      : params.roleCategory === 'admin'
        ? 'admin'
        : 'cs';
  const tpl = ROLE_PRESET_TEMPLATES[tplKey];
  let baseViews = tpl ? [...tpl.allowedViews] : (['dash', 'task-routing', 'settings'] as ViewId[]);
  if (params.id === 'eng-sameh' || params.username.toLowerCase() === 'sameh') {
    baseViews.push('owner-briefing');
  }
  if (params.username.toLowerCase() === 'a.obeid') {
    baseViews = baseViews.filter(
      (v) => v !== 'api_keys' && v !== 'settings-sync' && v !== 'handover' && v !== 'eco-infra'
    );
  }
  const allowedViews = expandDerivedAllowedViews(baseViews, {
    id: params.id,
    isSuperAdmin: false,
    roleCategory: params.roleCategory,
    rolePreset: params.rolePreset,
    department: params.department,
    canViewCosts: params.canViewCosts ?? tpl?.canViewCosts,
    canViewAdminDetails: params.canViewAdminDetails ?? tpl?.canViewAdminDetails,
    canExport: params.canExport ?? tpl?.canExport,
  });
  const baseExportable =
    params.username.toLowerCase() === 'a.obeid' || params.canExport === false
      ? []
      : (tpl?.exportableViews || []).filter((v) => allowedViews.includes(v));
  const exportableViews =
    params.id === 'eng-sameh' || params.username.toLowerCase() === 'sameh'
      ? Array.from(new Set<ViewId>([...baseExportable, 'owner-briefing']))
      : baseExportable;
  return { allowedViews, exportableViews };
}

export function applyStrictLeastPrivilegeRbacMigration(db: CrmRuntimeDatabase): boolean {
  if ((db.rbacVersion || 0) >= 5 || !Array.isArray(db.users) || db.users.length === 0) {
    return false;
  }
  const companyId = db.companySettings?.companyId || 'default-company';
  ensureTeamRoster(db, companyId);

  const specById = new Map(TEAM_ROSTER_SPECS.map((s) => [s.id, s]));
  const specByUser = new Map(TEAM_ROSTER_SPECS.map((s) => [s.username.toLowerCase(), s]));
  const now = new Date().toISOString();

  for (const user of db.users) {
    const isSameh = user.id === 'eng-sameh' || user.username.toLowerCase() === 'sameh';
    if (isSameh) {
      user.isSuperAdmin = true;
      user.roleCategory = 'super_admin';
      user.rolePreset = 'owner_exec';
      user.allowedViews = [...ALL_VIEW_IDS];
      user.exportableViews = [...ALL_VIEW_IDS];
      user.canAdd = true;
      user.canEdit = true;
      user.canExport = true;
      user.canViewCosts = true;
      user.canViewAdminDetails = true;
      user.canApproveFinancials = true;
      user.updated_at = now;
      continue;
    }
    user.isSuperAdmin = false;
    if (user.roleCategory === 'super_admin') {
      user.roleCategory = 'admin';
      user.rolePreset = 'admin';
    }
    if (user.rolePreset === 'field_partner' || user.accountType === 'external_partner') {
      user.rolePreset = 'field_partner';
      user.roleCategory = 'employee';
      user.allowedViews = ['partner-portal'];
      user.exportableViews = [];
      user.canAdd = false;
      user.canEdit = false;
      user.canExport = false;
      user.canViewCosts = false;
      user.canViewAdminDetails = false;
      user.canApproveFinancials = false;
      user.granularActions = ['view'];
      user.updated_at = now;
      continue;
    }
    const spec = specById.get(user.id) || specByUser.get(user.username.toLowerCase());
    if (spec) {
      user.rolePreset = spec.rolePreset;
      user.roleCategory = spec.roleCategory;
      user.canAdd = spec.canAdd;
      user.canEdit = spec.canEdit;
      user.canExport = spec.canExport;
      user.canViewCosts = spec.canViewCosts;
      user.canViewAdminDetails = spec.canViewAdminDetails;
      user.canApproveFinancials = Boolean(spec.canApproveFinancials);
      if (spec.voipExt) user.voipExt = spec.voipExt;
      if (spec.phone && !user.phone) user.phone = spec.phone;
      if (spec.zohoEmail && !user.zohoEmail) user.zohoEmail = spec.zohoEmail;
      if (spec.assignedDevice && !user.assignedDevice) user.assignedDevice = spec.assignedDevice;
      if (spec.adminNote) user.adminNote = spec.adminNote;
      const resolved = resolveStrictRoleAccessForAccount({
        id: user.id,
        username: user.username,
        rolePreset: spec.rolePreset,
        roleCategory: spec.roleCategory,
        department: user.department || spec.department,
        canViewCosts: spec.canViewCosts,
        canViewAdminDetails: false,
        canExport: false,
      });
      user.allowedViews = resolved.allowedViews;
      user.exportableViews = [];
      user.granularActions = ['view'];
      user.viewPermissions = Object.fromEntries(
        resolved.allowedViews.map((v) => [v, { view: true, add: false, edit: false }])
      );
      user.updated_at = now;
    } else {
      user.canAdd = false;
      user.canEdit = false;
      user.canExport = false;
      user.canViewCosts = false;
      user.canViewAdminDetails = false;
      user.canApproveFinancials = false;
      const resolved = resolveStrictRoleAccessForAccount({
        id: user.id,
        username: user.username,
        rolePreset: user.rolePreset,
        roleCategory: user.roleCategory || 'employee',
        department: user.department,
        canViewCosts: false,
        canViewAdminDetails: false,
        canExport: false,
      });
      user.allowedViews = resolved.allowedViews;
      user.exportableViews = [];
      user.granularActions = ['view'];
      user.viewPermissions = Object.fromEntries(
        resolved.allowedViews.map((v) => [v, { view: true, add: false, edit: false }])
      );
      user.updated_at = now;
    }
  }
  db.rbacVersion = 5;
  return true;
}

// الأسئلة الحقيقية فقط التي يتطلب حسمها قراراً شخصياً من المشرف العام (لا يمكن استنتاجها آلياً)
const GENUINELY_UNANSWERABLE_IDS = new Set<string>([
  'q26-Q26-001', // التسمية التجارية النهائية لـ 4B الموحد في Apple/Google Stores
  'q26-Q26-002', // BroadNet SMS فقط أم BroadNet + WhatsApp Cloud API للـ OTP عند الإطلاق
  'q26-Q26-005', // النطاق الجغرافي لإطلاق ديسمبر (المعادي/القاهرة الجديدة/مدينة نصر vs القاهرة الكبرى)
  'q26-Q26-010', // الحد الأدنى لموديل السيارة (2018 vs 2015) ومهلة الفيش
  'ver-v-12',    // الموقف الإنتاجي الحقيقي لبوابات الدفع (Fawry vs Paymob vs Vodafone Cash)
  'ver-v-14',    // حقيقة توقيع عقد لامبادا / Ocean Foods (100 ألف / 1,000 كوبون)
  'ver-v-20',    // المصير الميداني لسيرفر Dell PowerEdge R730 + 20 CALs التاريخي
  'ver-v-25',    // معالجة تناقض الأرقام الـ 8 في Figma DARO الآن أم تأجيلها بالكامل
  'aq-con-03',   // استبعاد الفواتير التقديرية/المكررة مقابل فواتير ETA (QTS 1219 / RedLine / أثاث 32,500 vs 2,951)
  'aq-con-07',   // الدومين الإنتاجي الرسمي الموحد (4b.com.eg vs goride.eg)
]);

function normalizeTextKey(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .slice(0, 80);
}

function ensureTeamRoster(db: CrmRuntimeDatabase, companyId: string): Map<string, StoredUser> {
  const byId = new Map<string, StoredUser>();
  for (const existing of db.users) {
    byId.set(existing.id, existing);
  }

  for (const spec of TEAM_ROSTER_SPECS) {
    if (byId.has(spec.id)) continue;
    const duplicateUsername = db.users.some(
      (u) => u.username.toLowerCase() === spec.username.toLowerCase()
    );
    const username = duplicateUsername ? `${spec.username}_${spec.id.slice(-3)}` : spec.username;
    const tempSecret = crypto.randomBytes(18).toString('hex');
    const { hash, salt } = hashPassword(tempSecret);
    const resolvedAccess = resolveStrictRoleAccessForAccount({
      id: spec.id,
      username,
      rolePreset: spec.rolePreset,
      roleCategory: spec.roleCategory,
      department: spec.department,
      canViewCosts: spec.canViewCosts,
      canViewAdminDetails: spec.canViewAdminDetails,
      canExport: spec.canExport,
    });
    const user: StoredUser = {
      id: spec.id,
      companyId,
      username,
      passwordHash: hash,
      passwordSalt: salt,
      mustChangePassword: false,
      displayLabel: spec.displayLabel,
      adminNote: spec.adminNote || 'حساب مهيأ آلياً للتوزيع المعتمد — بصلاحيات الحد الأدنى للدور.',
      jobTitle: spec.jobTitle,
      department: spec.department,
      accountType: 'internal',
      voipExt: spec.voipExt,
      phone: spec.phone,
      zohoEmail: spec.zohoEmail,
      assignedDevice: spec.assignedDevice,
      rolePreset: spec.rolePreset,
      roleCategory: spec.roleCategory,
      isSuperAdmin: false,
      operationalZeroedAt: null,
      active: true,
      allowedViews: resolvedAccess.allowedViews,
      exportableViews: resolvedAccess.exportableViews,
      canAdd: spec.canAdd,
      canEdit: spec.canEdit,
      canExport: spec.canExport,
      canViewCosts: spec.canViewCosts,
      canViewAdminDetails: spec.canViewAdminDetails,
      canApproveFinancials: spec.canApproveFinancials,
      updated_at: new Date().toISOString(),
    };
    db.users.push(user);
    byId.set(user.id, user);
  }
  return byId;
}

export function ensurePartnerEcosystemSeeds(
  db: CrmRuntimeDatabase,
  companyId = 'default-company'
): { accountsAdded: number; partnersAdded: number; inspectionsAdded: number } {
  const now = new Date().toISOString();
  let accountsAdded = 0;
  let partnersAdded = 0;
  let inspectionsAdded = 0;

  db.tables = db.tables || {};
  if (!Array.isArray(db.tables.partners_4b)) db.tables.partners_4b = [];
  if (!Array.isArray(db.tables.partner_vehicle_inspections)) {
    db.tables.partner_vehicle_inspections = [];
  }

  // 1. Seed 5 Field Partner Portal Accounts (single-screen isolated portal)
  for (const spec of PARTNER_ACCOUNTS_SEED_SPECS) {
    const exists = db.users.some(
      (u) =>
        u.id === spec.userId ||
        u.username.toLowerCase() === spec.username.toLowerCase() ||
        u.linkedPartnerId === spec.partnerId
    );
    if (exists) continue;
    const tempSecret = crypto.randomBytes(18).toString('hex');
    const { hash, salt } = hashPassword(tempSecret);
    const partnerUser: StoredUser = {
      id: spec.userId,
      companyId,
      username: spec.username,
      passwordHash: hash,
      passwordSalt: salt,
      mustChangePassword: false,
      displayLabel: spec.displayLabel,
      adminNote: `حساب شريك ميداني خارجي (شاشة واحدة فقط) — ${spec.partnerCode}`,
      jobTitle: 'شريك ميداني خارجي',
      department: 'شركاء الميدان',
      accountType: 'external_partner',
      phone: spec.phone,
      rolePreset: 'field_partner',
      roleCategory: 'employee',
      isSuperAdmin: false,
      operationalZeroedAt: null,
      active: true,
      allowedViews: ['partner-portal'],
      exportableViews: [],
      canAdd: true,
      canEdit: true,
      canExport: false,
      canViewCosts: false,
      canViewAdminDetails: false,
      canApproveFinancials: false,
      linkedPartnerId: spec.partnerId,
      linkedPartnerCode: spec.partnerCode,
      updated_at: now,
    };
    db.users.push(partnerUser);
    accountsAdded += 1;
  }

  // 2. Seed 5 Realistic Egyptian Partner Dossiers (preserving user-created partners)
  const existingPartnerIds = new Set(db.tables.partners_4b.map((p) => String(p.id)));
  const existingPartnerCodes = new Set(
    db.tables.partners_4b.map((p) => String(p.partnerCode || '').toUpperCase())
  );
  for (const partner of PARTNERS_SEED_LIST) {
    if (
      existingPartnerIds.has(partner.id) ||
      existingPartnerCodes.has(partner.partnerCode.toUpperCase())
    ) {
      continue;
    }
    db.tables.partners_4b.push({
      ...partner,
      company_id: companyId,
    });
    existingPartnerIds.add(partner.id);
    existingPartnerCodes.add(partner.partnerCode.toUpperCase());
    partnersAdded += 1;
  }

  // 3. Seed 5 Vehicle Inspections with Car Photos (preserving partner submissions)
  const existingInspectionIds = new Set(
    db.tables.partner_vehicle_inspections.map((i) => String(i.id))
  );
  for (const insp of PARTNER_INSPECTIONS_SEED_LIST) {
    if (existingInspectionIds.has(insp.id)) continue;
    db.tables.partner_vehicle_inspections.push({
      ...insp,
      company_id: companyId,
    });
    existingInspectionIds.add(insp.id);
    inspectionsAdded += 1;
  }

  return { accountsAdded, partnersAdded, inspectionsAdded };
}

function seedCompanyStructureAndApprovedRecords(
  db: CrmRuntimeDatabase,
  superAdmin: StoredUser,
  now: string
) {
  const companyId = db.companySettings.companyId || 'default-company';
  const currentName =
    db.companySettings.companyName &&
    db.companySettings.companyName !== 'NOUB-CRM' &&
    db.companySettings.companyName !== 'شركة 4B للمشاوير للمنصات الرقمية'
      ? db.companySettings.companyName
      : MESHAWIR_ENTERPRISE.name;

  db.companySettings = {
    ...db.companySettings,
    companyId,
    companyName: currentName,
    companyTagline: 'منصة إدارة 4B الموحدة والعمليات والمالية ومقر المعادي',
    legalName: MESHAWIR_ENTERPRISE.legal_name,
    taxId: MESHAWIR_ENTERPRISE.tax_number,
    commercialRegister: MESHAWIR_ENTERPRISE.commercial_register,
    primaryDomain: 'mashawer.com.eg',
    hqLabel: MESHAWIR_ENTERPRISE.headquarters_address,
    currencyCode: 'EGP',
    timezone: 'Africa/Cairo',
    logoUrl: db.companySettings.logoUrl || '/assets/aistudio/4B_2b153a4a.png',
    departments: [
      { id: 'dept-exec', name: 'الإدارة التنفيذية' },
      { id: 'dept-fin', name: 'الإدارة المالية' },
      { id: 'dept-legal', name: 'الشؤون القانونية' },
      { id: 'dept-ops', name: 'إدارة العمليات' },
      { id: 'dept-mkt', name: 'التسويق والدعاية' },
      { id: 'dept-tech', name: 'إدارة التكنولوجيا' },
      { id: 'dept-cs', name: 'خدمة العملاء' },
    ],
    projects: [
      {
        id: 'proj-4b-unified',
        code: '4B',
        name: 'تطبيق 4B الموحد (منصة واحدة شاملة للعملاء والكباتن ولوحة العمليات)',
      },
      {
        id: 'proj-maadi-hq',
        code: 'MAADI-HQ',
        name: 'البنية التحتية وغرفة سيرفرات مقر المعادي',
      },
    ],
    initialized: true,
    updatedBy: superAdmin.displayLabel,
    updatedAt: now,
  };

  // Populate unified apps table (ONE unified 4B app only)
  db.tables.apps = [
    {
      id: 'app-4b-unified',
      name: 'تطبيق 4B الموحد',
      description:
        'تطبيق واحد موحد يجمع واجهات العملاء والكباتن، فئات المركبات الأربع، Add Stop، 4B Prepaid Trips B2B، ولوحة العمليات على PostgreSQL 16 + PostGIS + NestJS.',
      platforms: 'Android + iOS + Web Admin (تطبيق واحد موحد)',
      start_date: '2026-06-01',
      launch_date: '2026-12-20',
      status: 'في الفترة التجريبية',
      design_pct: 90,
      build_pct: 85,
    },
  ];

  // Approved Company Records (بيانات الشركة المعتمدة + المزدوجة)
  const approvedDefs: Array<Omit<CompanyApprovedRecord, 'companyId' | 'approvedBy' | 'approvedAt' | 'updatedAt'>> = [
    {
      id: 'cmp-rec-4b-unified',
      section: 'apps',
      title: 'توحيد تطبيق 4B كمنصة وتطبيق واحد',
      valueSummary:
        'تم دمج نطاق تطبيق الركاب وتطبيق الكابتن في مشروع وتطبيق واحد باسم (تطبيق 4B الموحد)، ويشمل Add Stop و4 فئات مركبات و4B Prepaid Trips B2B.',
      structuredData: { unifiedCode: '4B', singleApplicationModel: true },
      sourceArchiveId: null,
      sourceQuestionId: null,
    },
    {
      id: 'cmp-rec-identity',
      section: 'identity',
      title: 'الكيان القانوني والمقر الرئيسي للشركة',
      valueSummary: `${MESHAWIR_ENTERPRISE.legal_name} | ب.ض: ${MESHAWIR_ENTERPRISE.tax_number} | المقر: ${MESHAWIR_ENTERPRISE.headquarters_address}`,
      structuredData: {
        taxNumber: MESHAWIR_ENTERPRISE.tax_number,
        commercialRegister: MESHAWIR_ENTERPRISE.commercial_register,
        weAccount: MESHAWIR_ENTERPRISE.we_account_number,
        broadnetClientRef: MESHAWIR_ENTERPRISE.broadnet_client_ref,
      },
      sourceArchiveId: null,
      sourceQuestionId: null,
    },
    {
      id: 'cmp-rec-infra-hq',
      section: 'infrastructure',
      title: 'البنية التحتية ومقر المعادي وراك Perla 27U',
      valueSummary:
        'TP-Link ER8411 Multi-WAN (WE ADSL + Vodafone 5G + Static Public IP + WireGuard) + Grandstream UCM6304A + Cisco 3850 48P + Dell R640 + 2x HP Z440 + 16 كاميرا Hikvision 5MP.',
      structuredData: { rackUnits: 27, cameras: 16, staticIpDecision: true },
      sourceArchiveId: null,
      sourceQuestionId: null,
    },
    {
      id: 'cmp-rec-finance-rent',
      section: 'finance',
      title: 'الالتزام المالي الثابت: إيجارات المقر والفواتير المقيدة',
      valueSummary:
        'إيجار مقر المعادي من 02/2026 حتى 12/2026 بواقع 50,000 ج.م شهرياً (550,000 ج.م) + تسجيل كافة الفواتير كما هي في سجل المالية (بما فيها فاتورة ديجيتال دريمز 59,625 ج.م وفاتورة WE Data 151,004.97 ج.م وفواتير QTS ورد لاين وتكنو وبرودنت وطيبة).',
      structuredData: { monthlyRentEgp: 50000, monthsRecorded: 11, invoicesCount: INVOICES_SEED.length },
      sourceArchiveId: null,
      sourceQuestionId: null,
    },
    {
      id: 'cmp-rec-legal-ltra',
      section: 'legal',
      title: 'الإطار القانوني والتنظيمي (LTRA + CompreFace + قيمة تك)',
      valueSummary:
        'ملف ترخيص النقل الذكي LTRA (قانون 87/2018 وقرار 2180/2019)، استضافة صور التحقق CompreFace داخل مصر لمدة 1–3 أسابيع بدون نسخ طويل الأمد، وإلزام قيمة تك بشروط التسليم (Git Commit + Clean Build + أمان + محضر استلام).',
      structuredData: { ltraRef: '1422/2026', compreFaceRetentionWeeks: '1-3' },
      sourceArchiveId: null,
      sourceQuestionId: null,
    },
    {
      id: 'cmp-rec-integrations',
      section: 'partners',
      title: 'حسابات ومزودو الخدمات الخارجيون المعتمدون',
      valueSummary:
        'WE Cloud & Fiber (E6248558) · BroadNet SMS (Client #219197 · 20k SMS) · Fawry Enterprise · Google Cloud & Maps · Cloudinary · Zoho Mail · EC Host1 (mashawer.com.eg) · GitHub (mashweer).',
      structuredData: { providersCount: MESHAWIR_PROVIDERS.length },
      sourceArchiveId: null,
      sourceQuestionId: null,
    },
  ];

  // إضافة بنود MASTER_REGISTRY التعريفية الصالحة كبيانات شركة رسمية (المزدوجة والمؤكدة)
  const existingApprovedIds = new Set(db.companyApprovedRecords.map((r) => r.id));
  for (const def of approvedDefs) {
    if (!existingApprovedIds.has(def.id)) {
      db.companyApprovedRecords.push({
        ...def,
        companyId,
        approvedBy: superAdmin.displayLabel,
        approvedAt: now,
        updatedAt: now,
      });
      existingApprovedIds.add(def.id);
    }
  }

  // إضافة البيانات المعتمدة رسمياً من إجابات بنك الأسئلة (74 بياناً معتمداً بدقة)
  const answersApproved = buildApprovedCompanyRecordsFromAnswers(companyId, superAdmin.displayLabel, now);
  const dismissedUids = getDismissedUids();
  for (const rec of answersApproved) {
    if (!existingApprovedIds.has(rec.id) && !dismissedUids.has(rec.sourceArchiveId || '')) {
      db.companyApprovedRecords.push(rec);
      existingApprovedIds.add(rec.id);
    }
  }

  db.companyApprovedRecords = organizeAndRenumberCompanyRecords(db.companyApprovedRecords);
}

export function cleanNarrativeTitle(raw: string): string {
  return String(raw || '')
    .replace(/^\[(Q\d+-\d+|q-\d+|مهمة|تحقق|قرار|بند)\]\s*/gi, '')
    .replace(/^الموضوع\s+\d+\s*:\s*/g, '')
    .replace(/[:\s]+$/g, '')
    .trim();
}

const SECTION_STORY_ORDER: Record<CompanyApprovedRecord['section'], number> = {
  identity: 1,
  departments: 2,
  employees: 3,
  apps: 4,
  infrastructure: 5,
  partners: 6,
  legal: 7,
  finance: 8,
  governance: 9,
};

const EXPLICIT_STORY_PRIORITY: Record<string, { section: CompanyApprovedRecord['section']; subOrder: number }> = {
  'cmp-rec-identity': { section: 'identity', subOrder: 1 },
  'cmp-reg-001': { section: 'identity', subOrder: 2 },
  'cmp-reg-022': { section: 'identity', subOrder: 3 },
  'cmp-reg-023': { section: 'identity', subOrder: 4 },
  'cmp-reg-024': { section: 'identity', subOrder: 5 },
  'cmp-reg-026': { section: 'identity', subOrder: 6 },
  'cmp-reg-027': { section: 'identity', subOrder: 7 },
  'cmp-reg-029': { section: 'identity', subOrder: 8 },
  'cmp-reg-031': { section: 'identity', subOrder: 9 },
  'cmp-reg-002': { section: 'employees', subOrder: 1 },
  'cmp-reg-003': { section: 'employees', subOrder: 2 },
  'cmp-reg-005': { section: 'employees', subOrder: 3 },
  'cmp-reg-007': { section: 'employees', subOrder: 4 },
  'cmp-reg-011': { section: 'employees', subOrder: 5 },
  'cmp-reg-012': { section: 'employees', subOrder: 6 },
  'cmp-reg-014': { section: 'employees', subOrder: 7 },
  'cmp-reg-015': { section: 'employees', subOrder: 8 },
  'cmp-reg-419': { section: 'employees', subOrder: 9 },
  'cmp-reg-356': { section: 'employees', subOrder: 10 },
  'cmp-reg-061': { section: 'apps', subOrder: 1 },
  'cmp-rec-4b-unified': { section: 'apps', subOrder: 2 },
  'cmp-reg-033': { section: 'apps', subOrder: 3 },
  'cmp-reg-039': { section: 'apps', subOrder: 4 },
  'cmp-reg-050': { section: 'apps', subOrder: 5 },
  'cmp-reg-060': { section: 'apps', subOrder: 6 },
  'cmp-rec-paused-apps': { section: 'apps', subOrder: 7 },
  'cmp-reg-075': { section: 'apps', subOrder: 8 },
  'cmp-reg-289': { section: 'apps', subOrder: 9 },
  'cmp-q26-078': { section: 'apps', subOrder: 10 },
  'cmp-reg-102': { section: 'infrastructure', subOrder: 1 }, // الترقيم الدولي DUNS / المتاجر
  'cmp-reg-104': { section: 'infrastructure', subOrder: 2 }, // NTRA النطاقات
  'cmp-reg-100': { section: 'infrastructure', subOrder: 3 }, // ITIDA
  'cmp-reg-200': { section: 'infrastructure', subOrder: 4 }, // الإيميلات الرسمية الخمسة
  'cmp-reg-121': { section: 'infrastructure', subOrder: 5 }, // تنسيق المصرية للاتصالات
  'cmp-reg-124': { section: 'infrastructure', subOrder: 6 }, // أوامر الشراء WE
  'cmp-jt-033': { section: 'infrastructure', subOrder: 7 },  // F5 WAF
  'cmp-exec-07': { section: 'infrastructure', subOrder: 8 }, // استلام الخوادم الـ 3 و SSL VPN و DR
  'cmp-reg-343': { section: 'infrastructure', subOrder: 9 },
  'cmp-reg-344': { section: 'infrastructure', subOrder: 10 },
  'cmp-reg-345': { section: 'infrastructure', subOrder: 11 },
  'cmp-reg-322': { section: 'infrastructure', subOrder: 12 },
  'cmp-rec-infra-hq': { section: 'infrastructure', subOrder: 13 }, // راك Perla 27U والمقر
  'cmp-jt-004': { section: 'infrastructure', subOrder: 14 },
  'cmp-jt-003': { section: 'infrastructure', subOrder: 15 },
  'cmp-jt-009': { section: 'infrastructure', subOrder: 16 },
  'cmp-jt-005': { section: 'infrastructure', subOrder: 17 },
  'cmp-reg-168': { section: 'infrastructure', subOrder: 18 },
  'cmp-reg-420': { section: 'infrastructure', subOrder: 19 },
  'cmp-reg-142': { section: 'infrastructure', subOrder: 20 },
  'cmp-reg-368': { section: 'infrastructure', subOrder: 21 },
  'cmp-reg-138': { section: 'infrastructure', subOrder: 22 },
  'cmp-reg-423': { section: 'infrastructure', subOrder: 23 },
  'cmp-reg-424': { section: 'infrastructure', subOrder: 24 },
  'cmp-reg-425': { section: 'infrastructure', subOrder: 25 },
  'cmp-reg-435': { section: 'infrastructure', subOrder: 26 },
  'cmp-rec-integrations': { section: 'partners', subOrder: 1 },
  'cmp-reg-202': { section: 'partners', subOrder: 2 },
  'cmp-reg-327': { section: 'partners', subOrder: 3 },
  'cmp-reg-447': { section: 'partners', subOrder: 4 },
  'cmp-reg-434': { section: 'partners', subOrder: 5 },
  'cmp-reg-436': { section: 'partners', subOrder: 6 },
  'cmp-reg-437': { section: 'partners', subOrder: 7 },
  'cmp-reg-438': { section: 'partners', subOrder: 8 },
  'cmp-rec-legal-ltra': { section: 'legal', subOrder: 1 },
  'cmp-reg-098': { section: 'legal', subOrder: 2 },
  'cmp-reg-217': { section: 'legal', subOrder: 3 },
  'cmp-reg-073': { section: 'legal', subOrder: 4 },
  'cmp-reg-288': { section: 'legal', subOrder: 5 },
  'cmp-reg-292': { section: 'legal', subOrder: 6 },
  'cmp-reg-293': { section: 'legal', subOrder: 7 },
  'cmp-reg-295': { section: 'legal', subOrder: 8 },
  'cmp-rec-finance-rent': { section: 'finance', subOrder: 1 },
  'cmp-reg-107': { section: 'finance', subOrder: 2 },
  'cmp-reg-070': { section: 'finance', subOrder: 3 },
  'cmp-reg-397': { section: 'finance', subOrder: 4 },
  'cmp-q26-085': { section: 'finance', subOrder: 5 },
};

function inferStorySectionAndWeight(rec: CompanyApprovedRecord): {
  section: CompanyApprovedRecord['section'];
  subOrder: number;
} {
  const mapped = EXPLICIT_STORY_PRIORITY[rec.id];
  if (mapped) return mapped;

  const text = `${rec.title} ${rec.valueSummary}`.toLowerCase();
  if (/سويتش|راك|بيرلا|كابل|خادم|سحابية|waf|ssl vpn|dns|دومين|نطاق|دانس|duns|إيميل|شبكة|كاميرا|سيرفر|zbook|مكتب|قاعة|مقر المعادي/.test(text)) {
    return { section: 'infrastructure', subOrder: 50 };
  }
  if (/قيمة تك|تطبيق|فيجما|4b|فور بي|وكالة|دارو|شفرة|سورس كود|apk/.test(text)) {
    return { section: 'apps', subOrder: 50 };
  }
  if (/موظف|مدير|مهندس|محامي|مستشار|عمرو|موفق|هاني|سامح|عماد|فهد|أحمد عبيد|كول سنتر/.test(text)) {
    return { section: 'employees', subOrder: 50 };
  }
  if (/قانون|ترخيص|نقل ذكي|ltra|ملكية فكرية|إنذار|نزاع/.test(text)) {
    return { section: 'legal', subOrder: 50 };
  }
  if (/إيجار|فاتورة|ضريب|عرض أسعار|دفعة مالية|مالي|فوري|بنوك/.test(text)) {
    return { section: 'finance', subOrder: 50 };
  }
  if (/برودنت|broadnet|شريك|مزود|دعاية|تسويق|sla/.test(text)) {
    return { section: 'partners', subOrder: 50 };
  }
  return { section: rec.section || 'governance', subOrder: 60 };
}

export function organizeAndRenumberCompanyRecords(
  records: CompanyApprovedRecord[]
): CompanyApprovedRecord[] {
  const enriched = records.map((rec, idx) => {
    const inferred = inferStorySectionAndWeight(rec);
    const cleanedTitle = cleanNarrativeTitle(rec.title);
    const sectionRank = SECTION_STORY_ORDER[inferred.section] ?? 9;
    return {
      rec: {
        ...rec,
        section: inferred.section,
        title: cleanedTitle || rec.title,
      },
      sectionRank,
      subOrder: inferred.subOrder,
      originalIndex: idx,
    };
  });

  enriched.sort((a, b) => {
    if (a.sectionRank !== b.sectionRank) return a.sectionRank - b.sectionRank;
    if (a.subOrder !== b.subOrder) return a.subOrder - b.subOrder;
    return a.originalIndex - b.originalIndex;
  });

  return enriched.map((entry, idx) => ({
    ...entry.rec,
    recordNumber: idx + 1,
    sortOrder: idx + 1,
  }));
}

export function cleanAndRenumberTopics(topics: MarketingTopicItem[]): MarketingTopicItem[] {
  return topics.map((t, idx) => ({
    ...t,
    topicNumber: idx + 1,
    title: cleanNarrativeTitle(t.title) || t.title,
  }));
}

function seedInvoicesAndOperationalTables(db: CrmRuntimeDatabase) {
  // 1. تسجيل الفواتير المعتمدة وقيد المراجعة دون تكرار عروض الأسعار أو أوامر الشراء المنسوخة
  db.tables.invoices = INVOICES_SEED.map((inv) => ({ ...inv }));

  // 2. الدفتر العام (بما فيه الإيجارات 02-12/2026 = 550,000 + الفواتير المرحلة)
  db.tables.ledger_entries = LEDGER_ENTRIES_SEED.map((e) => ({ ...e }));

  // 3. الموردون وجدول الأقساط وSLA والباك أب
  db.tables.suppliers = SUPPLIERS_SEED.map((s) => ({ ...s }));
  db.tables.payment_schedule = PAYMENT_SCHEDULE_SEED.map((p) => ({ ...p }));
  db.tables.sla_agreements = SLA_AGREEMENTS_SEED.map((s) => ({ ...s }));
  db.tables.backup_jobs = BACKUP_JOBS_SEED.map((b) => ({ ...b }));

  // 4. المزودون والملفات القانونية والعتاد والاتصالات
  db.tables.providers = MESHAWIR_PROVIDERS.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    url: p.portal_url,
    username: p.username,
    owner: p.account_manager,
    status: p.status,
    cost: p.cost_or_plan,
    notes: p.active_services.join(' | '),
  }));

  db.tables.legal_records = MESHAWIR_LEGAL_DOSSIERS.map((l, idx) => ({
    id: l.id,
    refCode: `LGL-2026-${String(idx + 1).padStart(2, '0')}`,
    kind: l.id.includes('ltra')
      ? 'ترخيص LTRA'
      : l.id.includes('valuetech')
        ? 'قضية / استشارة'
        : l.id.includes('hr')
          ? 'عقد'
          : 'مذكرة قانونية',
    title: l.dossier_title,
    counterparty: l.authority_name,
    departmentScope: 'الشؤون القانونية والعمليات',
    issueDate: l.id.includes('ltra') ? '2026-05-06' : '2026-11-15',
    expiryDate: l.id.includes('ltra') ? '2027-05-06' : undefined,
    status: l.status.includes('نشط')
      ? 'ساري'
      : l.id.includes('hr')
        ? 'بانتظار التوقيع'
        : 'قيد المراجعة',
    counselName: l.lead_counsel,
    summary: l.case_reference,
    bodyText: `${l.authority_name}\n${l.case_reference}\n${l.action_required}`,
    updatedAt: '2026-11-29T10:00:00+00:00',
  }));

  const coreHardwareRows = MESHAWIR_HARDWARE.map((h, i) => ({
    id: h.id,
    asset_code: `HQ-HW-${String(i + 1).padStart(2, '0')}`,
    name: h.name,
    category: /سيرفر|R640|Z440/.test(h.name)
      ? 'سيرفر'
      : /ER8411|3850/.test(h.name)
        ? 'شبكة وسويتش / راوتر'
        : /604A/.test(h.name)
          ? 'هاتف IP / سنترال'
          : /M404n/.test(h.name)
            ? 'أخرى'
            : 'كمبيوتر PC / Workstation',
    specs: h.specs,
    location: h.location,
    invoice_ref: h.invoice_ref,
    vendor: h.vendor,
    status: h.status,
    verified_exists: true,
    verification_note: 'تم الشراء والتثبيت الفعلي في المقر — بانتظار المراجعة الدورية',
  }));

  const extraHardwareRows = [
    {
      id: 'hw-rack-perla-27u',
      asset_code: 'HQ-HW-09',
      name: 'كابينة راك سيرفرات Perla 27U (1000×19") + PDU 8 منافذ',
      category: 'راك وخزانات',
      specs: 'Perla 27U Server Enclosure (عمق 1000mm) + 4 مراوح تبريد سقفية + 8-Outlet PDU',
      location: 'غرفة السيرفرات المصفحة (5.74م × 1.96م)',
      invoice_ref: 'ETA #15947 (رد لاين البستان - 18,550 ج.م)',
      vendor: 'RedLine Al-Bostan',
      status: 'مشتراة ومثبتة بالراك',
      verified_exists: true,
      verification_note: 'راك غرفة السيرفرات الرئيسي المثبت على الحائط/الأرضية',
    },
    {
      id: 'hw-patch-panels-2x24',
      asset_code: 'HQ-HW-10',
      name: '2× لوحة توزيع كابلات Cat6 (24 Port Patch Panel #1 & #2)',
      category: 'شبكة وسويتش / راوتر',
      specs: '2× Cat6 24-Port 1U Patch Panels (48 نقطة مربوطة بالكامل)',
      location: 'راك Perla 27U (U27 & U25)',
      invoice_ref: 'توريد شبكة المعادي',
      vendor: 'Perla / RedLine',
      status: 'مركبة ومربوطة بالكامل',
      verified_exists: true,
      verification_note: 'مفحوصة وموثقة على البورتات 1–48',
    },
    {
      id: 'hw-hikvision-nvr-4tb',
      asset_code: 'HQ-HW-11',
      name: 'جهاز تسجيل كاميرات Hikvision 16ch 4K NVR + هارد 4TB WD Purple',
      category: 'كاميرات ومراقبة',
      specs: 'DS-7616NI-I2/16P (16 قناة PoE 4K) + قرص WD Purple 4TB للمراقبة 24/7',
      location: 'راك Perla 27U (U20 · 192.168.20.100)',
      invoice_ref: 'عرض الأصدقاء (55,050 ج.م)',
      vendor: 'شركة الأصدقاء (علي)',
      status: 'مثبت ومشغل على VLAN 20',
      verified_exists: true,
      verification_note: 'مسجل المراقبة المركزي بغرفة السيرفرات',
    },
    {
      id: 'hw-cctv-16-cams',
      asset_code: 'HQ-HW-12',
      name: 'منظومة 16 كاميرا مراقبة Hikvision 5MP (منها 4 كاميرات صوت وصورة)',
      category: 'كاميرات ومراقبة',
      specs: '12 كاميرا Hikvision 5MP قياسية + 4 كاميرات Hikvision 5MP Audio داخلية وخارجية',
      location: 'موزعة على الغرف 1–7، القاعة الكبرى، الاستقبال، وغرفة السيرفرات',
      invoice_ref: 'عرض الأصدقاء (55,050 ج.م)',
      vendor: 'شركة الأصدقاء (علي)',
      status: 'مركبة ومربوطة بالـ NVR',
      verified_exists: true,
      verification_note: 'موزعة من CAM-01 حتى CAM-16 على المخطط الهندسي',
    },
    {
      id: 'hw-zkteco-biometric',
      asset_code: 'HQ-HW-13',
      name: 'جهاز الحضور والانصراف بالبصمة ZKTeco Biometric',
      category: 'أمن وحضور',
      specs: 'ZKTeco Time Attendance & Access Control (192.168.10.88:4370 · PP1-08)',
      location: 'المدخل الرئيسي والاستقبال',
      invoice_ref: 'أصول أمن المقر',
      vendor: 'توريد أمن المقر',
      status: 'مثبت ومربوط على الشبكة',
      verified_exists: true,
      verification_note: 'يعمل على المنفذ Gi1/0/8',
    },
    {
      id: 'hw-honeywell-fire-panel',
      asset_code: 'HQ-HW-14',
      name: 'لوحة إنذار الحريق والحساسات Honeywell 8-Zone Fire Panel',
      category: 'أمن وحضور',
      specs: 'لوحة إطفاء وإنذار حريق 8 مناطق متصلة بغرفة السيرفرات والمقر',
      location: 'الاستقبال ومدخل المقر الرئيسي',
      invoice_ref: 'أصول أمن المقر',
      vendor: 'توريد أمن المقر',
      status: 'مثبتة بالمقر',
      verified_exists: true,
      verification_note: 'موجودة بمدخل المقر قرب الاستقبال',
    },
    {
      id: 'hw-vodafone-5g-router',
      asset_code: 'HQ-HW-15',
      name: 'راوتر إنترنت فودافون الجيل الخامس Vodafone 5G (H153-381) + شريحة',
      category: 'شبكة وسويتش / راوتر',
      specs: 'Huawei/Vodafone 5G CPE H153-381 متصل على ER8411 WAN2 (192.168.8.1)',
      location: 'غرفة السيرفرات / استقبال الإشارة',
      invoice_ref: 'فاتورة فودافون #748994 (3,326.46 ج.م)',
      vendor: 'Vodafone صقر قريش',
      status: 'نشط وشغال على ER8411 WAN2',
      verified_exists: true,
      verification_note: 'يعمل كمصدر إنترنت فائق السرعة وتوازن أحمال',
    },
    {
      id: 'hw-ipook-tester-tools',
      asset_code: 'HQ-HW-16',
      name: 'جهاز فحص كابلات الشبكة I-Pook PK65H + أراجة Root 2×1 وملحقات',
      category: 'أخرى',
      specs: 'Cable Tester I-Pook PK65H + أراجة تأريج 2×1 لفحص Cat6',
      location: 'غرفة السيرفرات / عهدة إدارة التكنولوجيا',
      invoice_ref: 'ETA #15947 (رد لاين البستان)',
      vendor: 'RedLine Al-Bostan',
      status: 'موجود بعهدة إدارة التكنولوجيا',
      verified_exists: true,
      verification_note: 'مستخدم في فحص تأريج القاعة والغرف',
    },
    {
      id: 'hw-ubiquiti-unifi-ap',
      asset_code: 'HQ-HW-17',
      name: 'نقطة بث واي فاي سقفية Ubiquiti UniFi / Omada Ceiling AP',
      category: 'شبكة وسويتش / راوتر',
      specs: 'Ceiling Access Point Dual-Band (VLAN 40 / 192.168.40.10 · PP2-21)',
      location: 'سقف القاعة الكبرى المفتوحة',
      invoice_ref: 'شبكة مقر المعادي',
      vendor: 'توريد الشبكات',
      status: 'نشطة على المنفذ Gi1/0/31',
      verified_exists: true,
      verification_note: 'لتغطية الموبايل والضيوف مع عزل الأجهزة السلكية',
    },
    {
      id: 'hw-ups-1500va-pending',
      asset_code: 'HQ-HW-18',
      name: 'وحدة طاقة غير منقطعة Online UPS 1500VA/3000VA لغرفة السيرفرات',
      category: 'طاقة وUPS',
      specs: 'حماية انقطاع الكهرباء لراك السيرفرات والسويتش والسنترال',
      location: 'غرفة السيرفرات (مقترح بالراك)',
      invoice_ref: 'قيد التوريد / للمراجعة المالية',
      vendor: 'قيد التحديد',
      status: 'قيد التوريد / غير متوفر بعد',
      verified_exists: false,
      verification_note: 'ضع علامة صح بمجرد استلامه وتركيبه الفعلي في غرفة السيرفرات',
    },
  ];

  db.tables.hardware_assets = [...coreHardwareRows, ...extraHardwareRows];

  // 4b. Seed Maadi 7-Room Blueprint (neutral editable department names) & 27U Rack Devices/Ports
  const companyId = db.companySettings.companyId || 'default-company';
  db.tables.floor_plan = [
    {
      id: 'maadi-hq-main',
      company_id: companyId,
      ...buildEditableMaadiFloorPlanState(),
      updated_at: new Date().toISOString(),
    },
  ];
  db.tables.meshawir_rack_devices = MESHAWIR_RACK_DEVICES.map((d) => ({ ...d, company_id: companyId }));
  db.tables.meshawir_rack_ports = MESHAWIR_RACK_PORTS.map((p) => ({ ...p, company_id: companyId }));

  db.tables.telecom_lines = MESHAWIR_LEASED_LINES.map((ln) => ({
    id: ln.id,
    name: ln.service_type,
    kind: ln.service_type.includes('5G') ? 'محمول' : 'أرضي',
    number: ln.circuit_reference,
    service: `${ln.bandwidth_mbps} Mbps`,
    provider: ln.provider_name,
    plan: ln.contract_ref,
    cycle: 'شهري',
    amount: ln.monthly_cost_egp,
    status: ln.status,
    notes: ln.notes,
  }));

  db.tables.decisions_log = DECISIONS_36_SEED.map((d) => ({ ...d }));

  // 5. استكمال الجداول التشغيلية (الدومينات، مفاتيح API، المواقع، المدفوعات، الوثائق، دورة الاعتمادات، والتسليمات)
  ensureAllOperationalSeeds(db, companyId);

  // 6. تسجيل المواضيع التسويقية ومواضيع النقاش الـ 10 المعتمدة فقط (بدون أي بنود ملغية)
  const dismissedTitleKeys = getDismissedTitleKeys();
  const topics: MarketingTopicItem[] = MARKETING_PENDING_TOPICS_SEED
    .filter((t) => !dismissedTitleKeys.has(normalizeAnswerTitleKey(t.title)))
    .map((t) => ({
      ...t,
      title: t.title.includes('دارو') || t.title.includes('DARO') || t.title.includes('WIKALA') || t.title.includes('وكالة')
        ? `${t.title} (مؤجل لبعد استقرار 4B — موضوع للنقاش)`
        : `${t.title} (موضوع قابل للنقاش)`,
      owner: 'المشرف العام وفهد + محمد محسن',
      updated_at: new Date().toISOString(),
    }));

  const seenTopicKeys = new Set(topics.map((t) => normalizeTextKey(t.title)));
  let topicNum = topics.length + 1;

  const pushIdeaTopic = (title: string, targetApp: string, notes: string) => {
    const key = normalizeTextKey(title);
    const titleKey = normalizeAnswerTitleKey(title);
    if (!key || seenTopicKeys.has(key) || dismissedTitleKeys.has(titleKey)) return;
    seenTopicKeys.add(key);
    topics.push({
      id: `idea-topic-${topicNum}`,
      topicNumber: topicNum++,
      title,
      targetApp,
      rolloutMonth: 'موضوع قابل للنقاش',
      owner: 'المشرف العام وفهد',
      status: 'معلق',
      notes,
      updated_at: new Date().toISOString(),
    });
  };

  // إضافة المواضيع الاستراتيجية الـ 10 المقررة في بنك الأسئلة للنقاش المستقبلي
  const answeredTopics = buildDiscussionTopicsFromAnswers(new Date().toISOString());
  for (const at of answeredTopics) {
    pushIdeaTopic(at.title, at.targetApp, at.notes);
  }

  db.tables.marketing_topics = cleanAndRenumberTopics(topics);
}

function buildChecklist(items: Array<{ text: string; done?: boolean; refId?: string }>, prefix: string): TaskChecklistItem[] {
  const seen = new Set<string>();
  const out: TaskChecklistItem[] = [];
  for (let i = 0; i < items.length; i++) {
    const key = normalizeTextKey(items[i].text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      id: `${prefix}-chk-${i + 1}`,
      text: items[i].text,
      done: Boolean(items[i].done),
      refId: items[i].refId,
    });
  }
  return out;
}

function buildConsolidatedTasks(
  db: CrmRuntimeDatabase,
  superAdmin: StoredUser,
  _roster: Map<string, StoredUser>,
  now: string
): TaskAssignmentRecord[] {
  const companyId = db.companySettings.companyId || "default-company";
  const masterTasks = buildMasterTasksFromAnswers(companyId, superAdmin.id, now);
  const standaloneTasks = buildStandaloneTasksFromAnswers(companyId, superAdmin.id, now);
  return [...masterTasks, ...standaloneTasks];
}

export function applyAutomatedCrmDistribution(
  db: CrmRuntimeDatabase,
  superAdmin: StoredUser
): {
  tasksCount: number;
  invoicesCount: number;
  ledgerCount: number;
  ideasTopicsCount: number;
  approvedRecordsCount: number;
  answeredQuestionsCount: number;
  remainingQuestionsCount: number;
} {
  const now = new Date().toISOString();
  const companyId = db.companySettings.companyId || "default-company";

  // 1. تهيئة فريق العمل والشركاء الميدانيين
  const roster = ensureTeamRoster(db, companyId);
  ensurePartnerEcosystemSeeds(db, companyId);

  // 2. بيانات الشركة + توحيد 4B كتطبيق واحد + البيانات المعتمدة
  seedCompanyStructureAndApprovedRecords(db, superAdmin, now);

  // 3. تسجيل كل الفواتير كما هي + الإيجارات + الدفتر العام + الموردين + المواضيع المعتمدة للنقاش
  seedInvoicesAndOperationalTables(db);

  // 4. إنشاء المهام المجمعة والمستقلة الموزعة على الأدوار المحددة (12 مهمة مجمعة + 114 مهمة مستقلة)
  const consolidatedTasks = buildConsolidatedTasks(db, superAdmin, roster, now);
  // استبعاد أي مهام ملغية أو مكررة تماماً من البدء
  const dismissedSet = getDismissedUids();
  const dismissedTitleKeys = getDismissedTitleKeys();
  db.taskAssignments = consolidatedTasks.filter(
    (t) =>
      !dismissedSet.has(t.sourceArchiveId || '') &&
      !dismissedTitleKeys.has(normalizeAnswerTitleKey(t.taskTitle))
  );

  // 4.5. استخلاص بنود تطبيق 4B إلى مسار الاستلام وعزل غير 4B في المشاريع المستقبلية والأفكار
  db.deliverablesMigrated4BVersion = 0;
  migrate4BTasksAndFactualApps(db);
  isolateNon4BToFutureProjects(db);

  // 5. تطهير الأسئلة القديمة والبنود الملغاة والمكررة نهائياً من قاعدة البيانات التشغيلية (بعد اكتمال التوزيع)
  db.archiveQuestions = [];
  db.historicalArchiveItems = [];
  db.legacyQuestionsPurged = true;

  db.archiveDecisionLogs.unshift({
    id: "dl-auto-" + crypto.randomUUID().slice(0, 8),
    companyId,
    archiveItemId: null,
    questionId: null,
    actionType: "convert_to_new_task",
    actorUserId: superAdmin.id,
    actorName: superAdmin.displayLabel,
    decisionNote:
      "تنفيذ التوزيع النهائي النظيف: إزالة الأسئلة القديمة والبنود الملغاة والمكررة بالكامل، ترتيب وترقيم سجلات الشركة التسلسلي، وتوزيع المهام المجمعة والمستقلة على الفريق.",
    targetTaskIds: db.taskAssignments.map((t) => t.id),
    targetAssigneeIds: Array.from(roster.keys()),
    createdAt: now,
  });

  return {
    tasksCount: db.taskAssignments.length,
    invoicesCount: (db.tables.invoices || []).length,
    ledgerCount: (db.tables.ledger_entries || []).length,
    ideasTopicsCount: (db.tables.marketing_topics || []).length,
    approvedRecordsCount: db.companyApprovedRecords.length,
    answeredQuestionsCount: 0,
    remainingQuestionsCount: 0,
  };
}
