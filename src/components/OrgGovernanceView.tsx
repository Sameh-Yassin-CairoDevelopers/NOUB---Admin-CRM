import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Clock,
  ExternalLink,
  Handshake,
  Layers,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  getAppUsers,
  loadAppUsersFromSupabase,
  normalizeDepartmentName,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import type { AppUserAccount, ViewId } from '../types/crm';

interface OrgGovernanceViewProps {
  currentUser: AppUserAccount;
  onUsersChanged?: (users: AppUserAccount[]) => void;
  onNavigateView?: (view: ViewId) => void;
}

interface DepartmentDefinition {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  targetView?: ViewId;
  userIds: string[];
}

interface ExternalPartnerCard {
  id: string;
  name: string;
  departmentLabel: string;
  scope: string;
  statusText: string;
}

const TARGET_DEPARTMENTS: DepartmentDefinition[] = [
  {
    id: 'dept-exec',
    number: '01',
    title: 'الإدارة التنفيذية',
    subtitle: 'القرار الاستراتيجي والتوجيه العام للشركة (ذ.م.م)',
    targetView: 'approvals',
    userIds: ['acc-user10'],
  },
  {
    id: 'dept-it',
    number: '02',
    title: 'إدارة التكنولوجيا',
    subtitle: 'البنية التحتية، الشبكات، السحابة، الدعم الفني، وتطوير الويب',
    targetView: 'rack',
    userIds: ['acc-sameh-tech', 'acc-user6', 'acc-user7'],
  },
  {
    id: 'dept-ops',
    number: '03',
    title: 'إدارة العمليات',
    subtitle: 'تشغيل الكباتن والأسطول الميداني لتطبيق 4B ومتابعة بيانات الرحلات',
    targetView: 'ops-workspace',
    userIds: ['acc-user8', 'acc-user13', 'acc-user21'],
  },
  {
    id: 'dept-finance',
    number: '04',
    title: 'الإدارة المالية',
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
  },
  {
    id: 'dept-marketing',
    number: '07',
    title: 'التسويق والدعاية',
    subtitle: 'إدارة الحملات الرقمية، الهوية البصرية، ونشر التطبيقات الثلاثة',
    targetView: 'marketing',
    userIds: ['acc-user1'],
  },
  {
    id: 'dept-sales',
    number: '08',
    title: 'المبيعات والشراكات',
    subtitle: 'تعاقدات الشركات (4B Prepaid B2B) والشراكات التجارية للأسواق',
    targetView: 'eco-4b',
    userIds: [],
  },
  {
    id: 'dept-hr',
    number: '09',
    title: 'الموارد البشرية',
    subtitle: 'التعيينات، ملفات الموظفين، الحضور والانصراف، والعُهد الإدارية',
    targetView: 'documents',
    userIds: [],
  },
  {
    id: 'dept-qa',
    number: '10',
    title: 'الجودة ومراقبة الأداء',
    subtitle: 'اختبارات الإصدارات، فحص جودة التطبيقات، ومؤشرات الالتزام التشغيلي',
    targetView: 'app-workspace',
    userIds: [],
  },
];

const EXTERNAL_PARTNERS: ExternalPartnerCard[] = [
  {
    id: 'ext-zidan',
    name: 'مكتب محمد زيدان',
    departmentLabel: 'جهات خارجية متعاقدة',
    scope: 'المراجعة الضريبية الخارجية، القوائم المالية الختامية، والملفات الضريبية الرسمية.',
    statusText: 'شريك خارجي متعاقد',
  },
  {
    id: 'ext-valuetech',
    name: 'شركة قيمة تك (ValueTech)',
    departmentLabel: 'جهات خارجية متعاقدة',
    scope: 'تطوير وتسليم تطبيقات 4B وWIKALA وDARO وفق مراحل الاستلام M1–M5.',
    statusText: 'جهة خارجية متعاقدة — لا تدخل ضمن الموظفين الداخليين',
  },
  {
    id: 'ext-mist',
    name: 'MIST / Tea Computer',
    departmentLabel: 'جهات خارجية متعاقدة',
    scope: 'الدعم الفني المتخصص، الاستضافة، وإدارة حلول النسخ الاحتياطي للأنظمة.',
    statusText: 'جهة خارجية متعاقدة — اتفاقيات SLA وتشغيل مساند',
  },
];

