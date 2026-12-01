import React, { useEffect, useMemo, useState } from 'react';
import {
  UserCog,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  RotateCcw,
  Save,
  ShieldAlert,
  Lock,
  UserPlus,
  Clock,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ALL_PERMISSION_ACTIONS,
  ALL_VIEW_DEFS,
  ALL_VIEW_IDS,
  DEFAULT_APP_USERS,
  ROLE_PRESET_TEMPLATES,
  getAppUsers,
  loadAppUsersFromSupabase,
  resetUserPasswordToDefault,
  saveAppUser,
  toggleUserActiveStatus,
  type ViewPermissionDef,
} from '../lib/authPermissions';
import type {
  AppUserAccount,
  PermissionAction,
  PermissionOverrideRule,
  RolePreset,
  ViewActionAccess,
  ViewId,
} from '../types/crm';

interface PermissionsViewProps {
  currentUserId: string;
  onUsersChanged: (users: AppUserAccount[]) => void;
}

const GROUP_ORDER: ViewPermissionDef['group'][] = [
  'الملخص والمتابعة',
  'إدارات العمل والتوثيق',
  'مقر المعادي والبنية التحتية',
  'منظومة مشاوير والتطبيقات الثلاثة',
  'الدعاية والتسويق',
  'الاشتراكات والمالية',
  'الإدارة والنظام',
];

