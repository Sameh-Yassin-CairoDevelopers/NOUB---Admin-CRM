import type {
  AppUserAccount,
  PermissionAction,
  RolePreset,
  UserRoleCategory,
  ViewActionAccess,
  ViewId,
} from '../types/crm';
import { sbFetchUsers, sbUpsertUser } from './supabaseSync';

export const ALL_PERMISSION_ACTIONS: Array<{ id: PermissionAction; label: string }> = [
  { id: 'view', label: 'عرض' },
  { id: 'create', label: 'إنشاء' },
  { id: 'edit', label: 'تعديل' },
  { id: 'delete', label: 'حذف' },
  { id: 'approve', label: 'اعتماد' },
  { id: 'reject', label: 'رفض' },
  { id: 'assign', label: 'إسناد' },
  { id: 'export', label: 'تصدير' },
  { id: 'import', label: 'استيراد' },
  { id: 'download', label: 'تحميل' },
  { id: 'upload', label: 'رفع ملفات' },
  { id: 'print', label: 'طباعة' },
  { id: 'archive', label: 'أرشفة' },
  { id: 'restore', label: 'استرجاع' },
  { id: 'share', label: 'مشاركة' },
  { id: 'manage_permissions', label: 'إدارة الصلاحيات' },
];

export interface ViewPermissionDef {
  id: ViewId;
  label: string;
  group:
    | 'لوحة القيادة والمهام والاعتمادات'
    | 'الإدارات والتشغيل (الحوكمة، العمليات، القانونية، التسويق)'
    | 'الإدارة المالية (ضمن الإدارات والتشغيل)'
    | 'إدارة التكنولوجيا والاشتراكات الرقمية (ضمن الإدارات والتشغيل)'
    | 'منظومة 4B (التطبيق والشركاء وB2B)'
    | 'المقر والتجهيزات المادية'
    | 'بوابة الشريك الميداني'
    | 'الإعدادات وإدارة النظام (سامح)';
}

export const ALL_VIEW_DEFS: ViewPermissionDef[] = [
  // لوحة القيادة والمهام والاعتمادات
  { id: 'dash', label: 'مؤشرات الأداء والرسوم البيانية (KPIs)', group: 'لوحة القيادة والمهام والاعتمادات' },
  { id: 'dash-alerts', label: 'الإشعارات والتنبيهات وسجل القرارات', group: 'لوحة القيادة والمهام والاعتمادات' },
  { id: 'owner-briefing', label: 'العرض التنفيذي لصاحب الشركة (PDF)', group: 'لوحة القيادة والمهام والاعتمادات' },
  { id: 'task-routing', label: 'مهامي وتوزيع المهام', group: 'لوحة القيادة والمهام والاعتمادات' },
  { id: 'approvals', label: 'دورة الطلبات والاعتماد المالي', group: 'لوحة القيادة والمهام والاعتمادات' },

  // الإدارات والتشغيل (الحوكمة، العمليات، القانونية، التسويق)
  { id: 'org-hub', label: 'الهيكل التنظيمي والأقسام', group: 'الإدارات والتشغيل (الحوكمة، العمليات، القانونية، التسويق)' },
  { id: 'org-sop', label: 'دورة التشغيل الموحدة', group: 'الإدارات والتشغيل (الحوكمة، العمليات، القانونية، التسويق)' },
  { id: 'org-external', label: 'الجهات الخارجية المتعاقدة', group: 'الإدارات والتشغيل (الحوكمة، العمليات، القانونية، التسويق)' },
  { id: 'documents', label: 'مركز الوثائق والأرشفة (DMS)', group: 'الإدارات والتشغيل (الحوكمة، العمليات، القانونية، التسويق)' },
  { id: 'ops-workspace', label: 'إدارة العمليات ومتابعة الأسطول', group: 'الإدارات والتشغيل (الحوكمة، العمليات، القانونية، التسويق)' },
  { id: 'cs-workspace', label: 'خدمة العملاء والشكاوى (SLA)', group: 'الإدارات والتشغيل (الحوكمة، العمليات، القانونية، التسويق)' },
  { id: 'legal-workspace', label: 'الشؤون القانونية والتراخيص', group: 'الإدارات والتشغيل (الحوكمة، العمليات، القانونية، التسويق)' },
  { id: 'marketing', label: 'إدارة الحملات والتسويق', group: 'الإدارات والتشغيل (الحوكمة، العمليات، القانونية، التسويق)' },
  { id: 'marketing-budget', label: 'ميزانية وتكاليف الدعاية', group: 'الإدارات والتشغيل (الحوكمة، العمليات، القانونية، التسويق)' },

  // الإدارة المالية (ضمن الإدارات والتشغيل)
  { id: 'eco-finance', label: 'الفواتير والموردون', group: 'الإدارة المالية (ضمن الإدارات والتشغيل)' },
  { id: 'eco-ledger', label: 'الدفتر العام والتسويات المالية', group: 'الإدارة المالية (ضمن الإدارات والتشغيل)' },
  { id: 'payments', label: 'سجل السداد والعقود', group: 'الإدارة المالية (ضمن الإدارات والتشغيل)' },

  // إدارة التكنولوجيا والاشتراكات الرقمية (ضمن الإدارات والتشغيل)
  { id: 'eco-infra', label: 'السحابة والشبكات', group: 'إدارة التكنولوجيا والاشتراكات الرقمية (ضمن الإدارات والتشغيل)' },
  { id: 'domains', label: 'الدومينات والاستضافة (+ الدومينات المطلوبة)', group: 'إدارة التكنولوجيا والاشتراكات الرقمية (ضمن الإدارات والتشغيل)' },
  { id: 'telecom_lines', label: 'خطوط الاتصالات', group: 'إدارة التكنولوجيا والاشتراكات الرقمية (ضمن الإدارات والتشغيل)' },
  { id: 'providers', label: 'مزودو الخدمات والاشتراكات', group: 'إدارة التكنولوجيا والاشتراكات الرقمية (ضمن الإدارات والتشغيل)' },
  { id: 'sites', label: 'المواقع والروابط التقنية', group: 'إدارة التكنولوجيا والاشتراكات الرقمية (ضمن الإدارات والتشغيل)' },
  { id: 'api_keys', label: 'مفاتيح API', group: 'إدارة التكنولوجيا والاشتراكات الرقمية (ضمن الإدارات والتشغيل)' },

  // منظومة 4B (التطبيق والشركاء وB2B)
  { id: 'eco-4b', label: 'إدارة تطبيق 4B ومسار الاستلام', group: 'منظومة 4B (التطبيق والشركاء وB2B)' },
  { id: 'app-workspace', label: 'مسار استلام التطبيق (مدمج ضمن 4B)', group: 'منظومة 4B (التطبيق والشركاء وB2B)' },
  { id: 'partners', label: 'دليل الشركاء والعقود والفروع', group: 'منظومة 4B (التطبيق والشركاء وB2B)' },
  { id: 'partner-inspections', label: 'كشوفات وفحص المركبات', group: 'منظومة 4B (التطبيق والشركاء وB2B)' },
  { id: 'partner-accounts', label: 'حسابات الشركاء الميدانيين', group: 'منظومة 4B (التطبيق والشركاء وB2B)' },
  { id: 'eco-4b-b2b', label: 'باقات الشركات B2B', group: 'منظومة 4B (التطبيق والشركاء وB2B)' },

  // المقر والتجهيزات المادية
  { id: 'floorplan', label: 'مخطط المقر التفاعلي (2D)', group: 'المقر والتجهيزات المادية' },
  { id: 'rack', label: 'الراك التفاعلي والشبكة', group: 'المقر والتجهيزات المادية' },
  { id: 'hardware_assets', label: 'حصر الأجهزة والعُهد', group: 'المقر والتجهيزات المادية' },

  // بوابة الشريك الميداني
  { id: 'partner-portal', label: 'بوابة الشريك الميداني (شاشة خارجية معزولة)', group: 'بوابة الشريك الميداني' },

  // منطقة المشرف العام والإعدادات (حصرية — سامح)
  { id: 'company-setup', label: 'هوية الشركة والسجلات المعتمدة', group: 'الإعدادات وإدارة النظام (سامح)' },
  { id: 'permissions', label: 'إدارة الصلاحيات والمستخدمين', group: 'الإعدادات وإدارة النظام (سامح)' },
  { id: 'handover', label: 'ملف تسليم البنية التحتية', group: 'الإعدادات وإدارة النظام (سامح)' },
  { id: 'broadnet-sms', label: 'بوابة الرسائل (SMS)', group: 'الإعدادات وإدارة النظام (سامح)' },
  { id: 'archive-c', label: 'الأرشيف المركزي (C)', group: 'الإعدادات وإدارة النظام (سامح)' },
  { id: 'archive-questions', label: 'بنك القرارات المرجعي', group: 'الإعدادات وإدارة النظام (سامح)' },
  { id: 'future-projects', label: 'المشاريع المؤجلة (مرجع)', group: 'الإعدادات وإدارة النظام (سامح)' },
  { id: 'settings', label: 'إعدادات المظهر والحساب', group: 'الإعدادات وإدارة النظام (سامح)' },
  { id: 'settings-alerts', label: 'إعدادات التنبيهات المسبقة', group: 'الإعدادات وإدارة النظام (سامح)' },
  { id: 'settings-sync', label: 'المزامنة والنسخ الاحتياطي', group: 'الإعدادات وإدارة النظام (سامح)' },
  { id: 'settings-audit', label: 'سجل المراجعة والتدقيق', group: 'الإعدادات وإدارة النظام (سامح)' },
];

