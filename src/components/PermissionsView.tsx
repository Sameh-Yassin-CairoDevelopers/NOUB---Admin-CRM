import React, { useEffect, useMemo, useState } from 'react';
import {
  UserCog,
  KeyRound,
  Eye,
  EyeOff,
  CheckCircle2,
  Save,
  UserPlus,
  AlertCircle,
} from 'lucide-react';
import {
  ALL_VIEW_DEFS,
  ALL_VIEW_IDS,
  FOURB_SECTION_DEFS,
  ROLE_CATEGORY_LABELS,
  SUPER_ADMIN_ONLY_SYSTEM_VIEWS,
  getActiveUser,
  getAppUsers,
  isSuperAdminAccount,
  loadAppUsersFromSupabase,
  saveAppUser,
  toggleUserActiveStatus,
  type FourBSectionKey,
  type ViewPermissionDef,
} from '../lib/authPermissions';
import { fetchCompanySettings } from '../lib/dataService';
import type {
  AppUserAccount,
  PermissionOverrideRule,
  UserRoleCategory,
  ViewActionAccess,
  ViewId,
} from '../types/crm';

interface PermissionsViewProps {
  currentUserId: string;
  onUsersChanged: (users: AppUserAccount[]) => void;
}

const GENERIC_DEPARTMENTS = [
  'الإدارة التنفيذية',
  'الإدارة المالية',
  'الشؤون القانونية',
  'إدارة العمليات',
  'التسويق والدعاية',
  'إدارة التكنولوجيا',
  'خدمة العملاء',
  'إدارة المبيعات',
  'الموارد البشرية',
  'جهات خارجية متعاقدة',
  'إدارة النظام',
];

const GROUP_ORDER: ViewPermissionDef['group'][] = [
  'لوحة القيادة والمهام والاعتمادات',
  'الإدارات والتشغيل (الحوكمة، العمليات، القانونية، التسويق)',
  'الإدارة المالية (ضمن الإدارات والتشغيل)',
  'إدارة التكنولوجيا والاشتراكات الرقمية (ضمن الإدارات والتشغيل)',
  'منظومة 4B (التطبيق والشركاء وB2B)',
  'المقر والتجهيزات المادية',
  'بوابة الشريك الميداني',
  'الإعدادات وإدارة النظام (سامح)',
];

