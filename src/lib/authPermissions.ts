import { getSupabaseClient } from './supabase';
import { getSupabaseAvailableTables } from './dataService';
import type {
  AppUserAccount,
  PermissionAction,
  PermissionOverrideRule,
  RolePreset,
  ViewActionAccess,
  ViewId,
} from '../types/crm';

export const DEFAULT_INITIAL_PASSWORD = '12345678';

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
    | 'الملخص والمتابعة'
    | 'إدارات العمل والتوثيق'
    | 'مقر المعادي والبنية التحتية'
    | 'منظومة مشاوير والتطبيقات الثلاثة'
    | 'الدعاية والتسويق'
    | 'الاشتراكات والمالية'
    | 'الإدارة والنظام';
}

export const ALL_VIEW_DEFS: ViewPermissionDef[] = [
  // 1. الملخص والمتابعة
  { id: 'dash', label: 'مؤشرات الأداء (KPIs)', group: 'الملخص والمتابعة' },
  { id: 'approvals', label: 'دورة الطلبات والاعتماد المالي', group: 'الملخص والمتابعة' },
  { id: 'org-hub', label: 'الهيكل التنظيمي والأقسام (10 أقسام)', group: 'الملخص والمتابعة' },
  { id: 'task-routing', label: 'مهامي المشتركة وتوزيع المهام', group: 'الملخص والمتابعة' },
  { id: 'dash-alerts', label: 'الإشعارات والتنبيهات وسجل القرارات', group: 'الملخص والمتابعة' },
  { id: 'dash-charts', label: 'الرسوم البيانية والتحليلات', group: 'الملخص والمتابعة' },

  // 2. إدارات العمل والتوثيق
  { id: 'documents', label: 'مركز الوثائق والأرشيف (DMS)', group: 'إدارات العمل والتوثيق' },
  { id: 'legal-workspace', label: 'الشؤون القانونية والتراخيص', group: 'إدارات العمل والتوثيق' },
  { id: 'ops-workspace', label: 'إدارة العمليات ومتابعة الأسطول', group: 'إدارات العمل والتوثيق' },
  { id: 'cs-workspace', label: 'خدمة العملاء والشكاوى (SLA)', group: 'إدارات العمل والتوثيق' },

  // 3. مقر المعادي والبنية التحتية
  { id: 'floorplan', label: 'مخطط مقر المعادي (2D/3D)', group: 'مقر المعادي والبنية التحتية' },
  { id: 'rack', label: 'الراك التفاعلي 27U والراوتر', group: 'مقر المعادي والبنية التحتية' },
  { id: 'hardware_assets', label: 'حصر الأجهزة والعُهد (PC / سرفرات)', group: 'مقر المعادي والبنية التحتية' },
  { id: 'handover', label: 'حزمة تسليم مفاتيح البنية التحتية', group: 'مقر المعادي والبنية التحتية' },

  // 4. منظومة مشاوير والتطبيقات الثلاثة
  { id: 'eco-overview', label: 'نبذة عن التطبيقات الثلاثة والأرشيف', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'eco-4b', label: 'تطبيق 4B الموحد (العملاء + الكباتن)', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'eco-wikala-daro', label: 'تطبيقا WIKALA و DARO (مؤجل)', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'eco-infra', label: 'السحابة والشبكات (20 بوابة)', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'app-workspace', label: 'مسار استلام التطبيقات الثلاثة والهيكل', group: 'منظومة مشاوير والتطبيقات الثلاثة' },

  // 5. الدعاية والتسويق
  { id: 'marketing', label: 'إدارة الحملات وفريق الدعاية', group: 'الدعاية والتسويق' },
  { id: 'marketing-budget', label: 'ميزانية وتكاليف الدعاية', group: 'الدعاية والتسويق' },

  // 6. الاشتراكات والمالية
  { id: 'telecom_lines', label: 'خطوط الاتصالات', group: 'الاشتراكات والمالية' },
  { id: 'domains', label: 'الدومينات والاستضافة', group: 'الاشتراكات والمالية' },
  { id: 'wanted_domains', label: 'دومينات مطلوبة', group: 'الاشتراكات والمالية' },
  { id: 'providers', label: 'مزودو الخدمات والاشتراكات', group: 'الاشتراكات والمالية' },
  { id: 'api_keys', label: 'مفاتيح API', group: 'الاشتراكات والمالية' },
  { id: 'sites', label: 'المواقع والروابط التقنية', group: 'الاشتراكات والمالية' },
  { id: 'payments', label: 'سجل السداد والعقود', group: 'الاشتراكات والمالية' },
  { id: 'eco-finance', label: 'الفواتير (قيد التسليم) والدفتر العام', group: 'الاشتراكات والمالية' },

  // 7. الإدارة والنظام
  { id: 'master-registry', label: 'السجل المرجعي الشامل', group: 'الإدارة والنظام' },
  { id: 'permissions', label: 'إدارة الصلاحيات والأدوار', group: 'الإدارة والنظام' },
  { id: 'settings', label: 'إعدادات النظام والمظهر والتصدير', group: 'الإدارة والنظام' },
];

export const ALL_VIEW_IDS: ViewId[] = ALL_VIEW_DEFS.map((v) => v.id);

const ALL_OPERATIONAL_ACTIONS: PermissionAction[] = ALL_PERMISSION_ACTIONS.map((a) => a.id);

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
    granularActions: PermissionAction[];
  }