const SOP_STAGES = [
  {
    step: '01',
    title: 'رفع الطلب من الإدارة',
    owner: 'العمليات / التسويق / القانونية / التكنولوجيا',
    detail: 'تسجيل الميزانية أو طلب التغيير أو التعاقد برقم متابعة من شاشة دورة الاعتماد.',
  },
  {
    step: '02',
    title: 'المراجعة الفنية والتشغيلية',
    owner: 'إدارة التكنولوجيا وإدارة العمليات',
    detail: 'التحقق من الجاهزية التقنية والتشغيلية وعدم تعارض التنفيذ مع أولوية إطلاق 4B.',
  },
  {
    step: '03',
    title: 'الاعتماد المالي والمحاسبي',
    owner: 'الإدارة المالية',
    detail: 'مراجعة البند المالي والمستندات الضريبية وإصدار الاعتماد المالي المباشر (فصل المهام).',
  },
  {
    step: '04',
    title: 'التوثيق والأرشفة والتسليم',
    owner: 'إدارة التكنولوجيا والشؤون القانونية',
    detail: 'توثيق العقد أو العهدة في مركز الوثائق والأرشيف وتفعيل الخدمة أو الصلاحيات.',
  },
  {
    step: '05',
    title: 'الاعتماد النهائي والإغلاق',
    owner: 'الإدارة التنفيذية والإدارة المالية',
    detail: 'الاعتماد التنفيذي النهائي للطلبات الكبرى وقيد الفاتورة أو التسوية بالدفتر العام.',
  },
];

