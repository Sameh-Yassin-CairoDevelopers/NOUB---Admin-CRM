import React, { useEffect, useMemo, useState } from 'react';
import {
  Compass,
  Building2,
  Sparkles,
  Store,
  Search,
  Plus,
  RefreshCw,
  Eye,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  Layers,
  RotateCcw,
} from 'lucide-react';
import {
  deleteFutureProjectItem,
  loadFutureProjects,
  restoreFutureProjectToApprovedRecordApi,
  runFutureProjectsIsolationScanApi,
  saveFutureProjectItem,
  subscribeLocalDataChanged,
} from '../lib/dataService';
import type {
  FutureProjectGroup,
  FutureProjectRecord,
} from '../types/crm';
import { IconActionButton } from './IconActionButton';
import { RowInspectorModal, type InspectorField } from './RowInspectorModal';

interface FutureProjectsViewProps {
  canAdd?: boolean;
  canEdit?: boolean;
  isSuperAdmin?: boolean;
}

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
    label: 'منصة دارو (DARO) والسياحة',
    shortLabel: 'دارو DARO',
    headerClass: 'royal-card-header-indigo',
    kpiClass: 'royal-kpi-blue',
    description: 'ملف دارو وتأجير السيارات والفنادق والسياحة المعزول عن تشغيل 4B الحالي',
  },
  wikala: {
    label: 'منصة وكالة (WIKALA)',
    shortLabel: 'وكالة WIKALA',
    headerClass: 'royal-card-header-teal',
    kpiClass: 'royal-kpi-green',
    description: 'سوق النخبة الذكي والأصول والتطبيقات المؤجلة لما بعد إطلاق 4B',
  },
  kuwait_subsidiary: {
    label: 'الشركة المصرية الكويتية والتابعة',
    shortLabel: 'المصرية الكويتية والتابعة',
    headerClass: 'royal-card-header-amber',
    kpiClass: 'royal-kpi-red',
    description: 'الكيانات والهيكل التنظيمي والتوجهات الخاصة بالمصرية الكويتية والشركة التابعة',
  },
  future_ideas: {
    label: 'أفكار ومشاريع مستقبلية',
    shortLabel: 'أفكار ومشاريع مستقبلية',
    headerClass: 'royal-card-header-blue',
    kpiClass: 'royal-kpi-sand',
    description: 'أفكار التوسع والمبادرات المشتركة المعزولة للدراسة بعد استقرار 4B',
  },
};

const SOURCE_SECTION_LABELS: Record<FutureProjectRecord['sourceSection'], string> = {
  app: 'تطبيقات',
  project_def: 'تعريف مشاريع',
  deliverable: 'مسار استلام',
  team: 'فرق عمل',
  user_account: 'حسابات أدوار',
  tourism_supplier: 'موردو السياحة',
  task: 'مهام معزولة',
  task_checklist: 'بنود مهام',
  domain: 'دومينات محجوزة',
  provider: 'مزودون وتقنيات',
  decision: 'قرارات ومراجع',
  marketing_topic: 'مواضيع تسويق',
  approved_record: 'سجلات شركة',
  infra_handover: 'بنية تحتية ومقر',
  telecom_line: 'خطوط اتصالات',
  site: 'بوابات ومواقع',
  sla: 'اتفاقيات SLA',
  backup_job: 'نسخ احتياطي',
  operations_case: 'تشغيل وخدمة عملاء',
  legal_record: 'سجل قانوني',
  supplier: 'أطراف خارجية وموردون',
  ledger_entry: 'بند مالي / ميزانية',
  approval_request: 'طلب اعتماد',
  sop_stage: 'دورة التشغيل الموحدة',
  manual_idea: 'فكرة مضافة يدوياً',
};

