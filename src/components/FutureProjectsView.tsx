import React, { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Building2,
  Sparkles,
  Store,
  Search,
  Eye,
  Layers,
  Lock,
} from 'lucide-react';
import {
  loadFutureProjects,
  subscribeLocalDataChanged,
} from '../lib/dataService';
import type {
  FutureProjectGroup,
  FutureProjectRecord,
} from '../types/crm';
import { IconActionButton } from './IconActionButton';
import { RowInspectorModal, type InspectorField } from './RowInspectorModal';

const GROUP_META: Record<
  FutureProjectGroup,
  {
    label: string;
    shortLabel: string;
    headerClass: string;
    kpiClass: string;
    description: string;
  }
> = {
  daro: {
    label: 'منصة دارو (DARO)',
    shortLabel: 'دارو DARO',
    headerClass: 'royal-card-header-indigo',
    kpiClass: 'royal-kpi-blue',
    description: 'سجل معلوماتي مرجعي معزول لمنصة دارو خارج نطاق تشغيل 4B الحالي',
  },
  wikala: {
    label: 'منصة وكالة (WIKALA)',
    shortLabel: 'وكالة WIKALA',
    headerClass: 'royal-card-header-teal',
    kpiClass: 'royal-kpi-green',
    description: 'سجل معلوماتي مرجعي للمتطلبات والأصول المؤجلة لما بعد استقرار 4B',
  },
  kuwait_subsidiary: {
    label: 'الشركة المصرية الكويتية والتابعة',
    shortLabel: 'المصرية الكويتية والتابعة',
    headerClass: 'royal-card-header-amber',
    kpiClass: 'royal-kpi-red',
    description: 'سجلات مرجعية معزولة تخص الكيان والشركة التابعة خارج التشغيل النشط',
  },
  future_ideas: {
    label: 'أفكار ومشاريع مستقبلية',
    shortLabel: 'أفكار ومشاريع مستقبلية',
    headerClass: 'royal-card-header-blue',
    kpiClass: 'royal-kpi-sand',
    description: 'أفكار التوسع والمبادرات المرجعية المعزولة للاطلاع فقط',
  },
};

const SOURCE_SECTION_LABELS: Record<FutureProjectRecord['sourceSection'], string> = {
  app: 'تطبيقات مؤجلة',
  project_def: 'تعريف مشاريع مؤجلة',
  deliverable: 'مسارات تسليم مؤجلة',
  team: 'أدوار وفرق معزولة',
  user_account: 'حسابات معزولة',
  tourism_supplier: 'سجلات مرجعية معزولة (دارو)',
  task: 'مهام معزولة',
  task_checklist: 'بنود مهام معزولة',
  domain: 'نطاقات معزولة',
  provider: 'مزودون معزولون',
  decision: 'قرارات ومراجع',
  marketing_topic: 'مواضيع تسويق معزولة',
  approved_record: 'سجلات شركة معزولة',
  infra_handover: 'بنية تحتية ومقر',
  telecom_line: 'خطوط اتصالات',
  site: 'بوابات ومواقع',
  sla: 'اتفاقيات SLA',
  backup_job: 'نسخ احتياطي',
  operations_case: 'حالات تشغيل معزولة',
  legal_record: 'سجل قانوني معزول',
  supplier: 'جهات وموردون معزولون',
  ledger_entry: 'بند مالي معزول',
  approval_request: 'طلب اعتماد معزول',
  sop_stage: 'مرحلة تشغيل معزولة',
  marketing_tranche: 'دفعة تسويق معزولة',
  manual_idea: 'فكرة مرجعية مسجلة',
};

type SourceCategoryFilter =
  | 'all'
  | 'tasks'
  | 'records_decisions'
  | 'apps_teams'
  | 'infra_refs'
  | 'manual';

