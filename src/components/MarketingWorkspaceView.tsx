import React, { useEffect, useMemo, useState } from 'react';
import {
  Megaphone,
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
  fetchCompanySettings,
  getCompanySettingsLocal,
  getMarketingAppProgressLocal,
  loadLedgerEntries,
  loadMarketingAppProgress,
  loadMarketingTopics,
  saveMarketingAppProgress,
  saveMarketingTopic,
} from '../lib/dataService';
import {
  getAppUsers,
  loadAppUsersFromSupabase,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import type {
  AppUserAccount,
  CompanySettings,
  LedgerEntryItem,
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
  const [companySettings, setCompanySettings] = useState<CompanySettings>(() => getCompanySettingsLocal());
  const [teamUsers, setTeamUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [savingProgId, setSavingProgId] = useState<string | null>(null);
  const [savedProgId, setSavedProgId] = useState<string | null>(null);
  const [topicsLayout, setTopicsLayout] = useState<'cards' | 'table'>('cards');
  const [mktTab, setMktTab] = useState<'topics' | 'progress' | 'team-plan'>('topics');
  const [showAddTopic, setShowAddTopic] = useState(false);
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicApp, setNewTopicApp] = useState('عام');
  const [newTopicMonth, setNewTopicMonth] = useState('');
  const [newTopicOwner, setNewTopicOwner] = useState('');
  const [newTopicNotes, setNewTopicNotes] = useState('');
  const [inspected, setInspected] = useState<{
    title: string;
    subtitle?: string;
    fields: InspectorField[];
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      loadMarketingTopics(),
      loadMarketingAppProgress(),
      fetchCompanySettings(),
      loadAppUsersFromSupabase(),
      loadLedgerEntries(),
    ]).then(([rows, progRows, settings, users, ledger]) => {
      if (!mounted) return;
      setTopics(rows);
      setAppProgress(progRows);
      setCompanySettings(settings);
      setTeamUsers(users);
      setLedgerEntries(ledger);
      if (settings.projects.length > 0) {
        const firstProj = settings.projects[0];
        setNewTopicApp(typeof firstProj === 'string' ? firstProj : firstProj.name);
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const marketingMembers = useMemo(() => {
    const internal = teamUsers.filter((u) => u.active && u.accountType !== 'external_partner');
    const marketingOnly = internal.filter((u) =>
      `${u.department || ''} ${u.jobTitle || ''}`.toLowerCase().match(/تسويق|دعاية|marketing|media/)
    );
    return marketingOnly.length > 0 ? marketingOnly : internal;
  }, [teamUsers]);

  const marketingLedger = useMemo(
    () =>
      ledgerEntries.filter((e) =>
        `${e.accountName} ${e.description} ${e.appScope}`.toLowerCase().match(/تسويق|دعاية|حملة|marketing|ads/)
      ),
    [ledgerEntries]
  );

  const totalMarketingSpend = useMemo(
    () => marketingLedger.reduce((sum, e) => sum + Number(e.debitEgp || 0), 0),
    [marketingLedger]
  );

  const handleTopicChange = (
    id: string,
    patch: Partial<
      Pick<
        MarketingTopicItem,
        'topicNumber' | 'title' | 'targetApp' | 'rolloutMonth' | 'owner' | 'status' | 'notes'
      >
    >
  ) => {
    setTopics((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleSaveTopic = async (topic: MarketingTopicItem) => {
    if (!canEdit) return;
    setSavingId(topic.id);
    const updated = await saveMarketingTopic({
      ...topic,
      topicNumber: Number(topic.topicNumber) || 1,
      title: topic.title.trim() || 'موضوع بدون عنوان',
    });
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
      targetApp: newTopicApp || 'عام',
      rolloutMonth: newTopicMonth.trim() || new Date().toISOString().slice(0, 7),
      owner: newTopicOwner.trim() || stripJobTitleSuffix(currentUser?.displayLabel || 'فريق التسويق'),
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
      updatedBy: stripJobTitleSuffix(currentUser?.displayLabel || record.updatedBy || 'النظام'),
    });
    setAppProgress(next);
    setSavingProgId(null);
    setSavedProgId(record.id);
    setTimeout(() => setSavedProgId((curr) => (curr === record.id ? null : curr)), 2500);
  };

  const currency = companySettings.currencyCode || 'EGP';

  if (sectionMode === 'budget') {
    if (!canViewCosts) {
      return (
        <div className="card-2027 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold">غير مصرح بالاطلاع على ميزانية وتكاليف الدعاية</h3>
          <p className="text-xs text-[var(--app-muted)] max-w-md mx-auto leading-relaxed">
            هذه الشاشة مخصصة للمصرح لهم بالاطلاع على الأرقام المالية وفق مصفوفة الصلاحيات.
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card-2027 p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs text-[var(--app-muted)] font-medium">إجمالي قيود الدعاية والتسويق</p>
              <Receipt className="w-4 h-4 text-[var(--app-accent)]" />
            </div>
            <p className="text-3xl font-bold font-mono tabular-nums text-[var(--app-accent)] mt-2">
              {totalMarketingSpend.toLocaleString('en-US')} {currency}
            </p>
            <p className="text-xs text-[var(--app-muted)] mt-1">مجمع مباشرة من قيود الدفتر العام</p>
          </div>

          <div className="card-2027 p-5">
            <p className="text-xs text-[var(--app-muted)] font-medium">الحملات والمواضيع النشطة</p>
            <p className="text-3xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-2">
              {topics.length}
            </p>
            <p className="text-xs text-[var(--app-muted)] mt-1">
              {topics.filter((t) => t.status === 'تم النشر').length} منشور فعلياً
            </p>
          </div>

          <div className="card-2027 p-5">
            <p className="text-xs text-[var(--app-muted)] font-medium">عدد القيود المالية المسجلة</p>
            <p className="text-3xl font-bold font-mono tabular-nums mt-2">{marketingLedger.length}</p>
            <p className="text-xs text-[var(--app-muted)] mt-1">تُدار وتُعتمد من شاشة المالية والاعتمادات</p>
          </div>
        </div>

        <section className="card-2027 overflow-hidden">
          <div className="p-5 border-b border-[var(--app-border)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">سجل المصروفات والميزانيات التسويقية المعتمدة</h3>
              <p className="text-xs text-[var(--app-muted)] mt-0.5">
                تعرض البنود المالية الفعلية المرتبطة بالتسويق والدعاية من قاعدة البيانات.
              </p>
            </div>
            {onNavigateView && (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateView('eco-ledger')}
                  className="text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
                >
                  فتح الدفتر العام ←
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateView('approvals')}
                  className="text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
                >
                  رفع طلب ميزانية للاعتماد ←
                </button>
              </div>
            )}
          </div>

          {marketingLedger.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--app-muted)]">
              لا توجد قيود مالية مسجلة للتسويق والدعاية حتى الآن. أضف قيود الميزانية من الدفتر العام أو ارفع طلب اعتماد.
            </div>
          ) : (
            <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              {marketingLedger.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() =>
                    setInspected({
                      title: row.description,
                      subtitle: `${row.accountName} · ${row.entryDate}`,
                      fields: [
                        { label: 'رقم القيد', value: row.entryNo },
                        { label: 'التاريخ', value: row.entryDate, dir: 'ltr' },
                        { label: 'الحساب', value: row.accountName },
                        { label: 'النطاق', value: row.appScope },
                        { label: 'القيمة', value: `${Number(row.debitEgp || 0).toLocaleString('en-US')} ${currency}` },
                        { label: 'الحالة', value: row.status },
                      ],
                    })
                  }
                  className="card-2027 card-2027-interactive p-4 text-right space-y-2 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--app-accent)]">{row.entryDate}</span>
                    <span className="text-sm font-bold font-mono tabular-nums">
                      {Number(row.debitEgp || 0).toLocaleString('en-US')} {currency}
                    </span>
                  </div>
                  <p className="text-sm font-bold leading-snug">{row.description}</p>
                  <p className="text-xs text-[var(--app-muted)]">{row.accountName} · {row.status}</p>
                </button>
              ))}
            </div>
          )}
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

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-medium">أعضاء الفريق المتاحون</p>
          <p className="text-2xl font-bold mt-1 tabular-nums">{marketingMembers.length}</p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">من سجل المستخدمين النشطين</p>
        </div>

        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-medium">مشاريع / قنوات النشر</p>
          <p className="text-2xl font-bold mt-1 tabular-nums">{companySettings.projects.length || appProgress.length}</p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1 truncate">
            {companySettings.projects
              .map((p) => (typeof p === 'string' ? p : p.name || p.code))
              .filter(Boolean)
              .join(' · ') || 'تُدار من تعريف الشركة'}
          </p>
        </div>

        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-medium">تقارير التقدم المسجلة</p>
          <p className="text-2xl font-bold text-[var(--app-accent)] mt-1 tabular-nums">{appProgress.length}</p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">مؤشرات الإنجاز والمشتركين</p>
        </div>

        <div className="card-2027 p-4">
          <p className="text-xs text-[var(--app-muted)] font-medium">المواضيع والحملات المسجلة</p>
          <p className="text-2xl font-bold mt-1 tabular-nums">{topics.length}</p>
          <p className="text-[11px] text-[var(--app-muted)] mt-1">
            {topics.filter((t) => t.status === 'تم النشر').length} منشور ·{' '}
            {topics.filter((t) => t.status !== 'تم النشر').length} قيد المتابعة
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ui-tab-bar overflow-x-auto">
          {[
            { id: 'topics' as const, label: `المواضيع والحملات (${topics.length})` },
            { id: 'progress' as const, label: `مؤشرات التقدم (${appProgress.length})` },
            { id: 'team-plan' as const, label: `أعضاء الفريق (${marketingMembers.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMktTab(tab.id)}
              className={`ui-tab-btn ${mktTab === tab.id ? 'ui-tab-btn-active' : ''}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {mktTab === 'progress' && (
        <section className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[var(--app-accent)]" />
              <div>
                <h2 className="text-sm font-bold">تقرير تقدم الحملات والمشاريع</h2>
                <p className="text-[11px] text-[var(--app-muted)]">
                  تحديث نسبة التنفيذ وعدد المواد المنشورة والعملاء المحتملين لكل مشروع.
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

          {appProgress.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--app-muted)]">
              لا توجد تقارير تقدم مسجلة بعد. أضف مشاريع الشركة أولاً أو استعرض الحملات الجارية.
            </div>
          ) : (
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
                      <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">نسبة الإنجاز (%)</label>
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
                      <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">المواد المنشورة</label>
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
                      <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">العملاء المحتملون</label>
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
                      <label className="block text-[10px] text-[var(--app-muted)] mb-0.5">المرحلة الحالية</label>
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
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[10px] text-[var(--app-muted)]">آخر تحديث: {item.updatedBy}</span>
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
          )}
        </section>
      )}

      {mktTab === 'team-plan' && (
        <section className="card-2027 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-4 h-4 text-[var(--app-accent)]" />
            <h2 className="text-sm font-bold">أعضاء الفريق المسجلون ({marketingMembers.length})</h2>
          </div>
          {marketingMembers.length === 0 ? (
            <p className="text-xs text-[var(--app-muted)]">لا يوجد أعضاء مسجلون بعد.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {marketingMembers.map((member) => {
                const name = stripJobTitleSuffix(member.displayLabel);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() =>
                      setInspected({
                        title: name,
                        subtitle: member.department || member.jobTitle || 'عضو فريق',
                        fields: [
                          { label: 'الاسم', value: name },
                          { label: 'القسم', value: member.department || '—' },
                          { label: 'المسمى الوظيفي', value: member.jobTitle || '—' },
                        ],
                      })
                    }
                    className="card-2027 card-2027-interactive p-3.5 text-right space-y-1 cursor-pointer"
                  >
                    <p className="text-sm font-bold">{name}</p>
                    <p className="text-xs text-[var(--app-muted)]">
                      {member.department || member.jobTitle || member.rolePreset}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {mktTab === 'topics' && (
        <section className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[var(--app-accent)]" />
              <h2 className="text-sm font-bold">المواضيع والحملات التسويقية ({topics.length})</h2>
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

              <div className="ui-tab-bar">
                <button
                  type="button"
                  onClick={() => setTopicsLayout('cards')}
                  className={`ui-tab-btn ${topicsLayout === 'cards' ? 'ui-tab-btn-active' : ''}`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>بطاقات</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTopicsLayout('table')}
                  className={`ui-tab-btn ${topicsLayout === 'table' ? 'ui-tab-btn-active' : ''}`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>صفوف</span>
                </button>
              </div>

              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--app-muted)]">
                <Megaphone className="w-3.5 h-3.5" />
                <span>متابعة التجهيز والنشر</span>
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
                    placeholder="أدخل عنوان الحملة أو المحتوى التسويقي..."
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    المشروع / القناة المستهدفة
                  </label>
                  <select
                    value={newTopicApp}
                    onChange={(e) => setNewTopicApp(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  >
                    <option value="عام">عام — كافة المشاريع</option>
                    {companySettings.projects.map((proj) => {
                      const name = typeof proj === 'string' ? proj : (proj.name || proj.code || proj.id);
                      const key = typeof proj === 'string' ? proj : proj.id;
                      return (
                        <option key={key} value={name}>
                          {name}
                        </option>
                      );
                    })}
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
                    placeholder="2026-12"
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
                    placeholder="اسم المسؤول أو القسم"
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
          ) : topics.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--app-muted)]">
              لا توجد حملات أو مواضيع تسويقية مسجلة بعد. استخدم زر الإضافة أعلاه لبدء خطة التسويق.
            </div>
          ) : topicsLayout === 'table' ? (
            <div className="overflow-x-auto rounded-xl border border-[var(--app-border)]">
              <table className="w-full ui-table-compact border-collapse">
                <thead>
                  <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                    <th className="text-right">#</th>
                    <th className="text-right">عنوان الموضوع (Subject)</th>
                    <th className="text-right">المشروع</th>
                    <th className="text-right">الشهر</th>
                    <th className="text-right">المسؤول</th>
                    <th className="text-right">الحالة</th>
                    {canEdit && <th className="text-right">حفظ</th>}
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
                            { label: 'المشروع المستهدف', value: topic.targetApp },
                            { label: 'توقيت النشر', value: topic.rolloutMonth },
                            { label: 'المسؤول', value: topic.owner },
                            { label: 'الحالة', value: topic.status },
                            { label: 'ملاحظات التنفيذ', value: topic.notes || 'لا توجد ملاحظات', fullWidth: true },
                          ],
                        })
                      }
                      className="hover:bg-[var(--app-surface-2)]/60 cursor-pointer"
                    >
                      <td className="font-mono font-bold" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="number"
                          min={1}
                          disabled={!canEdit}
                          value={topic.topicNumber}
                          onChange={(e) =>
                            handleTopicChange(topic.id, {
                              topicNumber: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-14 px-1.5 py-1 text-xs font-mono font-bold rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </td>
                      <td className="min-w-[220px]" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={topic.title}
                          onChange={(e) => handleTopicChange(topic.id, { title: e.target.value })}
                          className="w-full px-2 py-1 text-xs font-bold rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </td>
                      <td className="min-w-[120px]" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={topic.targetApp}
                          onChange={(e) => handleTopicChange(topic.id, { targetApp: e.target.value })}
                          className="w-full px-2 py-1 text-xs rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </td>
                      <td className="min-w-[100px]" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={topic.rolloutMonth}
                          onChange={(e) => handleTopicChange(topic.id, { rolloutMonth: e.target.value })}
                          className="w-full px-2 py-1 text-xs rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </td>
                      <td className="min-w-[120px]" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={topic.owner}
                          onChange={(e) => handleTopicChange(topic.id, { owner: e.target.value })}
                          className="w-full px-2 py-1 text-xs rounded border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <select
                          disabled={!canEdit}
                          value={topic.status}
                          onChange={(e) => {
                            const nextStatus = e.target.value as MarketingTopicItem['status'];
                            handleTopicChange(topic.id, { status: nextStatus });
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
                      {canEdit && (
                        <td onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            disabled={savingId === topic.id}
                            onClick={() => handleSaveTopic(topic)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                          >
                            <Save className="w-3 h-3" />
                            <span>{savedId === topic.id ? 'حُفظ' : 'حفظ'}</span>
                          </button>
                        </td>
                      )}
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
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                    <div className="md:col-span-1">
                      <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                        الرقم #
                      </label>
                      <input
                        type="number"
                        min={1}
                        disabled={!canEdit}
                        value={topic.topicNumber}
                        onChange={(e) =>
                          handleTopicChange(topic.id, {
                            topicNumber: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className="w-full px-2 py-1.5 text-xs font-mono font-bold text-[var(--app-accent)] rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                    </div>
                    <div className="md:col-span-5">
                      <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                        عنوان الموضوع / الحملة (Subject)
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={topic.title}
                        onChange={(e) => handleTopicChange(topic.id, { title: e.target.value })}
                        className="w-full px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                        المشروع / القناة
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={topic.targetApp}
                        onChange={(e) => handleTopicChange(topic.id, { targetApp: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                        المسؤول
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={topic.owner}
                        onChange={(e) => handleTopicChange(topic.id, { owner: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                        الحالة والتوقيت
                      </label>
                      <select
                        aria-label={`حالة ${topic.title}`}
                        disabled={!canEdit}
                        value={topic.status}
                        onChange={(e) =>
                          handleTopicChange(topic.id, {
                            status: e.target.value as MarketingTopicItem['status'],
                          })
                        }
                        className={`w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border ${STATUS_BADGE[topic.status]} bg-[var(--app-surface)]`}
                      >
                        {TOPIC_STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-semibold text-[var(--app-muted)] mb-1">
                        التوقيت / الشهر
                      </label>
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={topic.rolloutMonth}
                        onChange={(e) => handleTopicChange(topic.id, { rolloutMonth: e.target.value })}
                        className="w-full px-2.5 py-2 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                    </div>
                    <div className="sm:col-span-8">
                      <label
                        htmlFor={`mkt-notes-${topic.id}`}
                        className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1"
                      >
                        مضمون الموضوع وملاحظات التنفيذ والمتابعة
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
                      <div className="sm:col-span-2 flex justify-end">
                        <button
                          type="button"
                          disabled={savingId === topic.id}
                          onClick={() => handleSaveTopic(topic)}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--app-accent)] text-white hover:opacity-90 cursor-pointer"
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
                      </div>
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