export const ALL_VIEW_IDS: ViewId[] = ALL_VIEW_DEFS.map((v) => v.id);

export const ROLE_CATEGORY_LABELS: Record<UserRoleCategory, string> = {
  super_admin: 'المشرف العام (صلاحية كاملة)',
  admin: 'مدير النظام',
  sales_manager: 'مدير مبيعات',
  team_lead: 'مدير فريق',
  employee: 'موظف / مستخدم',
};

const ALL_ACTIONS: PermissionAction[] = ALL_PERMISSION_ACTIONS.map((a) => a.id);

export const ROLE_PRESET_TEMPLATES: Record<
  Exclude<RolePreset, 'custom'>,
  {
    label: string;
    allowedViews: ViewId[];
    exportableViews?: ViewId[];
    canAdd: boolean;
    canEdit: boolean;
    canExport: boolean;
    canViewCosts: boolean;
    canViewAdminDetails: boolean;
    canApproveFinancials: boolean;
    granularActions?: PermissionAction[];
  }
> = {
  owner_exec: {
    label: 'المشرف العام / القيادة العليا',
    allowedViews: [...ALL_VIEW_IDS],
    exportableViews: [...ALL_VIEW_IDS],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: true,
    canApproveFinancials: true,
    granularActions: ALL_ACTIONS,
  },
  admin: {
    label: 'مدير النظام / الإدارة التنفيذية',
    allowedViews: [
      'dash',
      'dash-alerts',
      'dash-charts',
      'owner-briefing',
      'approvals',
      'org-hub',
      'org-sop',
      'org-external',
      'task-routing',
      'documents',
      'legal-workspace',
      'ops-workspace',
      'cs-workspace',
      'marketing',
      'marketing-budget',
      'eco-4b',
      'eco-4b-b2b',
      'app-workspace',
      'partners',
      'partner-inspections',
      'partner-accounts',
      'payments',
      'eco-finance',
      'eco-ledger',
      'settings',
    ],
    exportableViews: [
      'dash',
      'owner-briefing',
      'approvals',
      'documents',
      'partners',
      'payments',
      'eco-finance',
      'eco-ledger',
      'marketing',
    ],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: true,
    canApproveFinancials: true,
    granularActions: ALL_ACTIONS,
  },
  gm: {
    label: 'الإدارة العامة',
    allowedViews: ['dash', 'approvals', 'org-hub', 'task-routing', 'documents', 'eco-finance', 'settings'],
    exportableViews: ['dash', 'approvals', 'eco-finance'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: true,
  },
  cfo: {
    label: 'المدير المالي',
    allowedViews: ['dash', 'dash-charts', 'approvals', 'eco-finance', 'eco-ledger', 'payments', 'task-routing', 'documents', 'settings'],
    exportableViews: ['dash', 'approvals', 'eco-finance', 'eco-ledger', 'payments'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: true,
  },
  accounting: {
    label: 'المحاسبة',
    allowedViews: ['dash', 'eco-finance', 'eco-ledger', 'payments', 'task-routing', 'documents', 'settings'],
    exportableViews: ['eco-finance', 'eco-ledger', 'payments'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  finance: {
    label: 'الإدارة المالية',
    allowedViews: ['dash', 'approvals', 'eco-finance', 'eco-ledger', 'payments', 'task-routing', 'settings'],
    exportableViews: ['approvals', 'eco-finance', 'eco-ledger', 'payments'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: true,
  },
  app_4b_lead: {
    label: 'مدير المبيعات / قائد المشروع',
    allowedViews: ['dash', 'task-routing', 'documents', 'ops-workspace', 'partners', 'partner-inspections', 'partner-accounts', 'eco-4b', 'eco-4b-b2b', 'app-workspace', 'settings'],
    exportableViews: [],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  app_4b_ops: {
    label: 'قائد تشغيل الأسطول و4B',
    allowedViews: ['dash', 'task-routing', 'documents', 'ops-workspace', 'partners', 'partner-inspections', 'partner-accounts', 'eco-4b', 'eco-4b-b2b', 'app-workspace', 'deliverables', 'settings'],
    exportableViews: ['partners', 'partner-inspections'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  marketing_head: {
    label: 'رئيس التسويق',
    allowedViews: ['dash', 'marketing', 'task-routing', 'documents', 'settings'],
    exportableViews: ['marketing'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  marketing_sub: {
    label: 'فريق التسويق',
    allowedViews: ['dash', 'marketing', 'task-routing', 'documents', 'settings'],
    exportableViews: [],
    canAdd: true,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  it: {
    label: 'إدارة التكنولوجيا والبنية التحتية',
    allowedViews: [
      'dash',
      'task-routing',
      'documents',
      'floorplan',
      'rack',
      'hardware_assets',
      'handover',
      'eco-infra',
      'app-workspace',
      'deliverables',
      'telecom_lines',
      'domains',
      'wanted_domains',
      'providers',
      'sites',
      'api_keys',
      'settings',
    ],
    exportableViews: ['hardware_assets', 'telecom_lines', 'domains', 'providers', 'sites'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  apps: {
    label: 'متابعة التطبيقات',
    allowedViews: ['dash', 'task-routing', 'apps', 'deliverables', 'app-workspace', 'settings'],
    exportableViews: [],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  ops: {
    label: 'إدارة العمليات والميدان',
    allowedViews: ['dash', 'task-routing', 'ops-workspace', 'app-workspace', 'deliverables', 'partners', 'partner-inspections', 'documents', 'settings'],
    exportableViews: ['partners', 'partner-inspections'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  cs: {
    label: 'خدمة العملاء',
    allowedViews: ['dash', 'task-routing', 'cs-workspace', 'documents', 'settings'],
    exportableViews: [],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  hr: {
    label: 'الموارد البشرية',
    allowedViews: ['dash', 'task-routing', 'org-hub', 'team', 'documents', 'settings'],
    exportableViews: [],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  legal: {
    label: 'الشؤون القانونية',
    allowedViews: ['dash', 'task-routing', 'legal-workspace', 'documents', 'settings'],
    exportableViews: ['legal-workspace', 'documents'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  external_partner: {
    label: 'شريك خارجي',
    allowedViews: ['dash', 'task-routing', 'documents', 'settings'],
    exportableViews: [],
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  field_partner: {
    label: 'بوابة الشريك الميداني',
    allowedViews: ['partner-portal'],
    exportableViews: [],
    canAdd: true,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
};

export const INFRA_AND_SMS_ONLY_VIEWS = new Set<ViewId>([
  'floorplan',
  'rack',
  'hardware_assets',
  'handover',
  'eco-infra',
  'telecom_lines',
  'domains',
  'wanted_domains',
  'providers',
  'sites',
  'api_keys',
]);

export const SUPER_ADMIN_ONLY_SYSTEM_VIEWS = new Set<ViewId>([
  'archive-c',
  'archive-questions',
  'company-setup',
  'permissions',
  'future-projects',
  'broadnet-sms',
  'settings-alerts',
  'settings-sync',
  'settings-audit',
]);

export function expandDerivedAllowedViews(
  views: ViewId[],
  context: {
    id?: string;
    isSuperAdmin?: boolean;
    roleCategory?: UserRoleCategory;
    rolePreset?: RolePreset;
    department?: string;
    canViewCosts?: boolean;
    canViewAdminDetails?: boolean;
    canExport?: boolean;
  }
): ViewId[] {
  if (context.rolePreset === 'field_partner') return ['partner-portal'];
  if (context.isSuperAdmin || context.roleCategory === 'super_admin') {
    return ALL_VIEW_IDS;
  }
  const validIds = new Set<string>(ALL_VIEW_IDS);
  const set = new Set<ViewId>(views.filter((v) => validIds.has(v)));
  // Strict enforcement: System & Settings zone and Archive views belong exclusively to Super Admin
  for (const saView of SUPER_ADMIN_ONLY_SYSTEM_VIEWS) {
    set.delete(saView);
  }

  // Strict domain walls: Infrastructure is ONLY for Super Admin or IT
  if (context.rolePreset !== 'it') {
    for (const v of INFRA_AND_SMS_ONLY_VIEWS) {
      set.delete(v);
    }
  }

  if (set.has('partners') && (context.roleCategory === 'admin' || context.rolePreset === 'app_4b_ops' || context.rolePreset === 'app_4b_lead')) {
    set.add('partner-inspections');
    set.add('partner-accounts');
  } else if (set.has('partners') && context.rolePreset === 'ops') {
    set.add('partner-inspections');
  }
  return Array.from(set);
}

export function stripJobTitleSuffix(value?: string | null): string {
  const str = String(value || '').trim();
  const idx = str.indexOf('(');
  return idx > 0 ? str.slice(0, idx).trim() : str;
}

export function normalizeDepartmentName(dept?: string | null): string {
  return String(dept || '').trim();
}

export function isSuperAdminAccount(user: AppUserAccount | null | undefined): boolean {
  if (!user) return false;
  return Boolean(user.isSuperAdmin || user.roleCategory === 'super_admin');
}

// Client session and cache state with graceful static host fallback
const SESSION_CACHE_KEY = 'noub_active_user_session';
let inMemoryActiveUser: AppUserAccount | null = null;
let inMemoryUsersCache: AppUserAccount[] = [];
let inMemoryAuthToken: string | null = null;

export const FALLBACK_QUICK_ACCOUNTS: QuickLoginAccountItem[] = [
  // 1. فريق العمل والإدارات وفق الترتيب المؤسسي المعتمد
  {
    id: 'investor-abu-khaled',
    username: 'fahd',
    displayLabel: 'فهد',
    department: 'الإدارة التنفيذية',
    jobTitle: 'الإدارة التنفيذية والشريك المؤسس',
    rolePreset: 'admin',
    roleCategory: 'admin',
    isSuperAdmin: false,
    accountType: 'internal',
    voipExt: '100',
  },
  {
    id: 'admin-hany',
    username: 'hany',
    displayLabel: 'هاني',
    department: 'الإدارة المالية',
    jobTitle: 'المدير المالي',
    rolePreset: 'cfo',
    roleCategory: 'team_lead',
    isSuperAdmin: false,
    accountType: 'internal',
    voipExt: '200',
  },
  {
    id: 'lawyer-mostafa',
    username: 'm.mostafa',
    displayLabel: 'محمد مصطفى',
    department: 'الشؤون القانونية',
    jobTitle: 'المستشار القانوني والتراخيص',
    rolePreset: 'legal',
    roleCategory: 'team_lead',
    isSuperAdmin: false,
    accountType: 'internal',
    voipExt: '300',
  },
  {
    id: 'ops-mowaffaq',
    username: 'mowaffaq',
    displayLabel: 'موفق',
    department: 'إدارة العمليات',
    jobTitle: 'قائد التشغيل الميداني',
    rolePreset: 'ops',
    roleCategory: 'team_lead',
    isSuperAdmin: false,
    accountType: 'internal',
    voipExt: '701',
  },
  {
    id: 'ops-amr',
    username: 'amr',
    displayLabel: 'عمرو',
    department: 'إدارة العمليات',
    jobTitle: 'قائد أسطول 4B',
    rolePreset: 'app_4b_ops',
    roleCategory: 'team_lead',
    isSuperAdmin: false,
    accountType: 'internal',
    voipExt: '700',
  },
  {
    id: 'mkt-mohsen',
    username: 'm.mohsen',
    displayLabel: 'محمد محسن',
    department: 'التسويق والدعاية',
    jobTitle: 'مدير التسويق والحملات',
    rolePreset: 'marketing_head',
    roleCategory: 'team_lead',
    isSuperAdmin: false,
    accountType: 'internal',
  },
  {
    id: 'mkt-m-ashraf',
    username: 'm.ashraf',
    displayLabel: 'محمد أشرف',
    department: 'التسويق والدعاية',
    jobTitle: 'مسؤول الدعاية والإعلان',
    rolePreset: 'marketing_sub',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'internal',
  },
  {
    id: 'eng-sameh',
    username: 'sameh',
    displayLabel: 'سامح',
    department: 'إدارة التكنولوجيا',
    jobTitle: 'المشرف العام ومدير النظام وإدارة التكنولوجيا',
    rolePreset: 'owner_exec',
    roleCategory: 'super_admin',
    isSuperAdmin: true,
    accountType: 'internal',
    voipExt: '400',
  },
  {
    id: 'eng-emad',
    username: 'emad',
    displayLabel: 'عماد',
    department: 'إدارة التكنولوجيا',
    jobTitle: 'مهندس النظم والبنية التحتية',
    rolePreset: 'it',
    roleCategory: 'team_lead',
    isSuperAdmin: false,
    accountType: 'internal',
    voipExt: '401',
  },
  {
    id: 'eng-obeid',
    username: 'a.obeid',
    displayLabel: 'أحمد عبيد',
    department: 'إدارة التكنولوجيا',
    jobTitle: 'الدعم التقني والأنظمة',
    rolePreset: 'it',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'internal',
    voipExt: '402',
  },
  {
    id: 'eng-mohanad',
    username: 'mohanad',
    displayLabel: 'مهند هشام رشاد',
    department: 'إدارة التكنولوجيا',
    jobTitle: 'مهندس برمجيات React / Next.js وتكنولوجيا المعلومات',
    rolePreset: 'it',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'internal',
    voipExt: '403',
  },
  {
    id: 'cand-omar-da',
    username: 'c.omar',
    displayLabel: 'عمر',
    department: 'إدارة العمليات',
    jobTitle: 'تحليل البيانات والعمليات',
    rolePreset: 'ops',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'internal',
  },
  {
    id: 'cand-ali-sc',
    username: 'c.ali',
    displayLabel: 'علي',
    department: 'إدارة العمليات',
    jobTitle: 'سلاسل الإمداد والعمليات',
    rolePreset: 'ops',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'internal',
  },
  {
    id: 'cand-cs-mostafa',
    username: 'c.mostafa',
    displayLabel: 'مصطفى',
    department: 'خدمة العملاء',
    jobTitle: 'خدمة العملاء',
    rolePreset: 'cs',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'internal',
  },
  {
    id: 'cand-cs-safaa',
    username: 'c.safaa',
    displayLabel: 'صفاء',
    department: 'خدمة العملاء',
    jobTitle: 'خدمة العملاء',
    rolePreset: 'cs',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'internal',
  },
  {
    id: 'cand-cs-ahd',
    username: 'c.ahd',
    displayLabel: 'عهد',
    department: 'خدمة العملاء',
    jobTitle: 'خدمة العملاء',
    rolePreset: 'cs',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'internal',
  },
  {
    id: 'cand-cs-khaled',
    username: 'c.khaled',
    displayLabel: 'خالد',
    department: 'خدمة العملاء',
    jobTitle: 'خدمة العملاء',
    rolePreset: 'cs',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'internal',
  },

  // 2. شركاء الميدان
  {
    id: 'acc-partner-mokattam',
    username: 'prt_mokattam',
    displayLabel: 'ورشة المقطم لصيانة السيارات',
    department: 'شركاء الميدان',
    jobTitle: 'شريك ميداني خارجي',
    rolePreset: 'field_partner',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'external_partner',
    linkedPartnerId: 'prt-mokattam-001',
    linkedPartnerCode: 'PRT-MKT-001',
  },
  {
    id: 'acc-partner-perfect',
    username: 'prt_perfect',
    displayLabel: 'مغسلة بيرفكت لغسيل السيارات',
    department: 'شركاء الميدان',
    jobTitle: 'شريك ميداني خارجي',
    rolePreset: 'field_partner',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'external_partner',
    linkedPartnerId: 'prt-perfect-002',
    linkedPartnerCode: 'PRT-PRF-002',
  },
];

function createFallbackUserAccount(item: QuickLoginAccountItem): AppUserAccount {
  const isSa =
    item.id === 'eng-sameh' ||
    item.username.toLowerCase() === 'sameh' ||
    item.isSuperAdmin ||
    item.roleCategory === 'super_admin';
  const isExecutiveCostViewer = item.username === 'fahd' || item.username === 'hany';
  const isPartner = item.rolePreset === 'field_partner';

  let allowedViews: ViewId[];
  let exportableViews: ViewId[] | undefined;
  let canAdd = false;
  let canEdit = false;
  let canExport = false;
  let canViewCosts = false;
  let canViewAdminDetails = false;
  let canApproveFinancials = false;

  if (isSa) {
    allowedViews = [...ALL_VIEW_IDS];
    exportableViews = [...ALL_VIEW_IDS];
    canAdd = true;
    canEdit = true;
    canExport = true;
    canViewCosts = true;
    canViewAdminDetails = true;
    canApproveFinancials = true;
  } else if (isPartner) {
    allowedViews = ['partner-portal'];
    exportableViews = [];
  } else if (item.username === 'fahd') {
    allowedViews = [...ROLE_PRESET_TEMPLATES.admin.allowedViews];
    exportableViews = [];
    canViewCosts = true;
  } else {
    const tpl = ROLE_PRESET_TEMPLATES[item.rolePreset as keyof typeof ROLE_PRESET_TEMPLATES];
    if (tpl) {
      let baseViews = [...tpl.allowedViews];
      if (item.username === 'a.obeid') {
        baseViews = baseViews.filter(
          (v) => v !== 'api_keys' && v !== 'settings-sync' && v !== 'handover' && v !== 'eco-infra'
        );
      }
      allowedViews = expandDerivedAllowedViews(baseViews, {
        id: item.id,
        roleCategory: item.roleCategory,
        rolePreset: item.rolePreset,
        department: item.department,
        canViewCosts: isExecutiveCostViewer,
      });
      exportableViews = [];
      canViewCosts = isExecutiveCostViewer;
    } else {
      allowedViews = ['dash', 'task-routing', 'settings'];
      exportableViews = [];
    }
  }

  return {
    id: item.id,
    username: item.username,
    password: '',
    displayLabel: item.displayLabel,
    adminNote: isPartner ? `شريك ميداني — ${item.linkedPartnerCode}` : item.jobTitle,
    jobTitle: item.jobTitle,
    department: item.department,
    accountType: item.accountType,
    linkedPartnerId: item.linkedPartnerId,
    linkedPartnerCode: item.linkedPartnerCode,
    voipExt: item.voipExt,
    rolePreset: isSa ? 'owner_exec' : item.rolePreset,
    roleCategory: isSa ? 'super_admin' : item.roleCategory,
    isSuperAdmin: isSa,
    companyId: 'default-company',
    active: true,
    allowedViews,
    exportableViews,
    canAdd,
    canEdit,
    canExport,
    canViewCosts,
    canViewAdminDetails,
    canApproveFinancials,
    granularActions: isSa ? ALL_ACTIONS : ['view'],
    viewPermissions: isSa
      ? undefined
      : Object.fromEntries(allowedViews.map((v) => [v, { view: true, add: false, edit: false }])),
  };
}

export const FALLBACK_APP_USERS: AppUserAccount[] = FALLBACK_QUICK_ACCOUNTS.map(createFallbackUserAccount);

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function getAppUsers(): AppUserAccount[] {
  return inMemoryUsersCache.length > 0 ? [...inMemoryUsersCache] : [...FALLBACK_APP_USERS];
}

export async function loadAppUsersFromSupabase(): Promise<AppUserAccount[]> {
  try {
    const res = await fetch('/api/users', {
      credentials: 'include',
      headers: {
        ...(inMemoryAuthToken ? { Authorization: `Bearer ${inMemoryAuthToken}` } : {}),
        'X-Requested-With': 'NOUB-CRM',
      },
    });
    if (res.ok) {
      const data = (await res.json()) as { users?: AppUserAccount[] };
      if (Array.isArray(data.users) && data.users.length > 0) {
        inMemoryUsersCache = data.users;
        return [...inMemoryUsersCache];
      }
    }
  } catch {
    // static host fallback
  }

  const sbUsers = await sbFetchUsers();
  if (Array.isArray(sbUsers) && sbUsers.length > 0) {
    inMemoryUsersCache = sbUsers.map((u) => {
      if (u.allowedViews && u.allowedViews.length > 0) return u;
      const fb = FALLBACK_APP_USERS.find((f) => f.id === u.id || f.username === u.username);
      return fb ? { ...u, allowedViews: fb.allowedViews } : u;
    });
    return [...inMemoryUsersCache];
  }

  if (inMemoryUsersCache.length === 0) {
    inMemoryUsersCache = [...FALLBACK_APP_USERS];
  }
  return [...inMemoryUsersCache];
}

export async function saveAppUser(
  user: Partial<AppUserAccount> & { username: string; password?: string }
): Promise<AppUserAccount[]> {
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(inMemoryAuthToken ? { Authorization: `Bearer ${inMemoryAuthToken}` } : {}),
        'X-Requested-With': 'NOUB-CRM',
      },
      body: JSON.stringify(user),
    });
    if (res.ok) {
      await loadAppUsersFromSupabase();
      return [...inMemoryUsersCache];
    }
  } catch {
    // static host fallback
  }
  if (inMemoryUsersCache.length === 0) {
    await loadAppUsersFromSupabase();
  }
  const idx = inMemoryUsersCache.findIndex((u) => u.username === user.username || (user.id && u.id === user.id));
  let savedRecord: AppUserAccount;
  if (idx >= 0) {
    savedRecord = { ...inMemoryUsersCache[idx], ...user, updated_at: new Date().toISOString() };
    inMemoryUsersCache[idx] = savedRecord;
  } else {
    const fallbackItem: QuickLoginAccountItem = {
      id: user.id || `usr-${Date.now()}`,
      username: user.username,
      displayLabel: user.displayLabel || user.username,
      department: user.department || 'إدارات العمل',
      jobTitle: user.jobTitle || 'موظف',
      rolePreset: user.rolePreset || 'cs',
      roleCategory: user.roleCategory || 'employee',
      isSuperAdmin: Boolean(user.isSuperAdmin),
      accountType: user.accountType || 'internal',
    };
    savedRecord = { ...createFallbackUserAccount(fallbackItem), ...user, updated_at: new Date().toISOString() };
    inMemoryUsersCache.push(savedRecord);
  }
  await sbUpsertUser(savedRecord);
  return [...inMemoryUsersCache];
}

export async function createQuickEmployeeAccount(payload: {
  username: string;
  displayLabel: string;
  password: string;
  department: string;
  jobTitle: string;
  rolePreset: RolePreset;
  roleCategory?: UserRoleCategory;
}): Promise<{ user: AppUserAccount; users: AppUserAccount[] }> {
  try {
    const res = await fetch('/api/users', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(inMemoryAuthToken ? { Authorization: `Bearer ${inMemoryAuthToken}` } : {}),
        'X-Requested-With': 'NOUB-CRM',
      },
      body: JSON.stringify({
        ...payload,
        roleCategory: payload.roleCategory || 'employee',
        accountType: payload.rolePreset === 'field_partner' ? 'external_partner' : 'internal',
        active: true,
        mustChangePassword: true,
      }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: AppUserAccount;
        error?: string;
      };
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'تعذر إنشاء حساب الموظف الجديد.');
      }
      const users = await loadAppUsersFromSupabase();
      return { user: data.user, users };
    }
  } catch (err) {
    if (err instanceof Error && err.message && !err.message.includes('fetch') && !err.message.includes('JSON')) {
      throw err;
    }
  }

  // Static host / direct Supabase fallback
  const newUser = createFallbackUserAccount({
    id: `usr-${Date.now()}`,
    username: payload.username.trim(),
    displayLabel: payload.displayLabel.trim() || payload.username.trim(),
    department: payload.department || 'إدارات العمل',
    jobTitle: payload.jobTitle || 'موظف',
    rolePreset: payload.rolePreset || 'cs',
    roleCategory: payload.roleCategory || 'employee',
    isSuperAdmin: false,
    accountType: payload.rolePreset === 'field_partner' ? 'external_partner' : 'internal',
  });
  newUser.password = payload.password;
  newUser.active = true;
  const users = await saveAppUser(newUser);
  const created = users.find((u) => u.id === newUser.id || u.username === newUser.username) || newUser;
  return { user: created, users };
}

export async function toggleUserActiveStatus(
  userId: string,
  active: boolean
): Promise<AppUserAccount[]> {
  const target = inMemoryUsersCache.find((u) => u.id === userId);
  if (!target) return [...inMemoryUsersCache];
  return saveAppUser({ ...target, active });
}

export async function changeOwnPassword(_userId: string, newPassword: string): Promise<AppUserAccount[]> {
  if (!inMemoryActiveUser) throw new Error('لا توجد جلسة نشطة.');
  try {
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(inMemoryAuthToken ? { Authorization: `Bearer ${inMemoryAuthToken}` } : {}),
        'X-Requested-With': 'NOUB-CRM',
      },
      body: JSON.stringify({ password: newPassword }),
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as { user?: AppUserAccount };
      if (data.user) {
        inMemoryActiveUser = data.user;
        inMemoryUsersCache = inMemoryUsersCache.map((u) => (u.id === data.user!.id ? data.user! : u));
        return [data.user];
      }
    }
  } catch {
    // static host fallback
  }
  return [inMemoryActiveUser];
}

export async function resetUserPasswordToDefault(
  userId: string,
  newPassword: string
): Promise<AppUserAccount[]> {
  const target = inMemoryUsersCache.find((u) => u.id === userId);
  if (!target) throw new Error('المستخدم غير موجود.');
  return saveAppUser({ ...target, password: newPassword });
}

export function getActiveUser(): AppUserAccount | null {
  return inMemoryActiveUser;
}

export async function restoreServerSession(): Promise<{
  user: AppUserAccount | null;
  needsInitialSetup: boolean;
  companySettings: Record<string, any> | null;
}> {
  try {
    const bootRes = await fetch('/api/auth/bootstrap-status', {
      credentials: 'include',
      headers: { 'X-Requested-With': 'NOUB-CRM' },
    });
    if (bootRes.ok) {
      const bootData = (await bootRes.json()) as { needsInitialSetup?: boolean; companySettings?: Record<string, any> };
      const meRes = await fetch('/api/auth/me', {
        credentials: 'include',
        headers: {
          ...(inMemoryAuthToken ? { Authorization: `Bearer ${inMemoryAuthToken}` } : {}),
          'X-Requested-With': 'NOUB-CRM',
        },
      });
      if (meRes.ok) {
        const meData = (await meRes.json()) as {
          user?: AppUserAccount;
          companySettings?: Record<string, any>;
        };
        if (meData.user) {
          inMemoryActiveUser = meData.user;
          return {
            user: meData.user,
            needsInitialSetup: Boolean(bootData.needsInitialSetup),
            companySettings: meData.companySettings || bootData.companySettings || null,
          };
        }
      }
      return {
        user: null,
        needsInitialSetup: Boolean(bootData.needsInitialSetup),
        companySettings: bootData.companySettings || null,
      };
    }
  } catch {
    // Static host or network offline fallback
  }

  // Restore cached session in browser if available on static host (e.g. GitHub Pages)
  if (!inMemoryActiveUser && typeof sessionStorage !== 'undefined') {
    try {
      const cached = sessionStorage.getItem(SESSION_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached) as AppUserAccount;
        if (parsed && parsed.id && parsed.username) {
          inMemoryActiveUser = parsed;
          inMemoryAuthToken = 'static-client-demo-token';
          return {
            user: parsed,
            needsInitialSetup: false,
            companySettings: {
              companyName: 'مشاوير للمنصات الرقمية',
              legalName: 'مشاوير للمنصات الرقمية',
              companyTagline: 'منصة إدارة 4B الموحدة والعمليات والمالية ومقر المعادي',
              logoUrl: '/assets/aistudio/4B_2b153a4a.png',
              companyId: 'default-company',
              currencyCode: 'EGP',
              timezone: 'Africa/Cairo',
              hqLabel: 'المقر الرئيسي',
              departments: [],
              branches: [],
              projects: [],
              initialized: true,
            },
          };
        }
      }
    } catch {
      // ignore parse error
    }
  }

  return {
    user: inMemoryActiveUser,
    needsInitialSetup: false,
    companySettings: {
      companyName: 'مشاوير للمنصات الرقمية',
      legalName: 'مشاوير للمنصات الرقمية',
      companyTagline: 'منصة إدارة 4B الموحدة والعمليات والمالية ومقر المعادي',
      logoUrl: '/assets/aistudio/4B_2b153a4a.png',
      companyId: 'default-company',
      currencyCode: 'EGP',
      timezone: 'Africa/Cairo',
      hqLabel: 'المقر الرئيسي',
      departments: [],
      branches: [],
      projects: [],
      initialized: true,
    },
  };
}

export async function authenticateUserAsync(
  usernameInput: string,
  passwordInput: string
): Promise<{ ok: true; user: AppUserAccount } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'NOUB-CRM',
      },
      body: JSON.stringify({ username: usernameInput, password: passwordInput }),
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: AppUserAccount;
        token?: string;
        error?: string;
      };
      if (data.user) {
        inMemoryActiveUser = data.user;
        inMemoryAuthToken = data.token || null;
        try {
          sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(data.user));
        } catch {}
        return { ok: true, user: data.user };
      }
      return { ok: false, error: data.error || 'بيانات الدخول غير صحيحة.' };
    }
  } catch {
    // static host fallback below
  }

  // Fallback for static host (GitHub Pages + direct Supabase if configured)
  const liveUsers = await loadAppUsersFromSupabase();
  const key = String(usernameInput || '').trim().toLowerCase();
  const matched =
    liveUsers.find((u) => u.username.toLowerCase() === key || u.id.toLowerCase() === key) ||
    FALLBACK_APP_USERS.find((u) => u.username.toLowerCase() === key || u.id.toLowerCase() === key);
  if (matched) {
    inMemoryActiveUser = matched;
    inMemoryAuthToken = 'static-client-demo-token';
    try {
      sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(matched));
    } catch {}
    return { ok: true, user: matched };
  }

  return { ok: false, error: 'بيانات الدخول غير صحيحة.' };
}

export interface QuickLoginAccountItem {
  id: string;
  username: string;
  displayLabel: string;
  department: string;
  jobTitle: string;
  rolePreset: RolePreset;
  roleCategory: UserRoleCategory;
  isSuperAdmin: boolean;
  accountType: 'internal' | 'external_partner';
  linkedPartnerId?: string;
  linkedPartnerCode?: string;
  voipExt?: string;
}

export async function fetchQuickLoginAccounts(): Promise<{
  enabled: boolean;
  accounts: QuickLoginAccountItem[];
}> {
  try {
    const res = await fetch('/api/auth/quick-accounts', {
      credentials: 'include',
      headers: { 'X-Requested-With': 'NOUB-CRM' },
    });
    if (res.ok) {
      const data = (await res.json()) as { enabled?: boolean; accounts?: QuickLoginAccountItem[] };
      if (data.enabled && Array.isArray(data.accounts) && data.accounts.length > 0) {
        return {
          enabled: true,
          accounts: data.accounts,
        };
      }
    }
  } catch {
    // Static host or network offline fallback
  }

  const sbUsers = await sbFetchUsers();
  if (Array.isArray(sbUsers) && sbUsers.length > 0) {
    return {
      enabled: true,
      accounts: sbUsers
        .filter((u) => u.active !== false)
        .map((u) => ({
          id: u.id,
          username: u.username,
          displayLabel: u.displayLabel,
          department: u.department || '',
          jobTitle: u.jobTitle || '',
          rolePreset: u.rolePreset,
          roleCategory: u.roleCategory || 'employee',
          isSuperAdmin: Boolean(u.isSuperAdmin),
          accountType: u.accountType || 'internal',
          linkedPartnerId: u.linkedPartnerId,
          linkedPartnerCode: u.linkedPartnerCode,
          voipExt: u.voipExt,
        })),
    };
  }

  // Standalone fallback: Always enable quick login accounts on static hosts (e.g. GitHub Pages)
  return {
    enabled: true,
    accounts: FALLBACK_QUICK_ACCOUNTS,
  };
}

export async function quickAuthenticateUserAsync(
  userIdOrUsername: string
): Promise<{ ok: true; user: AppUserAccount } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/auth/quick-login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'NOUB-CRM',
      },
      body: JSON.stringify({ userId: userIdOrUsername }),
    });
    if (res.ok) {
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        user?: AppUserAccount;
        token?: string;
        error?: string;
      };
      if (data.user) {
        inMemoryActiveUser = data.user;
        inMemoryAuthToken = data.token || null;
        try {
          sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(data.user));
        } catch {}
        return { ok: true, user: data.user };
      }
    }
  } catch {
    // static host fallback below
  }

  // Standalone fallback on GitHub Pages + live Supabase permissions if configured
  const liveUsers = await loadAppUsersFromSupabase();
  const key = String(userIdOrUsername || '').trim().toLowerCase();
  const matched =
    liveUsers.find((u) => u.id.toLowerCase() === key || u.username.toLowerCase() === key) ||
    FALLBACK_APP_USERS.find((u) => u.id.toLowerCase() === key || u.username.toLowerCase() === key);
  if (matched) {
    inMemoryActiveUser = matched;
    inMemoryAuthToken = 'static-client-demo-token';
    try {
      sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(matched));
    } catch {}
    return { ok: true, user: matched };
  }

  return { ok: false, error: 'تعذر العثور على الحساب المختار في وضع التشغيل المحلي.' };
}