const OVERRIDE_MODULES: Array<{ id: string; label: string }> = [
  { id: '*', label: 'جميع الوحدات (*)' },
  { id: 'approvals_financial', label: 'الاعتماد المالي المباشر' },
  { id: 'approvals', label: 'دورة الطلبات والموافقات' },
  { id: 'documents', label: 'مركز الوثائق والأرشيف (DMS)' },
  { id: 'legal-workspace', label: 'الشؤون القانونية والتراخيص' },
  { id: 'ops-workspace', label: 'إدارة العمليات' },
  { id: 'cs-workspace', label: 'خدمة العملاء' },
  { id: 'eco-finance', label: 'الفواتير والدفتر العام' },
  { id: 'marketing-budget', label: 'ميزانية الدعاية' },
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

  // Temporary / override rule form
  const [ovModule, setOvModule] = useState<string>('documents');
  const [ovAction, setOvAction] = useState<PermissionAction>('export');
  const [ovGranted, setOvGranted] = useState<boolean>(true);
  const [ovExpires, setOvExpires] = useState<string>('');
  const [ovReason, setOvReason] = useState<string>('');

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
        granularActions: [...(selectedUser.granularActions || [])],
        permissionOverrides: [...(selectedUser.permissionOverrides || [])],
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
      adminNote: 'حساب مضاف حديثاً من شاشة الصلاحيات (كلمة المرور الابتدائية 12345678)',
      jobTitle: '',
      department: '',
      accountType: 'internal',
      zohoEmail: `user${nextIdx}@mashweer.com.eg`,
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
    setSavedMsg('تعديل بيانات الحساب الجديد ثم اضغط حفظ لتثبيته.');
  };

  const handleApplyPreset = (preset: Exclude<RolePreset, 'custom'>) => {
    if (!draft) return;
    if (isPrimaryAdmin && preset !== 'admin') return;
    const tpl = ROLE_PRESET_TEMPLATES[preset];
    setDraft({
      ...draft,
      rolePreset: preset,
      accountType: preset === 'external_partner' ? 'external_partner' : 'internal',
      allowedViews: [...tpl.allowedViews],
      exportableViews: [...(tpl.exportableViews || [])],
      canAdd: tpl.canAdd,
      canEdit: tpl.canEdit,
      canExport: tpl.canExport,
      canViewCosts: tpl.canViewCosts,
      canViewAdminDetails: isPrimaryAdmin ? true : tpl.canViewAdminDetails,
      canApproveFinancials: isPrimaryAdmin ? false : tpl.canApproveFinancials,
      granularActions: [...tpl.granularActions],
    });
  };

  const handleToggleGranularAction = (action: PermissionAction) => {
    if (!draft) return;
    if (isPrimaryAdmin && action === 'manage_permissions') return;
    const current = new Set(draft.granularActions || []);
    if (current.has(action)) {
      current.delete(action);
    } else {
      current.add(action);
    }
    setDraft({
      ...draft,
      rolePreset: 'custom',
      granularActions: Array.from(current),
    });
  };

  const handleAddOverride = () => {
    if (!draft) return;
    const newRule: PermissionOverrideRule = {
      id: `ov-${Date.now()}`,
      module: ovModule,
      action: ovAction,
      granted: ovGranted,
      expiresAt: ovExpires ? `${ovExpires}T23:59:59.000Z` : undefined,
      reason: ovReason.trim() || undefined,
    };
    setDraft({
      ...draft,
      permissionOverrides: [...(draft.permissionOverrides || []), newRule],
    });
    setOvReason('');
    setOvExpires('');
  };

  const handleRemoveOverride = (ruleId: string | undefined, idx: number) => {
    if (!draft) return;
    setDraft({
      ...draft,
      permissionOverrides: (draft.permissionOverrides || []).filter((r, i) =>
        ruleId ? r.id !== ruleId : i !== idx
      ),
    });
  };

  const handleToggleView = (viewId: ViewId) => {
    if (!draft) return;
    if (isPrimaryAdmin && viewId === 'permissions') return;
    const exists = draft.allowedViews.includes(viewId);
    const nextViews = exists
      ? draft.allowedViews.filter((v) => v !== viewId)
      : [...draft.allowedViews, viewId];
    setDraft({
      ...draft,
      rolePreset: 'custom',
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
      rolePreset: 'custom',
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
      rolePreset: 'custom',
      allowedViews: nextAllowed,
      viewPermissions: nextPerms,
    });
  };

  const handleToggleGroup = (group: ViewPermissionDef['group'], selectAll: boolean) => {
    if (!draft) return;
    const groupIds = ALL_VIEW_DEFS.filter((v) => v.group === group).map((v) => v.id);
    const currentSet = new Set(draft.allowedViews);
    groupIds.forEach((id) => {
      if (isPrimaryAdmin && id === 'permissions') {
        currentSet.add('permissions');
      } else if (selectAll) {
        currentSet.add(id);
      } else {
        currentSet.delete(id);
      }
    });
    setDraft({
      ...draft,
      rolePreset: 'custom',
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
    const sanitized: AppUserAccount = {
      ...draft,
      username: draft.username.trim(),
      password: draft.password.trim(),
      displayLabel: draft.displayLabel.trim() || draft.username.trim(),
      adminNote: draft.adminNote.trim(),
      allowedViews:
        draft.id === 'acc-admin'
          ? ALL_VIEW_IDS
          : draft.allowedViews.length > 0
            ? draft.allowedViews
            : ['dash'],
      active: draft.id === 'acc-admin' ? true : draft.active,
      canAdd: draft.id === 'acc-admin' ? true : draft.canAdd,
      canEdit: draft.id === 'acc-admin' ? true : draft.canEdit,
      canViewCosts: draft.id === 'acc-admin' ? true : draft.canViewCosts,
      canViewAdminDetails: draft.id === 'acc-admin' ? true : draft.canViewAdminDetails,
      // Strict SoD: primary technical admin never holds direct financial approval unless changed cleanly by owner policy
      canApproveFinancials: draft.id === 'acc-admin' ? false : Boolean(draft.canApproveFinancials),
    };
    const updated = await saveAppUser(sanitized);
    setUsers(updated);
    setSelectedId(sanitized.id);
    onUsersChanged(updated);
    setSaving(false);
    setSavedMsg(`تم حفظ صلاحيات (${sanitized.username}) ومزامنتها.`);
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
      granularActions: [...(canonical.granularActions || [])],
      permissionOverrides: [...(canonical.permissionOverrides || [])],
    });
    setUsers(updated);
    onUsersChanged(updated);
    setSaving(false);
    setSavedMsg(`تمت استعادة الإعدادات الافتراضية للحساب (${canonical.username}).`);
    setTimeout(() => setSavedMsg(null), 3500);
  };

  const handleResetPassword12345678 = async () => {
    if (!draft) return;
    setSaving(true);
    const updated = await resetUserPasswordToDefault(draft.id);
    setUsers(updated);
    onUsersChanged(updated);
    setSaving(false);
    setSavedMsg(
      `تمت إعادة ضبط كلمة مرور (${draft.username}) إلى 12345678 وسيُطلب منه تغييرها عند أول دخول.`
    );
    setTimeout(() => setSavedMsg(null), 3800);
  };

  const handleToggleActive = async () => {
    if (!draft || isPrimaryAdmin) return;
    setSaving(true);
    const nextActive = !draft.active;
    const updated = await toggleUserActiveStatus(draft.id, nextActive);
    setUsers(updated);
    onUsersChanged(updated);
    setSaving(false);
    setSavedMsg(nextActive ? `تم تفعيل حساب (${draft.username}).` : `تم تعطيل حساب (${draft.username}).`);
    setTimeout(() => setSavedMsg(null), 3500);
  };

  return (
    <div className="space-y-5">
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <UserCog className="w-5 h-5 text-[var(--app-accent)] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-[var(--app-text)]">
              إدارة الأدوار والصلاحيات التفصيلية (16 إجراء · فصل الاعتماد المالي · استثناءات مؤقتة)
            </h2>
            <p className="text-xs text-[var(--app-muted)] mt-0.5">
              فصل تام بين الصلاحية التقنية والأدمن وبين الاعتماد المالي (محصور لمدير المالية ومالك الشركة)، مع تحكم مستقل في كل شاشة وجهة خارجية.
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
            <span>حساب جديد</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Users List */}
        <div className="lg:col-span-4 card-2027 p-3 space-y-1.5">
          <p className="px-2 py-1 text-xs font-bold text-[var(--app-muted)]">الحسابات المجهزة</p>
          {users.map((u) => {
            const isSelected = u.id === selectedUser?.id && draft?.id === u.id;
            const isSelf = u.id === currentUserId;
            const presetLabel =
              u.rolePreset === 'custom'
                ? 'مخصص'
                : ROLE_PRESET_TEMPLATES[u.rolePreset]?.label || u.rolePreset;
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
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono text-xs font-bold text-[var(--app-accent)]" dir="ltr">
                      {u.username}
                    </span>
                    <span className="text-xs font-semibold text-[var(--app-text)] truncate">
                      {u.displayLabel}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-bold ${
                      u.active
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {u.active ? 'نشط' : 'متوقف'}
                  </span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--app-muted)]">
                  <span className="truncate">
                    {presetLabel}
                    {u.accountType === 'external_partner' ? ' · شريك خارجي' : ''}
                  </span>
                  <span className="shrink-0 font-mono tabular-nums">
                    {u.id === 'acc-admin' ? 'الكل' : `${u.allowedViews.length} شاشة`}
                    {u.canApproveFinancials ? ' · اعتماد مالي' : ''}
                    {isSelf ? ' · الحالي' : ''}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* User Editor */}
        {draft && (
          <form onSubmit={handleSave} className="lg:col-span-8 card-2027 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--app-border)]">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-bold text-[var(--app-accent)]" dir="ltr">
                    {draft.username}
                  </span>
                  <span className="text-sm font-bold text-[var(--app-text)]">
                    — {draft.displayLabel}
                  </span>
                </div>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  تعديل بيانات الدخول، نوع الحساب، الصلاحيات التشغيلية الـ 16، والاعتماد المالي المستقل.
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

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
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
                <label htmlFor="perm-display-label" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  الاسم والمسمى الوظيفي الموحد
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

              <div className="sm:col-span-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-[var(--app-border)]">
                <div>
                  <label htmlFor="perm-zoho-email" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                    بريد زوهو الرسمي (Zoho Mail)
                  </label>
                  <input
                    id="perm-zoho-email"
                    type="email"
                    dir="ltr"
                    placeholder="name@mashweer.com.eg"
                    value={draft.zohoEmail || ''}
                    onChange={(e) => setDraft({ ...draft, zohoEmail: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-left"
                  />
                </div>
                <div>
                  <label htmlFor="perm-phone" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                    رقم التليفون / الموبايل
                  </label>
                  <input
                    id="perm-phone"
                    type="text"
                    dir="ltr"
                    placeholder="010xxxxxxxx"
                    value={draft.phone || ''}
                    onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-left"
                  />
                </div>
                <div>
                  <label htmlFor="perm-voip-ext" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                    تحويلة السنترال UCM6304A
                  </label>
                  <input
                    id="perm-voip-ext"
                    type="text"
                    dir="ltr"
                    placeholder="100 / 300 / 400 / 700"
                    value={draft.voipExt || ''}
                    onChange={(e) => setDraft({ ...draft, voipExt: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-left"
                  />
                </div>
                <div>
                  <label htmlFor="perm-job-title" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                    المسمى الوظيفي (عربي واحد)
                  </label>
                  <input
                    id="perm-job-title"
                    type="text"
                    placeholder="مالك الشركة / مدير المالية / مدير العمليات..."
                    value={draft.jobTitle || ''}
                    onChange={(e) => setDraft({ ...draft, jobTitle: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="perm-department" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                    القسم / الإدارة
                  </label>
                  <input
                    id="perm-department"
                    type="text"
                    placeholder="الإدارة التنفيذية / المالية / العمليات..."
                    value={draft.department || ''}
                    onChange={(e) => setDraft({ ...draft, department: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                  />
                </div>
                <div>
                  <label htmlFor="perm-account-type" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                    تصنيف الحساب
                  </label>
                  <select
                    id="perm-account-type"
                    disabled={isPrimaryAdmin}
                    value={draft.accountType || 'internal'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        accountType: e.target.value as 'internal' | 'external_partner',
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                  >
                    <option value="internal">حساب داخلي (موظف بالشركة)</option>
                    <option value="external_partner">جهة خارجية متعاقدة (External Partner)</option>
                  </select>
                </div>
              </div>

              <div className="sm:col-span-3">
                <label htmlFor="perm-admin-note" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  ملاحظة إدارية (نطاق التسليم والمسؤولية)
                </label>
                <input
                  id="perm-admin-note"
                  type="text"
                  value={draft.adminNote}
                  onChange={(e) => setDraft({ ...draft, adminNote: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>
            </div>

            {/* Role Presets */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--app-muted)]">قوالب الأدوار المعتمدة</p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(ROLE_PRESET_TEMPLATES) as Array<Exclude<RolePreset, 'custom'>>).map(
                  (presetKey) => {
                    const tpl = ROLE_PRESET_TEMPLATES[presetKey];
                    const activePreset = draft.rolePreset === presetKey;
                    const disabled = isPrimaryAdmin && presetKey !== 'admin';
                    return (
                      <button
                        key={presetKey}
                        type="button"
                        disabled={disabled}
                        onClick={() => handleApplyPreset(presetKey)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                          disabled
                            ? 'opacity-40 cursor-not-allowed border-[var(--app-border)] bg-[var(--app-surface-2)]'
                            : activePreset
                              ? 'border-[var(--app-accent)] bg-[var(--app-accent)] text-white cursor-pointer'
                              : 'border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-text)] hover:opacity-85 cursor-pointer'
                        }`}
                      >
                        {tpl.label}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            {/* Global Capability Flags + Independent Financial Approval Flag */}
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
                    checked={draft.canViewAdminDetails}
                    onChange={(e) => setDraft({ ...draft, canViewAdminDetails: e.target.checked })}
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>تفاصيل الإدارة</span>
                </label>
              </div>

              {/* Independent Financial Approval Separation */}
              <div className="p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs font-bold text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isPrimaryAdmin}
                    checked={Boolean(draft.canApproveFinancials)}
                    onChange={(e) =>
                      setDraft({ ...draft, canApproveFinancials: e.target.checked })
                    }
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>صلاحية الاعتماد المالي المباشر (منفصلة عن الصلاحية التقنية والأدمن)</span>
                </label>
                <span className="text-[11px] font-mono text-[var(--app-muted)]">
                  {draft.canApproveFinancials ? 'مفعل: يملك اعتماد الصرف المالي' : 'غير مفعل (فصل مهام)'}
                </span>
              </div>
            </div>

            {isPrimaryAdmin && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300">
                <Lock className="w-4 h-4 shrink-0" />
                <span>
                  حساب مسؤول التكنولوجيا (admin) يمتلك الإدارة التقنية الكاملة، ومعزول تلقائياً عن الاعتماد المالي المباشر تطبيقاً لمبدأ فصل المهام (SoD).
                </span>
              </div>
            )}

            {/* 16 Granular Operational Permissions */}
            <div className="space-y-3 pt-2 border-t border-[var(--app-border)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--app-text)]">
                  الصلاحيات التشغيلية الدقيقة (16 إجراءً مستقلاً)
                </p>
                <span className="text-[11px] font-mono text-[var(--app-muted)]">
                  {(draft.granularActions || []).length} / {ALL_PERMISSION_ACTIONS.length} مفعّلة
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ALL_PERMISSION_ACTIONS.map((act) => {
                  const checked = (draft.granularActions || []).includes(act.id);
                  const lockedApprove = isPrimaryAdmin && (act.id === 'approve' || act.id === 'reject');
                  return (
                    <label
                      key={act.id}
                      className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs cursor-pointer ${
                        checked
                          ? 'border-[var(--app-accent)]/50 bg-[var(--app-accent)]/8 text-[var(--app-text)] font-semibold'
                          : 'border-[var(--app-border)] bg-[var(--app-surface-2)]/40 text-[var(--app-muted)]'
                      } ${lockedApprove ? 'opacity-60' : ''}`}
                    >
                      <input
                        type="checkbox"
                        disabled={lockedApprove}
                        checked={checked}
                        onChange={() => handleToggleGranularAction(act.id)}
                        className="rounded border-[var(--app-border)]"
                      />
                      <span>{act.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Temporary Overrides / Exceptions */}
            <div className="space-y-3 pt-2 border-t border-[var(--app-border)]">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[var(--app-accent)]" />
                <p className="text-xs font-bold text-[var(--app-text)]">
                  الاستثناءات والصلاحيات المؤقتة (Permission Overrides)
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end p-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/50">
                <div>
                  <label className="block text-[10px] text-[var(--app-muted)] mb-1">الوحدة</label>
                  <select
                    value={ovModule}
                    onChange={(e) => setOvModule(e.target.value)}
                    className="w-full px-2 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  >
                    {OVERRIDE_MODULES.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-[var(--app-muted)] mb-1">الإجراء</label>
                  <select
                    value={ovAction}
                    onChange={(e) => setOvAction(e.target.value as PermissionAction)}
                    className="w-full px-2 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  >
                    {ALL_PERMISSION_ACTIONS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-[var(--app-muted)] mb-1">الحالة</label>
                  <select
                    value={ovGranted ? 'grant' : 'deny'}
                    onChange={(e) => setOvGranted(e.target.value === 'grant')}
                    className="w-full px-2 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  >
                    <option value="grant">منح استثنائي</option>
                    <option value="deny">منع صريح</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-[var(--app-muted)] mb-1">ينتهي في (اختياري)</label>
                  <input
                    type="date"
                    dir="ltr"
                    value={ovExpires}
                    onChange={(e) => setOvExpires(e.target.value)}
                    className="w-full px-2 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddOverride}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة استثناء</span>
                </button>
                <div className="sm:col-span-5">
                  <input
                    type="text"
                    value={ovReason}
                    onChange={(e) => setOvReason(e.target.value)}
                    placeholder="سبب الاستثناء أو التفويض المؤقت (اختياري)..."
                    className="w-full px-2.5 py-1.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  />
                </div>
              </div>

              {(draft.permissionOverrides || []).length > 0 && (
                <div className="space-y-1.5">
                  {(draft.permissionOverrides || []).map((rule, idx) => {
                    const modLabel = OVERRIDE_MODULES.find((m) => m.id === rule.module)?.label || rule.module;
                    const actLabel = ALL_PERMISSION_ACTIONS.find((a) => a.id === rule.action)?.label || rule.action;
                    return (
                      <div
                        key={rule.id || `${rule.module}-${rule.action}-${idx}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-bold ${
                              rule.granted
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-red-600 dark:text-red-400'
                            }`}
                          >
                            {rule.granted ? 'منح' : 'منع'}
                          </span>
                          <span>·</span>
                          <span className="font-semibold">{modLabel}</span>
                          <span>·</span>
                          <span>{actLabel}</span>
                          {rule.expiresAt && (
                            <span className="font-mono text-[11px] text-[var(--app-muted)]" dir="ltr">
                              حتى {rule.expiresAt.slice(0, 10)}
                            </span>
                          )}
                          {rule.reason && (
                            <span className="text-[11px] text-[var(--app-muted)]">— {rule.reason}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveOverride(rule.id, idx)}
                          aria-label="حذف الاستثناء"
                          className="text-red-600 dark:text-red-400 hover:opacity-80 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Views Checkboxes + Per-Screen Action Overrides */}
            <div className="space-y-4 pt-2 border-t border-[var(--app-border)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[var(--app-text)]">
                  الشاشات المسموحة ومستوى التحكم داخل كل شاشة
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
                        {!isPrimaryAdmin && (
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
                          const checked = isPrimaryAdmin || draft.allowedViews.includes(viewDef.id);
                          const locked = isPrimaryAdmin && viewDef.id === 'permissions';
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
                              <label className="flex items-center gap-2 cursor-pointer min-w-0">
                                <input
                                  type="checkbox"
                                  disabled={isPrimaryAdmin || locked}
                                  checked={checked}
                                  onChange={() => handleToggleView(viewDef.id)}
                                  className="rounded border-[var(--app-border)] shrink-0"
                                />
                                <span className="truncate">{viewDef.label}</span>
                              </label>
                              {checked && !isPrimaryAdmin && (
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

              <div className="flex items-start gap-2 p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[11px] text-[var(--app-muted)]">
                <ShieldAlert className="w-4 h-4 text-[var(--app-accent)] shrink-0 mt-0.5" />
                <span>
                  لتطبيق هذا الجدول على قاعدة البيانات مباشرةً، استخدم كود SQL المحدث من شاشة الإعدادات (`app_users`).
                </span>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
