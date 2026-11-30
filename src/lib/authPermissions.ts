import { getSupabaseClient } from './supabase';
import { getSupabaseAvailableTables } from './dataService';
import type { AppUserAccount, RolePreset, ViewActionAccess, ViewId } from '../types/crm';

export const DEFAULT_INITIAL_PASSWORD = '12345678';

export interface ViewPermissionDef {
  id: ViewId;
  label: string;
  group:
    | 'الملخص والمتابعة'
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
  { id: 'org-hub', label: 'شركاتنا وهيكل الكوادر (3 تطبيقات)', group: 'الملخص والمتابعة' },
  { id: 'task-routing', label: 'مهامي المشتركة وتوزيع المهام', group: 'الملخص والمتابعة' },
  { id: 'dash-alerts', label: 'الاستحقاقات والتنبيهات', group: 'الملخص والمتابعة' },
  { id: 'dash-charts', label: 'الرسوم البيانية والتحليلات', group: 'الملخص والمتابعة' },

  // 2. مقر المعادي والبنية التحتية
  { id: 'floorplan', label: 'مخطط مقر المعادي (2D/3D)', group: 'مقر المعادي والبنية التحتية' },
  { id: 'rack', label: 'الراك التفاعلي 27U والراوتر', group: 'مقر المعادي والبنية التحتية' },
  { id: 'hardware_assets', label: 'حصر الأجهزة والعُهد (PC / سرفرات)', group: 'مقر المعادي والبنية التحتية' },
  { id: 'handover', label: 'حزمة تسليم مفاتيح م/ عماد', group: 'مقر المعادي والبنية التحتية' },

  // 3. منظومة مشاوير والتطبيقات الثلاثة
  { id: 'eco-overview', label: 'نبذة عن التطبيقات الثلاثة والأرشيف', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'eco-4b', label: 'تطبيق 4B الموحد (العملاء + الكباتن)', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'eco-wikala-daro', label: 'تطبيقا WIKALA و DARO', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'eco-infra', label: 'السحابة والشبكات (20 بوابة)', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'eco-verification', label: 'مراجعة التضاربات والتنظيف (أدمن)', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'questions-100', label: 'بنك الأسئلة المفتوحة والقرارات (Q26)', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'app-workspace', label: 'مسار استلام التطبيقات الثلاثة والهيكل', group: 'منظومة مشاوير والتطبيقات الثلاثة' },

  // 4. الدعاية والتسويق
  { id: 'marketing', label: 'إدارة الحملات وفريق الدعاية', group: 'الدعاية والتسويق' },
  { id: 'marketing-budget', label: 'ميزانية وتكاليف الدعاية (مدير فقط)', group: 'الدعاية والتسويق' },

  // 5. الاشتراكات والمالية
  { id: 'telecom_lines', label: 'خطوط الاتصالات', group: 'الاشتراكات والمالية' },
  { id: 'domains', label: 'الدومينات والاستضافة', group: 'الاشتراكات والمالية' },
  { id: 'wanted_domains', label: 'دومينات مطلوبة', group: 'الاشتراكات والمالية' },
  { id: 'providers', label: 'مزودو الخدمات والاشتراكات', group: 'الاشتراكات والمالية' },
  { id: 'api_keys', label: 'مفاتيح API', group: 'الاشتراكات والمالية' },
  { id: 'sites', label: 'المواقع والروابط التقنية', group: 'الاشتراكات والمالية' },
  { id: 'payments', label: 'سجل السداد والعقود', group: 'الاشتراكات والمالية' },
  { id: 'eco-finance', label: 'الفواتير (قيد التسليم) وعقود WE', group: 'الاشتراكات والمالية' },

  // 6. الإدارة والنظام
  { id: 'master-registry', label: 'السجل المرجعي الشامل', group: 'الإدارة والنظام' },
  { id: 'permissions', label: 'إدارة الصلاحيات والأدوار', group: 'الإدارة والنظام' },
  { id: 'settings', label: 'إعدادات النظام والمظهر والتصدير', group: 'الإدارة والنظام' },
];