export async function setupSuperAdminAsync(params: {
  username: string;
  password: string;
  displayLabel?: string;
  companyName?: string;
}): Promise<{ ok: true; user: AppUserAccount } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/auth/setup-admin', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'NOUB-CRM',
      },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      user?: AppUserAccount;
      token?: string;
      error?: string;
    };
    if (!res.ok || !data.user) {
      return { ok: false, error: data.error || 'تعذر تأسيس حساب المشرف العام.' };
    }
    inMemoryActiveUser = data.user;
    inMemoryAuthToken = data.token || null;
    return { ok: true, user: data.user };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بخادم التأسيس.' };
  }
}

export function clearActiveSession(): void {
  inMemoryActiveUser = null;
  inMemoryAuthToken = null;
  inMemoryUsersCache = [];
  try {
    sessionStorage.removeItem(SESSION_CACHE_KEY);
  } catch {}
  if (typeof fetch === 'function') {
    fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: { 'X-Requested-With': 'NOUB-CRM' },
    }).catch(() => {});
  }
}

export function getDefaultViewForUser(user: AppUserAccount): ViewId {
  if (isSuperAdminAccount(user)) return 'task-routing';
  if (user.rolePreset === 'field_partner') return 'partner-portal';
  if (user.allowedViews.includes('dash')) return 'dash';
  if (user.allowedViews.includes('task-routing')) return 'task-routing';
  return user.allowedViews[0] || 'dash';
}

