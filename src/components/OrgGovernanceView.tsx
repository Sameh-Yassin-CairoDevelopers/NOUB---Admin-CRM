import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Edit3,
  Layers,
  Mail,
  Phone,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  getAppUsers,
  loadAppUsersFromSupabase,
  resetUserPasswordToDefault,
  saveAppUser,
  toggleUserActiveStatus,
} from '../lib/authPermissions';
import type { AppUserAccount, ViewId } from '../types/crm';

interface OrgGovernanceViewProps {
  currentUser: AppUserAccount;
  onUsersChanged?: (users: AppUserAccount[]) => void;
  onNavigateView?: (view: ViewId) => void;
}

interface UnitDefinition {
  id: string;
  title: string;
  subtitle: string;
  badgeText: string;
  targetView?: ViewId;
  userIds: string[];
}

const BUSINESS_UNITS: UnitDefinition[] = [
  {
    id: 'exec-finance',
    title: 'الإدارة التنفيذية والمالية والحوكمة',
    subtitle: 'القرار الاستراتيجي، الاعتماد المالي (CFO)، المراجعة المحاسبية (ETA)، والموارد البشرية',
    badgeText: 'إدارة عليا ومالية',
    targetView: 'approvals',
    userIds: [
      'acc-admin',
      'acc-user10',
      'acc-user9',
      'acc-user11',
      'acc-user18',
      'acc-user17',
      'acc-user16',
    ],
  },
  {
    id: 'unit-4b',
    title: 'وحدة تطبيق 4B الموحد (العملاء + الكابتن)',
    subtitle: 'الأولوية التشغيلية الأولى: قيادة التطبيق، التنفيذ الميداني، الأسطول والكول سنتر، وQA',
    badgeText: 'تشغيل تجريبي',
    targetView: 'eco-4b',
    userIds: ['acc-user12', 'acc-user13', 'acc-user8', 'acc-user5'],
  },
  {
    id: 'unit-wikala',
    title: 'وحدة سوق WIKALA (وكالة Marketplace)',
    subtitle: 'إدارة التجار، المزادات، الضمان المالي وبوابة الدفع — مؤجل لحين إطلاق 4B',
    badgeText: 'مؤجل لما بعد 4B',
    targetView: 'eco-wikala-daro',
    userIds: ['acc-user14'],
  },
  {
    id: 'unit-daro',
    title: 'وحدة سوبر آب DARO (الزوار والسياح)',
    subtitle: 'حجز الإقامة، السيارات، الطيران الداخلي بمصر، وحصر عيوب Figma — مؤجل لما بعد 4B',
    badgeText: 'مؤجل لما بعد 4B',
    targetView: 'eco-wikala-daro',
    userIds: ['acc-user15'],
  },
  {
    id: 'unit-marketing',
    title: 'قطاع الدعاية والتسويق (4 كوادر)',
    subtitle: 'خطة النشر والاستدامة السنوية للتطبيقات الثلاثة مع فصل صلاحية التكاليف',
    badgeText: 'عقد سنوي 12 شهر',
    targetView: 'marketing',
    userIds: ['acc-user1', 'acc-user2', 'acc-user3', 'acc-user4'],
  },
  {
    id: 'unit-infra',
    title: 'قطاع البنية التحتية ومقر المعادي (IT & NOC)',
    subtitle: 'راك Perla 27U، شبكة Cisco 3850، سنترال Grandstream 604A، خطوط WE، والعُهد',
    badgeText: 'إشراف م/ سامح',
    targetView: 'floorplan',
    userIds: ['acc-user6', 'acc-user7'],
  },
];

const SOP_STAGES = [
  {
    step: '01',
    title: 'رفع الطلب من الوحدة',
    owner: 'مدير 4B / WIKALA / DARO / التسويق / IT',
    detail: 'تسجيل الميزانية أو طلب التغيير أو العهدة بكود متابعة من شاشة دورة الاعتماد.',
  },
  {
    step: '02',
    title: 'المطابقة الفنية والتشغيلية',
    owner: 'CTO (م/ سامح) وQA / التشغيل',
    detail: 'التحقق من الملاءمة التقنية والأمان وعدم تعارض التنفيذ مع أولوية إطلاق 4B.',
  },
  {
    step: '03',
    title: 'الاعتماد المالي والمحاسبي',
    owner: 'CFO (أ/ هاني) ومدير الحسابات',
    detail: 'مراجعة البند المالي وفواتير ETA وأوامر التوريد ثم إصدار اعتماد مالي أو إعادة.',
  },
  {
    step: '04',
    title: 'التنفيذ وصرف العُهد',
    owner: 'HR (أ/ سارة حسن) وIT (م/ عماد)',
    detail: 'تسليم الأجهزة أو تفعيل الصلاحيات/الاشتراكات وتوثيق السيريال في عهدة الموظف.',
  },
  {
    step: '05',
    title: 'الإغلاق والتوثيق السحابي',
    owner: 'المدير العام GM وسجل المدفوعات',
    detail: 'تقييد الفاتورة النهائية في سجل السداد وإرسال إشعار الإغلاق للوحدة الطالبة.',
  },
];

