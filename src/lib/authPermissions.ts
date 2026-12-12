import type {
  AppUserAccount,
  PermissionAction,
  RolePreset,
  UserRoleCategory,
  ViewActionAccess,
  ViewId,
} from '../types/crm';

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
    | 'الأرشيف وتأسيس الشركة (المشرف العام)'
    | 'الملخص والمتابعة'
    | 'إدارات العمل والتوثيق'
    | 'المقر والبنية التحتية'
    | 'التطبيقات والمشاريع'
    | 'الشركاء والموردون'
    | 'الدعاية والتسويق'
    | 'الاشتراكات والمالية'
    | 'الإدارة والنظام';
}

export const ALL_VIEW_DEFS: ViewPermissionDef[] = [
  // المشرف العام
  { id: 'archive-c', label: 'الأرشيف المركزي (البيانات الأصلية C)', group: 'الأرشيف وتأسيس الشركة (المشرف العام)' },
  { id: 'archive-questions', label: 'بنك أسئلة المشرف العام', group: 'الأرشيف وتأسيس الشركة (المشرف العام)' },
  { id: 'company-setup', label: 'إعدادات تأسيس الشركة', group: 'الأرشيف وتأسيس الشركة (المشرف العام)' },

  // الملخص والمتابعة
  { id: 'dash', label: 'مؤشرات الأداء (KPIs)', group: 'الملخص والمتابعة' },
  { id: 'approvals', label: 'دورة الطلبات والاعتماد المالي', group: 'الملخص والمتابعة' },
  { id: 'org-hub', label: 'الهيكل التنظيمي والأقسام', group: 'الملخص والمتابعة' },
  { id: 'org-sop', label: 'دورة التشغيل الموحدة', group: 'الملخص والمتابعة' },
  { id: 'org-external', label: 'الجهات الخارجية المتعاقدة', group: 'الملخص والمتابعة' },
  { id: 'task-routing', label: 'مهامي وتوزيع المهام', group: 'الملخص والمتابعة' },
  { id: 'dash-alerts', label: 'الإشعارات والتنبيهات وسجل القرارات', group: 'الملخص والمتابعة' },
  { id: 'dash-charts', label: 'الرسوم البيانية والتحليلات', group: 'الملخص والمتابعة' },

  // إدارات العمل والتوثيق
  { id: 'documents', label: 'مركز الوثائق والأرشيف (DMS)', group: 'إدارات العمل والتوثيق' },
  { id: 'legal-workspace', label: 'الشؤون القانونية والتراخيص', group: 'إدارات العمل والتوثيق' },
  { id: 'ops-workspace', label: 'إدارة العمليات ومتابعة الأسطول', group: 'إدارات العمل والتوثيق' },
  { id: 'cs-workspace', label: 'خدمة العملاء والشكاوى (SLA)', group: 'إدارات العمل والتوثيق' },

  // المقر والبنية التحتية
  { id: 'floorplan', label: 'مخطط المقر التفاعلي (2D)', group: 'المقر والبنية التحتية' },
  { id: 'rack', label: 'الراك التفاعلي والشبكة', group: 'المقر والبنية التحتية' },
  { id: 'broadnet-sms', label: 'إرسال الرسائل (SMS)', group: 'المقر والبنية التحتية' },
  { id: 'hardware_assets', label: 'حصر الأجهزة والعُهد', group: 'المقر والبنية التحتية' },
  { id: 'handover', label: 'حزمة تسليم البنية التحتية', group: 'المقر والبنية التحتية' },

  // التطبيقات والمشاريع
  { id: 'eco-overview', label: 'نظرة عامة على المشاريع', group: 'التطبيقات والمشاريع' },
  { id: 'eco-4b', label: 'إدارة التطبيق الأساسي', group: 'التطبيقات والمشاريع' },
  { id: 'eco-4b-b2b', label: 'باقات الشركات B2B', group: 'التطبيقات والمشاريع' },
  { id: 'eco-4b-stages', label: 'مراحل التسليم والتشغيل', group: 'التطبيقات والمشاريع' },
  { id: 'future-projects', label: 'المشاريع المستقبلية والأفكار', group: 'التطبيقات والمشاريع' },
  { id: 'eco-infra', label: 'السحابة والشبكات', group: 'التطبيقات والمشاريع' },
  { id: 'app-workspace', label: 'مسار استلام التطبيقات والهيكل', group: 'التطبيقات والمشاريع' },

  // الشركاء والموردون
  { id: 'partners', label: 'دليل الشركاء والعقود والفروع', group: 'الشركاء والموردون' },
  { id: 'partner-inspections', label: 'كشوفات وفحص المركبات', group: 'الشركاء والموردون' },
  { id: 'partner-accounts', label: 'حسابات الشركاء الميدانيين', group: 'الشركاء والموردون' },
  { id: 'partner-portal', label: 'بوابة الشريك الميداني', group: 'الشركاء والموردون' },
  { id: 'tourism', label: 'شركاء قطاع السياحة والسفر', group: 'الشركاء والموردون' },
  { id: 'tourism-car-rental', label: 'شركات تأجير السيارات', group: 'الشركاء والموردون' },
  { id: 'tourism-agencies', label: 'شركات السياحة والبرامج', group: 'الشركاء والموردون' },
  { id: 'tourism-airlines', label: 'شركات الطيران و IATA', group: 'الشركاء والموردون' },
  { id: 'tourism-hotels', label: 'الفنادق والمنتجعات', group: 'الشركاء والموردون' },
  { id: 'tourism-transport', label: 'النقل السياحي والأفواج', group: 'الشركاء والموردون' },
  { id: 'tourism-concierge', label: 'الخدمات المساندة والكونسيرج', group: 'الشركاء والموردون' },

  // الدعاية والتسويق
  { id: 'marketing', label: 'إدارة الحملات والتسويق', group: 'الدعاية والتسويق' },
  { id: 'marketing-budget', label: 'ميزانية وتكاليف الدعاية', group: 'الدعاية والتسويق' },

  // الاشتراكات والمالية
  { id: 'telecom_lines', label: 'خطوط الاتصالات', group: 'الاشتراكات والمالية' },
  { id: 'domains', label: 'الدومينات والاستضافة', group: 'الاشتراكات والمالية' },
  { id: 'wanted_domains', label: 'دومينات مطلوبة', group: 'الاشتراكات والمالية' },
  { id: 'providers', label: 'مزودو الخدمات والاشتراكات', group: 'الاشتراكات والمالية' },
  { id: 'api_keys', label: 'مفاتيح API', group: 'الاشتراكات والمالية' },
  { id: 'sites', label: 'المواقع والروابط التقنية', group: 'الاشتراكات والمالية' },
  { id: 'payments', label: 'سجل السداد والعقود', group: 'الاشتراكات والمالية' },
  { id: 'eco-finance', label: 'الفواتير والموردون', group: 'الاشتراكات والمالية' },
  { id: 'eco-ledger', label: 'الدفتر العام والتسويات المالية', group: 'الاشتراكات والمالية' },

  // الإدارة والنظام
  { id: 'master-registry', label: 'السجل المرجعي المعتمد', group: 'الإدارة والنظام' },
  { id: 'permissions', label: 'إدارة الصلاحيات والمستخدمين', group: 'الإدارة والنظام' },
  { id: 'settings', label: 'إعدادات المظهر والحساب', group: 'الإدارة والنظام' },
  { id: 'settings-sync', label: 'النسخ الاحتياطي والتصدير', group: 'الإدارة والنظام' },
  { id: 'settings-alerts', label: 'إعدادات التنبيهات المسبقة', group: 'الإدارة والنظام' },
  { id: 'settings-audit', label: 'سجل المراجعة والتدقيق', group: 'الإدارة والنظام' },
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
      'eco-overview',
      'eco-4b',
      'eco-4b-b2b',
      'eco-4b-stages',
      'future-projects',
      'app-workspace',
      'partners',
      'partner-inspections',
      'partner-accounts',
      'tourism',
      'tourism-car-rental',
      'tourism-agencies',
      'tourism-airlines',
      'tourism-hotels',
      'tourism-transport',
      'tourism-concierge',
      'payments',
      'eco-finance',
      'eco-ledger',
      'company-setup',
      'permissions',
      'settings',
      'settings-alerts',
      'settings-audit',
    ],
    exportableViews: [
      'dash',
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
    allowedViews: ['dash', 'task-routing', 'documents', 'ops-workspace', 'partners', 'partner-inspections', 'partner-accounts', 'eco-4b', 'eco-4b-b2b', 'eco-4b-stages', 'settings'],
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
    allowedViews: ['dash', 'task-routing', 'documents', 'ops-workspace', 'partners', 'partner-inspections', 'partner-accounts', 'eco-4b', 'eco-4b-b2b', 'eco-4b-stages', 'app-workspace', 'deliverables', 'settings'],
    exportableViews: ['partners', 'partner-inspections'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  app_wikala_lead: {
    label: 'قائد وحدة تجارية',
    allowedViews: ['dash', 'task-routing', 'documents', 'future-projects', 'app-workspace', 'deliverables', 'settings'],
    exportableViews: [],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  app_daro_lead: {
    label: 'مسؤول السياحة والفنادق وتأجير السيارات — منصة دارو',
    allowedViews: ['dash', 'task-routing', 'documents', 'future-projects', 'app-workspace', 'deliverables', 'tourism', 'tourism-car-rental', 'tourism-agencies', 'tourism-airlines', 'tourism-hotels', 'tourism-transport', 'tourism-concierge', 'settings'],
    exportableViews: ['tourism', 'tourism-car-rental', 'tourism-hotels'],
    canAdd: true,
    canEdit: true,
    canExport: true,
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
      'broadnet-sms',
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
      'settings-sync',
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
  'broadnet-sms',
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

export const TOURISM_ONLY_VIEWS = new Set<ViewId>([
  'tourism',
  'tourism-car-rental',
  'tourism-agencies',
  'tourism-airlines',
  'tourism-hotels',
  'tourism-transport',
  'tourism-concierge',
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
  const set = new Set<ViewId>(views);
  // Strict enforcement: non-SuperAdmin can NEVER expand into Super Admin Archive views
  set.delete('archive-c');
  set.delete('archive-questions');

  // Strict domain walls: Infrastructure & SMS gateway are ONLY for Super Admin or IT
  if (context.rolePreset !== 'it') {
    for (const v of INFRA_AND_SMS_ONLY_VIEWS) {
      set.delete(v);
    }
  }

  // Strict domain wall: Tourism views are NOT leaked to non-admin / non-tourism roles
  if (context.roleCategory !== 'admin' && context.rolePreset !== 'app_daro_lead') {
    for (const v of TOURISM_ONLY_VIEWS) {
      set.delete(v);
    }
  }

  if (set.has('partners') && (context.roleCategory === 'admin' || context.rolePreset === 'app_4b_ops' || context.rolePreset === 'app_4b_lead')) {
    set.add('partner-inspections');
    set.add('partner-accounts');
  } else if (set.has('partners') && context.rolePreset === 'ops') {
    set.add('partner-inspections');
  }
  if (set.has('tourism') && (context.roleCategory === 'admin' || context.rolePreset === 'app_daro_lead')) {
    set.add('tourism-car-rental');
    set.add('tourism-agencies');
    set.add('tourism-airlines');
    set.add('tourism-hotels');
    set.add('tourism-transport');
    set.add('tourism-concierge');
  }
  if (set.has('settings') && context.roleCategory === 'admin' && context.canViewAdminDetails) {
    set.add('permissions');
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
  // 1. المشرف العام والقيادة
  {
    id: 'usr-sa-zzz',
    username: 'zzz',
    displayLabel: 'المشرف العام للنظام',
    department: 'الإدارة العليا',
    jobTitle: 'المشرف العام',
    rolePreset: 'owner_exec',
    roleCategory: 'super_admin',
    isSuperAdmin: true,
    accountType: 'internal',
  },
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
  },
  {
    id: 'admin-ashraf',
    username: 'ashraf',
    displayLabel: 'أشرف',
    department: 'الإدارة المالية',
    jobTitle: 'المحاسبة والمراجعة المالية',
    rolePreset: 'accounting',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'internal',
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
  },
  {
    id: 'eng-sameh',
    username: 'sameh',
    displayLabel: 'م/ سامح',
    department: 'إدارة التكنولوجيا والأنظمة',
    jobTitle: 'الاستشاري الهندسي والمشرف التقني',
    rolePreset: 'it',
    roleCategory: 'team_lead',
    isSuperAdmin: false,
    accountType: 'internal',
    voipExt: '400',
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
    voipExt: '401',
  },
  {
    id: 'eng-mohanad',
    username: 'mohanad',
    displayLabel: 'مهند هشام رشاد',
    department: 'إدارة التكنولوجيا والأنظمة',
    jobTitle: 'مهندس برمجيات React / Next.js وتكنولوجيا المعلومات',
    rolePreset: 'it',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'internal',
  },
  {
    id: 'ops-mowaffaq',
    username: 'mowaffaq',
    displayLabel: 'موفق',
    department: 'إدارة العمليات',
    jobTitle: 'إدارة العمليات والتنفيذ الميداني',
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
    jobTitle: 'قائد تشغيل الأسطول و4B',
    rolePreset: 'app_4b_ops',
    roleCategory: 'team_lead',
    isSuperAdmin: false,
    accountType: 'internal',
    voipExt: '700',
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
    id: 'support-team-5',
    username: 'bassam',
    displayLabel: 'بسام',
    department: 'خدمة العملاء',
    jobTitle: 'إدارة خدمة العملاء والكول سنتر',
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
  {
    id: 'acc-partner-alqasr',
    username: 'prt_alqasr',
    displayLabel: 'مركز القصر السريع للإطارات والميكانيكا',
    department: 'شركاء الميدان',
    jobTitle: 'شريك ميداني خارجي',
    rolePreset: 'field_partner',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'external_partner',
    linkedPartnerId: 'prt-alqasr-003',
    linkedPartnerCode: 'PRT-KSR-003',
  },
  {
    id: 'acc-partner-nilewash',
    username: 'prt_nilewash',
    displayLabel: 'محطة النيل الذكية للعناية بالسيارات',
    department: 'شركاء الميدان',
    jobTitle: 'شريك ميداني خارجي',
    rolePreset: 'field_partner',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'external_partner',
    linkedPartnerId: 'prt-nilewash-004',
    linkedPartnerCode: 'PRT-NIL-004',
  },
  {
    id: 'acc-partner-alrowad',
    username: 'prt_alrowad',
    displayLabel: 'مركز الرواد لفحص وتجهيز الأساطيل',
    department: 'شركاء الميدان',
    jobTitle: 'شريك ميداني خارجي',
    rolePreset: 'field_partner',
    roleCategory: 'employee',
    isSuperAdmin: false,
    accountType: 'external_partner',
    linkedPartnerId: 'prt-alrowad-005',
    linkedPartnerCode: 'PRT-RWD-005',
  },
];

function createFallbackUserAccount(item: QuickLoginAccountItem): AppUserAccount {
  const isSa = item.isSuperAdmin || item.roleCategory === 'super_admin';
  const isFahd = item.username === 'fahd';
  const isPartner = item.rolePreset === 'field_partner';

  let allowedViews: ViewId[];
  let exportableViews: ViewId[] | undefined;
  let canAdd = true;
  let canEdit = true;
  let canExport = true;
  let canViewCosts = false;
  let canViewAdminDetails = false;
  let canApproveFinancials = false;

  if (isSa) {
    allowedViews = [...ALL_VIEW_IDS];
    exportableViews = [...ALL_VIEW_IDS];
    canViewCosts = true;
    canViewAdminDetails = true;
    canApproveFinancials = true;
  } else if (isFahd) {
    const adminTpl = ROLE_PRESET_TEMPLATES.admin;
    allowedViews = [...adminTpl.allowedViews];
    exportableViews = [...(adminTpl.exportableViews || [])];
    canViewCosts = true;
    canViewAdminDetails = true;
    canApproveFinancials = true;
  } else if (isPartner) {
    allowedViews = ['partner-portal'];
    exportableViews = [];
    canEdit = false;
    canExport = false;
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
        canViewCosts: tpl.canViewCosts,
      });
      exportableViews = item.username === 'a.obeid' ? [] : tpl.exportableViews;
      canAdd = tpl.canAdd;
      canEdit = tpl.canEdit;
      canExport = item.username === 'a.obeid' ? false : tpl.canExport;
      canViewCosts = tpl.canViewCosts;
      canViewAdminDetails = tpl.canViewAdminDetails;
      canApproveFinancials = Boolean(tpl.canApproveFinancials);
    } else {
      allowedViews = ['dash', 'task-routing', 'settings'];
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
    rolePreset: item.rolePreset,
    roleCategory: item.roleCategory,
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
    granularActions: isSa ? ALL_ACTIONS : undefined,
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
  const idx = inMemoryUsersCache.findIndex((u) => u.username === user.username || (user.id && u.id === user.id));
  if (idx >= 0) {
    inMemoryUsersCache[idx] = { ...inMemoryUsersCache[idx], ...user };
  } else if (user.username) {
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
    inMemoryUsersCache.push(createFallbackUserAccount(fallbackItem));
  }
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
              companyName: 'NOUB CRM — مشاوير للمنصات الرقمية',
              companyId: 'default-company',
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
      companyName: 'NOUB CRM — مشاوير للمنصات الرقمية',
      companyId: 'default-company',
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

  // Fallback for static host (GitHub Pages)
  const key = String(usernameInput || '').trim().toLowerCase();
  const matched = FALLBACK_APP_USERS.find(
    (u) => u.username.toLowerCase() === key || u.id.toLowerCase() === key
  );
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

  // Standalone fallback on GitHub Pages
  const key = String(userIdOrUsername || '').trim().toLowerCase();
  const matched = FALLBACK_APP_USERS.find(
    (u) => u.id.toLowerCase() === key || u.username.toLowerCase() === key
  );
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

export function canUserAccessView(user: AppUserAccount | null, viewId: ViewId): boolean {
  if (!user || !user.active) return false;
  if (user.rolePreset === 'field_partner') {
    return viewId === 'partner-portal';
  }
  if (viewId === 'archive-c' || viewId === 'archive-questions') {
    return isSuperAdminAccount(user);
  }
  if (viewId === 'joint-tasks' || viewId === 'eco-verification' || viewId === 'questions-100') {
    return false;
  }
  if (isSuperAdminAccount(user)) return true;

  // Hard domain firewall: Infrastructure & SMS gateway ONLY for Super Admin or IT role
  if (INFRA_AND_SMS_ONLY_VIEWS.has(viewId) && user.rolePreset !== 'it') {
    return false;
  }

  // Hard domain firewall: Tourism workspace ONLY for Admin / DARO Tourism Lead (if granted)
  if (TOURISM_ONLY_VIEWS.has(viewId) && user.roleCategory !== 'admin' && user.rolePreset !== 'app_daro_lead') {
    return false;
  }

  if (
    (viewId === 'marketing-budget' || viewId === 'eco-finance' || viewId === 'eco-ledger') &&
    !user.canViewCosts
  ) {
    return false;
  }
  if (
    (viewId === 'permissions' || viewId === 'company-setup') &&
    !(user.roleCategory === 'admin' && (user.canViewAdminDetails || user.allowedViews.includes(viewId)))
  ) {
    return false;
  }
  const override = user.viewPermissions?.[viewId];
  if (override && override.view === false) return false;
  if (viewId === 'settings' || viewId === 'task-routing') {
    return true;
  }
  return user.allowedViews.includes(viewId);
}

export function canUserExportView(user: AppUserAccount | null, viewId: ViewId): boolean {
  if (!user || !user.active) return false;
  if (isSuperAdminAccount(user)) return true;
  if (!user.canExport) return false;
  if (!canUserAccessView(user, viewId)) return false;
  if (Array.isArray(user.exportableViews) && user.exportableViews.length > 0) {
    return user.exportableViews.includes(viewId);
  }
  return true;
}

export function getUserViewAccess(
  user: AppUserAccount | null,
  viewId: ViewId
): ViewActionAccess {
  if (!user || !user.active) return { view: false, add: false, edit: false };
  if (isSuperAdminAccount(user)) return { view: true, add: true, edit: true };
  const canView = canUserAccessView(user, viewId);
  if (!canView) return { view: false, add: false, edit: false };
  const override = user.viewPermissions?.[viewId];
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