type SourceCategoryFilter =
  | 'all'
  | 'tasks'
  | 'records_decisions'
  | 'apps_teams'
  | 'tourism_infra'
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
  if (filter === 'tourism_infra') {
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

export const FutureProjectsView: React.FC<FutureProjectsViewProps> = ({
  canAdd = true,
  canEdit = true,
  isSuperAdmin = false,
}) => {
  const [items, setItems] = useState<FutureProjectRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [groupFilter, setGroupFilter] = useState<'all' | FutureProjectGroup>('all');
  const [sourceFilter, setSourceFilter] = useState<SourceCategoryFilter>('all');
  const [search, setSearch] = useState('');
  const [scanning, setScanning] = useState(false);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newGroup, setNewGroup] = useState<FutureProjectGroup>('future_ideas');
  const [newTitle, setNewTitle] = useState('');
  const [newDetails, setNewDetails] = useState('');
  const [newOwner, setNewOwner] = useState('المشرف العام');
  const [newStatus, setNewStatus] = useState('فكرة للتقييم المستقبلي');
  const [savingNew, setSavingNew] = useState(false);

  const [editingItem, setEditingItem] = useState<FutureProjectRecord | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [inspected, setInspected] = useState<{
    title: string;
    subtitle?: string;
    statusLabel?: string;
    fields: InspectorField[];
  } | null>(null);

  const refresh = async () => {
    const rows = await loadFutureProjects();
    setItems(rows);
    setLoading(false);
  };

  useEffect(() => {
    refresh();
    const unsub = subscribeLocalDataChanged((entity) => {
      if (!entity || entity === 'future_projects') {
        loadFutureProjects().then(setItems).catch(() => {});
      }
    });
    return () => unsub();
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

  const handleRunAutoScan = async () => {
    if (!canEdit && !isSuperAdmin) return;
    setScanning(true);
    setBanner(null);
    try {
      const res = await runFutureProjectsIsolationScanApi();
      setItems(res.futureProjects || []);
      setBanner({
        ok: true,
        text:
          res.isolatedCount > 0 || res.cleanedCount > 0
            ? `تم فحص وعزل ${res.isolatedCount} بند جديد وتنظيف ${res.cleanedCount} إشارة مشتركة بنجاح، وأصبحت بيئة العمل النشطة مخصصة لـ 4B فقط.`
            : 'اكتمل الفحص التلقائي: بيئة التشغيل النشطة معزولة بالكامل لـ 4B ولا توجد بنود خارج النطاق غير معزولة.',
      });
    } catch (err: any) {
      setBanner({
        ok: false,
        text: err?.message || 'تعذر تنفيذ الفحص التلقائي حالياً.',
      });
    } finally {
      setScanning(false);
    }
  };

  const handleCreateIdea = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdd || !newTitle.trim()) return;
    setSavingNew(true);
    try {
      const now = new Date().toISOString();
      const record: FutureProjectRecord = {
        id: `fp-manual-${Date.now()}`,
        projectGroup: newGroup,
        sourceSection: 'manual_idea',
        sourceId: `manual-${Date.now()}`,
        title: newTitle.trim(),
        details: newDetails.trim() || 'مبادرة أو مشروع مستقبلي مسجل خارج نطاق 4B الحالي.',
        owner: newOwner.trim() || 'المشرف العام',
        status: newStatus.trim() || 'فكرة للتقييم المستقبلي',
        isolatedAt: now,
        updated_at: now,
      };
      const updated = await saveFutureProjectItem(record);
      setItems(updated);
      setNewTitle('');
      setNewDetails('');
      setShowAddForm(false);
      setBanner({ ok: true, text: 'تمت إضافة البند إلى قائمة المشاريع المستقبلية والأفكار.' });
    } catch (err: any) {
      setBanner({ ok: false, text: err?.message || 'تعذر حفظ الفكرة الجديدة.' });
    } finally {
      setSavingNew(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !canEdit) return;
    setSavingEdit(true);
    try {
      const updated = await saveFutureProjectItem({
        ...editingItem,
        title: editingItem.title.trim() || 'مشروع مستقبلي',
        details: editingItem.details.trim(),
        owner: editingItem.owner.trim() || 'المشرف العام',
        status: editingItem.status.trim() || 'معزول للمشاريع المستقبلية',
        updated_at: new Date().toISOString(),
      });
      setItems(updated);
      setEditingItem(null);
      setBanner({ ok: true, text: 'تم تحديث بيانات البند بنجاح.' });
    } catch (err: any) {
      setBanner({ ok: false, text: err?.message || 'تعذر تحديث البند.' });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!canEdit && !isSuperAdmin) return;
    const updated = await deleteFutureProjectItem(id);
    setItems(updated);
    setConfirmDeleteId(null);
  };

  const handleRestoreToApproved = async (item: FutureProjectRecord) => {
    if (!canEdit && !isSuperAdmin) return;
    try {
      const res = await restoreFutureProjectToApprovedRecordApi(item.id);
      setItems(res.futureProjects);
      setBanner({
        ok: true,
        text: `تمت استعادة «${item.title}» إلى سجل بيانات الشركة الرسمي بنجاح.`,
      });
    } catch (err: any) {
      setBanner({
        ok: false,
        text: err?.message || 'تعذر استعادة البند إلى بيانات الشركة.',
      });
    }
  };

  const openInspector = (item: FutureProjectRecord) => {
    const meta = GROUP_META[item.projectGroup] || GROUP_META.future_ideas;
    const fields: InspectorField[] = [
      { label: 'المشروع / المجموعة', value: meta.label },
      { label: 'مصدر العزل', value: SOURCE_SECTION_LABELS[item.sourceSection] || item.sourceSection },
      { label: 'الحالة الحالية', value: item.status },
      { label: 'المسؤول / المرجع', value: item.owner || 'المشرف العام' },
      { label: 'تاريخ العزل', value: String(item.isolatedAt || '').slice(0, 10) || '—', dir: 'ltr' },
      { label: 'المعرّف الأصلي', value: item.sourceId || item.id, dir: 'ltr' },
      { label: 'التفاصيل والملاحظات', value: item.details || '—', fullWidth: true },
    ];
    if (item.originalPayload && Object.keys(item.originalPayload).length > 0) {
      fields.push({
        label: 'البيانات الأصلية المحفوظة (للاسترجاع المستقبلي)',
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
              ملفات السياحة والطيران والفنادق وتأجير السيارات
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
              سوق النخبة والمزادات والتصاميم والأصول المؤجلة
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
              سجلات الكيان والشركة التكنولوجية التابعة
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
              مبادرات توسعية ومقترحات محفوظة للدراسة
            </p>
          </div>
        </button>
      </div>

      {/* Isolation Toolbar & Filter Controls */}
      <div className="card-2027 p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="text-sm sm:text-base font-bold text-[var(--app-heading)] flex items-center gap-2">
              <Layers className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
              <span>مساحة العزل والأفكار التوسعية (خارج تشغيل 4B الحالي)</span>
            </h2>
            <p className="text-xs text-[var(--app-muted)]">
              كل المهام والسجلات والبنود الخاصة بـ دارو ووكالة والمصرية الكويتية محفوظة هنا كاملة
              وبعيدة عن شاشات عمل 4B النشطة.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canAdd && (
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--app-success)] text-white text-xs font-bold shadow-xs hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة فكرة أو مشروع مستقبلي</span>
              </button>
            )}

            {(canEdit || isSuperAdmin) && (
              <button
                type="button"
                disabled={scanning}
                onClick={handleRunAutoScan}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--app-border-strong)] bg-[var(--app-surface-2)] hover:bg-[var(--app-surface)] text-[var(--app-heading)] text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
                <span>{scanning ? 'جاري الفحص والعزل...' : 'فحص وعزل تلقائي لغير 4B'}</span>
              </button>
            )}
          </div>
        </div>

        {banner && (
          <div
            className={`px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
              banner.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                : 'bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-300'
            }`}
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{banner.text}</span>
            </span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="إغلاق التنبيه"
              className="p-1 rounded-md hover:bg-black/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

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
              placeholder="ابحث داخل المشاريع المستقبلية (دارو، وكالة، المصرية الكويتية، موردون، مهام)..."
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
            <option value="tourism_infra">موردو السياحة والنطاقات والمزودون</option>
            <option value="manual">الأفكار المضافة يدوياً</option>
          </select>
        </div>

        {/* Add Form */}
        {showAddForm && (
          <form
            onSubmit={handleCreateIdea}
            className="p-4 rounded-2xl border border-[var(--app-border-strong)] bg-[var(--app-surface-2)]/50 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-[var(--app-heading)]">
                إضافة بند أو فكرة لمحفظة المشاريع المستقبلية
              </h3>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="p-1 rounded-lg text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  التصنيف / المشروع
                </label>
                <select
                  value={newGroup}
                  onChange={(e) => setNewGroup(e.target.value as FutureProjectGroup)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {(Object.keys(GROUP_META) as FutureProjectGroup[]).map((g) => (
                    <option key={g} value={g}>
                      {GROUP_META[g].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  المسؤول / الجهة
                </label>
                <input
                  type="text"
                  value={newOwner}
                  onChange={(e) => setNewOwner(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  الحالة
                </label>
                <input
                  type="text"
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                عنوان المشروع أو الفكرة
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="مثال: خطة إطلاق المرحلة الأولى من سوق وكالة بعد استقرار 4B"
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                التفاصيل والمتطلبات
              </label>
              <textarea
                rows={2}
                value={newDetails}
                onChange={(e) => setNewDetails(e.target.value)}
                placeholder="اكتب وصف الفكرة أو المتطلبات التعاقدية أو التقنية المستقبلية..."
                className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="px-3.5 py-2 rounded-xl border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingNew}
                className="px-4 py-2 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {savingNew ? 'جاري الحفظ...' : 'حفظ في المشاريع المستقبلية'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="card-2027 p-8 text-center text-xs font-semibold text-[var(--app-muted)]">
          جاري تحميل سجل المشاريع المستقبلية والأفكار...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="card-2027 p-8 text-center space-y-2">
          <p className="text-sm font-bold text-[var(--app-heading)]">
            لا توجد بنود مطابقة للتصفية الحالية
          </p>
          <p className="text-xs text-[var(--app-muted)]">
            يمكنك تغيير الفلتر أو إضافة فكرة مستقبلية جديدة أو تشغيل الفحص التلقائي لغير 4B.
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
                      <span>الحالة: {item.status || 'معزول للمستقبل'}</span>
                      <span>·</span>
                      <span>المسؤول: {item.owner || 'المشرف العام'}</span>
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
                      label="عرض التفاصيل والبيانات الأصلية"
                      tone="blue"
                      size="sm"
                      onClick={() => openInspector(item)}
                    />
                    {(canEdit || isSuperAdmin) && item.sourceSection === 'approved_record' && (
                      <IconActionButton
                        icon={RotateCcw}
                        label="استعادة إلى بيانات الشركة"
                        tone="emerald"
                        size="sm"
                        onClick={() => handleRestoreToApproved(item)}
                      />
                    )}
                    {(canEdit || isSuperAdmin) && (
                      <IconActionButton
                        icon={Pencil}
                        label="تعديل البيانات أو تغيير المشروع"
                        tone="amber"
                        size="sm"
                        onClick={() => setEditingItem({ ...item })}
                      />
                    )}
                    {(canEdit || isSuperAdmin) &&
                      (confirmDeleteId === item.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="px-2 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold cursor-pointer"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded-lg border border-[var(--app-border)] text-[11px] font-semibold cursor-pointer"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <IconActionButton
                          icon={Trash2}
                          label="حذف من المشاريع المستقبلية"
                          tone="red"
                          size="sm"
                          onClick={() => setConfirmDeleteId(item.id)}
                        />
                      ))}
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

      {/* Edit Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingItem(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl bg-[var(--app-surface)] text-[var(--app-text)] border border-[var(--app-border)] rounded-2xl shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold">تعديل بند المشاريع المستقبلية</h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1.5 rounded-lg text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    المجموعة / المشروع
                  </label>
                  <select
                    value={editingItem.projectGroup}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        projectGroup: e.target.value as FutureProjectGroup,
                      })
                    }
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]"
                  >
                    {(Object.keys(GROUP_META) as FutureProjectGroup[]).map((g) => (
                      <option key={g} value={g}>
                        {GROUP_META[g].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    الحالة
                  </label>
                  <input
                    type="text"
                    value={editingItem.status}
                    onChange={(e) => setEditingItem({ ...editingItem, status: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  المسؤول / المرجع
                </label>
                <input
                  type="text"
                  value={editingItem.owner}
                  onChange={(e) => setEditingItem({ ...editingItem, owner: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  العنوان
                </label>
                <input
                  type="text"
                  required
                  value={editingItem.title}
                  onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  التفاصيل والملاحظات
                </label>
                <textarea
                  rows={4}
                  value={editingItem.details}
                  onChange={(e) => setEditingItem({ ...editingItem, details: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-3.5 py-2 rounded-xl border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