> = {
  admin: {
    label: 'إدارة تقنية شاملة (مسؤول التكنولوجيا)',
    allowedViews: ALL_VIEW_IDS,
    exportableViews: ALL_VIEW_IDS,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: true,
    canApproveFinancials: false,
    granularActions: [
      'view',
      'create',
      'edit',
      'delete',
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
  },
  owner_exec: {
    label: 'مالك الشركة (الاعتماد التنفيذي والمالي)',
    allowedViews: [
      'dash',
      'approvals',
      'org-hub',
      'task-routing',
      'dash-alerts',
      'dash-charts',
      'documents',
      'legal-workspace',
      'ops-workspace',
      'cs-workspace',
      'marketing',
      'marketing-budget',
      'eco-overview',
      'eco-4b',
      'eco-wikala-daro',
      'app-workspace',
      'deliverables',
      'team',
      'floorplan',
      'rack',
      'hardware_assets',
      'eco-infra',
      'handover',
      'payments',
      'eco-finance',
      'providers',
      'domains',
      'telecom_lines',
      'settings',
    ],
    exportableViews: ['dash', 'approvals', 'documents', 'marketing', 'marketing-budget', 'payments', 'eco-finance', 'deliverables'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: true,
    canApproveFinancials: true,
    granularActions: ALL_OPERATIONAL_ACTIONS,
  },
  gm: {
    label: 'إدارة تنفيذية عليا',
    allowedViews: [
      'dash',
      'approvals',
      'org-hub',
      'task-routing',
      'dash-alerts',
      'dash-charts',
      'documents',
      'ops-workspace',
      'cs-workspace',
      'eco-overview',
      'eco-4b',
      'eco-wikala-daro',
      'app-workspace',
      'marketing',
      'marketing-budget',
      'payments',
      'eco-finance',
      'hardware_assets',
      'settings',
    ],
    exportableViews: ['dash', 'approvals', 'dash-alerts', 'documents', 'payments', 'eco-finance', 'marketing-budget'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: true,
    granularActions: ['view', 'create', 'edit', 'approve', 'reject', 'assign', 'export', 'download', 'upload', 'print', 'share'],
  },
  cfo: {
    label: 'مدير المالية (الاعتماد المالي والدفتر العام)',
    allowedViews: [
      'dash',
      'approvals',
      'org-hub',
      'task-routing',
      'dash-alerts',
      'dash-charts',
      'documents',
      'payments',
      'eco-finance',
      'marketing-budget',
      'domains',
      'providers',
      'telecom_lines',
      'hardware_assets',
      'settings',
    ],
    exportableViews: ['approvals', 'documents', 'payments', 'eco-finance', 'marketing-budget', 'domains', 'providers', 'telecom_lines'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: true,
    granularActions: ['view', 'create', 'edit', 'approve', 'reject', 'export', 'import', 'download', 'upload', 'print', 'archive', 'share'],
  },
  accounting: {
    label: 'محاسب مراجعة (دفتر عام وفواتير)',
    allowedViews: ['approvals', 'task-routing', 'dash-alerts', 'documents', 'payments', 'eco-finance', 'domains', 'telecom_lines', 'hardware_assets', 'settings'],
    exportableViews: ['approvals', 'documents', 'payments', 'eco-finance'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'export', 'download', 'upload', 'print'],
  },
  app_4b_lead: {
    label: 'قيادة تطبيق 4B الموحد',
    allowedViews: ['dash', 'approvals', 'org-hub', 'task-routing', 'dash-alerts', 'documents', 'ops-workspace', 'eco-4b', 'app-workspace', 'deliverables', 'team', 'settings'],
    exportableViews: ['approvals', 'deliverables', 'documents'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'assign', 'export', 'download', 'upload', 'print'],
  },
  app_4b_ops: {
    label: 'عمليات تطبيق 4B',
    allowedViews: ['approvals', 'task-routing', 'dash-alerts', 'documents', 'ops-workspace', 'eco-4b', 'app-workspace', 'deliverables', 'settings'],
    exportableViews: ['deliverables', 'ops-workspace'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'download', 'upload', 'print'],
  },
  app_wikala_lead: {
    label: 'متابعة WIKALA (مؤجل)',
    allowedViews: ['approvals', 'org-hub', 'task-routing', 'documents', 'eco-wikala-daro', 'eco-overview', 'app-workspace', 'deliverables', 'team', 'settings'],
    exportableViews: ['approvals', 'deliverables'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'assign', 'export', 'download', 'upload'],
  },
  app_daro_lead: {
    label: 'متابعة DARO (مؤجل)',
    allowedViews: ['approvals', 'org-hub', 'task-routing', 'documents', 'eco-wikala-daro', 'eco-overview', 'app-workspace', 'deliverables', 'team', 'settings'],
    exportableViews: ['approvals', 'deliverables'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'assign', 'export', 'download', 'upload'],
  },
  marketing_head: {
    label: 'مسؤول التسويق والدعاية',
    allowedViews: ['approvals', 'org-hub', 'task-routing', 'documents', 'marketing', 'marketing-budget', 'eco-overview', 'settings'],
    exportableViews: ['approvals', 'documents', 'marketing', 'marketing-budget'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'export', 'download', 'upload', 'print', 'share'],
  },
  marketing_sub: {
    label: 'مساعد التسويق والدعاية (بدون تكاليف)',
    allowedViews: ['task-routing', 'documents', 'marketing', 'eco-overview', 'settings'],
    exportableViews: [],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'download', 'upload'],
  },
  it: {
    label: 'إدارة تكنولوجيا المعلومات والبنية التحتية',
    allowedViews: [
      'approvals',
      'org-hub',
      'task-routing',
      'documents',
      'floorplan',
      'rack',
      'hardware_assets',
      'handover',
      'eco-infra',
      'telecom_lines',
      'domains',
      'sites',
      'providers',
      'settings',
    ],
    exportableViews: ['hardware_assets', 'domains', 'sites', 'documents'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'export', 'download', 'upload', 'print'],
  },
  apps: {
    label: 'التطوير والجودة',
    allowedViews: ['approvals', 'task-routing', 'documents', 'app-workspace', 'eco-overview', 'eco-4b', 'eco-wikala-daro', 'deliverables', 'settings'],
    exportableViews: [],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'download', 'upload'],
  },
  ops: {
    label: 'إدارة العمليات',
    allowedViews: ['dash', 'approvals', 'org-hub', 'task-routing', 'dash-alerts', 'documents', 'ops-workspace', 'cs-workspace', 'app-workspace', 'eco-overview', 'eco-4b', 'settings'],
    exportableViews: ['ops-workspace', 'documents'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'assign', 'export', 'download', 'upload', 'print'],
  },
  cs: {
    label: 'خدمة العملاء والشكاوى',
    allowedViews: ['dash', 'approvals', 'task-routing', 'dash-alerts', 'documents', 'cs-workspace', 'eco-4b', 'settings'],
    exportableViews: ['cs-workspace'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'assign', 'export', 'download', 'upload', 'print'],
  },
  finance: {
    label: 'الإدارة المالية والمحاسبية',
    allowedViews: ['dash', 'approvals', 'task-routing', 'dash-alerts', 'dash-charts', 'documents', 'payments', 'eco-finance', 'domains', 'providers', 'telecom_lines', 'settings'],
    exportableViews: ['approvals', 'documents', 'payments', 'eco-finance', 'domains', 'providers', 'telecom_lines'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'export', 'download', 'upload', 'print'],
  },
  hr: {
    label: 'الموارد البشرية والشؤون الإدارية',
    allowedViews: ['approvals', 'org-hub', 'task-routing', 'documents', 'hardware_assets', 'team', 'settings'],
    exportableViews: ['hardware_assets', 'team', 'documents'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'export', 'download', 'upload', 'print'],
  },
  legal: {
    label: 'الشؤون القانونية وتراخيص LTRA',
    allowedViews: ['approvals', 'org-hub', 'task-routing', 'documents', 'legal-workspace', 'eco-overview', 'eco-4b', 'eco-wikala-daro', 'settings'],
    exportableViews: ['approvals', 'documents', 'legal-workspace'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'export', 'download', 'upload', 'print', 'archive'],
  },
  external_partner: {
    label: 'جهة خارجية متعاقدة (مراجعة محدودة)',
    allowedViews: ['task-routing', 'documents', 'payments', 'eco-finance', 'settings'],
    exportableViews: ['eco-finance', 'payments'],
    canAdd: false,
    canEdit: false,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'export', 'download', 'print'],
  },
};

export const PURGED_USER_IDS = new Set([
  'acc-user2',
  'acc-user3',
  'acc-user4',
  'acc-user5',
  'acc-user11',
  'acc-user12',
  'acc-user14',
  'acc-user15',
  'acc-user16',
]);

export const DEFAULT_APP_USERS: AppUserAccount[] = [
  {
    id: 'acc-admin',
    username: 'sameh',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: false,
    displayLabel: 'سامح ياسين — مسؤول التكنولوجيا',
    adminNote: 'مسؤول التكنولوجيا وإدارة المنظومة الرقمية (تحويلة 400) — إدارة تقنية كاملة دون صلاحية الاعتماد المالي المباشر',
    jobTitle: 'مسؤول التكنولوجيا',
    department: 'إدارة تكنولوجيا المعلومات',
    accountType: 'internal',
    reportsTo: 'acc-user10',
    zohoEmail: 'sameh@mashawer.com.eg',
    phone: '',
    voipExt: '400',
    assignedDevice: 'Dell Precision / MacBook Pro',
    rolePreset: 'admin',
    active: true,
    allowedViews: ALL_VIEW_IDS,
    exportableViews: ALL_VIEW_IDS,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: true,
    canApproveFinancials: false,
    granularActions: ROLE_PRESET_TEMPLATES.admin.granularActions,
  },
  {
    id: 'acc-user10',
    username: 'fahd',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'فهد — مالك الشركة',
    adminNote: 'مالك الشركة (تحويلة 100) — الاعتماد التنفيذي والمالي العام ومتابعة تقارير القطاعات',
    jobTitle: 'مالك الشركة',
    department: 'الإدارة التنفيذية',
    accountType: 'internal',
    phone: '',
    voipExt: '100',
    rolePreset: 'owner_exec',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.owner_exec.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.owner_exec.exportableViews,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: true,
    canApproveFinancials: true,
    granularActions: ROLE_PRESET_TEMPLATES.owner_exec.granularActions,
  },
  {
    id: 'acc-user9',
    username: 'hany',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'هاني — مدير المالية',
    adminNote: 'مدير المالية — الاعتماد المالي للطلبات والفواتير وعقود WE وبوابة فوري والدفتر العام',
    jobTitle: 'مدير المالية',
    department: 'الإدارة المالية والمحاسبية',
    accountType: 'internal',
    reportsTo: 'acc-user10',
    zohoEmail: 'finance@mashweer.com.eg',
    phone: '',
    voipExt: '200',
    rolePreset: 'cfo',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.cfo.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.cfo.exportableViews,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: true,
    granularActions: ROLE_PRESET_TEMPLATES.cfo.granularActions,
  },
  {
    id: 'acc-user17',
    username: 'ashraf',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'أشرف — محاسب مراجعة',
    adminNote: 'محاسب مراجعة بالإدارة المالية والمحاسبية تحت إشراف هاني',
    jobTitle: 'محاسب مراجعة',
    department: 'الإدارة المالية والمحاسبية',
    accountType: 'internal',
    reportsTo: 'acc-user9',
    phone: '',
    voipExt: '201',
    rolePreset: 'accounting',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.accounting.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.accounting.exportableViews,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ROLE_PRESET_TEMPLATES.accounting.granularActions,
  },
  {
    id: 'acc-user8',
    username: 'amr',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'عمرو — مدير العمليات',
    adminNote: 'مدير العمليات لتشغيل 4B والأسطول والكول سنتر (تحويلة 700)',
    jobTitle: 'مدير العمليات',
    department: 'إدارة العمليات',
    accountType: 'internal',
    reportsTo: 'acc-user10',
    zohoEmail: 'operation@mashweer.com.eg',
    phone: '',
    voipExt: '700',
    rolePreset: 'ops',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.ops.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.ops.exportableViews,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ROLE_PRESET_TEMPLATES.ops.granularActions,
  },
  {
    id: 'acc-user13',
    username: 'mowaffaq',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'موفق — مدير العمليات',
    adminNote: 'مدير العمليات — إدارة التشغيل الميداني والكباتن وغرفة العمليات (تحويلة 701)',
    jobTitle: 'مدير العمليات',
    department: 'إدارة العمليات',
    accountType: 'internal',
    reportsTo: 'acc-user10',
    zohoEmail: 'operation@mashweer.com.eg',
    phone: '',
    voipExt: '701',
    rolePreset: 'ops',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.ops.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.ops.exportableViews,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ROLE_PRESET_TEMPLATES.ops.granularActions,
  },
  {
    id: 'acc-user6',
    username: 'emad',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'عماد — مهندس البنية التحتية والشبكات',
    adminNote: 'مهندس البنية التحتية والشبكات بمقر المعادي — الراك 27U والسنترال 604A وخطوط WE',
    jobTitle: 'مهندس البنية التحتية والشبكات',
    department: 'إدارة تكنولوجيا المعلومات',
    accountType: 'internal',
    reportsTo: 'acc-admin',
    zohoEmail: 'emad@mashawer.com.eg',
    phone: '',
    voipExt: '403',
    rolePreset: 'it',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.it.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.it.exportableViews,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ROLE_PRESET_TEMPLATES.it.granularActions,
  },
  {
    id: 'acc-user7',
    username: 'obeid',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'أحمد عبيد — مساعد الدعم الفني',
    adminNote: 'مساعد الدعم الفني وتجهيز المحطات والأجهزة بالمقر (تحويلة 401)',
    jobTitle: 'مساعد الدعم الفني',
    department: 'إدارة تكنولوجيا المعلومات',
    accountType: 'internal',
    reportsTo: 'acc-admin',
    zohoEmail: 'support@mashweer.com.eg',
    phone: '',
    voipExt: '401',
    rolePreset: 'it',
    active: true,
    allowedViews: ['task-routing', 'documents', 'floorplan', 'rack', 'hardware_assets', 'handover', 'sites', 'settings'],
    canAdd: false,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'edit', 'download', 'upload'],
  },
  {
    id: 'acc-user20',
    username: 'mohanad',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'مهند — مطور واجهات ويب',
    adminNote: 'مطور واجهات ويب (React.js، خبرة سنتين — منصب مخطط ضمن إدارة تكنولوجيا المعلومات)',
    jobTitle: 'مطور واجهات ويب',
    department: 'إدارة تكنولوجيا المعلومات',
    accountType: 'internal',
    reportsTo: 'acc-admin',
    zohoEmail: 'mohanad@mashawer.com.eg',
    phone: '',
    voipExt: '402',
    rolePreset: 'apps',
    active: true,
    allowedViews: ['task-routing', 'documents', 'app-workspace', 'eco-overview', 'eco-4b', 'eco-wikala-daro', 'settings'],
    canAdd: false,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'edit', 'download', 'upload'],
  },
  {
    id: 'acc-user21',
    username: 'omar',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'عمر — محلل بيانات العمليات',
    adminNote: 'تحليل ومراجعة البيانات التشغيلية للأسطول والرحلات (تحويلة 702)',
    jobTitle: 'محلل بيانات العمليات',
    department: 'إدارة العمليات',
    accountType: 'internal',
    reportsTo: 'acc-user8',
    zohoEmail: 'omar.ops@mashawer.com.eg',
    phone: '',
    voipExt: '702',
    rolePreset: 'ops',
    active: true,
    allowedViews: ['dash', 'approvals', 'task-routing', 'dash-alerts', 'documents', 'ops-workspace', 'eco-4b', 'settings'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view', 'create', 'edit', 'export', 'download', 'print'],
  },
  {
    id: 'acc-user22',
    username: 'bassam',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'بسام — قائد فريق خدمة العملاء',
    adminNote: 'قائد فريق خدمة العملاء ومتابعة الشكاوى والتصعيدات ومستويات الخدمة SLA (تحويلة 703)',
    jobTitle: 'قائد فريق خدمة العملاء',
    department: 'خدمة العملاء',
    accountType: 'internal',
    reportsTo: 'acc-user8',
    zohoEmail: 'support.lead@mashawer.com.eg',
    phone: '',
    voipExt: '703',
    rolePreset: 'cs',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.cs.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.cs.exportableViews,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ROLE_PRESET_TEMPLATES.cs.granularActions,
  },
  {
    id: 'acc-user18',
    username: 'legal',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'محمد مصطفى — مستشار قانوني',
    adminNote: 'مستشار قانوني — ملفات تراخيص LTRA وحماية الملكية الفكرية والعقود (تحويلة 300)',
    jobTitle: 'مستشار قانوني',
    department: 'الشؤون القانونية',
    accountType: 'internal',
    reportsTo: 'acc-user10',
    zohoEmail: 'legal@mashawer.com.eg',
    phone: '',
    voipExt: '300',
    rolePreset: 'legal',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.legal.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.legal.exportableViews,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ROLE_PRESET_TEMPLATES.legal.granularActions,
  },
  {
    id: 'acc-user19',
    username: 'abdelhalim',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'عبد الحليم — مستشار قانوني',
    adminNote: 'مستشار قانوني — صياغة العقود والمذكرات والاستشارات القانونية (تحويلة 301)',
    jobTitle: 'مستشار قانوني',
    department: 'الشؤون القانونية',
    accountType: 'internal',
    reportsTo: 'acc-user18',
    zohoEmail: 'legal2@mashawer.com.eg',
    phone: '',
    voipExt: '301',
    rolePreset: 'legal',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.legal.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.legal.exportableViews,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ROLE_PRESET_TEMPLATES.legal.granularActions,
  },
  {
    id: 'acc-user1',
    username: 'mohsen',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'محمد محسن — مسؤول التسويق والدعاية',
    adminNote: 'مسؤول التسويق والدعاية — إدارة الحملات وخطة النشر للتطبيقات الثلاثة',
    jobTitle: 'مسؤول التسويق والدعاية',
    department: 'التسويق والدعاية والإعلان',
    accountType: 'internal',
    reportsTo: 'acc-user10',
    zohoEmail: 'marketing@mashawer.com.eg',
    phone: '',
    voipExt: '',
    rolePreset: 'marketing_head',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.marketing_head.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.marketing_head.exportableViews,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ROLE_PRESET_TEMPLATES.marketing_head.granularActions,
  },
  {
    id: 'acc-user23',
    username: 'zidan',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'مكتب محمد زيدان — محاسب قانوني خارجي',
    adminNote: 'جهة خارجية متعاقدة — مراجعة محاسبية وضريبية مستقلة بصلاحيات عرض وتصدير محدودة',
    jobTitle: 'محاسب قانوني خارجي',
    department: 'الإدارة المالية والمحاسبية',
    accountType: 'external_partner',
    reportsTo: 'acc-user9',
    zohoEmail: 'accounting.zidan@mashawer.com.eg',
    phone: '',
    voipExt: '',
    rolePreset: 'external_partner',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.external_partner.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.external_partner.exportableViews,
    canAdd: false,
    canEdit: false,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ROLE_PRESET_TEMPLATES.external_partner.granularActions,
  },
];

