import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Clock,
  ExternalLink,
  Handshake,
  Layers,
  Plus,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  getAppUsers,
  isSuperAdminAccount,
  loadAppUsersFromSupabase,
  normalizeDepartmentName,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import { fetchCompanySettings, getCompanySettingsLocal, loadSuppliers } from '../lib/dataService';
import type { AppUserAccount, CompanySettings, SupplierRecord, ViewId } from '../types/crm';

interface OrgGovernanceViewProps {
  currentUser: AppUserAccount;
  onUsersChanged?: (users: AppUserAccount[]) => void;
  onNavigateView?: (view: ViewId) => void;
  sectionMode?: 'depts' | 'sop' | 'partners';
}

const SOP_STAGES = [
  {
    step: '01',
    title: 'رفع الطلب من الإدارة',
    owner: 'الإدارات التشغيلية والخدمية',
    detail: 'تسجيل الميزانية أو طلب التغيير أو التعاقد برقم متابعة من شاشة دورة الاعتماد.',
  },
  {
    step: '02',
    title: 'المراجعة الفنية والتشغيلية',
    owner: 'إدارة التكنولوجيا والعمليات',
    detail: 'التحقق من الجاهزية الفنية والتشغيلية وتوافق المتطلبات مع خطة الشركة المعتمدة.',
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
    owner: 'الوثائق والشؤون القانونية',
    detail: 'توثيق العقد أو العهدة في مركز الوثائق وتفعيل الخدمة أو الصلاحيات.',
  },
  {
    step: '05',
    title: 'الاعتماد النهائي والإغلاق',
    owner: 'الإدارة التنفيذية والإدارة المالية',
    detail: 'الاعتماد التنفيذي النهائي للطلبات الكبرى وقيد الفاتورة أو التسوية بالدفتر العام.',
  },
];

const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  id: '',
  companyId: 'default',
  companyName: 'NOUB-CRM',
  companyTagline: '',
  legalName: '',
  taxId: '',
  commercialRegister: '',
  primaryDomain: '',
  hqLabel: 'المقر الرئيسي',
  currencyCode: 'EGP',
  timezone: 'UTC',
  logoUrl: '',
  departments: [],
  branches: [],
  projects: [],
  initialized: false,
  legacyZeroedAt: null,
  updatedBy: '',
  updatedAt: new Date().toISOString(),
};

