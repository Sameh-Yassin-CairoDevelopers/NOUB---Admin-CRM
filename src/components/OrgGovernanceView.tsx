import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Building2,
  Check,
  Edit3,
  ExternalLink,
  Layers,
  Mail,
  Phone,
  ShieldCheck,
  UserCheck,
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

interface PlannedSeat {
  label: string;
  roleTitle: string;
  statusTag: 'منصب مخطط' | 'شاغر';
  note: string;
}

interface DepartmentDefinition {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  targetView?: ViewId;
  userIds: string[];
  plannedSeats?: PlannedSeat[];
}

interface ExternalPartnerCard {
  id: string;
  name: string;
  roleLabel: string;
  scope: string;
  linkedUserId?: string;
  statusText: string;
}

const TARGET_DEPARTMENTS: DepartmentDefinition[] = [
  {
    id: 'dept-exec',
    number: '01',
    title: 'الإدارة التنفيذية',
    subtitle: 'القرار الاستراتيجي، إدارة الملكية، والتوجيه العام للشركة (ذ.م.م)',
    targetView: 'approvals',
    userIds: ['acc-user10'],
  },
  {
    id: 'dept-it',
    number: '02',
    title: 'إدارة تكنولوجيا المعلومات',
    subtitle: 'البنية التحتية، الشبكات، السحابة، الدعم الفني، وتطوير الويب',
    targetView: 'rack',
    userIds: ['acc-admin', 'acc-user6', 'acc-user7'],
    plannedSeats: [
      {
        label: 'مهند',
        roleTitle: 'مطور واجهات ويب',
        statusTag: 'منصب مخطط',
        note: 'React.js · خبرة تقارب سنتين · التسكين بعد الاعتماد التشغيلي',
      },
    ],
  },
  {
    id: 'dept-ops',
    number: '03',
    title: 'إدارة العمليات',
    subtitle: 'تشغيل الكباتن والأسطول الميداني لتطبيق 4B وتحليل بيانات الرحلات',
    targetView: 'ops-workspace',
    userIds: ['acc-user8', 'acc-user13', 'acc-user21'],
  },
  {
    id: 'dept-finance',
    number: '04',
    title: 'الإدارة المالية والمحاسبية',
    subtitle: 'الموازنات، الاعتماد المالي، مطابقة الفواتير الضريبية، والدفتر العام',
    targetView: 'eco-finance',
    userIds: ['acc-user9', 'acc-user17'],
  },
  {
    id: 'dept-legal',
    number: '05',
    title: 'الشؤون القانونية',
    subtitle: 'التعاقدات، تراخيص LTRA، إيداعات ITIDA، والمذكرات القانونية',
    targetView: 'legal-workspace',
    userIds: ['acc-user18', 'acc-user19'],
  },
  {
    id: 'dept-cs',
    number: '06',
    title: 'خدمة العملاء',
    subtitle: 'استقبال شكاوى الركاب والكباتن، التصعيد التشغيلي، ومستوى الخدمة SLA',
    targetView: 'cs-workspace',
    userIds: ['acc-user22'],
    plannedSeats: [
      {
        label: 'مقاعد وكلاء خدمة العملاء',
        roleTitle: 'وكيل خدمة عملاء',
        statusTag: 'شاغر',
        note: 'مقاعد تشغيلية قيد التسكين مع بدء الإطلاق التجريبي لتطبيق 4B',
      },
    ],
  },
  {
    id: 'dept-marketing',
    number: '07',
    title: 'التسويق والدعاية والإعلان',
    subtitle: 'إدارة الحملات الرقمية، الهوية البصرية، ونشر التطبيقات الثلاثة',
    targetView: 'marketing',
    userIds: ['acc-user1'],
    plannedSeats: [
      {
        label: '3 مساعدين تسويق ودعاية',
        roleTitle: 'مساعد تسويق ومحتوى رقمي',
        statusTag: 'شاغر',
        note: 'يعملون تحت إشراف مسؤول التسويق والدعاية دون الاطلاع على الميزانية',
      },
    ],
  },
  {
    id: 'dept-sales',
    number: '08',
    title: 'المبيعات والشراكات التجارية',
    subtitle: 'تعاقدات الشركات (4B Prepaid B2B) والشراكات التجارية للأسواق',
    targetView: 'eco-4b',
    userIds: [],
    plannedSeats: [
      {
        label: 'مسؤول المبيعات والشراكات',
        roleTitle: 'مسؤول مبيعات وشراكات B2B',
        statusTag: 'شاغر',
        note: 'إدارة عقود الشركات والرحلات المدفوعة مسبقاً والشراكات التجارية',
      },
    ],
  },
  {
    id: 'dept-hr',
    number: '09',
    title: 'الموارد البشرية والشؤون الإدارية',
    subtitle: 'التعيينات، ملفات الموظفين، الحضور والانصراف، والعُهد الإدارية',
    targetView: 'documents',
    userIds: [],
    plannedSeats: [
      {
        label: 'أخصائي موارد بشرية وشؤون إدارية',
        roleTitle: 'أخصائي موارد بشرية وإدارية',
        statusTag: 'شاغر',
        note: 'تغطية التوظيف، عقود العمل، وإدارة الشؤون الإدارية بالمقر',
      },
    ],
  },
  {
    id: 'dept-qa',
    number: '10',
    title: 'الجودة ومراقبة الأداء',
    subtitle: 'اختبارات الإصدارات، فحص جودة التطبيقات، ومؤشرات الالتزام التشغيلي',
    targetView: 'app-workspace',
    userIds: [],
    plannedSeats: [
      {
        label: 'مهندس جودة ومراقبة أداء',
        roleTitle: 'مهندس ضمان الجودة ومراقبة الأداء',
        statusTag: 'شاغر',
        note: 'اعتماد فحوصات الجودة قبل نشر كل إصدار على المتاجر',
      },
    ],
  },
];