export const PermissionsView: React.FC<PermissionsViewProps> = ({
  currentUserId,
  onUsersChanged,
}) => {
  const actor = getActiveUser();
  const actorIsSuperAdmin = isSuperAdminAccount(actor);

  const [users, setUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [companyDepts, setCompanyDepts] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [draft, setDraft] = useState<(AppUserAccount & { isNew?: boolean }) | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRoleCategory | 'field_partner'>('all');

  useEffect(() => {
    let mounted = true;
    loadAppUsersFromSupabase().then((loaded) => {
      if (!mounted) return;
      setUsers(loaded);
      if (loaded.length > 0 && !selectedId) {
        setSelectedId(loaded[0].id);
      }
    });
    fetchCompanySettings()
      .then((cfg) => {
        if (!mounted) return;
        const names = (cfg.departments || []).map((d) => d.name).filter(Boolean);
        setCompanyDepts(names);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const departmentOptions = useMemo(() => {
    const set = new Set<string>([...companyDepts, ...GENERIC_DEPARTMENTS]);
    return Array.from(set);
  }, [companyDepts]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === 'field_partner') {
        if (u.rolePreset !== 'field_partner') return false;
      } else if (roleFilter !== 'all') {
        if ((u.roleCategory || 'employee') !== roleFilter) return false;
      }
      if (!q) return true;
      return (
        u.displayLabel.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q) ||
        (u.jobTitle || '').toLowerCase().includes(q) ||
        (u.voipExt || '').toLowerCase().includes(q) ||
        (u.phone || '').toLowerCase().includes(q) ||
        (u.zohoEmail || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, roleFilter]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedId) || users[0] || null,
    [users, selectedId]
  );

  useEffect(() => {
    if (selectedUser && !draft?.isNew) {
      setDraft({
        ...selectedUser,
        password: '',
        allowedViews: [...selectedUser.allowedViews],
        viewPermissions: { ...(selectedUser.viewPermissions || {}) },
        permissionOverrides: [...(selectedUser.permissionOverrides || [])],
        exportableViews: [...(selectedUser.exportableViews || [])],
      });
      setFeedback(null);
    }
  }, [selectedUser]);

  const isTargetSuperAdmin = Boolean(
    draft && (draft.isSuperAdmin || draft.roleCategory === 'super_admin')
  );

  const handleCreateNewUser = () => {
    const nextIdx = users.length + 1;
    const newAccount: AppUserAccount & { isNew?: boolean } = {
      id: '',
      isNew: true,
      username: `user_${nextIdx}`,
      password: '',
      mustChangePassword: true,
      displayLabel: '',
      adminNote: '',
      jobTitle: '',
      phone: '',
      voipExt: '',
      zohoEmail: '',
      assignedDevice: '',
      department: departmentOptions[0] || 'إدارة العمليات',
      accountType: 'internal',
      rolePreset: 'custom',
      roleCategory: 'employee',
      isSuperAdmin: false,
      active: true,
      allowedViews: ['dash', 'task-routing', 'settings'],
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
    setFeedback({
      tone: 'ok',
      text: 'أدخل الاسم، اسم المستخدم، الدور، وكلمة المرور (8 أحرف على الأقل) ثم اضغط حفظ.',
    });
  };

  const isFieldPartner = draft?.rolePreset === 'field_partner';

  const handleToggleView = (viewId: ViewId) => {
    if (!draft || isFieldPartner || isTargetSuperAdmin) return;
    if (SUPER_ADMIN_ONLY_SYSTEM_VIEWS.has(viewId)) return;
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
    if (!draft || isTargetSuperAdmin) return;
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
    if (!draft || isTargetSuperAdmin) return;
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
    if (!draft || isFieldPartner || isTargetSuperAdmin) return;
    const groupIds = ALL_VIEW_DEFS.filter((v) => v.group === group).map((v) => v.id);
    const currentSet = new Set(draft.allowedViews);
    groupIds.forEach((id) => {
      if (SUPER_ADMIN_ONLY_SYSTEM_VIEWS.has(id)) return;
      if (selectAll) currentSet.add(id);
      else currentSet.delete(id);
    });
    setDraft({
      ...draft,
      allowedViews: Array.from(currentSet),
    });
  };

  const getSectionMode = (sectionKey: Exclude<FourBSectionKey, '4b_handover_lock'>): 'hidden' | 'read' | 'edit' => {
    if (!draft) return 'read';
    const overrides = draft.permissionOverrides || [];
    const viewRule = overrides.find((r) => r.module === sectionKey && r.action === 'view');
    const editRule = overrides.find((r) => r.module === sectionKey && r.action === 'edit');
    if (viewRule && !viewRule.granted) return 'hidden';
    const baseEdit = draft.viewPermissions?.['eco-4b']?.edit ?? draft.canEdit;
    if (editRule ? editRule.granted : baseEdit) return 'edit';
    return 'read';
  };

  const handleSectionModeChange = (
    sectionKey: Exclude<FourBSectionKey, '4b_handover_lock'>,
    mode: 'hidden' | 'read' | 'edit'
  ) => {
    if (!draft || isTargetSuperAdmin || isFieldPartner) return;
    const filtered = (draft.permissionOverrides || []).filter((r) => r.module !== sectionKey);
    const nextRules: PermissionOverrideRule[] = [
      ...filtered,
      { module: sectionKey, action: 'view', granted: mode !== 'hidden' },
      { module: sectionKey, action: 'edit', granted: mode === 'edit' },
    ];
    setDraft({ ...draft, permissionOverrides: nextRules });
  };

  const isHandoverLockAllowed = (): boolean => {
    if (!draft) return false;
    const rule = (draft.permissionOverrides || []).find(
      (r) => r.module === '4b_handover_lock' && r.action === 'approve'
    );
    if (rule) return rule.granted;
    return draft.roleCategory === 'admin';
  };

  const handleToggleHandoverLock = (granted: boolean) => {
    if (!draft || isTargetSuperAdmin || isFieldPartner) return;
    const filtered = (draft.permissionOverrides || []).filter((r) => r.module !== '4b_handover_lock');
    setDraft({
      ...draft,
      permissionOverrides: [...filtered, { module: '4b_handover_lock', action: 'approve', granted }],
    });
  };

  const handleRoleCategoryChange = (nextCategory: UserRoleCategory) => {
    if (!draft) return;
    if (nextCategory === 'super_admin' && !actorIsSuperAdmin) return;
    const nextPreset =
      nextCategory === 'super_admin'
        ? 'owner_exec'
        : nextCategory === 'admin'
          ? 'admin'
          : nextCategory === 'sales_manager' || nextCategory === 'team_lead'
            ? 'ops'
            : 'custom';
    setDraft({
      ...draft,
      roleCategory: nextCategory,
      isSuperAdmin: nextCategory === 'super_admin',
      rolePreset: nextPreset,
      canAdd: nextCategory !== 'employee',
      canEdit: nextCategory !== 'employee',
      canViewAdminDetails: nextCategory === 'super_admin' || nextCategory === 'admin',
      canViewCosts: nextCategory === 'super_admin' || nextCategory === 'admin',
      allowedViews:
        nextCategory === 'super_admin'
          ? [...ALL_VIEW_IDS]
          : nextCategory === 'admin'
            ? ALL_VIEW_IDS.filter((v) => !SUPER_ADMIN_ONLY_SYSTEM_VIEWS.has(v))
            : draft.allowedViews.filter((v) => !SUPER_ADMIN_ONLY_SYSTEM_VIEWS.has(v)),
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    if (!draft.username.trim()) {
      setFeedback({ tone: 'err', text: 'اسم المستخدم مطلوب.' });
      return;
    }
    if (draft.isNew && draft.password.trim().length < 8) {
      setFeedback({ tone: 'err', text: 'كلمة المرور مطلوبة (8 أحرف على الأقل) للحساب الجديد.' });
      return;
    }
    if (!draft.isNew && draft.password.trim().length > 0 && draft.password.trim().length < 8) {
      setFeedback({ tone: 'err', text: 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const isPartnerPreset = draft.rolePreset === 'field_partner';
      const sanitizedViews = isTargetSuperAdmin
        ? ALL_VIEW_IDS
        : isPartnerPreset
          ? (['partner-portal'] as ViewId[])
          : draft.allowedViews
              .filter((v) => !SUPER_ADMIN_ONLY_SYSTEM_VIEWS.has(v));

      const payload: Partial<AppUserAccount> & { username: string; password?: string } = {
        ...(draft.id ? { id: draft.id } : {}),
        username: draft.username.trim(),
        ...(draft.password.trim().length >= 8 ? { password: draft.password.trim() } : {}),
        mustChangePassword: Boolean(draft.mustChangePassword),
        displayLabel: draft.displayLabel.trim() || draft.username.trim(),
        jobTitle: (draft.jobTitle || '').trim(),
        phone: (draft.phone || '').trim(),
        voipExt: (draft.voipExt || '').trim(),
        zohoEmail: (draft.zohoEmail || '').trim(),
        assignedDevice: (draft.assignedDevice || '').trim(),
        adminNote: (draft.adminNote || '').trim(),
        department: isPartnerPreset
          ? 'شركاء ميدانيون'
          : (draft.department || '').trim() || 'إدارة العمليات',
        accountType: isPartnerPreset ? 'external_partner' : draft.accountType || 'internal',
        roleCategory: draft.roleCategory || 'employee',
        isSuperAdmin: draft.roleCategory === 'super_admin',
        rolePreset: draft.rolePreset || 'custom',
        linkedPartnerCode: draft.linkedPartnerCode || undefined,
        allowedViews: sanitizedViews.length > 0 ? sanitizedViews : ['dash', 'task-routing'],
        exportableViews: isPartnerPreset ? [] : draft.exportableViews || [],
        viewPermissions: draft.viewPermissions || {},
        permissionOverrides: isPartnerPreset ? [] : draft.permissionOverrides || [],
        active: isTargetSuperAdmin ? true : draft.active,
        canAdd: isTargetSuperAdmin ? true : draft.canAdd,
        canEdit: isTargetSuperAdmin ? true : draft.canEdit,
        canExport: isTargetSuperAdmin ? true : isPartnerPreset ? false : draft.canExport,
        canViewCosts: isTargetSuperAdmin ? true : isPartnerPreset ? false : draft.canViewCosts,
        canViewAdminDetails: isTargetSuperAdmin ? true : isPartnerPreset ? false : draft.canViewAdminDetails,
        canApproveFinancials: isTargetSuperAdmin ? true : isPartnerPreset ? false : Boolean(draft.canApproveFinancials),
      };

      const updated = await saveAppUser(payload);
      setUsers(updated);
      const savedRow = updated.find(
        (u) => u.username.toLowerCase() === payload.username.toLowerCase()
      );
      if (savedRow) {
        setSelectedId(savedRow.id);
        setDraft({ ...savedRow, password: '', isNew: false });
      }
      onUsersChanged(updated);
      setFeedback({ tone: 'ok', text: `تم حفظ بيانات (${payload.displayLabel}) في قاعدة البيانات.` });
    } catch (err: any) {
      setFeedback({ tone: 'err', text: err?.message || 'تعذر حفظ الحساب.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async () => {
    if (!draft || !draft.id || isTargetSuperAdmin) return;
    setSaving(true);
    try {
      const nextActive = !draft.active;
      const updated = await toggleUserActiveStatus(draft.id, nextActive);
      setUsers(updated);
      onUsersChanged(updated);
      setFeedback({
        tone: 'ok',
        text: nextActive
          ? `تم تفعيل حساب (${draft.displayLabel}).`
          : `تم تعطيل حساب (${draft.displayLabel}).`,
      });
    } catch (err: any) {
      setFeedback({ tone: 'err', text: err?.message || 'تعذر تغيير حالة الحساب.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <UserCog className="w-5 h-5 text-[var(--app-accent)] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-[var(--app-text)]">
              إدارة المستخدمين والأدوار والصلاحيات
            </h2>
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
            <span>إضافة مستخدم جديد</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Users List */}
        <div className="lg:col-span-4 card-2027 p-3 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <p className="text-xs font-bold text-[var(--app-muted)]">قائمة الحسابات المسجلة</p>
            <span className="text-[11px] font-mono tabular-nums text-[var(--app-muted)]">
              {filteredUsers.length} / {users.length}
            </span>
          </div>
          <input
            type="text"
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
            placeholder="بحث بالاسم أو اسم الدخول أو الإدارة..."
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
          />
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'all', label: 'الكل' },
                { id: 'super_admin', label: 'المشرف العام' },
                { id: 'sales_manager', label: 'مديرو المبيعات' },
                { id: 'team_lead', label: 'مديرو الفرق' },
                { id: 'employee', label: 'الموظفون' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRoleFilter(f.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer border transition-colors ${
                  roleFilter === f.id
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
                const isSelected = !draft?.isNew && u.id === selectedUser?.id;
                const isSelf = u.id === currentUserId;
                const roleLabel = ROLE_CATEGORY_LABELS[u.roleCategory || (u.isSuperAdmin ? 'super_admin' : 'employee')];
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => {
                      setDraft(null);
                      setSelectedId(u.id);
                    }}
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
                      <div className="flex items-center gap-1.5 shrink-0">
                        {u.voipExt && (
                          <span
                            dir="ltr"
                            className="px-1.5 py-0.5 rounded bg-[var(--app-surface)] border border-[var(--app-border)] font-mono text-[10px] font-bold text-[var(--app-accent)]"
                          >
                            Wave {u.voipExt}
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold ${
                            u.active
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {u.active ? 'نشط' : 'قيد التعيين'}
                        </span>
                      </div>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--app-muted)]">
                      <span className="truncate">
                        {u.jobTitle || roleLabel} · {u.department || 'الإدارة العامة'}
                      </span>
                      {isSelf && <span className="shrink-0 text-[var(--app-accent)] font-semibold">الحالي</span>}
                    </div>
                    {(u.phone || u.zohoEmail || u.assignedDevice) && (
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-[var(--app-muted)]">
                        {u.phone && <span dir="ltr" className="font-mono">{u.phone}</span>}
                        {u.zohoEmail && <span dir="ltr" className="font-mono truncate max-w-[170px]">{u.zohoEmail}</span>}
                        {u.assignedDevice && <span className="truncate">{u.assignedDevice}</span>}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Account Editor */}
        {draft && (
          <form onSubmit={handleSave} className="lg:col-span-8 card-2027 p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--app-border)]">
              <div>
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  {draft.isNew ? 'إنشاء حساب مستخدم جديد' : draft.displayLabel}
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  {ROLE_CATEGORY_LABELS[draft.roleCategory || 'employee']} · {draft.department || 'الإدارة العامة'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!draft.isNew && !isTargetSuperAdmin && (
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
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-[var(--app-accent)] text-white hover:opacity-90 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'جاري الحفظ...' : draft.isNew ? 'إنشاء وحفظ الحساب' : 'حفظ التعديلات'}</span>
                </button>
              </div>
            </div>

            {feedback && (
              <div
                role="status"
                className={`flex items-center gap-2 p-3 rounded-lg border text-xs font-semibold ${
                  feedback.tone === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
                }`}
              >
                {feedback.tone === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="perm-display-label" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  الاسم الظاهر
                </label>
                <input
                  id="perm-display-label"
                  type="text"
                  required
                  value={draft.displayLabel}
                  onChange={(e) => setDraft({ ...draft, displayLabel: e.target.value })}
                  placeholder="مثال: مدير المبيعات الإقليمي"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>

              <div>
                <label htmlFor="perm-role-category" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  تصنيف الدور الوظيفي
                </label>
                <select
                  id="perm-role-category"
                  disabled={!draft.isNew && isTargetSuperAdmin && !actorIsSuperAdmin}
                  value={draft.roleCategory || 'employee'}
                  onChange={(e) => handleRoleCategoryChange(e.target.value as UserRoleCategory)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                >
                  {actorIsSuperAdmin && (
                    <option value="super_admin">{ROLE_CATEGORY_LABELS.super_admin}</option>
                  )}
                  <option value="admin">{ROLE_CATEGORY_LABELS.admin}</option>
                  <option value="sales_manager">{ROLE_CATEGORY_LABELS.sales_manager}</option>
                  <option value="team_lead">{ROLE_CATEGORY_LABELS.team_lead}</option>
                  <option value="employee">{ROLE_CATEGORY_LABELS.employee}</option>
                </select>
              </div>

              <div>
                <label htmlFor="perm-department" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  القسم / الإدارة
                </label>
                <select
                  id="perm-department"
                  value={draft.department || departmentOptions[0]}
                  onChange={(e) => setDraft({ ...draft, department: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                >
                  {!departmentOptions.includes(draft.department || '') && draft.department && (
                    <option value={draft.department}>{draft.department}</option>
                  )}
                  {departmentOptions.map((dept) => (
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
                  disabled={!draft.isNew && isTargetSuperAdmin}
                  value={draft.username}
                  onChange={(e) => setDraft({ ...draft, username: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-left"
                />
              </div>

              <div>
                <label htmlFor="perm-job-title" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  المسمى الوظيفي
                </label>
                <input
                  id="perm-job-title"
                  type="text"
                  value={draft.jobTitle || ''}
                  onChange={(e) => setDraft({ ...draft, jobTitle: e.target.value })}
                  placeholder="مثال: قائد التشغيل الميداني"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>

              <div>
                <label htmlFor="perm-voip-ext" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  تحويلة السنترال (Wave Extension)
                </label>
                <input
                  id="perm-voip-ext"
                  type="text"
                  dir="ltr"
                  value={draft.voipExt || ''}
                  onChange={(e) => setDraft({ ...draft, voipExt: e.target.value })}
                  placeholder="مثال: 400"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-left"
                />
              </div>

              <div>
                <label htmlFor="perm-phone" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  رقم الهاتف / الموبايل
                </label>
                <input
                  id="perm-phone"
                  type="text"
                  dir="ltr"
                  value={draft.phone || ''}
                  onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                  placeholder="01xxxxxxxxx"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-left"
                />
              </div>

              <div>
                <label htmlFor="perm-zoho-email" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  البريد الإلكتروني الرسمي
                </label>
                <input
                  id="perm-zoho-email"
                  type="text"
                  dir="ltr"
                  value={draft.zohoEmail || ''}
                  onChange={(e) => setDraft({ ...draft, zohoEmail: e.target.value })}
                  placeholder="name@mashawer.com.eg"
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-left"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="perm-assigned-device" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  العهدة والأجهزة المسلمة
                </label>
                <input
                  id="perm-assigned-device"
                  type="text"
                  value={draft.assignedDevice || ''}
                  onChange={(e) => setDraft({ ...draft, assignedDevice: e.target.value })}
                  placeholder="مثال: لابتوب Dell 3550"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="perm-admin-note" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  ملاحظات إدارية وتعاقدية
                </label>
                <input
                  id="perm-admin-note"
                  type="text"
                  value={draft.adminNote || ''}
                  onChange={(e) => setDraft({ ...draft, adminNote: e.target.value })}
                  placeholder="تفاصيل التكليف أو حالة التعيين"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="perm-password" className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                  {draft.isNew
                    ? 'كلمة المرور (8 أحرف على الأقل)'
                    : 'تغيير كلمة المرور (اتركها فارغة للإبقاء على الحالية)'}
                </label>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="perm-password"
                    type={showPassword ? 'text' : 'password'}
                    required={Boolean(draft.isNew)}
                    minLength={draft.isNew ? 8 : undefined}
                    dir="ltr"
                    value={draft.password}
                    onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                    placeholder={draft.isNew ? '••••••••' : 'أدخل كلمة مرور جديدة (8+ أحرف) عند الرغبة بالتغيير'}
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
            </div>

            {/* Capability Flags */}
            <div className="space-y-3 pt-2 border-t border-[var(--app-border)]">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <label className="flex items-center gap-2 text-xs font-medium text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isTargetSuperAdmin}
                    checked={draft.active}
                    onChange={(e) => setDraft({ ...draft, active: e.target.checked })}
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>الحساب نشط</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isTargetSuperAdmin}
                    checked={draft.canAdd}
                    onChange={(e) => setDraft({ ...draft, canAdd: e.target.checked })}
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>سماح بالإضافة</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isTargetSuperAdmin}
                    checked={draft.canEdit}
                    onChange={(e) => setDraft({ ...draft, canEdit: e.target.checked })}
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>سماح بالتعديل</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isTargetSuperAdmin}
                    checked={draft.canViewCosts}
                    onChange={(e) => setDraft({ ...draft, canViewCosts: e.target.checked })}
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>رؤية التكاليف</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isTargetSuperAdmin}
                    checked={draft.canExport}
                    onChange={(e) => setDraft({ ...draft, canExport: e.target.checked })}
                    className="rounded border-[var(--app-border)]"
                  />
                  <span>تصدير التقارير والبيانات</span>
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[var(--app-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isTargetSuperAdmin}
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
                  {isTargetSuperAdmin ? ALL_VIEW_IDS.length : draft.allowedViews.length} / {ALL_VIEW_IDS.length}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {GROUP_ORDER.map((group) => {
                  const items = ALL_VIEW_DEFS.filter((v) => {
                    if (v.group !== group) return false;
                    if (!actorIsSuperAdmin && SUPER_ADMIN_ONLY_SYSTEM_VIEWS.has(v.id)) {
                      return false;
                    }
                    return true;
                  });
                  if (items.length === 0) return null;
                  return (
                    <div
                      key={group}
                      className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--app-border)]">
                        <span className="text-xs font-bold text-[var(--app-text)]">{group}</span>
                        {!isTargetSuperAdmin && !isFieldPartner && (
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
                          const isSuperAdminProtected =
                            SUPER_ADMIN_ONLY_SYSTEM_VIEWS.has(viewDef.id) &&
                            !isTargetSuperAdmin;
                          const checked = isTargetSuperAdmin
                            ? true
                            : isFieldPartner
                              ? viewDef.id === 'partner-portal'
                              : !isSuperAdminProtected && draft.allowedViews.includes(viewDef.id);
                          const locked = isTargetSuperAdmin || isFieldPartner || isSuperAdminProtected;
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
                                  disabled={locked}
                                  checked={checked}
                                  onChange={() => handleToggleView(viewDef.id)}
                                  className="rounded border-[var(--app-border)] shrink-0"
                                />
                                <span className="truncate">{viewDef.label}</span>
                                {isSuperAdminProtected && (
                                  <span className="text-[10px] text-[var(--app-muted)] shrink-0">(حصري للمشرف العام)</span>
                                )}
                              </label>
                              {checked && !isTargetSuperAdmin && !isFieldPartner && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <label
                                    title="السماح بتصدير تقارير هذه الشاشة"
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

                      {group === 'منظومة 4B (التطبيق والشركاء وB2B)' && !isTargetSuperAdmin && !isFieldPartner && (
                        <div className="mt-3 pt-3 border-t border-[var(--app-border)] space-y-2">
                          <p className="text-[11px] font-bold text-[var(--app-accent)]">
                            صلاحيات الأقسام الداخلية لشاشة 4B (دون تعدد التابات)
                          </p>
                          <div className="space-y-1.5">
                            {FOURB_SECTION_DEFS.map((sec) => (
                              <div key={sec.key} className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="text-[var(--app-text)] truncate" title={sec.description}>
                                  {sec.label}
                                </span>
                                <select
                                  value={getSectionMode(sec.key)}
                                  onChange={(e) =>
                                    handleSectionModeChange(sec.key, e.target.value as 'hidden' | 'read' | 'edit')
                                  }
                                  className="px-2 py-0.5 rounded border border-[var(--app-border)] bg-[var(--app-surface)] text-[10px] font-semibold shrink-0"
                                >
                                  <option value="hidden">مخفي</option>
                                  <option value="read">رؤية فقط</option>
                                  <option value="edit">رؤية وتعديل</option>
                                </select>
                              </div>
                            ))}
                            <label className="flex items-center justify-between gap-2 text-[11px] pt-1 cursor-pointer">
                              <span className="text-[var(--app-text)]">
                                إغلاق / إعادة فتح ملف الاستلام كمرجع
                              </span>
                              <input
                                type="checkbox"
                                checked={isHandoverLockAllowed()}
                                onChange={(e) => handleToggleHandoverLock(e.target.checked)}
                                className="rounded border-[var(--app-border)]"
                              />
                            </label>
                          </div>
                        </div>
                      )}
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