export const ALL_VIEW_IDS: ViewId[] = ALL_VIEW_DEFS.map((v) => v.id);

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
  }
> = {
  admin: {
    label: 'إدارة كاملة (Admin — م/ سامح)',
    allowedViews: ALL_VIEW_IDS,
    exportableViews: ALL_VIEW_IDS,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: true,
  },
  owner_exec: {
    label: 'المالك والمستثمر (أبو خالد / فهد — متابعة كل القطاعات)',
    allowedViews: [
      'dash',
      'approvals',
      'org-hub',
      'task-routing',
      'dash-alerts',
      'dash-charts',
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
    exportableViews: ['dash', 'approvals', 'marketing', 'marketing-budget', 'payments', 'eco-finance', 'deliverables'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
  },
  gm: {
    label: 'المدير العام (GM — اعتماد نهائي وتقارير)',
    allowedViews: [
      'dash',
      'approvals',
      'org-hub',
      'task-routing',
      'dash-alerts',
      'dash-charts',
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
    exportableViews: ['dash', 'approvals', 'dash-alerts', 'payments', 'eco-finance', 'marketing-budget'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
  },
  cfo: {
    label: 'المدير المالي (CFO — اعتماد مالي وعقود)',
    allowedViews: [
      'dash',
      'approvals',
      'org-hub',
      'task-routing',
      'dash-alerts',
      'dash-charts',
      'payments',
      'eco-finance',
      'marketing-budget',
      'domains',
      'providers',
      'telecom_lines',
      'hardware_assets',
      'settings',
    ],
    exportableViews: ['approvals', 'payments', 'eco-finance', 'marketing-budget', 'domains', 'providers', 'telecom_lines'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
  },
  accounting: {
    label: 'مدير الحسابات (اعتماد وسداد وفواتير)',
    allowedViews: ['approvals', 'task-routing', 'dash-alerts', 'payments', 'eco-finance', 'domains', 'telecom_lines', 'hardware_assets', 'settings'],
    exportableViews: ['approvals', 'payments', 'eco-finance'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
  },
  app_4b_lead: {
    label: 'مدير تطبيق 4B الموحد',
    allowedViews: ['dash', 'approvals', 'org-hub', 'task-routing', 'dash-alerts', 'eco-4b', 'app-workspace', 'deliverables', 'team', 'settings'],
    exportableViews: ['approvals', 'deliverables'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  app_4b_ops: {
    label: 'مساعد / مدير التنفيذ والتشغيل (4B)',
    allowedViews: ['approvals', 'task-routing', 'dash-alerts', 'eco-4b', 'app-workspace', 'deliverables', 'settings'],
    exportableViews: ['deliverables'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  app_wikala_lead: {
    label: 'مدير تطبيق WIKALA',
    allowedViews: ['approvals', 'org-hub', 'task-routing', 'eco-wikala-daro', 'eco-overview', 'app-workspace', 'deliverables', 'team', 'settings'],
    exportableViews: ['approvals', 'deliverables'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  app_daro_lead: {
    label: 'مدير تطبيق DARO',
    allowedViews: ['approvals', 'org-hub', 'task-routing', 'eco-wikala-daro', 'eco-overview', 'app-workspace', 'deliverables', 'team', 'settings'],
    exportableViews: ['approvals', 'deliverables'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  marketing_head: {
    label: 'مدير الدعاية (يرى التكاليف ويرفع تقارير الحملات)',
    allowedViews: ['approvals', 'org-hub', 'task-routing', 'marketing', 'marketing-budget', 'eco-overview', 'settings'],
    exportableViews: ['approvals', 'marketing', 'marketing-budget'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
  },
  marketing_sub: {
    label: 'نائب / مساعد الدعاية (تنفيذ الحملات بدون تكاليف)',
    allowedViews: ['task-routing', 'marketing', 'eco-overview', 'settings'],
    exportableViews: [],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  it: {
    label: 'فريق IT والشبكات والراك',
    allowedViews: [
      'approvals',
      'org-hub',
      'task-routing',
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
    exportableViews: ['hardware_assets', 'domains', 'sites'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  apps: {
    label: 'التطبيقات والجودة QA',
    allowedViews: ['approvals', 'task-routing', 'app-workspace', 'eco-overview', 'eco-4b', 'eco-wikala-daro', 'deliverables', 'settings'],
    exportableViews: [],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  ops: {
    label: 'التشغيل والمتابعة الميدانية',
    allowedViews: ['dash', 'approvals', 'org-hub', 'task-routing', 'dash-alerts', 'app-workspace', 'eco-overview', 'eco-4b', 'settings'],
    exportableViews: [],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  finance: {
    label: 'الإدارة المالية',
    allowedViews: ['dash', 'approvals', 'task-routing', 'dash-alerts', 'dash-charts', 'payments', 'eco-finance', 'domains', 'providers', 'telecom_lines', 'settings'],
    exportableViews: ['approvals', 'payments', 'eco-finance', 'domains', 'providers', 'telecom_lines'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
  },
  hr: {
    label: 'الموارد البشرية والعُهد HR',
    allowedViews: ['approvals', 'org-hub', 'task-routing', 'hardware_assets', 'team', 'settings'],
    exportableViews: ['hardware_assets', 'team'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  legal: {
    label: 'الشؤون القانونية وتراخيص LTRA',
    allowedViews: ['approvals', 'org-hub', 'task-routing', 'eco-overview', 'eco-4b', 'eco-wikala-daro', 'settings'],
    exportableViews: ['approvals'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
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
    displayLabel: 'م/ سامح — مدير فرع المعادي وCTO',
    adminNote: 'الحساب القيادي الأول لمدير الفرع وCTO (Ext 400 — قطاع IT) — يرى كافة الشاشات والتكاليف والصلاحيات وإدارة الحسابات',
    jobTitle: 'مدير الفرع و CTO (IT)',
    department: 'الإدارة العليا والتكنولوجيا',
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
  },
  {
    id: 'acc-user10',
    username: 'fahd',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'أ/ فهد (أبو خالد) — المالك والمدير العام (GM)',
    adminNote: 'حساب المالك والمدير العام (Ext 100 — قطاع GM): يتابع تقارير التسويق، تقدم التطبيقات الثلاثة مع م/ سامح، البنية التحتية مع م/ عماد، والمالية مع أ/ هاني',
    jobTitle: 'المالك والمدير العام (GM Fahed)',
    department: 'الإدارة العليا',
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
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user6',
    username: 'emad',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'م/ عماد — البنية التحتية والـ IT',
    adminNote: 'مستلم مفاتيح الوصول للراك ومخطط المقر وخطوط WE تحت إشراف م/ سامح + متابعة المهام المشتركة بينه وبين م/ سامح',
    jobTitle: 'مهندس البنية التحتية والشبكات',
    department: 'IT والبنية التحتية',
    zohoEmail: 'emad@mashawer.com.eg',
    phone: '',
    voipExt: '',
    rolePreset: 'it',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.it.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.it.exportableViews,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user7',
    username: 'obeid',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'م/ أحمد عبيد — الدعم الفني والـ IT2',
    adminNote: 'المخطط والراك والعُهد والمهام المشتركة تحت إشراف م/ سامح وم/ عماد (Ext 401 — IT2)',
    jobTitle: 'مهندس مساعد تقني (IT2)',
    department: 'IT والبنية التحتية',
    zohoEmail: 'support@mashweer.com.eg',
    phone: '',
    voipExt: '401',
    rolePreset: 'it',
    active: true,
    allowedViews: ['task-routing', 'floorplan', 'rack', 'hardware_assets', 'handover', 'sites', 'settings'],
    canAdd: false,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user8',
    username: 'amr',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'أ/ عمرو السيد — مدير التشغيل والأسطول (4B)',
    adminNote: 'تشغيل 4B والأسطول والكول سنتر ورفع طلبات التشغيل ومهامه المشتركة (Ext 700 — operation manager)',
    jobTitle: 'Operation Manager — تشغيل 4B',
    department: 'تشغيل 4B',
    zohoEmail: 'operation@mashweer.com.eg',
    phone: '',
    voipExt: '700',
    rolePreset: 'ops',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.ops.allowedViews,
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user13',
    username: 'mowaffaq',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'أ/ موفق صقر — قيادة التشغيل والكول سنتر (4B)',
    adminNote: 'إدارة تشغيل الكباتن واختبارات الميدان لـ 4B ورفع طلبات التشغيل (Ext 701 — قطاع العمليات)',
    jobTitle: 'مدير العمليات الميدانية والكول سنتر (4B)',
    department: 'تشغيل 4B',
    zohoEmail: 'operation@mashweer.com.eg',
    phone: '',
    voipExt: '701',
    rolePreset: 'app_4b_ops',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.app_4b_ops.allowedViews,
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user9',
    username: 'hany',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'أ/ هاني — المدير المالي (CFO)',
    adminNote: 'الاعتماد المالي لطلبات الدعاية والتطبيقات والـ IT + متابعة الاشتراكات وسجل السداد والفواتير (قيد التسليم) وعقود WE',
    jobTitle: 'المدير المالي CFO',
    department: 'الإدارة المالية',
    zohoEmail: 'finance@mashweer.com.eg',
    phone: '',
    voipExt: '',
    rolePreset: 'cfo',
    active: true,
    allowedViews: ROLE_PRESET_TEMPLATES.cfo.allowedViews,
    exportableViews: ROLE_PRESET_TEMPLATES.cfo.exportableViews,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user1',
    username: 'mohsen',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'أ/ محمد محسن — مدير الدعاية والتسويق',
    adminNote: 'مدير الدعاية والتسويق — إدارة الحملات وتحديث نسب تقدم 4B وWIKALA وDARO وعقد الـ 45 ألف',
    jobTitle: 'مدير الدعاية والتسويق',
    department: 'الدعاية والتسويق',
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
  },
  {
    id: 'acc-user17',
    username: 'ashraf',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'أ/ أشرف — المتابعة التنفيذية والعمليات',
    adminNote: 'حساب متابعة تنفيذية وطلبات ومهام مشتركة (يمكن تخصيص صلاحياته وإدارته من شاشة الصلاحيات)',
    jobTitle: 'مسؤول المتابعة التنفيذية',
    department: 'الإدارة والتنفيذ',
    phone: '',
    voipExt: '',
    rolePreset: 'ops',
    active: true,
    allowedViews: ['dash', 'approvals', 'org-hub', 'task-routing', 'dash-alerts', 'eco-overview', 'eco-4b', 'settings'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user18',
    username: 'legal',
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: 'أ/ محمد مصطفى — المستشار القانوني والتراخيص',
    adminNote: 'ملف تراخيص LTRA، الملكية الفكرية ITIDA، وعقود شركة قيمة تك والشركات (Ext 300 — Layer)',
    jobTitle: 'المستشار القانوني (Layer)',
    department: 'الشؤون القانونية',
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
  },
];

const USERS_CACHE_KEY = 'noub_crm_app_users_v5';
const LEGACY_CACHE_KEYS = ['noub_crm_app_users_v4', 'noub_crm_app_users_v3', 'noub_crm_app_users_v2'];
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
      out.add('eco-verification');
    } else if (v === 'joint-tasks') {
      out.add('task-routing');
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
      zohoEmail: user.zohoEmail || '',
      phone: user.phone || '',
      voipExt: user.voipExt || '',
      assignedDevice: user.assignedDevice || '',
      exportableViews: user.exportableViews || [],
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

function normalizeUserRecord(raw: Partial<AppUserAccount>, fallback?: AppUserAccount): AppUserAccount {
  const customBaseline = {
    id: raw.id || `acc-${Date.now()}`,
    username: String(raw.username || 'user').trim(),
    password: DEFAULT_INITIAL_PASSWORD,
    mustChangePassword: true,
    displayLabel: String(raw.displayLabel || 'حساب مخصص').trim(),
    adminNote: '',
    jobTitle: '',
    department: '',
    zohoEmail: '',
    phone: '',
    voipExt: '',
    assignedDevice: '',
    rolePreset: 'custom' as RolePreset,
    active: true,
    allowedViews: ['dash', 'task-routing', 'settings'] as ViewId[],
    exportableViews: [] as ViewId[],
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  };
  const base = fallback || customBaseline;
  const views = Array.isArray(raw.allowedViews)
    ? migrateLegacyViewIds(raw.allowedViews as string[])
    : base.allowedViews;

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
  const legacyExtMap: Record<string, string> = {
    'acc-admin': '100',
    'acc-user6': '102',
    'acc-user7': '103',
    'acc-user9': '104',
    'acc-user8': '105',
  };
  const resolvedExt =
    fallback && legacyExtMap[base.id] && rawExt === legacyExtMap[base.id]
      ? String(base.voipExt ?? '')
      : rawExt;

  const isLegacyNamedRow =
    Boolean(fallback) && LEGACY_PLACEHOLDER_USERNAMES.has(rawUsername.toLowerCase());

  return {
    id: raw.id || base.id,
    username: upgradedUsername,
    password: upgradeLegacyCreds ? DEFAULT_INITIAL_PASSWORD : rawPwd || base.password,
    mustChangePassword: raw.id === 'acc-admin' ? false : mustChangeFlag,
    displayLabel:
      fallback &&
      (!raw.displayLabel ||
        raw.displayLabel.includes('قيد التسمية') ||
        (isLegacyNamedRow && raw.displayLabel.startsWith('حساب مخصص')))
        ? base.displayLabel
        : String(raw.displayLabel || base.displayLabel).trim(),
    adminNote: String(raw.adminNote ?? base.adminNote ?? '').trim(),
    jobTitle: String(raw.jobTitle ?? rawMeta.jobTitle ?? base.jobTitle ?? '').trim(),
    department: String(raw.department ?? rawMeta.department ?? base.department ?? '').trim(),
    zohoEmail: String(raw.zohoEmail ?? rawMeta.zohoEmail ?? base.zohoEmail ?? '').trim(),
    phone: sanitizePhoneVal(raw.phone ?? rawMeta.phone ?? base.phone),
    voipExt: resolvedExt,
    assignedDevice: String(raw.assignedDevice ?? rawMeta.assignedDevice ?? base.assignedDevice ?? '').trim(),
    rolePreset: normalizedPreset,
    active: raw.active !== undefined ? Boolean(raw.active) : base.active,
    allowedViews: views.length > 0 ? views : base.allowedViews,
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
              if (!extrasMap.has(u.id) && !String(u.displayLabel || '').includes('قيد التسمية')) {
                extrasMap.set(u.id, normalizeUserRecord(u));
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
        return prev ? normalizeUserRecord(prev, def) : def;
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
          !String(u.displayLabel || '').includes('قيد التسمية')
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
          def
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
    return { ok: false, error: 'هذا الحساب معطل مؤقتاً — يرجى مراجعة م/ سامح لتفعيله.' };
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
  if (user.id === 'acc-admin') return viewId !== 'joint-tasks';
  if (viewId === 'joint-tasks') return false;
  if ((viewId === 'eco-verification' || viewId === 'questions-100') && !user.canViewAdminDetails) {
    return false;
  }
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