const EXTERNAL_PARTNERS: ExternalPartnerCard[] = [
  {
    id: 'ext-zidan',
    name: 'مكتب محمد زيدان',
    roleLabel: 'محاسب قانوني خارجي',
    scope: 'المراجعة الضريبية الخارجية، القوائم المالية الختامية، والملفات الضريبية الرسمية.',
    linkedUserId: 'acc-user23',
    statusText: 'حساب شريك خارجي مفعل (قراءة وتقارير مالية)',
  },
  {
    id: 'ext-valuetech',
    name: 'شركة قيمة تك (ValueTech)',
    roleLabel: 'جهة تطوير برمجيات متعاقدة',
    scope: 'تطوير وتسليم تطبيقات 4B وWIKALA وDARO وفق مراحل الاستلام M1–M5.',
    statusText: 'جهة خارجية متعاقدة — لا تدخل ضمن الموظفين الداخليين',
  },
  {
    id: 'ext-mist',
    name: 'MIST / Tea Computer',
    roleLabel: 'جهة دعم واستضافة ونسخ احتياطي',
    scope: 'الدعم الفني المتخصص، الاستضافة، وإدارة حلول النسخ الاحتياطي للأنظمة.',
    statusText: 'جهة خارجية متعاقدة — اتفاقيات SLA وتشغيل مساند',
  },
];