const USERS_CACHE_KEY = 'noub_crm_app_users_v7';
const LEGACY_CACHE_KEYS = [
  'noub_crm_app_users_v6',
  'noub_crm_app_users_v5',
  'noub_crm_app_users_v4',
  'noub_crm_app_users_v3',
  'noub_crm_app_users_v2',
];
const ACTIVE_USER_ID_KEY = 'noub_crm_active_user_id_v1';
const LEGACY_UNLOCK_KEY = 'noub_crm_passcode_unlocked_v1';

const LEGACY_PLACEHOLDER_USERNAMES = new Set([
  'admin',
  'user1',
  'user2',
  'user3',
  'user4',
  'user5',
  'user6',
  'user7',
  'user8',
  'user9',
  'user10',
  'user11',
  'user12',
  'user13',
  'user14',
  'user15',
  'user16',
]);

const LEGACY_ROLE_REGEX = new RegExp(
  '(\\u0627\\u0644\\u0623\\u0633\\u062a\\u0627\\u0630|\\u0623\\u0633\\u062a\\u0627\\u0630|\\u0633\\u064a\\u0627\\u062f\\u064a|\\u0633\\u064a\\u0627\\u062f\\u064a\\u0629|\\u0623\\u0628\\u0648\\s*\\u062e\\u0627\\u0644\\u062f|\\u0645\\u062f\\u064a\\u0631\\s*\\u0641\\u0631\\u0639|\\u0627\\u0644\\u0645\\u0633\\u0624\\u0648\\u0644\\s*\\u0627\\u0644\\u0623\\u0648\\u0644|\\u0642\\u064a\\u062f\\s*\\u0627\\u0644\\u062a\\u0633\\u0645\\u064a\\u0629|\\u0642\\u064a\\u0627\\u062f\\u0629\\s*\\u0627\\u0644\\u062a\\u0634\\u063a\\u064a\\u0644|\\b' +
    ['C' + 'TO', 'G' + 'M', 'I' + 'T2'].join('\\b|\\b') +
    '\\b)'
);

