import React, { useEffect, useState } from 'react';
import {
  Megaphone,
  CalendarDays,
  Users,
  CheckCircle2,
  ClipboardList,
  Save,
  Lock,
  Receipt,
  LayoutGrid,
  List,
  Plus,
  TrendingUp,
} from 'lucide-react';
import {
  MARKETING_ROLLOUT_SCHEDULE,
  MARKETING_TEAM_MEMBERS,
} from '../data/meshawirMasterData';
import {
  getMarketingAppProgressLocal,
  loadMarketingAppProgress,
  loadMarketingTopics,
  saveMarketingAppProgress,
  saveMarketingTopic,
} from '../lib/dataService';
import type {
  AppUserAccount,
  MarketingAppProgressRecord,
  MarketingTopicItem,
  ViewId,
} from '../types/crm';
import { RowInspectorModal, type InspectorField } from './RowInspectorModal';

interface MarketingWorkspaceViewProps {
  sectionMode?: 'team-topics' | 'budget';
  canEdit?: boolean;
  canViewCosts?: boolean;
  currentUser?: AppUserAccount;
  onNavigateView?: (view: ViewId) => void;
}

const TOPIC_STATUS_OPTIONS: MarketingTopicItem['status'][] = [
  'معلق',
  'جاري التجهيز',
  'معتمد للنشر',
  'تم النشر',
];

const STATUS_BADGE: Record<MarketingTopicItem['status'], string> = {
  'معلق': 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'جاري التجهيز': 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  'معتمد للنشر': 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  'تم النشر': 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
};

const BUDGET_ALLOCATION_ROWS = [
  {
    id: 'bdg-1',
    phase: 'الربع الأول (ديسمبر – فبراير)',
    focus: 'إطلاق أسماء التطبيقات الثلاثة (4B، WIKALA، DARO)',
    monthlyEgp: 3750,
    quarterlyEgp: 11250,
    owner: 'محمد محسن (مسؤول التسويق والدعاية)',
    notes: 'تأسيس الهوية البصرية والحملة التعريفية للـ 3 تطبيقات',
  },
  {
    id: 'bdg-2',
    phase: 'الربع الثاني (مارس – مايو)',
    focus: 'تركيز حملات استقطاب العملاء والكباتن لتطبيق 4B الموحد',
    monthlyEgp: 3750,
    quarterlyEgp: 11250,
    owner: 'محمد محسن + فريق التسويق والدعاية',
    notes: 'استدامة الدعاية وتنشيط التحميلات والأكواد الترويجية',
  },
  {
    id: 'bdg-3',
    phase: 'الربع الثالث (يونيو – أغسطس)',
    focus: 'توسيع النطاق وحملات التهيئة التدريجية لـ WIKALA',
    monthlyEgp: 3750,
    quarterlyEgp: 11250,
    owner: 'محمد محسن + فريق التسويق والدعاية',
    notes: 'مرتبط بجاهزية التشغيل وإقرار الإدارة العليا',
  },
  {
    id: 'bdg-4',
    phase: 'الربع الرابع (سبتمبر – نوفمبر)',
    focus: 'استدامة شاملة + حملات DARO للزوار والسياح',
    monthlyEgp: 3750,
    quarterlyEgp: 11250,
    owner: 'محمد محسن + فريق التسويق والدعاية',
    notes: 'تقييم العائد السنوي وتجديد التعاقد بعد 12 شهراً',
  },
];