const SOP_STAGES = [
  {
    step: '01',
    title: 'رفع الطلب من الإدارة',
    owner: 'العمليات / التسويق / القانونية / تكنولوجيا المعلومات',
    detail: 'تسجيل الميزانية أو طلب التغيير أو التعاقد برقم متابعة من شاشة دورة الاعتماد.',
  },
  {
    step: '02',
    title: 'المراجعة الفنية والتشغيلية',
    owner: 'مسؤول التكنولوجيا وإدارة العمليات',
    detail: 'التحقق من الجاهزية التقنية والتشغيلية وعدم تعارض التنفيذ مع أولوية إطلاق 4B.',
  },
  {
    step: '03',
    title: 'الاعتماد المالي والمحاسبي',
    owner: 'مدير المالية ومحاسب المراجعة',
    detail: 'مراجعة البند المالي والمستندات الضريبية وإصدار الاعتماد المالي المباشر (فصل المهام).',
  },
  {
    step: '04',
    title: 'التوثيق والأرشفة والتسليم',
    owner: 'مهندس البنية التحتية والشبكات والشؤون القانونية',
    detail: 'توثيق العقد أو العهدة في مركز الوثائق والأرشيف وتفعيل الخدمة أو الصلاحيات.',
  },
  {
    step: '05',
    title: 'الاعتماد النهائي والإغلاق',
    owner: 'مالك الشركة والدفتر العام',
    detail: 'الاعتماد التنفيذي النهائي للطلبات الكبرى وقيد الفاتورة أو التسوية بالدفتر العام.',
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
  const [activeSubTab, setActiveSubTab] = useState<'depts' | 'sop' | 'partners'>('depts');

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
    currentUser.rolePreset === 'owner_exec';

  const usersById = useMemo(() => new Map(users.map((u) => [u.id, u])), [users]);

  const internalUsersCount = useMemo(
    () => users.filter((u) => u.accountType !== 'external_partner').length,
    [users]
  );

  const totalPlannedOrVacant = useMemo(
    () => TARGET_DEPARTMENTS.reduce((sum, d) => sum + (d.plannedSeats?.length || 0), 0),
    []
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-semibold">الهيكل الوظيفي للشركة (ذ.م.م)</p>
          <p className="text-2xl font-bold tabular-nums mt-1">10 إدارات مستهدفة</p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">نطاق العمل: 4B ثم WIKALA ثم DARO</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-semibold">الكوادر الداخلية المفعلة</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-[var(--app-accent)]">
            {internalUsersCount}
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">بمسمى وظيفي عربي واحد لكل موظف</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-semibold">الجهات الخارجية المتعاقدة</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
            {EXTERNAL_PARTNERS.length} جهات
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">معزولة تماماً عن الهيكل الداخلي</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-semibold">الشواغر والمناصب المخططة</p>
          <p className="text-2xl font-bold tabular-nums mt-1 text-amber-600 dark:text-amber-400">
            {totalPlannedOrVacant} بنود
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">تشمل مناصب مخططة وشواغر التوسع</p>
        </div>
      </div>

      {/* Internal Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-2)] rounded-xl border border-[var(--app-border)] overflow-x-auto">
          {[
            { id: 'depts' as const, label: `الأقسام العشرة (${TARGET_DEPARTMENTS.length})` },
            { id: 'sop' as const, label: `دورة التشغيل (${SOP_STAGES.length} مراحل SOP)` },
            { id: 'partners' as const, label: `الجهات الخارجية (${EXTERNAL_PARTNERS.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSubTab === tab.id
                  ? 'bg-[var(--app-accent)] text-white shadow-xs'
                  : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {canManageRoster && onNavigateView && (
          <button
            type="button"
            onClick={() => onNavigateView('permissions')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>إدارة مصفوفة الصلاحيات (16 إجراء)</span>
          </button>
        )}
      </div>

      {/* 5-Stage Governance SOP */}
      {activeSubTab === 'sop' && (
        <div className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--app-accent)]" />
              <h3 className="text-sm font-bold">دورة التشغيل والحوكمة وفصل المهام بين الإدارات (SOP)</h3>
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
      )}

      {/* 10 Target Departments Directory */}
      {activeSubTab === 'depts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {TARGET_DEPARTMENTS.map((dept) => {
          const members = dept.userIds
            .map((id) => usersById.get(id))
            .filter(Boolean) as AppUserAccount[];
          const hasOnlyVacancies = members.length === 0 && (dept.plannedSeats?.length || 0) > 0;

          return (
            <div key={dept.id} className="card-2027 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--app-accent)]">
                      {dept.number}
                    </span>
                    <Building2 className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
                    <h4 className="text-sm font-bold text-[var(--app-text)]">{dept.title}</h4>
                  </div>
                  <p className="text-xs text-[var(--app-muted)] leading-relaxed">{dept.subtitle}</p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span
                    className={`text-[11px] font-bold ${
                      hasOnlyVacancies
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {hasOnlyVacancies ? 'إدارة شاغرة' : `${members.length} عضو نشط`}
                  </span>
                  {dept.targetView && onNavigateView && (
                    <button
                      type="button"
                      onClick={() => onNavigateView(dept.targetView!)}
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
                  return (
                    <div key={member.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span className="text-xs font-bold text-[var(--app-text)]">
                              {member.displayLabel}
                            </span>
                            <span
                              className="font-mono text-[11px] text-[var(--app-muted)]"
                              dir="ltr"
                            >
                              ({member.username})
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--app-muted)]">
                            {member.jobTitle || member.department} · {member.allowedViews.length} شاشات متاحة
                            {member.canApproveFinancials ? ' · اعتماد مالي مباشر' : ''}
                            {member.reportsTo ? ` · التبعية: ${member.reportsTo}` : ''}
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
                              <span>تعديل</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {isEditing && (
                        <div className="p-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/70 space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                                الاسم والوصف الموحد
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
                                المسمى الوظيفي الرسمي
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

                {(dept.plannedSeats || []).map((seat) => (
                  <div
                    key={seat.label}
                    className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Briefcase className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span className="text-xs font-bold text-[var(--app-text)]">{seat.label}</span>
                        <span className="text-[11px] text-[var(--app-muted)]">· {seat.roleTitle}</span>
                      </div>
                      <p className="text-[11px] text-[var(--app-muted)]">{seat.note}</p>
                    </div>
                    <span className="px-2 py-0.5 rounded border border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300 text-[10px] font-bold shrink-0">
                      {seat.statusTag}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        </div>
      )}

      {/* External Partners Section (Strictly separated from internal staff) */}
      {activeSubTab === 'partners' && (
        <div className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-border)] pb-3">
            <div className="flex items-center gap-2">
              <ExternalLink className="w-4 h-4 text-[var(--app-accent)]" />
              <div>
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  الجهات الخارجية المتعاقدة (External Partners)
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  جهات خارجية ومكاتب متعاقدة منفصلة تماماً عن الهيكل الإداري والموظفين الداخليين.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--app-muted)]">
              {EXTERNAL_PARTNERS.length} جهات متعاقدة
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {EXTERNAL_PARTNERS.map((partner) => {
              const linkedAccount = partner.linkedUserId
                ? usersById.get(partner.linkedUserId)
                : undefined;
              return (
                <div
                  key={partner.id}
                  className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-[var(--app-text)]">{partner.name}</h4>
                      <p className="text-[11px] font-semibold text-[var(--app-accent)] mt-0.5">
                        {partner.roleLabel}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded border border-slate-500/30 text-[10px] font-semibold text-[var(--app-muted)] shrink-0">
                      جهة خارجية
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--app-muted)] leading-relaxed">{partner.scope}</p>
                  <div className="pt-2 border-t border-[var(--app-border)] text-[10px] font-mono text-[var(--app-muted)] flex items-center justify-between gap-2">
                    <span>{partner.statusText}</span>
                    {linkedAccount && (
                      <span dir="ltr" className="text-[var(--app-accent)] font-bold">
                        @{linkedAccount.username}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Footer note on strict role isolation */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--app-muted)]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
          <span>
            كل موظف أو شريك خارجي مرتبط بمسمى وظيفي عربي واحد وقائمة جانبية معزولة لا تعرض سوى مساحته وصلاحياته المحددة.
          </span>
        </div>
      </div>
    </div>
  );
};