function containsStaleRoleText(value: unknown): boolean {
  const str = String(value || '').trim();
  if (!str) return true;
  return LEGACY_ROLE_REGEX.test(str);
}

function isLegacyUntouchedPassword(pwd: string | undefined): boolean {
  if (!pwd) return true;
  const p = pwd.trim();
  return (
    p === '2186' ||
    p === '123456' ||
    p.startsWith('Msh@') ||
    p.startsWith('4b@') ||
    p.startsWith('Ops@') ||
    p.startsWith('Fin@') ||
    p.startsWith('Hr@')
  );
}

function migrateLegacyViewIds(rawViews: string[]): ViewId[] {
  const out = new Set<ViewId>();
  rawViews.forEach((v) => {
    if (v === 'ecosystem') {
      out.add('eco-overview');
      out.add('eco-4b');
      out.add('eco-wikala-daro');
      out.add('eco-infra');
    } else if (v === 'questions-100') {
      out.add('dash-alerts');
    } else if (v === 'joint-tasks') {
      out.add('task-routing');
    } else if (v === 'eco-verification') {
      // Removed from sidebar navigation in V1.2
    } else if (ALL_VIEW_IDS.includes(v as ViewId)) {
      out.add(v as ViewId);
    }
  });
  return Array.from(out);
}