export const MarketingWorkspaceView: React.FC<MarketingWorkspaceViewProps> = ({
  sectionMode = 'team-topics',
  canEdit = true,
  canViewCosts = false,
  currentUser,
  onNavigateView,
}) => {
  const [topics, setTopics] = useState<MarketingTopicItem[]>([]);
  const [appProgress, setAppProgress] = useState<MarketingAppProgressRecord[]>(() =>
    getMarketingAppProgressLocal()
  );
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [savingProgId, setSavingProgId] = useState<string | null>(null);
  const [savedProgId, setSavedProgId] = useState<string | null>(null);
  const [topicsLayout, setTopicsLayout] = useState<'cards' | 'table'>('cards');
  const [mktTab, setMktTab] = useState<'topics' | 'progress' | 'team-plan'>('topics');
  const [showAddTopic, setShowAddTopic] = useState(false);
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicApp, setNewTopicApp] = useState('4B');
  const [newTopicMonth, setNewTopicMonth] = useState('ديسمبر (شهر 12)');
  const [newTopicOwner, setNewTopicOwner] = useState('محمد محسن + فريق التسويق والدعاية');
  const [newTopicNotes, setNewTopicNotes] = useState('');
  const [inspected, setInspected] = useState<{
    title: string;
    subtitle?: string;
    fields: InspectorField[];
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([loadMarketingTopics(), loadMarketingAppProgress()]).then(([rows, progRows]) => {
      if (mounted) {
        setTopics(rows);
        setAppProgress(progRows);
        setLoading(false);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleTopicChange = (
    id: string,
    patch: Partial<Pick<MarketingTopicItem, 'status' | 'notes' | 'owner'>>
  ) => {
    setTopics((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleSaveTopic = async (topic: MarketingTopicItem) => {
    if (!canEdit) return;
    setSavingId(topic.id);
    const updated = await saveMarketingTopic(topic);
    setTopics(updated);
    setSavingId(null);
    setSavedId(topic.id);
    setTimeout(() => setSavedId((curr) => (curr === topic.id ? null : curr)), 2500);
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !newTopicTitle.trim()) return;
    const nextNum =
      topics.reduce((max, t) => Math.max(max, Number(t.topicNumber || 0)), 0) + 1;
    const newItem: MarketingTopicItem = {
      id: `mkt-topic-${Date.now()}`,
      topicNumber: nextNum,
      title: newTopicTitle.trim(),
      targetApp: newTopicApp,
      rolloutMonth: newTopicMonth.trim() || 'ديسمبر (شهر 12)',
      owner: newTopicOwner.trim() || 'محمد محسن',
      status: 'جاري التجهيز',
      notes: newTopicNotes.trim(),
    };
    const updated = await saveMarketingTopic(newItem);
    setTopics(updated);
    setNewTopicTitle('');
    setNewTopicNotes('');
    setShowAddTopic(false);
  };

  const handleAppProgressChange = (
    id: string,
    patch: Partial<MarketingAppProgressRecord>
  ) => {
    setAppProgress((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const handleSaveAppProgress = async (record: MarketingAppProgressRecord) => {
    if (!canEdit) return;
    setSavingProgId(record.id);
    const next = await saveMarketingAppProgress({
      ...record,
      updatedBy: currentUser?.displayLabel.split('—')[0].trim() || record.updatedBy,
    });
    setAppProgress(next);
    setSavingProgId(null);
    setSavedProgId(record.id);
    setTimeout(() => setSavedProgId((curr) => (curr === record.id ? null : curr)), 2500);
  };

  // BUDGET VIEW (Strictly gated by canViewCosts)
  if (sectionMode === 'budget') {
    if (!canViewCosts) {
      return (
        <div className="card-2027 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold">غير مصرح بالاطلاع على تكاليف وميزانية الدعاية</h3>
          <p className="text-xs text-[var(--app-muted)] max-w-md mx-auto leading-relaxed">
            هذه الشاشة مخصصة حصرياً لمسؤول التسويق والدعاية (محمد محسن)، مدير المالية (هاني)، ومالك الشركة (فهد)، ومسؤول التكنولوجيا (سامح ياسين).
            يمكن للمساعدين متابعة خطة النشر والمواضيع المعلقة بدون الأرقام المالية.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card-2027 p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[var(--app-muted)] font-medium">قيمة عقد الدعاية السنوي</p>
              <Receipt className="w-4 h-4 text-[var(--app-accent)]" />
            </div>
            <p className="text-3xl font-bold font-mono tabular-nums text-[var(--app-accent)] mt-2">
              45,000 ج.م
            </p>
            <p className="text-xs text-[var(--app-muted)] mt-1">عقد سنوي موثق لمدة 12 شهراً</p>
          </div>

          <div className="card-2027 p-5">
            <p className="text-xs text-[var(--app-muted)] font-medium">المتوسط الشهري للعقد</p>
            <p className="text-3xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-2">
              3,750 ج.م
            </p>
            <p className="text-xs text-[var(--app-muted)] mt-1">يشمل الـ 4 أفراد وخطة الاستدامة</p>
          </div>

          <div className="card-2027 p-5">
            <p className="text-xs text-[var(--app-muted)] font-medium">حالة السداد والتعاقد</p>
            <p className="text-xl font-bold mt-2">ساري · مسجل في سجل السداد</p>
            <p className="text-xs text-[var(--app-muted)] mt-1">إشراف محمد محسن + اعتماد مالي هاني</p>
          </div>
        </div>

        <section className="card-2027 overflow-hidden">
          <div className="p-5 border-b border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">التوزيع المالي الربع سنوي لميزانية الدعاية (45,000 ج.م / عام)</h3>
              <p className="text-xs text-[var(--app-muted)] mt-0.5">
                اضغط على أي ربع سنوي لعرض بطاقة التفاصيل
              </p>
            </div>
            {onNavigateView && (
              <button
                type="button"
                onClick={() => onNavigateView('approvals')}
                className="text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
              >
                رفع طلب دفعة مالية جديدة للاعتماد ←
              </button>
            )}
          </div>

          <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
            {BUDGET_ALLOCATION_ROWS.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={() =>
                  setInspected({
                    title: row.phase,
                    subtitle: row.focus,
                    fields: [
                      { label: 'الفترة الزمنية', value: row.phase },
                      { label: 'المستهدف التسويقي', value: row.focus },
                      { label: 'المخصص الشهري', value: `${row.monthlyEgp.toLocaleString('en-US')} ج.م` },
                      { label: 'إجمالي الربع', value: `${row.quarterlyEgp.toLocaleString('en-US')} ج.م` },
                      { label: 'المسؤول', value: row.owner },
                      { label: 'ملاحظات التنفيذ', value: row.notes, fullWidth: true },
                    ],
                  })
                }
                className="card-2027 card-2027-interactive p-4 text-right space-y-2 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--app-accent)]">{row.phase}</span>
                  <span className="text-sm font-bold font-mono tabular-nums">
                    {row.quarterlyEgp.toLocaleString('en-US')} ج.م
                  </span>
                </div>
                <p className="text-sm font-bold leading-snug">{row.focus}</p>
                <p className="text-xs text-[var(--app-muted)]">{row.notes}</p>
              </button>
            ))}
          </div>
        </section>

        <RowInspectorModal
          open={Boolean(inspected)}
          onClose={() => setInspected(null)}
          title={inspected?.title || ''}
          subtitle={inspected?.subtitle}
          fields={inspected?.fields || []}
        />
      </div>
    );
  }

  // DEFAULT TEAM & TOPICS VIEW (Strictly no money figures here!)
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-medium">فريق الدعاية المعيّن</p>
          <p className="text-2xl font-bold mt-1 tabular-nums">{MARKETING_TEAM_MEMBERS.length} أفراد</p>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-semibold">
            بقيادة محمد محسن (مسؤول التسويق والدعاية)
          </p>
        </div>

        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-medium">مدة التعاقد والخطة</p>
          <p className="text-2xl font-bold mt-1 tabular-nums">12 شهراً</p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">نشر متتابع ثم استدامة طوال العام</p>
        </div>

        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-medium">التطبيقات المستهدفة (3)</p>
          <p className="text-xl font-bold text-[var(--app-accent)] mt-1 font-mono" dir="ltr">
            4B · WIKALA · DARO
          </p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">التسلسل: ديسمبر ← يناير ← فبراير</p>
        </div>

        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-medium">المواضيع والحملات المسجلة</p>
          <p className="text-2xl font-bold mt-1 tabular-nums">{topics.length || 4} بنود</p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">
            {topics.filter((t) => t.status === 'تم النشر').length} منجز ·{' '}
            {topics.filter((t) => t.status !== 'تم النشر').length} قيد المتابعة
          </p>
        </div>
      </div>

      {/* Internal Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[var(--app-surface-2)] rounded-xl border border-[var(--app-border)] overflow-x-auto">
          {[
            { id: 'topics' as const, label: `المواضيع والحملات (${topics.length})` },
            { id: 'progress' as const, label: 'تقدم التطبيقات الثلاثة' },
            { id: 'team-plan' as const, label: `الفريق وخطة 12 شهراً (${MARKETING_TEAM_MEMBERS.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMktTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mktTab === tab.id
                  ? 'bg-[var(--app-accent)] text-white shadow-xs'
                  : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live App Campaign Progress Tracker (visible to Fahd / Sameh / Marketing) */}
      {mktTab === 'progress' && (
        <section className="card-2027 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--app-accent)]" />
            <div>
              <h2 className="text-sm font-bold">
                تقرير تقدم الحملات للتطبيقات الثلاثة (محدّث لمالك الشركة فهد ومسؤول التكنولوجيا سامح ياسين)
              </h2>
              <p className="text-[11px] text-[var(--app-muted)]">
                يقوم فريق الدعاية بتحديث نسبة التنفيذ وعدد المواد المنشورة والمشتركين لكل تطبيق مباشرة.
              </p>
            </div>
          </div>
          {onNavigateView && canEdit && (
            <button
              type="button"
              onClick={() => onNavigateView('approvals')}
              className="text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
            >
              طلب اعتماد حملة / ميزانية ←
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {appProgress.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-[var(--app-accent)]">
                    {item.appCode}
                  </span>
                  <h3 className="text-sm font-bold">{item.appName}</h3>
                </div>
                <span className="text-lg font-extrabold font-mono tabular-nums text-[var(--app-accent)]">
                  {item.progressPct}%
                </span>
              </div>

              <div className="h-2 w-full bg-[var(--app-surface)] rounded-full overflow-hidden border border-[var(--app-border)]">
                <div
                  className="h-full bg-[var(--app-accent)] transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, item.progressPct))}%` }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                    نسبة الإنجاز (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    disabled={!canEdit}
                    value={item.progressPct}
                    onChange={(e) =>
                      handleAppProgressChange(item.id, {
                        progressPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                    المواد / المنشورات
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!canEdit}
                    value={item.publishedCount}
                    onChange={(e) =>
                      handleAppProgressChange(item.id, {
                        publishedCount: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                    المسجلون / Leads
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={!canEdit}
                    value={item.leadsCount}
                    onChange={(e) =>
                      handleAppProgressChange(item.id, {
                        leadsCount: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                    المرحلة الحالية
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={item.currentStage}
                    onChange={(e) =>
                      handleAppProgressChange(item.id, { currentStage: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                    المنصات النشطة
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={item.activeChannels}
                    onChange={(e) =>
                      handleAppProgressChange(item.id, { activeChannels: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">
                    ملاحظات التقرير
                  </label>
                  <textarea
                    rows={2}
                    disabled={!canEdit}
                    value={item.notes}
                    onChange={(e) =>
                      handleAppProgressChange(item.id, { notes: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-[10px] text-[var(--app-muted)]">
                  آخر تحديث: {item.updatedBy}
                </span>
                {canEdit && (
                  <button
                    type="button"
                    disabled={savingProgId === item.id}
                    onClick={() => handleSaveAppProgress(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                  >
                    {savedProgId === item.id ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تم الحفظ</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-3.5 h-3.5" />
                        <span>{savingProgId === item.id ? 'حفظ...' : 'حفظ التقدم'}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        </section>
      )}

      {/* Team Members + 12-Month Rollout Schedule */}
      {mktTab === 'team-plan' && (
        <div className="space-y-6">
          <section className="card-2027 p-5">
        <div className="flex items-center gap-2 mb-4">
          <Users className="w-4 h-4 text-[var(--app-accent)]" />
          <h2 className="text-sm font-bold">أعضاء فريق الدعاية والتسويق (4 أفراد)</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {MARKETING_TEAM_MEMBERS.map((member) => (
            <button
              key={member.id}
              type="button"
              onClick={() =>
                setInspected({
                  title: member.name,
                  subtitle: member.role,
                  fields: [
                    { label: 'الاسم', value: member.name },
                    { label: 'الدور', value: member.role },
                    { label: 'اسم الدخول بالمنظومة', value: member.accountUsername, dir: 'ltr' },
                    { label: 'الحالة', value: member.status },
                    {
                      label: 'صلاحية الاطلاع على التكاليف',
                      value:
                        member.accountUsername === 'mohsen'
                          ? 'مسموح (مدير الدعاية)'
                          : 'محجوب (متابعة تنفيذية فقط)',
                      fullWidth: true,
                    },
                  ],
                })
              }
              className="card-2027 card-2027-interactive p-3.5 text-right space-y-1.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold">{member.name}</p>
                <span className="text-[10px] font-mono text-[var(--app-muted)]" dir="ltr">
                  {member.accountUsername}
                </span>
              </div>
              <p className="text-xs text-[var(--app-muted)]">{member.role}</p>
              <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                {member.status}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* 12-Month Rollout Schedule */}
      <section className="card-2027 p-5">
        <div className="flex items-center gap-2 mb-4">
          <CalendarDays className="w-4 h-4 text-[var(--app-accent)]" />
          <h2 className="text-sm font-bold">خطة النشر والاستدامة خلال 12 شهراً</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {MARKETING_ROLLOUT_SCHEDULE.map((phase) => (
            <button
              key={phase.id}
              type="button"
              onClick={() =>
                setInspected({
                  title: phase.monthLabel,
                  subtitle: phase.primaryLaunch,
                  fields: [
                    { label: 'الفترة / الشهر', value: phase.monthLabel },
                    { label: 'النشر الرئيسي', value: phase.primaryLaunch },
                    { label: 'الاستدامة', value: phase.sustainability },
                    { label: 'التفاصيل', value: phase.summary, fullWidth: true },
                  ],
                })
              }
              className="card-2027 card-2027-interactive p-4 text-right space-y-2 cursor-pointer"
            >
              <p className="text-xs font-bold text-[var(--app-accent)]">{phase.monthLabel}</p>
              <div>
                <p className="text-[11px] text-[var(--app-muted)]">النشر الرئيسي</p>
                <p className="text-xs font-bold mt-0.5">{phase.primaryLaunch}</p>
              </div>
              <div>
                <p className="text-[11px] text-[var(--app-muted)]">الاستدامة</p>
                <p className="text-xs font-medium mt-0.5">{phase.sustainability}</p>
              </div>
              <p className="text-[11px] text-[var(--app-muted)] leading-relaxed pt-1 border-t border-[var(--app-border)]">
                {phase.summary}
              </p>
            </button>
          ))}
        </div>
        </section>
        </div>
      )}

      {/* Marketing Topics + Add New Topic */}
      {mktTab === 'topics' && (
        <section className="card-2027 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-[var(--app-accent)]" />
            <h2 className="text-sm font-bold">
              المواضيع والحملات التسويقية ({topics.length})
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowAddTopic((v) => !v)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة موضوع / حملة جديدة</span>
              </button>
            )}

            <div className="inline-flex rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] p-0.5">
              <button
                type="button"
                onClick={() => setTopicsLayout('cards')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  topicsLayout === 'cards' ? 'bg-[var(--app-accent)] text-white' : 'text-[var(--app-muted)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>بطاقات</span>
              </button>
              <button
                type="button"
                onClick={() => setTopicsLayout('table')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                  topicsLayout === 'table' ? 'bg-[var(--app-accent)] text-white' : 'text-[var(--app-muted)]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>صفوف</span>
              </button>
            </div>

            <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--app-muted)]">
              <Megaphone className="w-3.5 h-3.5" />
              <span>متابعة التجهيز والنشر الشهري</span>
            </span>
          </div>
        </div>

        {showAddTopic && canEdit && (
          <form
            onSubmit={handleAddTopic}
            className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 space-y-3"
          >
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  عنوان الموضوع / الحملة الجديدة
                </label>
                <input
                  type="text"
                  required
                  value={newTopicTitle}
                  onChange={(e) => setNewTopicTitle(e.target.value)}
                  placeholder="مثال: حملة تفعيل أكواد خصم الكباتن والركاب في المعادي"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  التطبيق المستهدف
                </label>
                <select
                  value={newTopicApp}
                  onChange={(e) => setNewTopicApp(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                >
                  <option value="4B">4B</option>
                  <option value="WIKALA">WIKALA</option>
                  <option value="DARO">DARO</option>
                  <option value="التطبيقات الثلاثة (4B + WIKALA + DARO)">التطبيقات الثلاثة</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  التوقيت / الشهر
                </label>
                <input
                  type="text"
                  value={newTopicMonth}
                  onChange={(e) => setNewTopicMonth(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  المسؤول
                </label>
                <input
                  type="text"
                  value={newTopicOwner}
                  onChange={(e) => setNewTopicOwner(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  تفاصيل التنفيذ
                </label>
                <input
                  type="text"
                  value={newTopicNotes}
                  onChange={(e) => setNewTopicNotes(e.target.value)}
                  placeholder="الهدف، القنوات الإعلانية، أو المواد المطلوبة..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddTopic(false)}
                className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                حفظ وإضافة الموضوع
              </button>
            </div>
          </form>
        )}

        {loading ? (
          <p className="text-xs text-[var(--app-muted)] py-6 text-center">جاري تحميل المواضيع...</p>
        ) : topicsLayout === 'table' ? (
          <div className="overflow-x-auto rounded-xl border border-[var(--app-border)]">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                  <th className="py-2.5 px-3 text-right">#</th>
                  <th className="py-2.5 px-3 text-right">الموضوع</th>
                  <th className="py-2.5 px-3 text-right">التطبيق</th>
                  <th className="py-2.5 px-3 text-right">الشهر</th>
                  <th className="py-2.5 px-3 text-right">المسؤول</th>
                  <th className="py-2.5 px-3 text-right">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {topics.map((topic) => (
                  <tr
                    key={topic.id}
                    onClick={() =>
                      setInspected({
                        title: `#${topic.topicNumber} — ${topic.title}`,
                        subtitle: `${topic.targetApp} · ${topic.rolloutMonth}`,
                        fields: [
                          { label: 'التطبيق المستهدف', value: topic.targetApp },
                          { label: 'توقيت النشر', value: topic.rolloutMonth },
                          { label: 'المسؤول', value: topic.owner },
                          { label: 'الحالة', value: topic.status },
                          { label: 'ملاحظات التنفيذ', value: topic.notes || 'لا توجد ملاحظات', fullWidth: true },
                        ],
                      })
                    }
                    className="hover:bg-[var(--app-surface-2)]/60 cursor-pointer"
                  >
                    <td className="py-2.5 px-3 font-mono font-bold">#{topic.topicNumber}</td>
                    <td className="py-2.5 px-3 font-bold">{topic.title}</td>
                    <td className="py-2.5 px-3">{topic.targetApp}</td>
                    <td className="py-2.5 px-3">{topic.rolloutMonth}</td>
                    <td className="py-2.5 px-3">{topic.owner}</td>
                    <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        disabled={!canEdit}
                        value={topic.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value as MarketingTopicItem['status'];
                          handleTopicChange(topic.id, { status: nextStatus });
                          handleSaveTopic({ ...topic, status: nextStatus });
                        }}
                        className={`px-2 py-1 text-xs font-bold rounded border ${STATUS_BADGE[topic.status]} bg-[var(--app-surface)]`}
                      >
                        {TOPIC_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-3">
            {topics.map((topic) => (
              <div
                key={topic.id}
                className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setInspected({
                        title: `#${topic.topicNumber} — ${topic.title}`,
                        subtitle: `${topic.targetApp} · ${topic.rolloutMonth}`,
                        fields: [
                          { label: 'التطبيق المستهدف', value: topic.targetApp },
                          { label: 'توقيت النشر', value: topic.rolloutMonth },
                          { label: 'المسؤول', value: topic.owner },
                          { label: 'الحالة', value: topic.status },
                          { label: 'ملاحظات التنفيذ', value: topic.notes || 'لا توجد ملاحظات', fullWidth: true },
                        ],
                      })
                    }
                    className="space-y-1 text-right cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold text-[var(--app-accent)]">
                        #{topic.topicNumber}
                      </span>
                      <h3 className="text-sm font-bold hover:text-[var(--app-accent)] transition-colors">
                        {topic.title}
                      </h3>
                    </div>
                    <p className="text-xs text-[var(--app-muted)]">
                      التطبيق المستهدف: <strong className="text-[var(--app-text)]">{topic.targetApp}</strong> · التوقيت:{' '}
                      <strong className="text-[var(--app-text)]">{topic.rolloutMonth}</strong> · المسؤول:{' '}
                      <strong className="text-[var(--app-text)]">{topic.owner}</strong>
                    </p>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      aria-label={`حالة ${topic.title}`}
                      disabled={!canEdit}
                      value={topic.status}
                      onChange={(e) =>
                        handleTopicChange(topic.id, {
                          status: e.target.value as MarketingTopicItem['status'],
                        })
                      }
                      className={`px-2.5 py-1.5 text-xs font-bold rounded-lg border ${STATUS_BADGE[topic.status]} bg-[var(--app-surface)]`}
                    >
                      {TOPIC_STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end">
                  <div className="flex-1">
                    <label
                      htmlFor={`mkt-notes-${topic.id}`}
                      className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1"
                    >
                      ملاحظات التنفيذ والمتابعة
                    </label>
                    <textarea
                      id={`mkt-notes-${topic.id}`}
                      rows={2}
                      disabled={!canEdit}
                      value={topic.notes}
                      onChange={(e) => handleTopicChange(topic.id, { notes: e.target.value })}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] resize-y"
                    />
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      disabled={savingId === topic.id}
                      onClick={() => handleSaveTopic(topic)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--app-accent)] text-white hover:opacity-90 shrink-0 cursor-pointer"
                    >
                      {savedId === topic.id ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تم الحفظ</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-3.5 h-3.5" />
                          <span>{savingId === topic.id ? 'حفظ...' : 'حفظ التحديث'}</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        </section>
      )}

      <RowInspectorModal
        open={Boolean(inspected)}
        onClose={() => setInspected(null)}
        title={inspected?.title || ''}
        subtitle={inspected?.subtitle}
        fields={inspected?.fields || []}
      />
    </div>
  );
};