export const OrgGovernanceView: React.FC<OrgGovernanceViewProps> = ({
  currentUser,
  onNavigateView,
}) => {
  const [users, setUsers] = useState<AppUserAccount[]>(() => getAppUsers());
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

  const activeDeptsCount = useMemo(
    () => TARGET_DEPARTMENTS.filter((d) => d.userIds.length > 0).length,
    []
  );

  return (
    <div className="space-y-6">
      {/* Royal Egyptian KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="royal-kpi-card royal-kpi-blue">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الإدارات المعتمدة (ذ.م.م)
              </p>
              <Building2 className="w-6 h-6 royal-kpi-icon shrink-0" />
            </div>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-extrabold font-mono tabular-nums royal-kpi-value">
                10 إدارات
              </p>
            </div>
            <p className="text-[11px] text-[var(--app-muted)]">نطاق العمل: 4B ثم WIKALA ثم DARO</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-sand">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الأعضاء المسجلون
              </p>
              <Users className="w-6 h-6 royal-kpi-icon shrink-0" />
            </div>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-extrabold font-mono tabular-nums royal-kpi-value">
                {internalUsersCount}
              </p>
            </div>
            <p className="text-[11px] text-[var(--app-muted)]">معروضون بالاسم والإدارة فقط</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-green">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الجهات الخارجية المتعاقدة
              </p>
              <Handshake className="w-6 h-6 royal-kpi-icon shrink-0" />
            </div>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-extrabold font-mono tabular-nums royal-kpi-value">
                {EXTERNAL_PARTNERS.length} جهات
              </p>
            </div>
            <p className="text-[11px] text-[var(--app-muted)]">معزولة تماماً عن الهيكل الداخلي</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-red">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-danger)]">
                الإدارات المفعلة حالياً
              </p>
              <Clock className="w-6 h-6 royal-kpi-icon shrink-0" />
            </div>
            <div className="flex items-center gap-2">
              <p className="text-2xl font-extrabold font-mono tabular-nums royal-kpi-value">
                {activeDeptsCount} من 10
              </p>
            </div>
            <p className="text-[11px] text-[var(--app-muted)]">تُدار بيانات الموظفين من الإعدادات</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
      </div>

      {/* Internal Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ui-tab-bar overflow-x-auto">
          {[
            { id: 'depts' as const, label: `الإدارات (${TARGET_DEPARTMENTS.length})` },
            { id: 'sop' as const, label: `دورة التشغيل (${SOP_STAGES.length} مراحل)` },
            { id: 'partners' as const, label: `الجهات الخارجية (${EXTERNAL_PARTNERS.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSubTab(tab.id)}
              className={`ui-tab-btn ${activeSubTab === tab.id ? 'ui-tab-btn-active' : ''}`}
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
            <span>إدارة الموظفين والحسابات (من الإعدادات)</span>
          </button>
        )}
      </div>

      {/* 5-Stage Governance SOP */}
      {activeSubTab === 'sop' && (
        <div className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--app-accent)]" />
              <h3 className="text-sm font-bold">دورة التشغيل والحوكمة وفصل المهام بين الإدارات</h3>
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

      {/* 10 Target Departments Directory (Name & Department ONLY) */}
      {activeSubTab === 'depts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {TARGET_DEPARTMENTS.map((dept) => {
            const members = dept.userIds
              .map((id) => usersById.get(id))
              .filter(Boolean) as AppUserAccount[];
            const useRedHeader = dept.id === 'dept-exec' || members.length === 0;

            return (
              <div key={dept.id} className="royal-dept-card flex flex-col justify-between">
                <div>
                  {/* Colored Royal Department Header */}
                  <div
                    className={`px-4 py-3 flex items-center justify-between gap-3 ${
                      useRedHeader ? 'royal-dept-header-red' : 'royal-dept-header-green'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded-full font-mono text-xs font-extrabold tabular-nums royal-dept-num-badge shrink-0">
                        {dept.number}
                      </span>
                      <Building2 className="w-4 h-4 text-[var(--app-gold)] shrink-0" />
                      <h4 className="text-sm font-bold truncate">{dept.title}</h4>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold font-mono tabular-nums shrink-0">
                      <Users className="w-3.5 h-3.5 text-[var(--app-gold)]" />
                      <span>{members.length === 0 ? 'بدون تسكين' : `${members.length} عضو`}</span>
                    </span>
                  </div>

                  {/* Warm Sand Card Body */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-[var(--app-border)]">
                      <p className="text-xs text-[var(--app-muted)] leading-relaxed">{dept.subtitle}</p>
                      {dept.targetView && onNavigateView && (
                        <button
                          type="button"
                          onClick={() => onNavigateView(dept.targetView!)}
                          className="royal-btn-green inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>فتح الصفحة</span>
                          <ArrowLeft className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="divide-y divide-[var(--app-border)]">
                      {members.length === 0 ? (
                        <p className="py-1.5 text-xs text-[var(--app-muted)]">
                          لا يوجد موظفون مسكنون في هذه الإدارة بعد — يتم التسكين من الإعدادات.
                        </p>
                      ) : (
                        members.map((member) => (
                          <div
                            key={member.id}
                            className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <UserCheck className="w-3.5 h-3.5 text-[var(--app-success)] shrink-0" />
                              <span className="text-xs font-bold text-[var(--app-heading,var(--app-text))] truncate">
                                {stripJobTitleSuffix(member.displayLabel)}
                              </span>
                            </div>
                            <span className="text-[11px] font-semibold text-[var(--app-accent)] shrink-0">
                              {normalizeDepartmentName(member.department) || dept.title}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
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
            {EXTERNAL_PARTNERS.map((partner) => (
              <div
                key={partner.id}
                className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-[var(--app-text)]">{partner.name}</h4>
                    <p className="text-[11px] font-semibold text-[var(--app-accent)] mt-0.5">
                      {partner.departmentLabel}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded border border-slate-500/30 text-[10px] font-semibold text-[var(--app-muted)] shrink-0">
                    جهة خارجية
                  </span>
                </div>
                <p className="text-[11px] text-[var(--app-muted)] leading-relaxed">{partner.scope}</p>
                <div className="pt-2 border-t border-[var(--app-border)] text-[10px] font-mono text-[var(--app-muted)]">
                  <span>{partner.statusText}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Footer note */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--app-muted)]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
          <span>
            تُعرض الإدارات بالاسم والإدارة فقط؛ وتتم كافة تعديلات تعريف الموظفين وحساباتهم من شاشة الإعدادات.
          </span>
        </div>
      </div>
    </div>
  );
};