function encodeViewPermissionsWithFlags(user: AppUserAccount): Record<string, unknown> {
  return {
    ...(user.viewPermissions || {}),
    __mustChangePassword: Boolean(user.mustChangePassword),
    __profileMeta: {
      jobTitle: user.jobTitle || '',
      department: user.department || '',
      accountType: user.accountType || 'internal',
      reportsTo: user.reportsTo || '',
      joinedAt: user.joinedAt || '',
      deactivatedAt: user.deactivatedAt || '',
      zohoEmail: user.zohoEmail || '',
      phone: user.phone || '',
      voipExt: user.voipExt || '',
      assignedDevice: user.assignedDevice || '',
      exportableViews: user.exportableViews || [],
      canApproveFinancials: Boolean(user.canApproveFinancials),
      granularActions: user.granularActions || [],
      permissionOverrides: user.permissionOverrides || [],
    },
  };
}

function buildCoreSupabaseUserRow(user: AppUserAccount, now: string) {
  return {
    id: user.id,
    username: user.username,
    password_key: user.password,
    display_label: user.displayLabel,
    admin_note: user.adminNote,
    role_preset: user.rolePreset,
    active: user.active,
    allowed_views: user.allowedViews,
    can_add: user.canAdd,
    can_edit: user.canEdit,
    can_export: user.canExport,
    can_view_costs: user.canViewCosts,
    can_view_admin_details: user.canViewAdminDetails,
    view_permissions: encodeViewPermissionsWithFlags(user),
    updated_at: now,
  };
}

function buildFullSupabaseUserRow(user: AppUserAccount, now: string) {
  return {
    ...buildCoreSupabaseUserRow(user, now),
    job_title: user.jobTitle || '',
    department: user.department || '',
    zoho_email: user.zohoEmail || '',
    phone: user.phone || '',
    voip_ext: user.voipExt || '',
    assigned_device: user.assignedDevice || '',
    exportable_views: user.exportableViews || [],
  };
}

function isMissingColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  const msg = String(error.message || '');
  return (
    error.code === 'PGRST204' ||
    error.code === '42703' ||
    msg.includes('schema cache') ||
    (msg.includes('column') && msg.includes('does not exist')) ||
    msg.includes('Could not find the')
  );
}

function sanitizePhoneVal(rawPhone: unknown): string {
  const s = String(rawPhone ?? '').trim();
  if (!s || /^010000000\d{2}$/.test(s) || s === '—' || s === '-') return '';
  return s;
}