export const OrgGovernanceView: React.FC<OrgGovernanceViewProps> = ({
  currentUser,
  onUsersChanged,
  onNavigateView,
}) => {
  const [users, setUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftJob, setDraftJob] = useState('');
  const [draftEmail, setDraftEmail] = useState('');
  const [draftPhone, setDraftPhone] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    loadAppUsersFromSupabase().then((loaded) => {
      if (mounted) setUsers(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const canManageRoster =
    currentUser.id === 'acc-admin' ||
    Boolean(currentUser.canViewAdminDetails) ||
    currentUser.rolePreset === 'hr' ||
    currentUser.rolePreset === 'gm';

  const usersById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const unnamedCount = useMemo(
    () => users.filter((u) => u.displayLabel.includes('قيد التسمية')).length,
    [users]
  );

  const openInlineEdit = (user: AppUserAccount) => {
    setEditingUserId(user.id);
    setDraftName(user.displayLabel);
    setDraftJob(user.jobTitle || '');
    setDraftEmail(user.zohoEmail || '');
    setDraftPhone(user.phone || '');
  };

  const handleSaveInline = async (user: AppUserAccount) => {
    if (!draftName.trim()) return;
    setSavingId(user.id);
    const updated: AppUserAccount = {
      ...user,
      displayLabel: draftName.trim(),
      jobTitle: draftJob.trim() || user.jobTitle,
      zohoEmail: draftEmail.trim(),
      phone: draftPhone.trim(),
      updated_at: new Date().toISOString(),
    };
    const next = await saveAppUser(updated);
    setUsers(next);
    onUsersChanged?.(next);
    setEditingUserId(null);
    setSavingId(null);
  };

  const handleToggleActiveMember = async (member: AppUserAccount) => {
    if (member.id === 'acc-admin') return;
    setSavingId(member.id);
    const next = await toggleUserActiveStatus(member.id, !member.active);
    setUsers(next);
    onUsersChanged?.(next);
    setSavingId(null);
  };

  const handleResetMemberPwd = async (member: AppUserAccount) => {
    if (member.id === 'acc-admin') return;
    setSavingId(member.id);
    const next = await resetUserPasswordToDefault(member.id);
    setUsers(next);
    onUsersChanged?.(next);
    setSavingId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-semibold">الوحدات والتطبيقات</p>
          <p className="text-2xl font-bold tabular-nums mt-1">6 قطاعات</p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">تشمل 3 تطبيقات رئيسية</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-semibold">إجمالي المقاعد والصلاحيات</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-[var(--app-accent)]">
            {users.length}
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">حسابات معزولة الدور</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-semibold">كوادر مسماة فعلياً</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
            {users.length - unnamedCount}
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">معين بالاسم ومفعل</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-semibold">مقاعد قيد التسمية</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-amber-600 dark:text-amber-400">
            {unnamedCount}
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">
            {canManageRoster ? 'قابلة للتسمية المباشرة أدناه' : 'تُحدث عبر الإدارة / HR'}
          </p>
        </div>
      </div>

      {/* 5-Stage Academic Operational Lifecycle */}
      <div className="card-2027 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--app-accent)]" />
            <h3 className="text-sm font-bold">دورة التشغيل الأكاديمية القياسية بين الإدارات (SOP)</h3>
          </div>
          {onNavigateView && (
            <button
              type="button"
              onClick={() => onNavigateView('approvals')}
              className="text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
            >
              فتح دورة الطلبات والاعتماد المالي ←
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {SOP_STAGES.map((stage) => (
            <div
              key={stage.step}
              className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-[var(--app-accent)]">
                  STAGE {stage.step}
                </span>
              </div>
              <h4 className="text-xs font-bold text-[var(--app-text)]">{stage.title}</h4>
              <p className="text-[11px] font-semibold text-[var(--app-muted)]">{stage.owner}</p>
              <p className="text-[11px] text-[var(--app-muted)] leading-relaxed">{stage.detail}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Business Units Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {BUSINESS_UNITS.map((unit) => {
          const members = unit.userIds
            .map((id) => usersById.get(id))
            .filter(Boolean) as AppUserAccount[];

          return (
            <div key={unit.id} className="card-2027 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
                    <h4 className="text-sm font-bold text-[var(--app-text)]">{unit.title}</h4>
                  </div>
                  <p className="text-xs text-[var(--app-muted)] leading-relaxed">{unit.subtitle}</p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="text-[11px] font-semibold text-[var(--app-muted)]">
                    {unit.badgeText}
                  </span>
                  {unit.targetView && onNavigateView && (
                    <button
                      type="button"
                      onClick={() => onNavigateView(unit.targetView!)}
                      className="text-[11px] font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
                    >
                      فتح المساحة
                    </button>
                  )}
                </div>
              </div>

              <div className="divide-y divide-[var(--app-border)]">
                {members.map((member) => {
                  const isEditing = editingUserId === member.id;
                  const isPendingName = member.displayLabel.includes('قيد التسمية');

                  return (
                    <div key={member.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-[var(--app-text)]">
                              {member.displayLabel}
                            </span>
                            <span
                              className="font-mono text-[11px] text-[var(--app-muted)]"
                              dir="ltr"
                            >
                              ({member.username})
                            </span>
                            {isPendingName && (
                              <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                بانتظار التسمية
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--app-muted)]">
                            {member.jobTitle || member.department} · {member.allowedViews.length} شاشات متاحة
                            {member.canViewCosts ? ' · يرى التكاليف' : ''}
                          </p>
                          {(member.zohoEmail || member.phone || member.voipExt) && (
                            <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--app-muted)] pt-0.5">
                              {member.zohoEmail && (
                                <span className="inline-flex items-center gap-1 font-mono" dir="ltr">
                                  <Mail className="w-3 h-3" />
                                  {member.zohoEmail}
                                </span>
                              )}
                              {member.phone && (
                                <span className="inline-flex items-center gap-1 font-mono" dir="ltr">
                                  <Phone className="w-3 h-3" />
                                  {member.phone}
                                </span>
                              )}
                              {member.voipExt && (
                                <span className="font-mono">VoIP Ext {member.voipExt}</span>
                              )}
                            </div>
                          )}
                        </div>

                        {canManageRoster && !isEditing && (
                          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                            {member.id !== 'acc-admin' && (
                              <>
                                <button
                                  type="button"
                                  disabled={savingId === member.id}
                                  onClick={() => handleToggleActiveMember(member)}
                                  className={`px-2 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                                    member.active
                                      ? 'border-red-500/35 text-red-600 dark:text-red-400'
                                      : 'border-emerald-500/35 text-emerald-600 dark:text-emerald-400'
                                  }`}
                                >
                                  {member.active ? 'تعطيل' : 'تفعيل'}
                                </button>
                                <button
                                  type="button"
                                  disabled={savingId === member.id}
                                  onClick={() => handleResetMemberPwd(member)}
                                  title="إعادة ضبط كلمة المرور إلى 12345678"
                                  className="px-2 py-1 rounded-md border border-amber-500/35 text-amber-700 dark:text-amber-300 text-[11px] font-semibold cursor-pointer"
                                >
                                  تصفير 1-8
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => openInlineEdit(member)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>{isPendingName ? 'تعيين الاسم' : 'تعديل'}</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {isEditing && (
                        <div className="p-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/70 space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                                الاسم / الوصف الوظيفي
                              </label>
                              <input
                                type="text"
                                value={draftName}
                                onChange={(e) => setDraftName(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-md border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                                المسمى الوظيفي
                              </label>
                              <input
                                type="text"
                                value={draftJob}
                                onChange={(e) => setDraftJob(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-md border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                                بريد Zoho
                              </label>
                              <input
                                type="email"
                                dir="ltr"
                                value={draftEmail}
                                onChange={(e) => setDraftEmail(e.target.value)}
                                placeholder="name@mashweer.com.eg"
                                className="w-full px-2.5 py-1.5 rounded-md border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono text-left"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                                رقم الموبايل
                              </label>
                              <input
                                type="text"
                                dir="ltr"
                                value={draftPhone}
                                onChange={(e) => setDraftPhone(e.target.value)}
                                placeholder="01xxxxxxxxx"
                                className="w-full px-2.5 py-1.5 rounded-md border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono text-left"
                              />
                            </div>
                          </div>
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingUserId(null)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--app-border)] text-[11px] cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                              <span>إلغاء</span>
                            </button>
                            <button
                              type="button"
                              disabled={savingId === member.id}
                              onClick={() => handleSaveInline(member)}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[var(--app-accent)] text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <Check className="w-3 h-3" />
                              <span>{savingId === member.id ? 'حفظ...' : 'حفظ التعيين'}</span>
                            </button>
                          </div>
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

      {/* Footer note on strict role isolation */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--app-muted)]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
          <span>
            كل مقعد وظيفي مرتبط بقائمة جانبية معزولة لا تعرض سوى مساحته + دورة الاعتماد المالي + مهامه المسندة.
          </span>
        </div>
        {canManageRoster && onNavigateView && (
          <button
            type="button"
            onClick={() => onNavigateView('permissions')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>إدارة مصفوفة الصلاحيات التفصيلية</span>
          </button>
        )}
      </div>
    </div>
  );
};