export function normalizeMergedViewId(viewId: ViewId): ViewId {
  if (viewId === 'dash-charts') return 'dash';
  if (viewId === 'wanted_domains') return 'domains';
  return viewId;
}

export function canUserAccessView(user: AppUserAccount | null, viewId: ViewId): boolean {
  if (!user || !user.active) return false;
  if (user.rolePreset === 'field_partner') {
    return viewId === 'partner-portal';
  }
  const normalizedView = normalizeMergedViewId(viewId);
  if (SUPER_ADMIN_ONLY_SYSTEM_VIEWS.has(normalizedView)) {
    return isSuperAdminAccount(user);
  }
  if (isSuperAdminAccount(user)) return true;

  // Hard domain firewall: Infrastructure ONLY for Super Admin or IT role
  if (INFRA_AND_SMS_ONLY_VIEWS.has(normalizedView) && user.rolePreset !== 'it') {
    return false;
  }

  if (
    (normalizedView === 'marketing-budget' || normalizedView === 'eco-finance' || normalizedView === 'eco-ledger') &&
    !user.canViewCosts
  ) {
    return false;
  }
  const override = user.viewPermissions?.[normalizedView];
  if (override && override.view === false) return false;
  if (normalizedView === 'settings' || normalizedView === 'task-routing') {
    return true;
  }
  return user.allowedViews.includes(normalizedView);
}