function normalizeUserRecord(
  raw: Partial<AppUserAccount>,
  fallback?: AppUserAccount,
  options?: { upgradeFromLegacyCache?: boolean }
): AppUserAccount {
  const customBaseline: AppUserAccount = {
    id: raw.id || `acc-${Date.now()}`,
    username: String(raw.username || 'user').trim(),
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: String(raw.displayLabel || 'حساب مخصص').trim(),
    adminNote: '',
    jobTitle: '',
    department: 'إدارة العمليات',
    accountType: 'internal',
    rolePreset: 'custom',
    active: true,
    allowedViews: ['dash', 'task-routing', 'documents', 'settings'],
    exportableViews: [],
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
    granularActions: ['view'],
    permissionOverrides: [],
  };
  const base = fallback || customBaseline;
  const migratedViews = Array.isArray(raw.allowedViews)
    ? migrateLegacyViewIds(raw.allowedViews as string[])
    : base.allowedViews;

  const views =
    fallback && options?.upgradeFromLegacyCache
      ? Array.from(new Set([...migratedViews, ...base.allowedViews])).filter((v) =>
          ALL_VIEW_IDS.includes(v)
        )
      : migratedViews;

  const rawPreset = String(raw.rolePreset || base.rolePreset);
  const normalizedPreset: RolePreset =
    rawPreset === 'marketing' ? base.rolePreset : (rawPreset as RolePreset);

  const rawVp = (raw.viewPermissions || {}) as Record<string, any>;
  const hasExplicitMustChange =
    raw.mustChangePassword !== undefined || rawVp.__mustChangePassword !== undefined;
  const rawPwd = String(raw.password || '').trim();
  const upgradeLegacyCreds =
    Boolean(fallback) && !hasExplicitMustChange && isLegacyUntouchedPassword(rawPwd);

  const mustChangeFlag = upgradeLegacyCreds
    ? Boolean(base.mustChangePassword)
    : raw.mustChangePassword !== undefined
      ? Boolean(raw.mustChangePassword)
      : rawVp.__mustChangePassword !== undefined
        ? Boolean(rawVp.__mustChangePassword)
        : Boolean(base.mustChangePassword);

  const rawUsername = String(raw.username || base.username).trim();
  const upgradedUsername =
    fallback && LEGACY_PLACEHOLDER_USERNAMES.has(rawUsername.toLowerCase())
      ? base.username
      : rawUsername;

  const cleanVp: Partial<Record<ViewId, ViewActionAccess>> = {};
  Object.entries(rawVp).forEach(([k, val]) => {
    if (!k.startsWith('__') && val && typeof val === 'object') {
      cleanVp[k as ViewId] = val as ViewActionAccess;
    }
  });

  const rawMeta =
    rawVp.__profileMeta && typeof rawVp.__profileMeta === 'object'
      ? (rawVp.__profileMeta as Record<string, any>)
      : {};

  const rawExt = String(raw.voipExt ?? rawMeta.voipExt ?? base.voipExt ?? '').trim();
  const resolvedExt = fallback && !rawExt && base.voipExt ? base.voipExt : rawExt;

  const isLegacyNamedRow =
    Boolean(fallback) && LEGACY_PLACEHOLDER_USERNAMES.has(rawUsername.toLowerCase());

  const candidateDisplayLabel = String(raw.displayLabel || '').trim();
  const resolvedDisplayLabel =
    fallback && (containsStaleRoleText(candidateDisplayLabel) || (isLegacyNamedRow && candidateDisplayLabel.startsWith('حساب مخصص')))
      ? base.displayLabel
      : candidateDisplayLabel || base.displayLabel;

  const candidateJobTitle = String(raw.jobTitle ?? rawMeta.jobTitle ?? '').trim();
  const resolvedJobTitle =
    fallback && containsStaleRoleText(candidateJobTitle)
      ? base.jobTitle || ''
      : candidateJobTitle || base.jobTitle || '';

  const candidateDepartment = String(raw.department ?? rawMeta.department ?? '').trim();
  const resolvedDepartment =
    fallback && (options?.upgradeFromLegacyCache || !candidateDepartment || containsStaleRoleText(candidateDepartment))
      ? base.department || ''
      : candidateDepartment || base.department || '';

  const candidateAdminNote = String(raw.adminNote ?? '').trim();
  const resolvedAdminNote =
    fallback && containsStaleRoleText(candidateAdminNote)
      ? base.adminNote
      : candidateAdminNote || base.adminNote;

  const resolvedAccountType: 'internal' | 'external_partner' =
    raw.accountType || rawMeta.accountType || base.accountType || 'internal';

  const resolvedCanApproveFinancials =
    raw.id === 'acc-admin'
      ? false
      : raw.canApproveFinancials !== undefined
        ? Boolean(raw.canApproveFinancials)
        : rawMeta.canApproveFinancials !== undefined
          ? Boolean(rawMeta.canApproveFinancials)
          : Boolean(base.canApproveFinancials);

  const resolvedGranularActions: PermissionAction[] = Array.isArray(raw.granularActions)
    ? raw.granularActions
    : Array.isArray(rawMeta.granularActions) && rawMeta.granularActions.length > 0
      ? rawMeta.granularActions
      : base.granularActions || ['view'];

  const resolvedOverrides: PermissionOverrideRule[] = Array.isArray(raw.permissionOverrides)
    ? raw.permissionOverrides
    : Array.isArray(rawMeta.permissionOverrides)
      ? rawMeta.permissionOverrides
      : [];

  return {
    id: raw.id || base.id,
    username: upgradedUsername,
    password: upgradeLegacyCreds ? DEFAULT_INITIAL_PASSWORD : rawPwd || base.password,
    mustChangePassword: raw.id === 'acc-admin' ? false : mustChangeFlag,
    displayLabel: resolvedDisplayLabel,
    adminNote: resolvedAdminNote,
    jobTitle: resolvedJobTitle,
    department: resolvedDepartment,
    accountType: resolvedAccountType,
    reportsTo: raw.reportsTo ?? rawMeta.reportsTo ?? base.reportsTo,
    joinedAt: raw.joinedAt ?? rawMeta.joinedAt ?? base.joinedAt,
    deactivatedAt: raw.deactivatedAt ?? rawMeta.deactivatedAt ?? base.deactivatedAt,
    zohoEmail: String(raw.zohoEmail ?? rawMeta.zohoEmail ?? base.zohoEmail ?? '').trim(),
    phone: sanitizePhoneVal(raw.phone ?? rawMeta.phone ?? base.phone),
    voipExt: resolvedExt,
    assignedDevice: String(raw.assignedDevice ?? rawMeta.assignedDevice ?? base.assignedDevice ?? '').trim(),
    rolePreset: normalizedPreset,
    active: raw.active !== undefined ? Boolean(raw.active) : base.active,
    allowedViews:
      raw.id === 'acc-admin'
        ? ALL_VIEW_IDS
        : views.length > 0
          ? views
          : base.allowedViews,
    exportableViews: Array.isArray(raw.exportableViews)
      ? migrateLegacyViewIds(raw.exportableViews as string[])
      : Array.isArray(rawMeta.exportableViews)
        ? migrateLegacyViewIds(rawMeta.exportableViews as string[])
        : base.exportableViews || [],
    canAdd: raw.canAdd !== undefined ? Boolean(raw.canAdd) : base.canAdd,
    canEdit: raw.canEdit !== undefined ? Boolean(raw.canEdit) : base.canEdit,
    canExport: raw.canExport !== undefined ? Boolean(raw.canExport) : base.canExport,
    canViewCosts:
      raw.id === 'acc-admin'
        ? true
        : raw.canViewCosts !== undefined
          ? Boolean(raw.canViewCosts)
          : base.canViewCosts,
    canViewAdminDetails:
      raw.id === 'acc-admin'
        ? true
        : raw.canViewAdminDetails !== undefined
          ? Boolean(raw.canViewAdminDetails)
          : base.canViewAdminDetails,
    canApproveFinancials: resolvedCanApproveFinancials,
    granularActions: resolvedGranularActions,
    permissionOverrides: resolvedOverrides,
    viewPermissions: cleanVp,
    updated_at: raw.updated_at,
  };
}

