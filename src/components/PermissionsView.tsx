import React, { useEffect, useMemo, useState } from 'react';
import {
  UserCog,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  RotateCcw,
  Save,
  UserPlus,
} from 'lucide-react';
import {
  ALL_VIEW_DEFS,
  ALL_VIEW_IDS,
  DEFAULT_APP_USERS,
  getAppUsers,
  loadAppUsersFromSupabase,
  resetUserPasswordToDefault,
  saveAppUser,
  toggleUserActiveStatus,
  type ViewPermissionDef,
} from '../lib/authPermissions';
import type {
  AppUserAccount,
  ViewActionAccess,
  ViewId,
} from '../types/crm';

interface PermissionsViewProps {
  currentUserId: string;
  onUsersChanged: (users: AppUserAccount[]) => void;
}

const DEPARTMENT_OPTIONS = [
  'إدارة التكنولوجيا',
  'الإدارة التنفيذية',
  'الإدارة المالية',
  'إدارة العمليات',
  'خدمة العملاء',
  'الشؤون القانونية',
  'التسويق والدعاية',
  'شركاء 4B الميدانيون',
  'جهات خارجية متعاقدة',
];

const GROUP_ORDER: ViewPermissionDef['group'][] = [
  'الملخص والمتابعة',
  'إدارات العمل والتوثيق',
  'مقر المعادي والبنية التحتية',
  'منظومة مشاوير والتطبيقات الثلاثة',
  'شبكة الشركاء والسياحة',
  'الدعاية والتسويق',
  'الاشتراكات والمالية',
  'الإدارة والنظام',
];

