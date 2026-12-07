import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Download,
  Search,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { isSuperAdminAccount, stripJobTitleSuffix } from '../lib/authPermissions';
import {
  deleteApprovedCompanyRecord,
  fetchApprovedCompanyRecords,
  saveTaskAssignmentsBatch,
  subscribeLocalDataChanged,
} from '../lib/dataService';
import { exportRowsToCsv } from '../lib/supabase';
import type {
  AppUserAccount,
  CompanyApprovedRecord,
  TaskAssignmentRecord,
} from '../types/crm';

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
  const [records, setRecords] = useState<CompanyApprovedRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [banner, setBanner] = useState<string | null>(null);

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
    return records.filter((r) => {
      if (sectionFilter !== 'all' && r.section !== sectionFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.valueSummary.toLowerCase().includes(q) ||
        r.approvedBy.toLowerCase().includes(q)
      );
    });
  }, [records, search, sectionFilter]);

  const handleDelete = async (rec: CompanyApprovedRecord) => {
    if (!isSuperAdmin) return;
    await deleteApprovedCompanyRecord(rec.id);
    setBanner(`تمت إزالة السجل "${rec.title}" من تعريف الشركة دون المساس بالأرشيف المركزي.`);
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
    const headers = ['المعرف', 'القسم', 'العنوان', 'الملخص', 'المصدر_الأصلي', 'اعتمد_بواسطة', 'تاريخ_الاعتماد'];
    const rows = filtered.map((r) => [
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
              يضم فقط السجلات والبيانات التي اعتمدها المشرف العام كجزء رسمي من تعريف الشركة. البيانات التاريخية غير المعتمدة معزولة في الأرشيف المركزي (C).
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono px-2.5 py-1.5 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)]">
            المعتمد: {records.length}
          </span>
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

      <div className="card-2027 p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث في السجلات المعتمدة..."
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
      </div>

      <div className="card-2027 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-xs text-[var(--app-muted)]">
            جاري تحميل السجلات المعتمدة...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <ShieldCheck className="w-8 h-8 text-[var(--app-muted)] mx-auto opacity-60" />
            <p className="text-sm font-bold text-[var(--app-text)]">
              لا توجد سجلات معتمدة في تعريف الشركة بعد
            </p>
            <p className="text-xs text-[var(--app-muted)] max-w-md mx-auto">
              {isSuperAdmin
                ? 'يمكنك اعتماد أي معلومة أو سجل من شاشة الأرشيف المركزي (البيانات الأصلية C) أو بنك الأسئلة لتظهر هنا فوراً.'
                : 'بانتظار اعتماد السجلات الرسمية للشركة بواسطة المشرف العام.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--app-border)]">
            {filtered.map((rec) => (
              <div key={rec.id} className="p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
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
                <div className="flex items-center gap-1.5 shrink-0">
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