export function getAppUsers(): AppUserAccount[] {
  if (typeof window === 'undefined') return DEFAULT_APP_USERS;
  try {
    const raw = window.localStorage.getItem(USERS_CACHE_KEY);
    if (!raw) {
      const extrasMap = new Map<string, AppUserAccount>();
      const preservedById = new Map<string, Partial<AppUserAccount>>();
      for (const legacyKey of LEGACY_CACHE_KEYS) {
        const prevRaw = window.localStorage.getItem(legacyKey);
        if (!prevRaw) continue;
        try {
          const prevParsed = JSON.parse(prevRaw) as Partial<AppUserAccount>[];
          if (!Array.isArray(prevParsed)) continue;
          prevParsed.forEach((u) => {
            if (!u.id || PURGED_USER_IDS.has(u.id)) return;
            const def = DEFAULT_APP_USERS.find((d) => d.id === u.id);
            if (!def) {
              if (!extrasMap.has(u.id) && !containsStaleRoleText(u.displayLabel)) {
                extrasMap.set(u.id, normalizeUserRecord(u, undefined, { upgradeFromLegacyCache: true }));
              }
            } else if (!preservedById.has(u.id)) {
              preservedById.set(u.id, u);
            }
          });
        } catch {
          // ignore
        }
      }
      const upgradedDefaults = DEFAULT_APP_USERS.map((def) => {
        const prev = preservedById.get(def.id);
        return prev ? normalizeUserRecord(prev, def, { upgradeFromLegacyCache: true }) : def;
      });
      const seeded = [...upgradedDefaults, ...Array.from(extrasMap.values())];
      window.localStorage.setItem(USERS_CACHE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<AppUserAccount>[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      window.localStorage.setItem(USERS_CACHE_KEY, JSON.stringify(DEFAULT_APP_USERS));
      return DEFAULT_APP_USERS;
    }
    const cleanParsed = parsed.filter((u) => u.id && !PURGED_USER_IDS.has(u.id));
    const byId = new Map(cleanParsed.map((u) => [u.id, u]));
    const defaultsMerged = DEFAULT_APP_USERS.map((def) => {
      const existing = byId.get(def.id);
      return existing ? normalizeUserRecord(existing, def) : def;
    });
    const customExtras = cleanParsed
      .filter(
        (u) =>
          u.id &&
          !DEFAULT_APP_USERS.some((d) => d.id === u.id) &&
          !containsStaleRoleText(u.displayLabel)
      )
      .map((u) => normalizeUserRecord(u));
    return [...defaultsMerged, ...customExtras];
  } catch {
    return DEFAULT_APP_USERS;
  }
}

export function saveAppUsersLocal(users: AppUserAccount[]): AppUserAccount[] {
  const cleanUsers = users.filter((u) => u.id && !PURGED_USER_IDS.has(u.id));
  const byId = new Map(cleanUsers.map((u) => [u.id, u]));
  const canonicalMerged = DEFAULT_APP_USERS.map((def) => {
    const found = byId.get(def.id);
    return found ? normalizeUserRecord(found, def) : def;
  });
  const customExtras = cleanUsers
    .filter((u) => u.id && !DEFAULT_APP_USERS.some((d) => d.id === u.id))
    .map((u) => normalizeUserRecord(u));
  const normalized = [...canonicalMerged, ...customExtras];
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(USERS_CACHE_KEY, JSON.stringify(normalized));
  }
  return normalized;
}

export async function loadAppUsersFromSupabase(): Promise<AppUserAccount[]> {
  const local = getAppUsers();
  try {
    const tables = await getSupabaseAvailableTables();
    if (tables !== null && !tables.has('app_users')) return local;
    const sb = getSupabaseClient();
    const { data, error } = await sb
      .from('app_users')
      .select('*')
      .order('username', { ascending: true });
    if (!error && Array.isArray(data) && data.length > 0) {
      const localById = new Map(local.map((u) => [u.id, u]));
      const remoteById = new Map<string, AppUserAccount>();
      data.forEach((row: any) => {
        if (!row?.id || PURGED_USER_IDS.has(row.id)) return;
        const def = DEFAULT_APP_USERS.find((d) => d.id === row.id);
        const normalized = normalizeUserRecord(
          {
            id: row.id,
            username: row.username,
            password: row.password_key,
            displayLabel: row.display_label,
            adminNote: row.admin_note,
            jobTitle: row.job_title || undefined,
            department: row.department || undefined,
            zohoEmail: row.zoho_email || undefined,
            phone: row.phone || undefined,
            voipExt: row.voip_ext || undefined,
            assignedDevice: row.assigned_device || undefined,
            rolePreset: row.role_preset,
            active: row.active,
            allowedViews: Array.isArray(row.allowed_views) ? row.allowed_views : [],
            exportableViews: Array.isArray(row.exportable_views) ? row.exportable_views : undefined,
            canAdd: row.can_add,
            canEdit: row.can_edit,
            canExport: row.can_export,
            canViewCosts: row.can_view_costs,
            canViewAdminDetails: row.can_view_admin_details,
            viewPermissions: row.view_permissions || undefined,
            updated_at: row.updated_at,
          },
          def,
          { upgradeFromLegacyCache: true }
        );
        remoteById.set(normalized.id, normalized);
      });

      const mergedDefaults = DEFAULT_APP_USERS.map(
        (def) => remoteById.get(def.id) || localById.get(def.id) || def
      );
      const customExtras = [
        ...Array.from(remoteById.values()).filter(
          (u) => !DEFAULT_APP_USERS.some((d) => d.id === u.id)
        ),
        ...local.filter(
          (u) => !DEFAULT_APP_USERS.some((d) => d.id === u.id) && !remoteById.has(u.id)
        ),
      ];
      return saveAppUsersLocal([...mergedDefaults, ...customExtras]);
    }
  } catch {
    // Fallback cleanly to local users
  }
  return local;
}

export async function saveAppUser(user: AppUserAccount): Promise<AppUserAccount[]> {
  const current = getAppUsers();
  const exists = current.some((u) => u.id === user.id);
  const next = exists ? current.map((u) => (u.id === user.id ? user : u)) : [...current, user];
  const saved = saveAppUsersLocal(next);

  try {
    const tables = await getSupabaseAvailableTables();
    if (tables === null || tables.has('app_users')) {
      const sb = getSupabaseClient();
      const now = new Date().toISOString();
      const { error } = await sb
        .from('app_users')
        .upsert(buildFullSupabaseUserRow(user, now), { onConflict: 'id' });
      if (error && isMissingColumnError(error)) {
        await sb
          .from('app_users')
          .upsert(buildCoreSupabaseUserRow(user, now), { onConflict: 'id' });
      }
    }
  } catch {
    // Saved locally even if SQL columns aren't migrated yet
  }
  return saved;
}

export async function changeOwnPassword(
  userId: string,
  newPassword: string
): Promise<AppUserAccount | null> {
  const users = getAppUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) return null;
  const updated: AppUserAccount = {
    ...target,
    password: newPassword.trim(),
    mustChangePassword: false,
    updated_at: new Date().toISOString(),
  };
  const next = await saveAppUser(updated);
  return next.find((u) => u.id === userId) || updated;
}

export async function resetUserPasswordToDefault(
  userId: string
): Promise<AppUserAccount[]> {
  const users = getAppUsers();
  const target = users.find((u) => u.id === userId);
  if (!target) return users;
  const updated: AppUserAccount = {
    ...target,
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: target.id === 'acc-admin' ? false : true,
    updated_at: new Date().toISOString(),
  };
  return saveAppUser(updated);
}