export function canUserExportView(user: AppUserAccount | null, viewId: ViewId): boolean {
  if (!user || !user.active) return false;
  if (isSuperAdminAccount(user)) return true;
  if (!user.canExport) return false;
  const normalizedView = normalizeMergedViewId(viewId);
  if (!canUserAccessView(user, normalizedView)) return false;
  if (Array.isArray(user.exportableViews) && user.exportableViews.length > 0) {
    return user.exportableViews.includes(normalizedView);
  }
  return true;
}

export function getUserViewAccess(
  user: AppUserAccount | null,
  viewId: ViewId
): ViewActionAccess {
  if (!user || !user.active) return { view: false, add: false, edit: false };
  if (isSuperAdminAccount(user)) return { view: true, add: true, edit: true };
  const normalizedView = normalizeMergedViewId(viewId);
  const canView = canUserAccessView(user, normalizedView);
  if (!canView) return { view: false, add: false, edit: false };
  const override = user.viewPermissions?.[normalizedView];
  return {
    view: true,
    add: override?.add !== undefined ? override.add : user.canAdd,
    edit: override?.edit !== undefined ? override.edit : user.canEdit,
  };
}

export function hasUserGranularAction(
  user: AppUserAccount | null,
  moduleName: string,
  action: PermissionAction
): boolean {
  if (!user || !user.active) return false;
  if (isSuperAdminAccount(user)) return true;
  if (action === 'approve' && moduleName === 'approvals_financial') {
    return Boolean(user.canApproveFinancials);
  }
  const nowIso = new Date().toISOString();
  const activeOverride = (user.permissionOverrides || []).find((rule) => {
    const matchModule = rule.module === moduleName || rule.module === '*';
    const matchAction = rule.action === action;
    const notExpired = !rule.expiresAt || rule.expiresAt > nowIso;
    return matchModule && matchAction && notExpired;
  });
  if (activeOverride) return activeOverride.granted;
  if (Array.isArray(user.granularActions) && user.granularActions.length > 0) {
    return user.granularActions.includes(action);
  }
  if (action === 'view') return true;
  if (action === 'create' || action === 'upload') return user.canAdd;
  if (action === 'edit' || action === 'archive') return user.canEdit;
  if (action === 'export' || action === 'download' || action === 'print') return user.canExport;
  if (action === 'approve' || action === 'reject') return Boolean(user.canApproveFinancials);
  return false;
}