export const PermissionsView: React.FC<PermissionsViewProps> = ({
  currentUserId,
  onUsersChanged,
}) => {
  const [users, setUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [selectedId, setSelectedId] = useState<string>('acc-user1');
  const [draft, setDraft] = useState<AppUserAccount | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [accountFilter, setAccountFilter] = useState<'all' | 'internal' | 'field_partner' | 'external_partner'>('all');

  useEffect(() => {
    let mounted = true;
    loadAppUsersFromSupabase().then((loaded) => {
      if (mounted) {
        setUsers(loaded);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (accountFilter === 'field_partner' && u.rolePreset !== 'field_partner') return false;
      if (accountFilter === 'external_partner' && (u.accountType !== 'external_partner' || u.rolePreset === 'field_partner')) {
        return false;
      }
      if (accountFilter === 'internal' && (u.accountType === 'external_partner' || u.rolePreset === 'field_partner')) {
        return false;
      }
      if (!q) return true;
      return (
        u.displayLabel.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q) ||
        (u.linkedPartnerCode || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, accountFilter]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedId) || users[0] || null,
    [users, selectedId]
  );

  useEffect(() => {
    if (selectedUser) {
      setDraft({
        ...selectedUser,
        allowedViews: [...selectedUser.allowedViews],
        viewPermissions: { ...(selectedUser.viewPermissions || {}) },
        exportableViews: [...(selectedUser.exportableViews || [])],
      });
      setSavedMsg(null);
    }
  }, [selectedUser]);

  const isPrimaryAdmin = draft?.id === 'acc-admin';

  const handleCreateNewUser = () => {
    const nextIdx = users.length + 1;
    const newAccount: AppUserAccount = {
      id: `acc-custom-${Date.now()}`,
      username: `user${nextIdx}`,
      password: '12345678',
      mustChangePassword: true,
      displayLabel: `موظف جديد ${nextIdx}`,
      adminNote: '',
      jobTitle: '',
      department: 'إدارة العمليات',
      accountType: 'internal',
      zohoEmail: '',
      phone: '',
      voipExt: '',
      assignedDevice: '',
      rolePreset: 'custom',
      active: true,
      allowedViews: ['dash', 'dash-alerts', 'task-routing', 'settings'],
      exportableViews: [],
      canAdd: false,
      canEdit: false,
      canExport: false,
      canViewCosts: false,
      canViewAdminDetails: false,
      canApproveFinancials: false,
      granularActions: ['view'],
      permissionOverrides: [],
      viewPermissions: {},
    };
    setDraft(newAccount);
    setSavedMsg('أدخل اسم الموظف والإدارة ثم اضغط حفظ لتثبيت الحساب.');
  };

  const isFieldPartner = draft?.rolePreset === 'field_partner';

  const handleToggleView = (viewId: ViewId) => {
    if (!draft || isFieldPartner) return;
    if (isPrimaryAdmin && (viewId === 'permissions' || viewId === 'settings')) return;
    const exists = draft.allowedViews.includes(viewId);
    const nextViews = exists
      ? draft.allowedViews.filter((v) => v !== viewId)
      : [...draft.allowedViews, viewId];
    setDraft({
      ...draft,
      allowedViews: nextViews,
      exportableViews: (draft.exportableViews || []).filter((v) => nextViews.includes(v)),
    });
  };

  const handleToggleExportView = (viewId: ViewId) => {
    if (!draft || isPrimaryAdmin) return;
    const current = draft.exportableViews || [];
    const exists = current.includes(viewId);
    const nextExport = exists ? current.filter((v) => v !== viewId) : [...current, viewId];
    setDraft({
      ...draft,
      canExport: nextExport.length > 0 ? true : draft.canExport,
      exportableViews: nextExport,
    });
  };

  const handleViewLevelChange = (viewId: ViewId, mode: 'read' | 'add' | 'full') => {
    if (!draft || isPrimaryAdmin) return;
    const nextPerms: Partial<Record<ViewId, ViewActionAccess>> = {
      ...(draft.viewPermissions || {}),
    };
    if (mode === 'read') {
      nextPerms[viewId] = { view: true, add: false, edit: false };
    } else if (mode === 'add') {
      nextPerms[viewId] = { view: true, add: true, edit: false };
    } else {
      nextPerms[viewId] = { view: true, add: true, edit: true };
    }
    const nextAllowed = draft.allowedViews.includes(viewId)
      ? draft.allowedViews
      : [...draft.allowedViews, viewId];
    setDraft({
      ...draft,
      allowedViews: nextAllowed,
      viewPermissions: nextPerms,
    });
  };

  const handleToggleGroup = (group: ViewPermissionDef['group'], selectAll: boolean) => {
    if (!draft || isFieldPartner) return;
    const groupIds = ALL_VIEW_DEFS.filter((v) => v.group === group).map((v) => v.id);
    const currentSet = new Set(draft.allowedViews);
    groupIds.forEach((id) => {
      if (isPrimaryAdmin && (id === 'permissions' || id === 'settings')) {
        currentSet.add(id);
      } else if (selectAll) {
        currentSet.add(id);
      } else {
        currentSet.delete(id);
      }
    });
    setDraft({
      ...draft,
      allowedViews: Array.from(currentSet),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.password.trim() || !draft.username.trim()) {
      setSavedMsg('لا يمكن حفظ اسم مستخدم أو كلمة مرور فارغة.');
      return;
    }
    setSaving(true);
    const isPartnerPreset = draft.rolePreset === 'field_partner';
    const sanitized: AppUserAccount = {
      ...draft,
      username: draft.username.trim(),
      password: draft.password.trim(),
      displayLabel: draft.displayLabel.trim() || draft.username.trim(),
      department: isPartnerPreset
        ? 'شركاء 4B الميدانيون'
        : (draft.department || '').trim() || 'إدارة العمليات',
      accountType: isPartnerPreset ? 'external_partner' : draft.accountType || 'internal',
      jobTitle: '',
      adminNote: '',
      zohoEmail: '',
      phone: '',
      voipExt: '',
      assignedDevice: '',
      allowedViews:
        draft.id === 'acc-admin'
          ? ALL_VIEW_IDS
          : isPartnerPreset
            ? ['partner-portal']
            : draft.allowedViews.length > 0
              ? draft.allowedViews
              : ['dash'],
      exportableViews: isPartnerPreset ? [] : draft.exportableViews || [],
      active: draft.id === 'acc-admin' ? true : draft.active,
      canAdd: draft.id === 'acc-admin' ? true : draft.canAdd,
      canEdit: draft.id === 'acc-admin' ? true : draft.canEdit,
      canExport: isPartnerPreset ? false : draft.canExport,
      canViewCosts: draft.id === 'acc-admin' ? true : isPartnerPreset ? false : draft.canViewCosts,
      canViewAdminDetails:
        draft.id === 'acc-admin' ? true : isPartnerPreset ? false : draft.canViewAdminDetails,
      canApproveFinancials:
        draft.id === 'acc-admin' || isPartnerPreset ? false : Boolean(draft.canApproveFinancials),
    };
    const updated = await saveAppUser(sanitized);
    setUsers(updated);
    setSelectedId(sanitized.id);
    onUsersChanged(updated);
    setSaving(false);
    setSavedMsg(`تم حفظ بيانات (${sanitized.displayLabel}) ومزامنتها.`);
    setTimeout(() => setSavedMsg(null), 3500);
  };

  const handleResetUser = async () => {
    if (!draft) return;
    const canonical = DEFAULT_APP_USERS.find((d) => d.id === draft.id);
    if (!canonical) return;
    setSaving(true);
    const updated = await saveAppUser({
      ...canonical,
      allowedViews: [...canonical.allowedViews],
      viewPermissions: { ...(canonical.viewPermissions || {}) },
      exportableViews: [...(canonical.exportableViews || [])],
    });
    setUsers(updated);
    onUsersChanged(updated);
    setSaving(false);
    setSavedMsg(`تمت استعادة الإعدادات الافتراضية لـ (${canonical.displayLabel}).`);
    setTimeout(() => setSavedMsg(null), 3500);
  };

  const handleResetPassword12345678 = async () => {
    if (!draft) return;
    setSaving(true);
    const updated = await resetUserPasswordToDefault(draft.id);
    setUsers(updated);
    onUsersChanged(updated);
    setSaving(false);
    setSavedMsg(`تمت إعادة ضبط كلمة مرور (${draft.displayLabel}) إلى 12345678.`);
    setTimeout(() => setSavedMsg(null), 3500);
  };

  const handleToggleActive = async () => {
    if (!draft || isPrimaryAdmin) return;
    setSaving(true);
    const nextActive = !draft.active;
    const updated = await toggleUserActiveStatus(draft.id, nextActive);
    setUsers(updated);
    onUsersChanged(updated);
    setSaving(false);
    setSavedMsg(
      nextActive ? `تم تفعيل حساب (${draft.displayLabel}).` : `تم تعطيل حساب (${draft.displayLabel}).`
    );
    setTimeout(() => setSavedMsg(null), 3500);
  };

  return (
    <div className="space-y-5">
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <UserCog className="w-5 h-5 text-[var(--app-accent)] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-[var(--app-text)]">
              إدارة الموظفين والحسابات
            </h2>
            <p className="text-xs text-[var(--app-muted)] mt-0.5">
              تعريف اسم الموظف والإدارة التابع لها، بيانات الدخول، والشاشات المسموح بالوصول إليها.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono tabular-nums text-[var(--app-muted)] bg-[var(--app-surface-2)] px-3 py-1.5 rounded-lg border border-[var(--app-border)]">
            الحسابات: {users.length}
          </span>
          <button
            type="button"
            onClick={handleCreateNewUser}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>إضافة موظف</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Employees List */}
        <div className="lg:col-span-4 card-2027 p-3 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <p className="text-xs font-bold text-[var(--app-muted)]">قائمة الموظفين والحسابات</p>
            <span className="text-[11px] font-mono tabular-nums text-[var(--app-muted)]">
              {filteredUsers.length} / {users.length}
            </span>
          </div>
          <input
            type="text"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="بحث بالاسم، اسم الدخول، أو كود الشريك..."
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
          />
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'internal', label: 'موظفو الشركة' },
                { id: 'field_partner', label: 'شركاء 4B' },
                { id: 'external_partner', label: 'جهات متعاقدة' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setAccountFilter(f.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer border transition-colors ${
                  accountFilter === f.id
                    ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                    : 'bg-[var(--app-surface-2)] text-[var(--app-muted)] border-[var(--app-border)] hover:text-[var(--app-text)]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="space-y-1 max-h-[540px] overflow-y-auto">
            {filteredUsers.length === 0 ? (
              <p className="text-center py-6 text-xs text-[var(--app-muted)]">لا توجد حسابات مطابقة.</p>
            ) : (
              filteredUsers.map((u) => {
                const isSelected = u.id === selectedUser?.id && draft?.id === u.id;
                const isSelf = u.id === currentUserId;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setSelectedId(u.id)}
                    className={`w-full text-right p-3 rounded-lg border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[var(--app-accent)] bg-[var(--app-surface-2)]'
                        : 'border-transparent hover:bg-[var(--app-surface-2)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--app-text)] truncate">
                        {u.displayLabel}
                      </span>
                      <span
                        className={`text-[10px] font-bold shrink-0 ${
                          u.active
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {u.active ? 'نشط' : 'متوقف'}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--app-muted)]">
                      <span className="truncate">
                        {u.rolePreset === 'field_partner'
                          ? `شريك خارجي (شاشة واحدة) · ${u.linkedPartnerCode || '4B'}`
                          : u.accountType === 'external_partner'
                            ? `جهة متعاقدة · ${u.department || 'خارجي'}`
                            : u.department || 'الإدارة العامة'}
                      </span>
                      {isSelf && <span className="shrink-0 text-[var(--app-accent)] font-semibold">الحالي</span>}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Employee Account Editor */}
        {draft && (
          <form onSubmit={handleSave} className="lg:col-span-8 card-2027 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--app-border)]">
              <div>
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  {draft.displayLabel}
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  {draft.department || 'الإدارة العامة'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!isPrimaryAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={handleToggleActive}
                      disabled={saving}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                        draft.active
                          ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                          : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      <span>{draft.active ? 'تعطيل الحساب' : 'تفعيل الحساب'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleResetPassword12345678}
                      disabled={saving}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>تصفير لـ 12345678</span>
                    </button>
                  </>
                )}
                {DEFAULT_APP_USERS.some((d) => d.id === draft.id) && (
                  <button
                    type="button"
                    onClick={handleResetUser}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-text)] hover:opacity-85 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>استعادة الافتراضي</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-[var(--app-accent)] text-white hover:opacity-90 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
                </button>
              </div>
            </div>

            {savedMsg && (
              <div
                role="status"
                className="flex items-center gap-2 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{savedMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="perm-display-label" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  الاسم
                </label>
                <input
                  id="perm-display-label"
                  type="text"
                  required
                  value={draft.displayLabel}
                  onChange={(e) => setDraft({ ...draft, displayLabel: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>

              <div>
                <label htmlFor="perm-department" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  الإدارة
                </label>
                <select
                  id="perm-department"
                  value={draft.department || 'إدارة العمليات'}
                  onChange={(e) => setDraft({ ...draft, department: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                >
                  {!DEPARTMENT_OPTIONS.includes(draft.department || '') && draft.department && (
                    <option value={draft.department}>{draft.department}</option>
                  )}
                  {DEPARTMENT_OPTIONS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="perm-username" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  اسم الدخول
                </label>
                <input
                  id="perm-username"
                  type="text"
                  dir="ltr"
                  required
                  disabled={isPrimaryAdmin}
                  value={draft.username}
                  onChange={(e) => setDraft({ ...draft, username: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-left"
                />
              </div>

              <div>
                <label htmlFor="perm-password" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  كلمة المرور
                </label>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="perm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    dir="ltr"
                    value={draft.password}
                    onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                    className="w-full pr-8 pl-9 py-2 text-xs font-mono rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-left"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="perm-account-type" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                    نوع الحساب
                  </label>
                  <select
                    id="perm-account-type"
                    disabled={isPrimaryAdmin}
                    value={draft.rolePreset === 'field_partner' ? 'field_partner' : draft.accountType || 'internal'}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'field_partner') {
                        setDraft({
                          ...draft,
                          accountType: 'external_partner',
                          rolePreset: 'field_partner',
                          department: 'شركاء 4B الميدانيون',
                          allowedViews: ['partner-portal'],
                          exportableViews: [],
                          canAdd: true,
                          canEdit: true,
                          canExport: false,
                          canViewCosts: false,
                          canViewAdminDetails: false,
                          canApproveFinancials: false,
                        });
                      } else {
                        setDraft({
                          ...draft,
                          accountType: val as 'internal' | 'external_partner',
                          rolePreset: draft.rolePreset === 'field_partner' ? 'custom' : draft.rolePreset,
                        });
                      }
                    }}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                  >
                    <option value="internal">حساب داخلي</option>
                    <option value="external_partner">جهة خارجية متعاقدة</option>
                    <option value="field_partner">شريك ميداني 4B (بوابة فحص المركبات فقط)</option>
                  </select>
                </div>

                {draft.rolePreset === 'field_partner' && (
                  <div>
                    <label htmlFor="perm-partner-code" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                      كود الشريك المربوط (Partner Code)
                    </label>
                    <input
                      id="perm-partner-code"
                      type="text"
                      dir="ltr"
                      value={draft.linkedPartnerCode || ''}
                      onChange={(e) => setDraft({ ...draft, linkedPartnerCode: e.target.value })}
                      placeholder="4BP-AUT-001"
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-left"
                    />
                  </div>
                )}
              </div>

              {draft.rolePreset === 'field_partner' && (
                <div className="sm:col-span-2 p-3 rounded-lg bg-sky-500/10 border border-sky-500/30 text-xs text-sky-900 dark:text-sky-200 font-semibold">
                  ملاحظة: هذا حساب شريك ميداني خارجي (ليس موظفاً داخلياً) — يقتصر دخوله تلقائياً على شاشة بوابة فحص المركبات 4B فقط دون أي وصول لبيانات النظام الداخلية.
                </div>
              )}
            </div>

            {/* Basic Capability Flags */}
            <div className="space-y-3 pt-2 border-t border-[var(--app-border)]">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <label className="flex items-center gap-2 text-xs font-medium text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isPrimaryAdmin}
                    checked={draft.active}
                    onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>الحساب نشط</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isPrimaryAdmin}
                    checked={draft.canAdd}
                    onChange={(e) => setDraft({ ...draft, canAdd: e.target.checked })}
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>سماح بالإضافة</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isPrimaryAdmin}
                    checked={draft.canEdit}
                    onChange={(e) => setDraft({ ...draft, canEdit: e.target.checked })}
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>سماح بالتعديل</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isPrimaryAdmin}
                    checked={draft.canViewCosts}
                    onChange={(e) => setDraft({ ...draft, canViewCosts: e.target.checked })}
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>رؤية التكاليف</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isPrimaryAdmin}
                    checked={draft.canExport}
                    onChange={(e) => setDraft({ ...draft, canExport: e.target.checked })}
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>تصدير Excel/SQL</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isPrimaryAdmin}
                    checked={Boolean(draft.canApproveFinancials)}
                    onChange={(e) =>
                      setDraft({ ...draft, canApproveFinancials: e.target.checked })
                    }
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>اعتماد مالي</span>
                </label>
              </div>
            </div>

            {/* Allowed Screens */}
            <div className="space-y-4 pt-2 border-t border-[var(--app-border)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--app-text)]">
                  الشاشات المسموح بالوصول إليها
                </p>
                <span className="text-[11px] font-mono tabular-nums text-[var(--app-muted)]">
                  {draft.allowedViews.length} / {ALL_VIEW_IDS.length}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {GROUP_ORDER.map((group) => {
                  const items = ALL_VIEW_DEFS.filter((v) => v.group === group);
                  return (
                    <div
                      key={group}
                      className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--app-border)]">
                        <span className="text-xs font-bold text-[var(--app-text)]">{group}</span>
                        {!isPrimaryAdmin && !isFieldPartner && (
                          <div className="flex items-center gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => handleToggleGroup(group, true)}
                              className="text-[var(--app-accent)] hover:underline cursor-pointer"
                            >
                              تحديد الكل
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleGroup(group, false)}
                              className="text-[var(--app-muted)] hover:underline cursor-pointer"
                            >
                              إلغاء
                            </button>
                          </div>
                        )}
                      </div>
                      <div className="space-y-2">
                        {items.map((viewDef) => {
                          const checked = isPrimaryAdmin
                            ? true
                            : isFieldPartner
                              ? viewDef.id === 'partner-portal'
                              : draft.allowedViews.includes(viewDef.id);
                          const locked =
                            (isPrimaryAdmin && (viewDef.id === 'permissions' || viewDef.id === 'settings')) ||
                            isFieldPartner;
                          const override = draft.viewPermissions?.[viewDef.id];
                          const effectiveMode: 'read' | 'add' | 'full' = override
                            ? override.edit
                              ? 'full'
                              : override.add
                                ? 'add'
                                : 'read'
                            : draft.canEdit
                              ? 'full'
                              : draft.canAdd
                                ? 'add'
                                : 'read';

                          return (
                            <div
                              key={viewDef.id}
                              className="flex items-center justify-between gap-2 text-xs text-[var(--app-text)]"
                            >
                              <label className={`flex items-center gap-2 min-w-0 ${locked ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'}`}>
                                <input
                                  type="checkbox"
                                  disabled={isPrimaryAdmin || locked}
                                  checked={checked}
                                  onChange={() => handleToggleView(viewDef.id)}
                                  className="rounded border-[var(--app-border)] shrink-0"
                                />
                                <span className="truncate">{viewDef.label}</span>
                              </label>
                              {checked && !isPrimaryAdmin && !isFieldPartner && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <label
                                    title="السماح بتصدير تقارير هذه الشاشة فقط"
                                    className="inline-flex items-center gap-1 text-[10px] text-[var(--app-muted)] cursor-pointer select-none"
                                  >
                                    <input
                                      type="checkbox"
                                      checked={(draft.exportableViews || []).includes(viewDef.id)}
                                      onChange={() => handleToggleExportView(viewDef.id)}
                                      className="rounded border-[var(--app-border)]"
                                    />
                                    <span>تصدير</span>
                                  </label>
                                  <select
                                    value={effectiveMode}
                                    onChange={(e) =>
                                      handleViewLevelChange(
                                        viewDef.id,
                                        e.target.value as 'read' | 'add' | 'full'
                                      )
                                    }
                                    className="px-1.5 py-0.5 rounded border border-[var(--app-border)] text-[10px] shrink-0"
                                  >
                                    <option value="read">رؤية فقط</option>
                                    <option value="add">رؤية + إضافة</option>
                                    <option value="full">تحكم كامل</option>
                                  </select>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