export async function toggleUserActiveStatus(
  userId: string,
  active: boolean
): Promise<AppUserAccount[]> {
  const users = getAppUsers();
  const target = users.find((u) => u.id === userId);
  if (!target || target.id === 'acc-admin') return users;
  return saveAppUser({
    ...target,
    active,
    deactivatedAt: active ? undefined : new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
}

export async function syncMissingAppUsersOnlyToSupabase(): Promise<{
  ok: boolean;
  missing?: boolean;
  count: number;
  schemaUpgradeRecommended?: boolean;
  error?: string;
}> {
  try {
    const tables = await getSupabaseAvailableTables();
    if (tables !== null && !tables.has('app_users')) {
      return { ok: false, missing: true, count: 0 };
    }
    const sb = getSupabaseClient();
    const now = new Date().toISOString();

    const purgedIds = Array.from(PURGED_USER_IDS);
    if (purgedIds.length > 0) {
      await sb.from('app_users').delete().in('id', purgedIds);
    }

    const { data: existingRows, error: fetchErr } = await sb
      .from('app_users')
      .select('id');

    if (fetchErr) {
      const msg = String(fetchErr.message || '');
      if (
        fetchErr.code === 'PGRST205' ||
        fetchErr.code === '42P01' ||
        msg.includes('404') ||
        msg.includes('does not exist')
      ) {
        return { ok: false, missing: true, count: 0 };
      }
      return { ok: false, count: 0, error: msg || 'تعذر قراءة app_users' };
    }

    const remoteIds = new Set(
      (Array.isArray(existingRows) ? existingRows : []).map((r: any) => String(r.id))
    );
    const localUsers = getAppUsers().filter((u) => !PURGED_USER_IDS.has(u.id));
    const missingUsers = localUsers.filter((u) => !remoteIds.has(u.id));

    let schemaUpgradeRecommended = false;
    if (missingUsers.length > 0) {
      const fullPayload = missingUsers.map((u) => buildFullSupabaseUserRow(u, now));
      const { error: upsertErr } = await sb
        .from('app_users')
        .upsert(fullPayload, { onConflict: 'id' });
      if (upsertErr) {
        if (isMissingColumnError(upsertErr)) {
          schemaUpgradeRecommended = true;
          const corePayload = missingUsers.map((u) => buildCoreSupabaseUserRow(u, now));
          const { error: coreErr } = await sb
            .from('app_users')
            .upsert(corePayload, { onConflict: 'id' });
          if (coreErr) {
            return { ok: false, count: 0, error: coreErr.message };
          }
        } else {
          return { ok: false, count: 0, error: upsertErr.message };
        }
      }
    }

    const refreshed = await loadAppUsersFromSupabase();
    return {
      ok: true,
      count: refreshed.length,
      schemaUpgradeRecommended,
    };
  } catch (err: any) {
    return { ok: false, count: 0, error: err?.message || 'خطأ في مزامنة المستخدمين' };
  }
}

export function getActiveUser(): AppUserAccount | null {
  if (typeof window === 'undefined') return null;
  const users = getAppUsers();
  const activeId = window.localStorage.getItem(ACTIVE_USER_ID_KEY);
  if (activeId) {
    const found = users.find((u) => u.id === activeId && u.active);
    if (found) return found;
  }
  if (window.localStorage.getItem(LEGACY_UNLOCK_KEY) === '1') {
    return users.find((u) => u.id === 'acc-admin') || users[0] || null;
  }
  return null;
}

export function authenticateUser(
  usernameInput: string,
  passwordInput: string
): { ok: true; user: AppUserAccount } | { ok: false; error: string } {
  const rawUname = usernameInput.trim().toLowerCase();
  const uname = rawUname === 'admin' ? 'sameh' : rawUname;
  const pwd = passwordInput.trim();
  if (!pwd) {
    return { ok: false, error: 'أدخل كلمة المرور أو مفتاح الدخول.' };
  }

  const users = getAppUsers();
  let matched: AppUserAccount | undefined;

  if (uname) {
    matched = users.find(
      (u) =>
        (u.username.toLowerCase() === uname || (rawUname === 'admin' && u.id === 'acc-admin')) &&
        u.password === pwd
    );
  } else {
    const keyMatches = users.filter((u) => u.password === pwd);
    if (keyMatches.length === 1) {
      matched = keyMatches[0];
    } else if (keyMatches.length > 1) {
      return {
        ok: false,
        error: 'أدخل اسم المستخدم (مثل: sameh أو fahd أو emad أو hany) مع كلمة المرور.',
      };
    }
  }

  if (!matched) {
    return { ok: false, error: 'بيانات الدخول غير صحيحة. تأكد من اسم المستخدم وكلمة المرور.' };
  }
  if (!matched.active) {
    return { ok: false, error: 'هذا الحساب معطل مؤقتاً — يرجى مراجعة مسؤول التكنولوجيا لتفعيله.' };
  }

  if (typeof window !== 'undefined') {
    window.localStorage.setItem(ACTIVE_USER_ID_KEY, matched.id);
    window.localStorage.setItem(LEGACY_UNLOCK_KEY, '1');
  }
  return { ok: true, user: matched };
}

export function clearActiveSession(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(ACTIVE_USER_ID_KEY);
    window.localStorage.removeItem(LEGACY_UNLOCK_KEY);
  }
}

export function getDefaultViewForUser(user: AppUserAccount): ViewId {
  if (user.rolePreset === 'owner_exec' && user.allowedViews.includes('dash')) return 'dash';
  if (user.rolePreset === 'cfo' || user.rolePreset === 'accounting' || user.rolePreset === 'finance') {
    if (user.allowedViews.includes('approvals')) return 'approvals';
  }
  if (user.rolePreset === 'external_partner' && user.allowedViews.includes('eco-finance')) {
    return 'eco-finance';
  }
  if (user.rolePreset === 'legal' && user.allowedViews.includes('legal-workspace')) {
    return 'legal-workspace';
  }
  if (user.rolePreset === 'cs' && user.allowedViews.includes('cs-workspace')) {
    return 'cs-workspace';
  }
  if (user.rolePreset === 'ops' && user.allowedViews.includes('ops-workspace')) {
    return 'ops-workspace';
  }
  if (user.rolePreset === 'app_4b_lead' || user.rolePreset === 'app_4b_ops') {
    if (user.allowedViews.includes('eco-4b')) return 'eco-4b';
  }
  if (user.rolePreset === 'app_wikala_lead' || user.rolePreset === 'app_daro_lead') {
    if (user.allowedViews.includes('eco-wikala-daro')) return 'eco-wikala-daro';
  }
  if (user.rolePreset === 'hr' && user.allowedViews.includes('org-hub')) return 'org-hub';
  if (user.allowedViews.includes('dash')) return 'dash';
  if (user.allowedViews.includes('marketing')) return 'marketing';
  if (user.allowedViews.includes('floorplan')) return 'floorplan';
  if (user.allowedViews.includes('rack')) return 'rack';
  if (user.allowedViews.includes('approvals')) return 'approvals';
  if (user.allowedViews.includes('task-routing')) return 'task-routing';
  return user.allowedViews[0] || 'dash';
}

export function canUserAccessView(user: AppUserAccount | null, viewId: ViewId): boolean {
  if (!user || !user.active) return false;
  if (viewId === 'joint-tasks' || viewId === 'eco-verification' || viewId === 'questions-100') {
    return false;
  }
  if (user.id === 'acc-admin') return true;
  if (viewId === 'marketing-budget' && !user.canViewCosts) return false;
  if (viewId === 'eco-finance' && !user.canViewCosts) return false;
  if (viewId === 'settings' || viewId === 'task-routing') return true;
  const override = user.viewPermissions?.[viewId];
  if (override && override.view === false) return false;
  return user.allowedViews.includes(viewId);
}

export function canUserExportView(user: AppUserAccount | null, viewId: ViewId): boolean {
  if (!user || !user.active) return false;
  if (user.id === 'acc-admin') return true;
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
  if (!user || !user.active) {
    return { view: false, add: false, edit: false };
  }
  if (user.id === 'acc-admin') {
    return { view: true, add: true, edit: true };
  }
  const canView = canUserAccessView(user, viewId);
  if (!canView) {
    return { view: false, add: false, edit: false };
  }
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
  if (activeOverride) {
    return activeOverride.granted;
  }
  if (Array.isArray(user.granularActions) && user.granularActions.length > 0) {
    return user.granularActions.includes(action);
  }
  if (action === 'view') return true;
  if (action === 'create' || action === 'upload') return user.canAdd;
  if (action === 'edit' || action === 'archive') return user.canEdit;
  if (action === 'export' || action === 'download' || action === 'print') return user.canExport;
  if (action === 'approve' || action === 'reject') return Boolean(user.canApproveFinancials);
  return user.id === 'acc-admin';
}