function matchesSourceCategory(
  section: FutureProjectRecord['sourceSection'],
  filter: SourceCategoryFilter
): boolean {
  if (filter === 'all') return true;
  if (filter === 'tasks') return section === 'task' || section === 'task_checklist';
  if (filter === 'records_decisions') {
    return section === 'approved_record' || section === 'decision' || section === 'marketing_topic';
  }
  if (filter === 'apps_teams') {
    return (
      section === 'app' ||
      section === 'project_def' ||
      section === 'deliverable' ||
      section === 'team' ||
      section === 'user_account'
    );
  }
  if (filter === 'infra_refs') {
    return (
      section === 'tourism_supplier' ||
      section === 'domain' ||
      section === 'provider' ||
      section === 'infra_handover' ||
      section === 'telecom_line' ||
      section === 'site' ||
      section === 'sla' ||
      section === 'backup_job'
    );
  }
  if (filter === 'manual') return section === 'manual_idea';
  return true;
}

export const FutureProjectsView: React.FC = () => {
  const [items, setItems] = useState<FutureProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [groupFilter, setGroupFilter] = useState<'all' | FutureProjectGroup>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceCategoryFilter>('all');
  const [search, setSearch] = useState('');

  const [inspected, setInspected] = useState<{
    title: string;
    subtitle?: string;
    statusLabel?: string;
    fields: InspectorField[];
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    loadFutureProjects()
      .then((rows) => {
        if (!mounted) return;
        setItems(rows);
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });
    const unsub = subscribeLocalDataChanged((entity) => {
      if (!entity || entity === 'future_projects') {
        loadFutureProjects().then(setItems).catch(() => {});
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const countsByGroup = useMemo(() => {
    const counts: Record<FutureProjectGroup, number> = {
      daro: 0,
      wikala: 0,
      kuwait_subsidiary: 0,
      future_ideas: 0,
    };
    for (const item of items) {
      const g = item.projectGroup in counts ? item.projectGroup : 'future_ideas';
      counts[g] += 1;
    }
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (groupFilter !== 'all' && item.projectGroup !== groupFilter) return false;
      if (!matchesSourceCategory(item.sourceSection, sourceFilter)) return false;
      if (!q) return true;
      return `${item.title} ${item.details} ${item.owner} ${item.status} ${item.sourceId} ${
        SOURCE_SECTION_LABELS[item.sourceSection] || ''
      }`
        .toLowerCase()
        .includes(q);
    });
  }, [items, groupFilter, sourceFilter, search]);

  const openInspector = (item: FutureProjectRecord) => {
    const meta = GROUP_META[item.projectGroup] || GROUP_META.future_ideas;
    const fields: InspectorField[] = [
      { label: 'المشروع / المجموعة', value: meta.label },
      { label: 'مصدر العزل', value: SOURCE_SECTION_LABELS[item.sourceSection] || item.sourceSection },
      { label: 'الحالة المرجعية', value: item.status },
      { label: 'المسؤول / المرجع', value: item.owner || 'المشرف العام' },
      { label: 'تاريخ العزل', value: String(item.isolatedAt || '').slice(0, 10) || '—', dir: 'ltr' },
      { label: 'المعرّف الأصلي', value: item.sourceId || item.id, dir: 'ltr' },
      { label: 'التفاصيل والملاحظات', value: item.details || '—', fullWidth: true },
    ];
    if (item.originalPayload && Object.keys(item.originalPayload).length > 0) {
      fields.push({
        label: 'البيانات المرجعية المحفوظة (للقراءة فقط)',
        value: JSON.stringify(item.originalPayload, null, 2),
        fullWidth: true,
        dir: 'ltr',
      });
    }
    setInspected({
      title: item.title,
      subtitle: `${meta.label} · ${SOURCE_SECTION_LABELS[item.sourceSection] || item.sourceSection}`,
      statusLabel: item.status,
      fields,
    });
  };

  return (
    <div className="space-y-4">
      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => setGroupFilter((prev) => (prev === 'daro' ? 'all' : 'daro'))}
          className={`royal-kpi-card ${GROUP_META.daro.kpiClass} text-right cursor-pointer ${
            groupFilter === 'daro' ? 'ring-2 ring-[var(--app-accent)]' : ''
          }`}
        >
          <div className="royal-kpi-bar" />
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--app-muted)]">منصة دارو (DARO)</span>
              <Compass className="w-4 h-4 royal-kpi-icon" />
            </div>
            <div className="text-2xl font-extrabold tabular-nums royal-kpi-value">
              {countsByGroup.daro}
            </div>
            <p className="text-[11px] text-[var(--app-muted)] truncate">
              بيانات مرجعية معزولة خارج التشغيل النشط
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setGroupFilter((prev) => (prev === 'wikala' ? 'all' : 'wikala'))}
          className={`royal-kpi-card ${GROUP_META.wikala.kpiClass} text-right cursor-pointer ${
            groupFilter === 'wikala' ? 'ring-2 ring-[var(--app-success)]' : ''
          }`}
        >
          <div className="royal-kpi-bar" />
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--app-muted)]">منصة وكالة (WIKALA)</span>
              <Store className="w-4 h-4 royal-kpi-icon" />
            </div>
            <div className="text-2xl font-extrabold tabular-nums royal-kpi-value">
              {countsByGroup.wikala}
            </div>
            <p className="text-[11px] text-[var(--app-muted)] truncate">
              سجلات وأصول مؤجلة خارج تشغيل 4B الحالي
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            setGroupFilter((prev) => (prev === 'kuwait_subsidiary' ? 'all' : 'kuwait_subsidiary'))
          }
          className={`royal-kpi-card ${GROUP_META.kuwait_subsidiary.kpiClass} text-right cursor-pointer ${
            groupFilter === 'kuwait_subsidiary' ? 'ring-2 ring-[var(--app-danger)]' : ''
          }`}
        >
          <div className="royal-kpi-bar" />
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--app-muted)]">
                المصرية الكويتية والتابعة
              </span>
              <Building2 className="w-4 h-4 royal-kpi-icon" />
            </div>
            <div className="text-2xl font-extrabold tabular-nums royal-kpi-value">
              {countsByGroup.kuwait_subsidiary}
            </div>
            <p className="text-[11px] text-[var(--app-muted)] truncate">
              سجلات الكيان والشركة التكنولوجية التابعة (مرجع)
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setGroupFilter((prev) => (prev === 'future_ideas' ? 'all' : 'future_ideas'))}
          className={`royal-kpi-card ${GROUP_META.future_ideas.kpiClass} text-right cursor-pointer ${
            groupFilter === 'future_ideas' ? 'ring-2 ring-[var(--app-gold)]' : ''
          }`}
        >
          <div className="royal-kpi-bar" />
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--app-muted)]">
                أفكار ومشاريع مستقبلية
              </span>
              <Sparkles className="w-4 h-4 royal-kpi-icon" />
            </div>
            <div className="text-2xl font-extrabold tabular-nums royal-kpi-value">
              {countsByGroup.future_ideas}
            </div>
            <p className="text-[11px] text-[var(--app-muted)] truncate">
              مبادرات توسعية ومقترحات محفوظة للاطلاع فقط
            </p>
          </div>
        </button>
      </div>

      {/* Read-Only Informational Directory Controls */}
      <div className="card-2027 p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm sm:text-base font-bold text-[var(--app-heading)] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
              <span>السجل المعلوماتي للمشاريع المستقبلية (خارج نطاق 4B — قراءة فقط)</span>
            </h2>
            <p className="text-xs text-[var(--app-muted)]">
              جميع السجلات المرجعية لـ دارو ووكالة والمصرية الكويتية محفوظة هنا للاطلاع فقط للمصرح لهم، دون أي مسار تشغيل نشط أو تعديل داخل النظام.
            </p>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-bold text-[var(--app-muted)] whitespace-nowrap">
            <Lock className="w-3.5 h-3.5 text-[var(--app-accent)]" />
            <span>وضع معلوماتي للقراءة فقط</span>
          </div>
        </div>

        {/* Group Segmented Tabs */}
        <div className="ui-tab-bar">
          <button
            type="button"
            onClick={() => setGroupFilter('all')}
            className={`ui-tab-btn ${groupFilter === 'all' ? 'ui-tab-btn-active' : ''}`}
          >
            <span>الكل</span>
            <span className="font-mono tabular-nums opacity-85">({items.length})</span>
          </button>
          {(Object.keys(GROUP_META) as FutureProjectGroup[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setGroupFilter(key)}
              className={`ui-tab-btn ${groupFilter === key ? 'ui-tab-btn-active' : ''}`}
            >
              <span>{GROUP_META[key].shortLabel}</span>
              <span className="font-mono tabular-nums opacity-85">({countsByGroup[key]})</span>
            </button>
          ))}
        </div>

        {/* Search & Source Category Filter */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث داخل السجل المرجعي للمشاريع المستقبلية (دارو، وكالة، المصرية الكويتية)..."
              className="w-full pr-9 pl-3 py-2 text-xs rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] focus:outline-none focus:border-[var(--app-accent)]"
            />
          </div>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as SourceCategoryFilter)}
            aria-label="تصفية حسب مصدر البيانات"
            className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] focus:outline-none focus:border-[var(--app-accent)]"
          >
            <option value="all">جميع المصادر ({items.length})</option>
            <option value="tasks">المهام وبنود التنفيذ المعزولة</option>
            <option value="records_decisions">السجلات المعتمدة والقرارات والتسويق</option>
            <option value="apps_teams">التطبيقات وفرق العمل والتسليمات</option>
            <option value="infra_refs">مراجع البنية والنطاقات المعزولة</option>
            <option value="manual">الأفكار المرجعية المسجلة</option>
          </select>
        </div>
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="card-2027 p-8 text-center text-xs font-semibold text-[var(--app-muted)]">
          جاري تحميل السجل المرجعي للمشاريع المستقبلية...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="card-2027 p-8 text-center space-y-2">
          <p className="text-sm font-bold text-[var(--app-heading)]">
            لا توجد بنود مطابقة للتصفية الحالية
          </p>
          <p className="text-xs text-[var(--app-muted)]">
            يمكنك تعديل البحث أو اختيار مجموعة أخرى للاطلاع على السجلات المرجعية.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredItems.map((item, idx) => {
            const meta = GROUP_META[item.projectGroup] || GROUP_META.future_ideas;
            const sourceLabel = SOURCE_SECTION_LABELS[item.sourceSection] || item.sourceSection;
            const isolatedDate = String(item.isolatedAt || '').slice(0, 10) || '—';

            return (
              <article key={item.id} className="royal-task-card flex flex-col justify-between">
                <div>
                  <div
                    className={`${meta.headerClass} rounded-t-[15px] px-4 py-3 flex items-center justify-between gap-2`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="royal-dept-num-badge w-6 h-6 rounded-full text-[11px] font-mono font-extrabold tabular-nums inline-flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <span className="text-xs font-bold truncate">{meta.shortLabel}</span>
                    </div>
                    <span className="text-[11px] font-semibold opacity-95 shrink-0">
                      {sourceLabel}
                    </span>
                  </div>

                  <div className="p-4 space-y-2.5">
                    <h3 className="text-sm font-bold text-[var(--app-heading)] leading-snug">
                      {item.title}
                    </h3>

                    {item.details && (
                      <p className="text-xs text-[var(--app-muted)] leading-relaxed line-clamp-3">
                        {item.details}
                      </p>
                    )}

                    <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-medium text-[var(--app-muted)]">
                      <span>الحالة: {item.status || 'مرجع معزول'}</span>
                      <span>·</span>
                      <span>المرجع: {item.owner || 'المشرف العام'}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums" dir="ltr">
                        {isolatedDate}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-[var(--app-border)] flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-[var(--app-muted)] truncate" dir="ltr">
                    {item.sourceId}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <IconActionButton
                      icon={Eye}
                      label="عرض التفاصيل المرجعية"
                      tone="blue"
                      size="sm"
                      onClick={() => openInspector(item)}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Inspector Modal */}
      {inspected && (
        <RowInspectorModal
          open={Boolean(inspected)}
          onClose={() => setInspected(null)}
          title={inspected.title}
          subtitle={inspected.subtitle}
          statusLabel={inspected.statusLabel}
          statusTone="neutral"
          fields={inspected.fields}
        />
      )}
    </div>
  );
};
