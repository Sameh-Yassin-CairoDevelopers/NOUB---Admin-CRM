import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  FolderOutput,
  GitCommitHorizontal,
  List,
  ListOrdered,
  Plus,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { isSuperAdminAccount, stripJobTitleSuffix } from '../lib/authPermissions';
import {
  deleteApprovedCompanyRecord,
  fetchApprovedCompanyRecords,
  moveApprovedCompanyRecordsToFutureApi,
  renumberApprovedCompanyRecordsApi,
  reorderApprovedCompanyRecordsApi,
  saveApprovedCompanyRecord,
  saveTaskAssignmentsBatch,
  subscribeLocalDataChanged,
} from '../lib/dataService';
import { exportRowsToCsv } from '../lib/supabase';
import type {
  AppUserAccount,
  CompanyApprovedRecord,
  FutureProjectGroup,
  TaskAssignmentRecord,
} from '../types/crm';
import { CompanyDecisionsTimeline, FUTURE_GROUP_OPTIONS } from './CompanyDecisionsTimeline';

interface MasterRegistryViewProps {
  canExport?: boolean;
  canEdit?: boolean;
  actorName?: string;
  currentUser?: AppUserAccount;
  onAssignmentsChanged?: (assignments: TaskAssignmentRecord[]) => void;
  refreshTick?: number;
}

const SECTION_LABELS: Record<CompanyApprovedRecord['section'], string> = {
  identity: 'هوية الشركة والتعريف',
  departments: 'الأقسام والهيكل الإداري',
  employees: 'الموظفون وفريق العمل',
  apps: 'المشاريع والتطبيقات',
  partners: 'شبكة الشركاء والجهات',
  finance: 'البيانات المالية والموردون',
  legal: 'الشؤون القانونية والتراخيص',
  infrastructure: 'البنية التحتية والأنظمة',
  governance: 'الحوكمة وسجل القرارات',
};

