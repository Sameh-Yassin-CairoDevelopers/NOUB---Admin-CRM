import { getSupabaseClient } from './supabase';
import { getSupabaseAvailableTables } from './dataService';
import type { AppUserAccount, RolePreset, ViewActionAccess, ViewId } from '../types/crm';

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
  { id: 'dash-alerts', label: 'الاستحقاقات والتنبيهات', group: 'الملخص والمتابعة' },
  { id: 'dash-charts', label: 'الرسوم البيانية والتحليلات', group: 'الملخص والمتابعة' },
  { id: 'task-routing', label: 'إسناد المهام والإشعارات (450)', group: 'الملخص والمتابعة' },

  // 2. مقر المعادي والبنية التحتية
  { id: 'floorplan', label: 'مخطط مقر المعادي (2D/3D)', group: 'مقر المعادي والبنية التحتية' },
  { id: 'rack', label: 'الراك التفاعلي 27U والراوتر', group: 'مقر المعادي والبنية التحتية' },
  { id: 'joint-tasks', label: 'المهام المشتركة (105 بنود)', group: 'مقر المعادي والبنية التحتية' },
  { id: 'handover', label: 'حزمة تسليم مفاتيح م/ عماد', group: 'مقر المعادي والبنية التحتية' },

  // 3. منظومة مشاوير والتطبيقات الثلاثة
  { id: 'eco-overview', label: 'نبذة عن المشاريع الثلاثة والأرشيف', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'eco-4b', label: 'تطبيق 4B الموحد (العملاء + الكباتن)', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'eco-wikala-daro', label: 'تطبيقا WeKaLa و DARO', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'eco-infra', label: 'السحابة والشبكات (20 بوابة)', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'eco-verification', label: 'مراجعة التضاربات والتنظيف (أدمن)', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'questions-100', label: 'أسئلة التنظيف والهيكلة (200)', group: 'منظومة مشاوير والتطبيقات الثلاثة' },
  { id: 'app-workspace', label: 'مسار استلام التطبيقات الثلاثة والهيكل', group: 'منظومة مشاوير والتطبيقات الثلاثة' },

  // 4. الدعاية والتسويق
  { id: 'marketing', label: 'فريق الدعاية والمواضيع المعلقة (4)', group: 'الدعاية والتسويق' },
  { id: 'marketing-budget', label: 'ميزانية وتكاليف الدعاية (مدير فقط)', group: 'الدعاية والتسويق' },

  // 5. الاشتراكات والمالية
  { id: 'telecom_lines', label: 'خطوط الاتصالات', group: 'الاشتراكات والمالية' },
  { id: 'domains', label: 'الدومينات والاستضافة', group: 'الاشتراكات والمالية' },
  { id: 'wanted_domains', label: 'دومينات مطلوبة', group: 'الاشتراكات والمالية' },
  { id: 'providers', label: 'مزودو الخدمات والاشتراكات', group: 'الاشتراكات والمالية' },
  { id: 'api_keys', label: 'مفاتيح API', group: 'الاشتراكات والمالية' },
  { id: 'sites', label: 'المواقع والروابط التقنية', group: 'الاشتراكات والمالية' },
  { id: 'payments', label: 'سجل السداد والعقود', group: 'الاشتراكات والمالية' },
  { id: 'eco-finance', label: 'فواتير ETA الضريبية وعقود WE', group: 'الاشتراكات والمالية' },

  // 6. الإدارة والنظام
  { id: 'master-registry', label: 'السجل المرجعي الشامل (450)', group: 'الإدارة والنظام' },
  { id: 'permissions', label: 'إدارة الصلاحيات والأدوار', group: 'الإدارة والنظام' },
  { id: 'settings', label: 'إعدادات النظام والمظهر والتصدير', group: 'الإدارة والنظام' },
];

export const ALL_VIEW_IDS: ViewId[] = ALL_VIEW_DEFS.map((v) => v.id);