export const OrgGovernanceView: React.FC<OrgGovernanceViewProps> = ({
  currentUser,
  onNavigateView,
  sectionMode = 'depts',
}) => {
  const [users, setUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [companySettings, setCompanySettings] = useState<CompanySettings>(
    () => getCompanySettingsLocal() || DEFAULT_COMPANY_SETTINGS
  );
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [activeSubTab, setActiveSubTab] = useState<'depts' | 'sop' | 'partners'>(sectionMode);

  useEffect(() => {
    setActiveSubTab(sectionMode);
  }, [sectionMode]);

  useEffect(() => {
    let mounted = true;
    Promise.all([loadAppUsersFromSupabase(), fetchCompanySettings(), loadSuppliers()]).then(
      ([loadedUsers, settings, loadedSuppliers]) => {
        if (!mounted) return;
        setUsers(loadedUsers);
        setCompanySettings(settings || DEFAULT_COMPANY_SETTINGS);
        setSuppliers(loadedSuppliers);
      }
    );
    return () => {
      mounted = false;
    };
  }, []);

  const canManageRoster =
    isSuperAdminAccount(currentUser) ||
    Boolean(currentUser.canViewAdminDetails) ||
    currentUser.rolePreset === 'hr' ||
    currentUser.rolePreset === 'owner_exec';

  const internalUsers = useMemo(
    () => users.filter((u) => u.accountType !== 'external_partner'),
    [users]
  );

  const externalPartnerUsers = useMemo(
    () => users.filter((u) => u.accountType === 'external_partner'),
    [users]
  );

  const dynamicDepartments = useMemo(() => {
    const configured = (companySettings?.departments || []).map((d, index) => {
      const title = typeof d === 'string' ? d : d.name;
      const id = typeof d === 'string' ? `dept-${index + 1}` : d.id || `dept-${index + 1}`;
      return {
        id,
        number: String(index + 1).padStart(2, '0'),
        title: String(title || ''),
      };
    });

    const seen = new Set(configured.map((d) => normalizeDepartmentName(d.title)));
    users.forEach((u) => {
      const deptName = normalizeDepartmentName(u.department);
      if (deptName && !seen.has(deptName) && u.accountType !== 'external_partner') {
        seen.add(deptName);
        configured.push({
          id: `dept-user-${configured.length + 1}`,
          number: String(configured.length + 1).padStart(2, '0'),
          title: deptName,
        });
      }
    });

    return configured;
  }, [companySettings?.departments, users]);

  const activeDeptsCount = useMemo(
    () =>
      dynamicDepartments.filter((d) =>
        internalUsers.some((u) => normalizeDepartmentName(u.department) === normalizeDepartmentName(d.title))
      ).length,
    [dynamicDepartments, internalUsers]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="royal-kpi-card royal-kpi-blue">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الأقسام والإدارات المعتمدة
              </p>
              <Building2 className="w-6 h-6 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums royal-kpi-value">
              {dynamicDepartments.length}
            </p>
            <p className="text-[11px] text-[var(--app-muted)]">
              {companySettings.companyName || 'تُدار من إعدادات تعريف الشركة'}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-sand">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الأعضاء الداخليون
              </p>
              <Users className="w-6 h-6 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums royal-kpi-value">
              {internalUsers.length}
            </p>
            <p className="text-[11px] text-[var(--app-muted)]">مسكنون عبر شاشة الصلاحيات</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-green">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الجهات والموردون الخارجيون
              </p>
              <Handshake className="w-6 h-6 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums royal-kpi-value">
              {externalPartnerUsers.length + suppliers.length}
            </p>
            <p className="text-[11px] text-[var(--app-muted)]">معزولون عن الهيكل الداخلي</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-red">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-danger)]">الإدارات النشطة حالياً</p>
              <Clock className="w-6 h-6 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums royal-kpi-value">
              {activeDeptsCount} من {dynamicDepartments.length}
            </p>
            <p className="text-[11px] text-[var(--app-muted)]">حسب توزيع المستخدمين المسجلين</p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
      </div>

      {canManageRoster && onNavigateView && (
        <div className="flex flex-wrap items-center justify-end gap-4">
          <button
            type="button"
            onClick={() => onNavigateView('company-setup')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>تعديل تعريف الشركة والأقسام</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateView('permissions')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            <span>فتح إدارة الصلاحيات والموظفين</span>
          </button>
        </div>
      )}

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

      {activeSubTab === 'depts' && (
        <>
          {dynamicDepartments.length === 0 ? (
            <div className="card-2027 p-8 text-center space-y-3">
              <Building2 className="w-10 h-10 text-[var(--app-muted)] mx-auto" />
              <h3 className="text-sm font-bold">لم يتم تعريف أقسام الشركة بعد</h3>
              <p className="text-xs text-[var(--app-muted)] max-w-md mx-auto">
                أضف الأقسام والإدارات الخاصة بشركتك من شاشة تعريف الشركة أو قم بتسكين الموظفين في شاشة الصلاحيات لتظهر هنا تلقائياً.
              </p>
              {canManageRoster && onNavigateView && (
                <button
                  type="button"
                  onClick={() => onNavigateView('company-setup')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة أقسام الشركة الآن</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {dynamicDepartments.map((dept) => {
                const members = internalUsers.filter(
                  (u) => normalizeDepartmentName(u.department) === normalizeDepartmentName(dept.title)
                );
                const hasMembers = members.length > 0;

                return (
                  <div key={dept.id} className="royal-dept-card flex flex-col justify-between">
                    <div>
                      <div
                        className={`px-4 py-3 flex items-center justify-between gap-3 ${
                          hasMembers ? 'royal-dept-header-green' : 'royal-dept-header-red'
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
                          <span>{hasMembers ? `${members.length} عضو` : 'بدون تسكين'}</span>
                        </span>
                      </div>

                      <div className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-3 pb-2.5 border-b border-[var(--app-border)]">
                          <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                            قسم تشغيلي معرف ضمن الهيكل التنظيمي للشركة.
                          </p>
                          {onNavigateView && (
                            <button
                              type="button"
                              onClick={() => onNavigateView('task-routing')}
                              className="royal-btn-green inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>مهام القسم</span>
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="divide-y divide-[var(--app-border)]">
                          {members.length === 0 ? (
                            <p className="py-1.5 text-xs text-[var(--app-muted)]">
                              لا يوجد موظفون مسكنون في هذا القسم بعد — يتم التسكين من شاشة الصلاحيات.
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
                                  {member.jobTitle || normalizeDepartmentName(member.department) || dept.title}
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
        </>
      )}

      {activeSubTab === 'partners' && (
        <div className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-border)] pb-3">
            <div className="flex items-center gap-2">
              <ExternalLink className="w-4 h-4 text-[var(--app-accent)]" />
              <div>
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  الجهات الخارجية والموردون المتعاقدون (External Partners)
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  جهات وموردون مسجلون في النظام ومنفصلون تماماً عن الموظفين الداخليين.
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-[var(--app-muted)]">
              {externalPartnerUsers.length + suppliers.length} جهة مسجلة
            </span>
          </div>

          {externalPartnerUsers.length === 0 && suppliers.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--app-muted)] space-y-2">
              <p>لا توجد جهات خارجية أو موردون مسجلون حتى الآن.</p>
              {onNavigateView && (
                <button
                  type="button"
                  onClick={() => onNavigateView('partners')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>فتح إدارة الشركاء</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {externalPartnerUsers.map((partner) => (
                <div
                  key={partner.id}
                  className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-[var(--app-text)]">
                        {stripJobTitleSuffix(partner.displayLabel)}
                      </h4>
                      <p className="text-[11px] font-semibold text-[var(--app-accent)] mt-0.5">
                        {partner.department || 'شريك خارجي'}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded border border-slate-500/30 text-[10px] font-semibold text-[var(--app-muted)] shrink-0">
                      حساب شريك
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--app-muted)] leading-relaxed">
                    {partner.adminNote || 'حساب شريك خارجي مرتبط ببوابة الشركاء.'}
                  </p>
                </div>
              ))}
              {suppliers.map((sup) => (
                <div
                  key={sup.id}
                  className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-[var(--app-text)]">{sup.name}</h4>
                      <p className="text-[11px] font-semibold text-[var(--app-accent)] mt-0.5">
                        {sup.category}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded border border-slate-500/30 text-[10px] font-semibold text-[var(--app-muted)] shrink-0">
                      مورد متعاقد
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--app-muted)] leading-relaxed">
                    {sup.notes || sup.contact_name || 'مورد مسجل في السجل المالي.'}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--app-muted)]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
          <span>
            تُدار بيانات الأقسام والموظفين ديناميكياً من شاشة تعريف الشركة وشاشة الصلاحيات بدون أي بيانات ثابتة.
          </span>
        </div>
      </div>
    </div>
  );
};