export const MasterRegistryView: React.FC<MasterRegistryViewProps> = ({
  canExport = true,
  canEdit = true,
  currentUser,
  onAssignmentsChanged,
  refreshTick = 0,
}) => {
  const isSuperAdmin = isSuperAdminAccount(currentUser);
  const canManageRecords = isSuperAdmin || currentUser?.roleCategory === 'admin';
  const [records, setRecords] = useState<CompanyApprovedRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [banner, setBanner] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    recordNumber: number;
    section: CompanyApprovedRecord['section'];
    title: string;
    valueSummary: string;
  }>({ recordNumber: 1, section: 'identity', title: '', valueSummary: '' });
  const [savingId, setSavingId] = useState<string | null>(null);
  const [renumbering, setRenumbering] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newSection, setNewSection] = useState<CompanyApprovedRecord['section']>('identity');
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [viewMode, setViewMode] = useState<'timeline' | 'list'>('timeline');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkMoveGroup, setBulkMoveGroup] = useState<FutureProjectGroup>('kuwait_subsidiary');
  const [movingBusy, setMovingBusy] = useState(false);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [listMovePickerId, setListMovePickerId] = useState<string | null>(null);
  const [listMoveGroup, setListMoveGroup] = useState<FutureProjectGroup>('kuwait_subsidiary');

  const loadRecords = async () => {
    setLoading(true);
    try {
      const list = await fetchApprovedCompanyRecords();
      setRecords(list);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
    return subscribeLocalDataChanged(() => {
      loadRecords();
    });
  }, [refreshTick]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...records]
      .sort((a, b) => (a.recordNumber || 9999) - (b.recordNumber || 9999))
      .filter((r) => {
        if (sectionFilter !== 'all' && r.section !== sectionFilter) return false;
        if (!q) return true;
        return (
          r.title.toLowerCase().includes(q) ||
          r.valueSummary.toLowerCase().includes(q) ||
          r.approvedBy.toLowerCase().includes(q) ||
          String(r.recordNumber || '').includes(q)
        );
      });
  }, [records, search, sectionFilter]);

  const handleStartEdit = (rec: CompanyApprovedRecord, fallbackIndex: number) => {
    setEditingId(rec.id);
    setEditDraft({
      recordNumber: rec.recordNumber || fallbackIndex + 1,
      section: rec.section,
      title: rec.title,
      valueSummary: rec.valueSummary,
    });
  };

  const handleSaveEdit = async (recId: string) => {
    if (!canManageRecords || !editDraft.title.trim()) return;
    setSavingId(recId);
    try {
      const next = await saveApprovedCompanyRecord({
        id: recId,
        recordNumber: Number(editDraft.recordNumber) || undefined,
        section: editDraft.section,
        title: editDraft.title.trim(),
        valueSummary: editDraft.valueSummary.trim(),
      });
      setRecords(next);
      setEditingId(null);
      setBanner('تم حفظ تعديل معلومة الشركة في السجل المعتمد بنجاح.');
      setTimeout(() => setBanner(null), 3500);
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageRecords || !newTitle.trim()) return;
    const next = await saveApprovedCompanyRecord({
      section: newSection,
      title: newTitle.trim(),
      valueSummary: newSummary.trim(),
    });
    setRecords(next);
    setNewTitle('');
    setNewSummary('');
    setShowAddForm(false);
    setBanner('تمت إضافة المعلومة المعتمدة الجديدة إلى سجل الشركة بنجاح.');
    setTimeout(() => setBanner(null), 3500);
  };

  const handleRenumberAll = async () => {
    if (!canManageRecords) return;
    setRenumbering(true);
    try {
      const next = await renumberApprovedCompanyRecordsApi();
      setRecords(next);
      setBanner(`تم إعادة ترتيب وترقيم ${next.length} معلومة حسب التسلسل الزمني والتخصصي للشركة.`);
      setTimeout(() => setBanner(null), 4000);
    } finally {
      setRenumbering(false);
    }
  };

  const toggleSelect = (recId: string) => {
    setSelectedIds((prev) =>
      prev.includes(recId) ? prev.filter((id) => id !== recId) : [...prev, recId]
    );
  };

  const handleReorderDirection = async (recId: string, direction: 'up' | 'down') => {
    if (!canManageRecords) return;
    setReorderingId(recId);
    try {
      const next = await reorderApprovedCompanyRecordsApi({ recordId: recId, direction });
      setRecords(next);
    } finally {
      setReorderingId(null);
    }
  };

  const handleJumpNumber = async (recId: string, targetNumber: number) => {
    if (!canManageRecords) return;
    setReorderingId(recId);
    try {
      const next = await reorderApprovedCompanyRecordsApi({ recordId: recId, targetNumber });
      setRecords(next);
      setBanner(`تم نقل البند وتثبيته في الترتيب #${Math.min(targetNumber, next.length)} بنجاح.`);
      setTimeout(() => setBanner(null), 3500);
    } finally {
      setReorderingId(null);
    }
  };

  const handleMoveToFuture = async (recordIds: string[], projectGroup: FutureProjectGroup) => {
    if (!canManageRecords || recordIds.length === 0) return;
    setMovingBusy(true);
    try {
      const res = await moveApprovedCompanyRecordsToFutureApi(recordIds, projectGroup);
      setRecords(res.records);
      setSelectedIds((prev) => prev.filter((id) => !recordIds.includes(id)));
      setListMovePickerId(null);
      const groupLabel =
        FUTURE_GROUP_OPTIONS.find((g) => g.id === projectGroup)?.label || 'المشاريع المستقبلية';
      setBanner(
        `تم نقل (${res.movedCount}) بند من بيانات الشركة إلى «${groupLabel}» وإعادة ترقيم المتبقي (${res.records.length}).`
      );
      setTimeout(() => setBanner(null), 5000);
    } finally {
      setMovingBusy(false);
    }
  };

  const handleTimelineSaveEdit = async (
    recId: string,
    draft: {
      recordNumber: number;
      section: CompanyApprovedRecord['section'];
      title: string;
      valueSummary: string;
    }
  ) => {
    if (!canManageRecords || !draft.title.trim()) return;
    const next = await saveApprovedCompanyRecord({
      id: recId,
      recordNumber: Number(draft.recordNumber) || undefined,
      section: draft.section,
      title: draft.title.trim(),
      valueSummary: draft.valueSummary.trim(),
    });
    setRecords(next);
    setBanner('تم حفظ تعديل معلومة الشركة في السجل المعتمد بنجاح.');
    setTimeout(() => setBanner(null), 3500);
  };

  const handleDelete = async (rec: CompanyApprovedRecord) => {
    if (!isSuperAdmin) return;
    await deleteApprovedCompanyRecord(rec.id);
    setBanner(`تمت إزالة السجل "${rec.title}" من تعريف الشركة.`);
    setTimeout(() => setBanner(null), 4000);
    await loadRecords();
  };

  const handleConvertToTask = async (rec: CompanyApprovedRecord) => {
    if (!currentUser || !canEdit) return;
    const now = new Date().toISOString();
    const task: TaskAssignmentRecord = {
      id: `tsk-${Date.now()}`,
      companyId: currentUser.companyId || 'default-company',
      sourceArchiveId: rec.sourceArchiveId || null,
      assignedToSuperadmin: isSuperAdmin,
      assigneeUserIds: [currentUser.id],
      assigneeUserId: currentUser.id,
      assigneeName: stripJobTitleSuffix(currentUser.displayLabel),
      assignedBy: stripJobTitleSuffix(currentUser.displayLabel),
      taskTitle: rec.title,
      category: SECTION_LABELS[rec.section] || rec.section,
      priority: 'عالية',
      status: 'لم يبدأ',
      notificationNote: rec.valueSummary,
      createdAt: now,
      updatedAt: now,
    };
    const next = await saveTaskAssignmentsBatch([task]);
    onAssignmentsChanged?.(next);
    setBanner(`تم تحويل "${rec.title}" إلى مهمة نشطة.`);
    setTimeout(() => setBanner(null), 3500);
  };

  const handleExportCsv = () => {
    if (!canExport || filtered.length === 0) return;
    const headers = ['الترقيم', 'المعرف', 'القسم', 'العنوان', 'الملخص', 'المصدر_الأصلي', 'اعتمد_بواسطة', 'تاريخ_الاعتماد'];
    const rows = filtered.map((r, i) => [
      String(r.recordNumber || i + 1),
      r.id,
      SECTION_LABELS[r.section] || r.section,
      r.title,
      r.valueSummary,
      r.sourceArchiveId || 'يدوي',
      r.approvedBy,
      r.approvedAt,
    ]);
    exportRowsToCsv('company_approved_records.csv', headers, rows);
  };

  return (
    <div className="space-y-5">
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Building2 className="w-5 h-5 text-[var(--app-accent)] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-[var(--app-text)]">
              السجل المرجعي المعتمد للشركة
            </h2>
            <p className="text-xs text-[var(--app-muted)] mt-0.5">
              يضم معلومات الشركة المعتمدة مرتبة ومرقمة زمنياً وموضوعياً، مع إمكانية تعديل العنوان والتصنيف والمحتوى قبل الحفظ.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="ui-tab-bar">
            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`ui-tab-btn ${viewMode === 'timeline' ? 'ui-tab-btn-active' : ''}`}
            >
              <GitCommitHorizontal className="w-3.5 h-3.5" />
              <span>تايم لاين بياني</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`ui-tab-btn ${viewMode === 'list' ? 'ui-tab-btn-active' : ''}`}
            >
              <List className="w-3.5 h-3.5" />
              <span>قائمة مرقمة</span>
            </button>
          </div>
          <span className="text-xs font-mono px-2.5 py-1.5 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)]">
            المعتمد: {records.length}
          </span>
          {canManageRecords && (
            <>
              <button
                type="button"
                onClick={handleRenumberAll}
                disabled={renumbering}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer"
              >
                <ListOrdered className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                <span>{renumbering ? 'جاري الترتيب...' : 'إعادة ترتيب وترقيم'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة معلومة</span>
              </button>
            </>
          )}
          {canExport && filtered.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير CSV</span>
            </button>
          )}
        </div>
      </div>

      {banner && (
        <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {showAddForm && canManageRecords && (
        <form onSubmit={handleCreateRecord} className="card-2027 p-4 space-y-3 border border-[var(--app-accent)]/40">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold">إضافة معلومة شركة جديدة للسجل الرسمي</h3>
            <button type="button" onClick={() => setShowAddForm(false)} className="text-xs text-[var(--app-muted)] cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold mb-1">القسم</label>
              <select
                value={newSection}
                onChange={(e) => setNewSection(e.target.value as CompanyApprovedRecord['section'])}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              >
                {Object.entries(SECTION_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block font-semibold mb-1">العنوان (Subject)</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="عنوان المعلومة أو البند..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              />
            </div>
            <div className="md:col-span-3">
              <label className="block font-semibold mb-1">المحتوى والتفاصيل</label>
              <textarea
                rows={2}
                value={newSummary}
                onChange={(e) => setNewSummary(e.target.value)}
                placeholder="ملخص المعلومة المعتمدة..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddForm(false)} className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs cursor-pointer">
              إلغاء
            </button>
            <button type="submit" className="px-4 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer">
              حفظ في السجل الرسمي
            </button>
          </div>
        </form>
      )}

      <div className="card-2027 p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم البند أو العنوان أو المحتوى..."
            className="w-full pr-9 pl-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
          />
        </div>
        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs bg-[var(--app-surface)]"
        >
          <option value="all">جميع الأقسام ({records.length})</option>
          {Object.entries(SECTION_LABELS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        {canManageRecords && filtered.length > 0 && (
          <button
            type="button"
            onClick={() => {
              const visibleIds = filtered.map((r) => r.id);
              const allSelected = visibleIds.every((id) => selectedIds.includes(id));
              setSelectedIds(allSelected ? [] : visibleIds);
            }}
            className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer"
          >
            {filtered.every((r) => selectedIds.includes(r.id))
              ? 'إلغاء تحديد المعروض'
              : `تحديد المعروض (${filtered.length})`}
          </button>
        )}
      </div>

      {canManageRecords && selectedIds.length > 0 && (
        <div className="card-2027 p-3.5 border border-amber-400/70 bg-amber-500/10 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="font-bold text-amber-800 dark:text-amber-300">
            تم تحديد <span className="font-mono tabular-nums">{selectedIds.length}</span> بيان/قرار لنقله من ملف الشركة إلى المشاريع المستقبلية:
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkMoveGroup}
              onChange={(e) => setBulkMoveGroup(e.target.value as FutureProjectGroup)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
            >
              {FUTURE_GROUP_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={movingBusy}
              onClick={() => handleMoveToFuture(selectedIds, bulkMoveGroup)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-bold cursor-pointer"
            >
              <FolderOutput className="w-3.5 h-3.5" />
              <span>{movingBusy ? 'جاري النقل...' : `نقل المحدد (${selectedIds.length})`}</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </div>
      )}

      <div className="card-2027 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-[var(--app-muted)]">
            جاري تحميل السجلات المعتمدة...
          </div>
        ) : viewMode === 'timeline' ? (
          <div className="p-4 sm:p-5">
            <CompanyDecisionsTimeline
              records={filtered}
              totalRecordsCount={records.length}
              sectionFilter={sectionFilter}
              onSectionFilterChange={setSectionFilter}
              canManageRecords={canManageRecords}
              canDelete={isSuperAdmin}
              canConvertToTask={canEdit}
              reorderingId={reorderingId}
              movingBusy={movingBusy}
              onReorderDirection={handleReorderDirection}
              onJumpNumber={handleJumpNumber}
              onSaveEdit={handleTimelineSaveEdit}
              onMoveToFuture={handleMoveToFuture}
              onDelete={handleDelete}
              onConvertToTask={handleConvertToTask}
              selectedIds={selectedIds}
              onToggleSelect={toggleSelect}
            />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-[var(--app-muted)] mx-auto opacity-60" />
            <p className="text-sm font-bold text-[var(--app-text)]">
              لا توجد سجلات مطابقة في تعريف الشركة
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--app-border)]">
            {filtered.map((rec, idx) => {
              const isEditing = editingId === rec.id;
              const isSelected = selectedIds.includes(rec.id);
              return (
                <div key={rec.id} className="p-4 space-y-3">
                  {isEditing ? (
                    <div className="p-3 rounded-xl border border-[var(--app-accent)]/40 bg-[var(--app-surface-2)]/40 space-y-3 text-xs">
                      <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
                        <div>
                          <label className="block font-semibold mb-1">الترقيم</label>
                          <input
                            type="number"
                            min={1}
                            value={editDraft.recordNumber}
                            onChange={(e) => setEditDraft({ ...editDraft, recordNumber: Math.max(1, Number(e.target.value) || 1) })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold mb-1">القسم</label>
                          <select
                            value={editDraft.section}
                            onChange={(e) => setEditDraft({ ...editDraft, section: e.target.value as CompanyApprovedRecord['section'] })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          >
                            {Object.entries(SECTION_LABELS).map(([id, label]) => (
                              <option key={id} value={id}>{label}</option>
                            ))}
                          </select>
                        </div>
                        <div className="md:col-span-2">
                          <label className="block font-semibold mb-1">العنوان (Subject)</label>
                          <input
                            type="text"
                            value={editDraft.title}
                            onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          />
                        </div>
                        <div className="md:col-span-4">
                          <label className="block font-semibold mb-1">المحتوى والتفاصيل</label>
                          <textarea
                            rows={2}
                            value={editDraft.valueSummary}
                            onChange={(e) => setEditDraft({ ...editDraft, valueSummary: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] cursor-pointer"
                        >
                          إلغاء
                        </button>
                        <button
                          type="button"
                          disabled={savingId === rec.id}
                          onClick={() => handleSaveEdit(rec.id)}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{savingId === rec.id ? 'جاري الحفظ...' : 'حفظ التعديل'}</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        {canManageRecords && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(rec.id)}
                            aria-label={`تحديد القرار #${rec.recordNumber || idx + 1}`}
                            className="mt-1.5 cursor-pointer shrink-0"
                          />
                        )}
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                            <span className="px-2 py-0.5 rounded bg-[var(--app-accent)] text-white font-mono font-bold">
                              #{rec.recordNumber || idx + 1}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-[var(--app-surface-2)] border border-[var(--app-border)] font-semibold text-[var(--app-accent)]">
                              {SECTION_LABELS[rec.section] || rec.section}
                            </span>
                            <span>اعتمد بواسطة: {rec.approvedBy}</span>
                            <span>·</span>
                            <span className="font-mono" dir="ltr">
                              {rec.approvedAt.slice(0, 10)}
                            </span>
                          </div>
                          <p className="text-sm font-bold text-[var(--app-text)]">{rec.title}</p>
                          <p className="text-xs text-[var(--app-muted)] whitespace-pre-line">{rec.valueSummary}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {canManageRecords && (
                          <>
                            <button
                              type="button"
                              disabled={reorderingId === rec.id || (rec.recordNumber || idx + 1) <= 1}
                              onClick={() => handleReorderDirection(rec.id, 'up')}
                              className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] disabled:opacity-35 cursor-pointer"
                              title="تحريك لأعلى"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={reorderingId === rec.id || (rec.recordNumber || idx + 1) >= records.length}
                              onClick={() => handleReorderDirection(rec.id, 'down')}
                              className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] disabled:opacity-35 cursor-pointer"
                              title="تحريك لأسفل"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStartEdit(rec, idx)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>تعديل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setListMovePickerId(listMovePickerId === rec.id ? null : rec.id)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-400/70 bg-amber-500/10 text-amber-800 dark:text-amber-300 text-xs font-bold cursor-pointer"
                              title="نقل إلى المشاريع المستقبلية"
                            >
                              <FolderOutput className="w-3.5 h-3.5" />
                              <span>نقل للمستقبلية</span>
                            </button>
                          </>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleConvertToTask(rec)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>إنشاء مهمة</span>
                          </button>
                        )}
                        {isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDelete(rec)}
                            aria-label="إزالة من السجل المعتمد"
                            className="p-1.5 rounded-lg text-[var(--app-muted)] hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    {listMovePickerId === rec.id && canManageRecords && (
                      <div className="p-3 rounded-xl border border-amber-400/60 bg-amber-50/70 dark:bg-amber-950/25 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-amber-800 dark:text-amber-300">
                          وجهة النقل:
                        </span>
                        <select
                          value={listMoveGroup}
                          onChange={(e) => setListMoveGroup(e.target.value as FutureProjectGroup)}
                          className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
                        >
                          {FUTURE_GROUP_OPTIONS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={movingBusy}
                          onClick={() => handleMoveToFuture([rec.id], listMoveGroup)}
                          className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold cursor-pointer"
                        >
                          {movingBusy ? 'جاري النقل...' : 'تأكيد النقل'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setListMovePickerId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] cursor-pointer"
                        >
                          إلغاء
                        </button>
                      </div>
                    )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