export const ROLE_PRESET_TEMPLATES: Record<
  Exclude<RolePreset, 'custom'>,
  {
    label: string;
    allowedViews: ViewId[];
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
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: true,
  },
  marketing_head: {
    label: 'مدير الدعاية (يرى التكاليف)',
    allowedViews: ['marketing', 'marketing-budget', 'eco-overview', 'settings'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: true,
    canViewAdminDetails: false,
  },
  marketing_sub: {
    label: 'نائب / مساعد الدعاية (بدون تكاليف)',
    allowedViews: ['marketing', 'eco-overview', 'settings'],
    canAdd: false,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  it: {
    label: 'فريق IT والشبكات والراك',
    allowedViews: [
      'floorplan',
      'rack',
      'handover',
      'joint-tasks',
      'eco-infra',
      'telecom_lines',
      'domains',
      'sites',
      'providers',
      'settings',
    ],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  apps: {
    label: 'التطبيقات والجودة QA',
    allowedViews: ['app-workspace', 'eco-overview', 'eco-4b', 'eco-wikala-daro', 'settings'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  ops: {
    label: 'التشغيل والمتابعة (اطلاع)',
    allowedViews: ['dash', 'dash-alerts', 'app-workspace', 'eco-overview', 'eco-4b', 'settings'],
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  finance: {
    label: 'الإدارة المالية',
    allowedViews: ['dash', 'dash-alerts', 'dash-charts', 'payments', 'eco-finance', 'domains', 'providers', 'telecom_lines', 'settings'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
  },
};

export const DEFAULT_APP_USERS: AppUserAccount[] = [
  {
    id: 'acc-admin',
    username: 'admin',
    password: '12345678',
    displayLabel: 'م/ سامح — الإدارة الكاملة (CTO)',
    adminNote: 'الحساب القيادي الأول لمدير الفرع وCTO — يرى كافة الشاشات والتكاليف والصلاحيات',
    rolePreset: 'admin',
    active: true,
    allowedViews: ALL_VIEW_IDS,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: true,
  },
  {
    id: 'acc-user1',
    username: 'user1',
    password: '111111',
    displayLabel: 'أ/ محمد محسن — مدير الدعاية',
    adminNote: 'مدير فريق الدعاية — يرى المواضيع وعقد الـ 45 ألف وتكاليف الدعاية',
    rolePreset: 'marketing_head',
    active: true,
    allowedViews: ['marketing', 'marketing-budget', 'eco-overview', 'settings'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: true,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user2',
    username: 'user2',
    password: '222222',
    displayLabel: 'أ/ محمد شاكر — نائب مدير الدعاية',
    adminNote: 'نائب مدير الدعاية — يتابع المواضيع وخطة الـ 12 شهراً فقط بدون رؤية التكاليف والعقود',
    rolePreset: 'marketing_sub',
    active: true,
    allowedViews: ['marketing', 'eco-overview', 'settings'],
    canAdd: false,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user3',
    username: 'user3',
    password: '333333',
    displayLabel: 'مساعد تسويق 1',
    adminNote: 'فريق الدعاية — مساعد أول (بدون رؤية التكاليف أو الميزانية)',
    rolePreset: 'marketing_sub',
    active: true,
    allowedViews: ['marketing', 'settings'],
    canAdd: false,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user4',
    username: 'user4',
    password: '444444',
    displayLabel: 'مساعد تسويق 2',
    adminNote: 'فريق الدعاية — مساعد ثانٍ (بدون رؤية التكاليف أو الميزانية)',
    rolePreset: 'marketing_sub',
    active: true,
    allowedViews: ['marketing', 'settings'],
    canAdd: false,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user5',
    username: 'user5',
    password: '555555',
    displayLabel: 'المنتج والاختبارات QA',
    adminNote: 'متابعة استلام التطبيقات الثلاثة ومسار الجودة والتحقق',
    rolePreset: 'apps',
    active: true,
    allowedViews: ['app-workspace', 'eco-overview', 'eco-4b', 'eco-wikala-daro', 'settings'],
    canAdd: true,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user6',
    username: 'user6',
    password: '666666',
    displayLabel: 'م/ عماد — البنية التحتية والـ IT',
    adminNote: 'مستلم مفاتيح الوصول للراك ومخطط المقر وخطوط WE تحت إشراف م/ سامح (بدون مالية/تكاليف الدعاية)',
    rolePreset: 'it',
    active: true,
    allowedViews: [
      'floorplan',
      'rack',
      'handover',
      'joint-tasks',
      'eco-infra',
      'telecom_lines',
      'domains',
      'sites',
      'providers',
      'settings',
    ],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user7',
    username: 'user7',
    password: '777777',
    displayLabel: 'م/ أحمد عبيد — الدعم والـ IT',
    adminNote: 'المخطط والراك والتسليم والمواقع تحت إشراف م/ سامح وم/ عماد — اطلاع وتعديل فني فقط',
    rolePreset: 'it',
    active: true,
    allowedViews: ['floorplan', 'rack', 'handover', 'joint-tasks', 'sites', 'api_keys', 'settings'],
    canAdd: false,
    canEdit: true,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user8',
    username: 'user8',
    password: '888888',
    displayLabel: 'التشغيل والمتابعة (أ/ موفق و أ/ عمرو)',
    adminNote: 'اطلاع على الملخص التنفيذي وتطبيق 4B بدون تعديل البنية التحتية أو التكاليف',
    rolePreset: 'ops',
    active: true,
    allowedViews: ['dash', 'dash-alerts', 'app-workspace', 'eco-overview', 'eco-4b', 'settings'],
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user9',
    username: 'user9',
    password: '999999',
    displayLabel: 'الإدارة المالية (أ/ هاني CFO)',
    adminNote: 'سجل السداد وفواتير ETA وعقود WE والدومينات والاتصالات والتكاليف الكاملة',
    rolePreset: 'finance',
    active: true,
    allowedViews: ['dash', 'dash-alerts', 'dash-charts', 'payments', 'eco-finance', 'domains', 'providers', 'telecom_lines', 'settings'],
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: false,
  },
  {
    id: 'acc-user10',
    username: 'user10',
    password: '101010',
    displayLabel: 'حساب مخصص 10',
    adminNote: 'حساب احتياطي قابل للتخصيص بالشاشة ونوع الإذن (رؤية / إضافة / تعديل)',
    rolePreset: 'custom',
    active: true,
    allowedViews: ['dash', 'eco-overview', 'settings'],
    canAdd: false,
    canEdit: false,
    canExport: false,
    canViewCosts: false,
    canViewAdminDetails: false,
    viewPermissions: {
      dash: { view: true, add: false, edit: false },
      'eco-overview': { view: true, add: false, edit: false },
    },
  },
];

const USERS_CACHE_KEY = 'noub_crm_app_users_v2';
const ACTIVE_USER_ID_KEY = 'noub_crm_active_user_id_v1';
const LEGACY_UNLOCK_KEY = 'noub_crm_passcode_unlocked_v1';

function migrateLegacyViewIds(rawViews: string[]): ViewId[] {
  const out = new Set<ViewId>();
  rawViews.forEach((v) => {
    if (v === 'ecosystem') {
      out.add('eco-overview');
      out.add('eco-4b');
      out.add('eco-wikala-daro');
      out.add('eco-infra');
      out.add('eco-verification');
    } else if (ALL_VIEW_IDS.includes(v as ViewId)) {
      out.add(v as ViewId);
    }
  });
  return Array.from(out);
}

function normalizeUserRecord(raw: Partial<AppUserAccount>, fallback?: AppUserAccount): AppUserAccount {
  const base = fallback || DEFAULT_APP_USERS[DEFAULT_APP_USERS.length - 1];
  const views = Array.isArray(raw.allowedViews)
    ? migrateLegacyViewIds(raw.allowedViews as string[])
    : base.allowedViews;

  const rawPreset = String(raw.rolePreset || base.rolePreset);
  const normalizedPreset: RolePreset =
    rawPreset === 'marketing' ? base.rolePreset : (rawPreset as RolePreset);

  return {
    id: raw.id || base.id,
    username: String(raw.username || base.username).trim(),
    password: String(raw.password || base.password).trim(),
    displayLabel: String(raw.displayLabel || base.displayLabel).trim(),
    adminNote: String(raw.adminNote ?? base.adminNote ?? '').trim(),
    rolePreset: normalizedPreset,
    active: raw.active !== undefined ? Boolean(raw.active) : base.active,
    allowedViews: views.length > 0 ? views : base.allowedViews,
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
    viewPermissions: raw.viewPermissions || base.viewPermissions,
    updated_at: raw.updated_at,
  };
}

export function getAppUsers(): AppUserAccount[] {
  if (typeof window === 'undefined') return DEFAULT_APP_USERS;
  try {
    const raw = window.localStorage.getItem(USERS_CACHE_KEY);
    if (!raw) {
      window.localStorage.setItem(USERS_CACHE_KEY, JSON.stringify(DEFAULT_APP_USERS));
      return DEFAULT_APP_USERS;
    }
    const parsed = JSON.parse(raw) as Partial<AppUserAccount>[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      window.localStorage.setItem(USERS_CACHE_KEY, JSON.stringify(DEFAULT_APP_USERS));
      return DEFAULT_APP_USERS;
    }
    const byId = new Map(parsed.map((u) => [u.id, u]));
    const defaultsMerged = DEFAULT_APP_USERS.map((def) => {
      const existing = byId.get(def.id);
      return existing ? normalizeUserRecord(existing, def) : def;
    });
    const customExtras = parsed
      .filter((u) => u.id && !DEFAULT_APP_USERS.some((d) => d.id === u.id))
      .map((u) => normalizeUserRecord(u));
    return [...defaultsMerged, ...customExtras];
  } catch {
    return DEFAULT_APP_USERS;
  }
}

export function saveAppUsersLocal(users: AppUserAccount[]): AppUserAccount[] {
  const normalized = users.map((u) =>
    normalizeUserRecord(u, DEFAULT_APP_USERS.find((d) => d.id === u.id))
  );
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
      const mapped = data.map((row: any) =>
        normalizeUserRecord(
          {
            id: row.id,
            username: row.username,
            password: row.password_key,
            displayLabel: row.display_label,
            adminNote: row.admin_note,
            rolePreset: row.role_preset,
            active: row.active,
            allowedViews: Array.isArray(row.allowed_views) ? row.allowed_views : [],
            canAdd: row.can_add,
            canEdit: row.can_edit,
            canExport: row.can_export,
            canViewCosts: row.can_view_costs,
            canViewAdminDetails: row.can_view_admin_details,
            viewPermissions: row.view_permissions || undefined,
            updated_at: row.updated_at,
          },
          DEFAULT_APP_USERS.find((d) => d.id === row.id)
        )
      );
      return saveAppUsersLocal(mapped);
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
      await sb.from('app_users').upsert(
        {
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
          view_permissions: user.viewPermissions || {},
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
    }
  } catch {
    // Saved locally even if SQL columns aren't migrated yet
  }
  return saved;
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
  const uname = usernameInput.trim().toLowerCase();
  const pwd = passwordInput.trim();
  if (!pwd) {
    return { ok: false, error: 'أدخل كلمة المرور أو مفتاح الدخول.' };
  }

  const users = getAppUsers();
  let matched: AppUserAccount | undefined;

  if (uname) {
    matched = users.find(
      (u) => u.username.toLowerCase() === uname && u.password === pwd
    );
  } else {
    const keyMatches = users.filter((u) => u.password === pwd);
    if (keyMatches.length === 1) {
      matched = keyMatches[0];
    } else if (keyMatches.length > 1) {
      return { ok: false, error: 'أدخل اسم المستخدم مع كلمة المرور لوجود أكثر من حساب بنفس الرمز.' };
    }
  }

  if (!matched) {
    return { ok: false, error: 'بيانات الدخول غير صحيحة. تأكد من اسم المستخدم وكلمة المرور.' };
  }
  if (!matched.active) {
    return { ok: false, error: 'تم إيقاف هذا الحساب مؤقتاً من الإدارة.' };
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
  if (user.allowedViews.includes('dash')) return 'dash';
  if (user.allowedViews.includes('marketing')) return 'marketing';
  if (user.allowedViews.includes('floorplan')) return 'floorplan';
  if (user.allowedViews.includes('rack')) return 'rack';
  return user.allowedViews[0] || 'dash';
}

export function canUserAccessView(user: AppUserAccount | null, viewId: ViewId): boolean {
  if (!user || !user.active) return false;
  if (user.id === 'acc-admin') return true;
  if ((viewId === 'eco-verification' || viewId === 'questions-100') && !user.canViewAdminDetails) {
    return false;
  }
  if (viewId === 'marketing-budget' && !user.canViewCosts) return false;
  if (viewId === 'eco-finance' && !user.canViewCosts) return false;
  if (viewId === 'settings') return true; // Settings always allows changing theme/password view
  const override = user.viewPermissions?.[viewId];
  if (override && override.view === false) return false;
  return user.allowedViews.includes(viewId);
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
