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
  { id: 'eco-wikala-daro', label: 'المشاريع الإضافية', group: 'التطبيقات والمشاريع' },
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
    label: 'مدير النظام',
    allowedViews: ALL_VIEW_IDS.filter((v) => v !== 'archive-c' && v !== 'archive-questions'),
    exportableViews: ALL_VIEW_IDS.filter((v) => v !== 'archive-c' && v !== 'archive-questions'),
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
    allowedViews: ['dash', 'approvals', 'org-hub', 'task-routing', 'documents', 'eco-finance'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: true,
  },
  cfo: {
    label: 'المدير المالي',
    allowedViews: ['dash', 'approvals', 'eco-finance', 'eco-ledger', 'payments', 'task-routing', 'documents'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: true,
  },
  accounting: {
    label: 'المحاسبة',
    allowedViews: ['dash', 'eco-finance', 'eco-ledger', 'payments', 'task-routing', 'documents'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  finance: {
    label: 'الإدارة المالية',
    allowedViews: ['dash', 'approvals', 'eco-finance', 'eco-ledger', 'payments', 'task-routing'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: true,
  },
  app_4b_lead: {
    label: 'مدير المبيعات / قائد المشروع',
    allowedViews: ['dash', 'task-routing', 'documents', 'partners', 'ops-workspace'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  app_4b_ops: {
    label: 'مدير فريق / تشغيل',
    allowedViews: ['dash', 'task-routing', 'documents', 'ops-workspace', 'partners'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  app_wikala_lead: {
    label: 'قائد وحدة تجارية',
    allowedViews: ['dash', 'task-routing', 'documents', 'tourism'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  app_daro_lead: {
    label: 'قائد قطاع الخدمات والسياحة',
    allowedViews: ['dash', 'task-routing', 'documents', 'tourism'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  marketing_head: {
    label: 'رئيس التسويق',
    allowedViews: ['dash', 'marketing', 'marketing-budget', 'task-routing', 'documents'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: true,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  marketing_sub: {
    label: 'فريق التسويق',
    allowedViews: ['dash', 'marketing', 'task-routing', 'documents'],
    canAdd: true,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  it: {
    label: 'إدارة التكنولوجيا',
    allowedViews: ['dash', 'task-routing', 'documents', 'hardware_assets', 'domains', 'providers', 'sites', 'rack', 'floorplan', 'settings-sync'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  apps: {
    label: 'متابعة التطبيقات',
    allowedViews: ['dash', 'task-routing', 'apps', 'deliverables', 'app-workspace'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  ops: {
    label: 'إدارة العمليات والمبيعات',
    allowedViews: ['dash', 'task-routing', 'ops-workspace', 'documents', 'partners'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  cs: {
    label: 'خدمة العملاء',
    allowedViews: ['dash', 'task-routing', 'cs-workspace', 'documents'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  hr: {
    label: 'الموارد البشرية',
    allowedViews: ['dash', 'task-routing', 'org-hub', 'team', 'documents'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  legal: {
    label: 'الشؤون القانونية',
    allowedViews: ['dash', 'task-routing', 'legal-workspace', 'documents'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
  external_partner: {
    label: 'شريك خارجي',
    allowedViews: ['dash', 'task-routing', 'documents'],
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
    canAdd: true,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    canApproveFinancials: false,
  },
};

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

  if (set.has('partners')) {
    set.add('partner-inspections');
    set.add('partner-accounts');
  }
  if (set.has('tourism')) {
    set.add('tourism-car-rental');
    set.add('tourism-agencies');
    set.add('tourism-airlines');
    set.add('tourism-hotels');
    set.add('tourism-transport');
    set.add('tourism-concierge');
  }
  if (set.has('settings') && context.canViewAdminDetails) {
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

// Strict in-memory state (NO localStorage/sessionStorage for operational/auth state)
let inMemoryActiveUser: AppUserAccount | null = null;
let inMemoryUsersCache: AppUserAccount[] = [];
let inMemoryAuthToken: string | null = null;

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function getAppUsers(): AppUserAccount[] {
  return [...inMemoryUsersCache];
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
    if (!res.ok) return inMemoryUsersCache;
    const data = (await res.json()) as { users?: AppUserAccount[] };
    if (Array.isArray(data.users)) {
      inMemoryUsersCache = data.users;
    }
    return [...inMemoryUsersCache];
  } catch {
    return [...inMemoryUsersCache];
  }
}

export async function saveAppUser(
  user: Partial<AppUserAccount> & { username: string; password?: string }
): Promise<AppUserAccount[]> {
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
  const data = (await res.json().catch(() => ({}))) as { user?: AppUserAccount; error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'تعذر حفظ المستخدم.');
  }
  await loadAppUsersFromSupabase();
  return [...inMemoryUsersCache];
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
  const data = (await res.json().catch(() => ({}))) as { user?: AppUserAccount; error?: string };
  if (!res.ok || !data.user) {
    throw new Error(data.error || 'تعذر تحديث كلمة المرور.');
  }
  inMemoryActiveUser = data.user;
  inMemoryUsersCache = inMemoryUsersCache.map((u) => (u.id === data.user!.id ? data.user! : u));
  return [data.user];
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
    const bootData = bootRes.ok
      ? ((await bootRes.json()) as { needsInitialSetup?: boolean; companySettings?: Record<string, any> })
      : { needsInitialSetup: false, companySettings: null };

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
    inMemoryActiveUser = null;
    return {
      user: null,
      needsInitialSetup: Boolean(bootData.needsInitialSetup),
      companySettings: bootData.companySettings || null,
    };
  } catch {
    return { user: null, needsInitialSetup: false, companySettings: null };
  }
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
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      user?: AppUserAccount;
      token?: string;
      error?: string;
    };
    if (!res.ok || !data.user) {
      return { ok: false, error: data.error || 'بيانات الدخول غير صحيحة.' };
    }
    inMemoryActiveUser = data.user;
    inMemoryAuthToken = data.token || null;
    return { ok: true, user: data.user };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بخادم المصادقة.' };
  }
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
    if (!res.ok) return { enabled: false, accounts: [] };
    const data = (await res.json()) as { enabled?: boolean; accounts?: QuickLoginAccountItem[] };
    return {
      enabled: Boolean(data.enabled),
      accounts: Array.isArray(data.accounts) ? data.accounts : [],
    };
  } catch {
    return { enabled: false, accounts: [] };
  }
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
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      user?: AppUserAccount;
      token?: string;
      error?: string;
    };
    if (!res.ok || !data.user) {
      return { ok: false, error: data.error || 'تعذر الدخول السريع لهذا الحساب.' };
    }
    inMemoryActiveUser = data.user;
    inMemoryAuthToken = data.token || null;
    return { ok: true, user: data.user };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بخادم المصادقة.' };
  }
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
  if (
    (viewId === 'marketing-budget' || viewId === 'eco-finance' || viewId === 'eco-ledger') &&
    !user.canViewCosts
  ) {
    return false;
  }
  if (
    (viewId === 'permissions' || viewId === 'company-setup') &&
    !(user.canViewAdminDetails || user.roleCategory === 'admin' || user.allowedViews.includes(viewId))
  ) {
    return false;
  }
  const override = user.viewPermissions?.[viewId];
  if (override && override.view === false) return false;
  if (viewId === 'settings' || viewId === 'settings-alerts' || viewId === 'task-routing') {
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