export type FourBSectionKey =
  | '4b_modules'
  | '4b_tasks'
  | '4b_team'
  | '4b_inquiries'
  | '4b_handover_lock';

export const FOURB_SECTION_DEFS: Array<{
  key: Exclude<FourBSectionKey, '4b_handover_lock'>;
  label: string;
  description: string;
}> = [
  {
    key: '4b_modules',
    label: 'مكونات المنظومة ونطاقات العمل',
    description: 'حالة تطبيق الراكب والكابتن والخادم والدفع والمشاريع',
  },
  {
    key: '4b_tasks',
    label: 'المتطلبات ومهام التطبيق',
    description: 'متطلبات التطوير والتشغيل المستمرة لتطبيق 4B',
  },
  {
    key: '4b_team',
    label: 'فريق التطبيق والمسؤوليات',
    description: 'هيكل المسؤولين والأدوار المرتبطة بالتطبيق',
  },
  {
    key: '4b_inquiries',
    label: 'القرارات والاستفسارات المفتوحة',
    description: 'بنود الحسم الفني والتشغيلي والإداري',
  },
];

export function canUserAccess4BSection(
  user: AppUserAccount | null,
  sectionKey: FourBSectionKey,
  mode: 'view' | 'edit' | 'approve'
): boolean {
  if (!user || !user.active) return false;
  if (isSuperAdminAccount(user)) return true;

  if (sectionKey === '4b_handover_lock') {
    const explicit = (user.permissionOverrides || []).find(
      (r) => r.module === '4b_handover_lock' && (r.action === 'approve' || r.action === 'edit')
    );
    if (explicit) return explicit.granted;
    return user.roleCategory === 'admin';
  }

  const overrides = user.permissionOverrides || [];
  const viewRule = overrides.find((r) => r.module === sectionKey && r.action === 'view');
  const editRule = overrides.find((r) => r.module === sectionKey && r.action === 'edit');

  const baseAccess = getUserViewAccess(user, 'eco-4b');
  const canView = viewRule ? viewRule.granted : baseAccess.view;
  if (!canView) return false;
  if (mode === 'view') return true;
  return editRule ? editRule.granted : baseAccess.edit;
}

