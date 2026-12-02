import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FilePlus2,
  Headphones,
  Search,
  Truck,
} from 'lucide-react';
import { stripJobTitleSuffix } from '../lib/authPermissions';
import {
  getOperationsCasesLocal,
  loadOperationsCases,
  saveOperationsCase,
} from '../lib/dataService';
import type { AppUserAccount, OperationsCaseItem } from '../types/crm';

interface OperationsWorkspaceViewProps {
  mode: 'operations' | 'customer_service';
  currentUser: AppUserAccount;
  canAdd: boolean;
  canEdit: boolean;
}

const STATUSES: OperationsCaseItem['status'][] = [
  'جديد',
  'قيد المتابعة',
  'مصعّد',
  'تم الحل',
  'مغلق',
];

const PRIORITIES: OperationsCaseItem['priority'][] = ['حرجة', 'عالية', 'متوسطة', 'منخفضة'];

export const OperationsWorkspaceView: React.FC<OperationsWorkspaceViewProps> = ({
  mode,
  currentUser,
  canAdd,
  canEdit,
}) => {
  const [cases, setCases] = useState<OperationsCaseItem[]>(() => getOperationsCasesLocal());
  const [statusFilter, setStatusFilter] = useState<'الكل' | OperationsCaseItem['status']>('الكل');
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);

  const [category, setCategory] = useState(
    mode === 'operations' ? 'تشغيل الأسطول والكباتن' : 'شكاوى الركاب والكباتن'
  );
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<OperationsCaseItem['priority']>('عالية');
  const [slaHours, setSlaHours] = useState('24');
  const [reporter, setReporter] = useState('');

  useEffect(() => {
    let mounted = true;
    loadOperationsCases().then((loaded) => {
      if (mounted) setCases(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const domainCases = useMemo(
    () => cases.filter((c) => c.domain === mode),
    [cases, mode]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return domainCases.filter((c) => {
      if (statusFilter !== 'الكل' && c.status !== statusFilter) return false;
      if (q) {
        const hay = `${c.caseCode} ${c.title} ${c.category} ${c.assigneeName} ${c.reporterOrClient}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [domainCases, statusFilter, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const now = new Date().toISOString();
    const seq = domainCases.length + 101;
    const prefix = mode === 'operations' ? 'OPS-4B' : 'CS-4B';
    const newCase: OperationsCaseItem = {
      id: `${mode}-${Date.now()}`,
      caseCode: `${prefix}-${seq}`,
      domain: mode,
      category,
      title: title.trim(),
      description: description.trim(),
      priority,
      status: 'جديد',
      assigneeName: stripJobTitleSuffix(currentUser.displayLabel),
      reporterOrClient: reporter.trim() || (mode === 'operations' ? 'غرفة عمليات 4B' : 'مركز خدمة العملاء'),
      slaTargetHours: Math.max(1, Number(slaHours) || 24),
      createdAt: now,
      updatedAt: now,
    };
    const next = await saveOperationsCase(newCase);
    setCases(next);
    setTitle('');
    setDescription('');
    setReporter('');
    setShowForm(false);
  };

  const handleStatusUpdate = async (item: OperationsCaseItem, status: OperationsCaseItem['status']) => {
    if (!canEdit) return;
    const next = await saveOperationsCase({
      ...item,
      status,
      updatedAt: new Date().toISOString(),
    });
    setCases(next);
  };

  const isOps = mode === 'operations';

  return (
    <div className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="royal-kpi-card royal-kpi-blue">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                {isOps ? 'بلاغات ومهام التشغيل' : 'تذاكر خدمة العملاء'}
              </p>
              {isOps ? (
                <Truck className="w-5 h-5 royal-kpi-icon shrink-0" />
              ) : (
                <Headphones className="w-5 h-5 royal-kpi-icon shrink-0" />
              )}
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {domainCases.length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-red">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                حالات مصعّدة / حرجة
              </p>
              <AlertTriangle className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {domainCases.filter((c) => c.status === 'مصعّد' || c.priority === 'حرجة').length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-sand">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                قيد المتابعة النشطة
              </p>
              <Clock className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {domainCases.filter((c) => c.status === 'جديد' || c.status === 'قيد المتابعة').length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-green">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                تم الحل والإغلاق
              </p>
              <CheckCircle2 className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {domainCases.filter((c) => c.status === 'تم الحل' || c.status === 'مغلق').length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
      </div>

      {/* Filter & Actions */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="ui-tab-bar flex-wrap">
          <button
            type="button"
            onClick={() => setStatusFilter('الكل')}
            className={`ui-tab-btn ${statusFilter === 'الكل' ? 'ui-tab-btn-active' : ''}`}
          >
            الكل ({domainCases.length})
          </button>
          {STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`ui-tab-btn ${statusFilter === st ? 'ui-tab-btn-active' : ''}`}
            >
              {st}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالكود أو الموضوع..."
              className="pr-8 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs w-48"
            />
          </div>
          {canAdd && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>{isOps ? 'تسجيل حالة تشغيلية' : 'فتح تذكرة عميل / كابتن'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Create Form */}
      {showForm && canAdd && (
        <form onSubmit={handleCreate} className="card-2027 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              {isOps ? <Truck className="w-4 h-4 text-[var(--app-accent)]" /> : <Headphones className="w-4 h-4 text-[var(--app-accent)]" />}
              <span>{isOps ? 'تسجيل متابعة تشغيلية جديدة لـ 4B' : 'فتح تذكرة شكوى أو دعم عملاء'}</span>
            </h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">الفئة</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">الأولوية</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as OperationsCaseItem['priority'])}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">الهدف الزمني SLA (ساعة)</label>
              <input
                type="number"
                min={1}
                dir="ltr"
                value={slaHours}
                onChange={(e) => setSlaHours(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono text-left"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">المُبلّغ / القطاع</label>
              <input
                type="text"
                value={reporter}
                onChange={(e) => setReporter(e.target.value)}
                placeholder="مثال: منطقة المعادي / كابتن..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">العنوان *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">التفاصيل والإجراء المطلوب</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
            >
              تسجيل البند
            </button>
          </div>
        </form>
      )}

      {/* Cases List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="card-2027 p-8 text-center text-xs text-[var(--app-muted)]">لا توجد بنود مطابقة للتصفية الحالية.</div>
        ) : (
          filtered.map((item) => (
            <div key={item.id} className="card-2027 p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                    <span className="font-mono font-bold text-[var(--app-accent)]">{item.caseCode}</span>
                    <span>·</span>
                    <span className="font-semibold text-[var(--app-text)]">{item.category}</span>
                    <span>·</span>
                    <span className={item.priority === 'حرجة' ? 'text-red-600 dark:text-red-400 font-bold' : ''}>
                      أولوية: {item.priority}
                    </span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" />
                      SLA {item.slaTargetHours}h
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-[var(--app-text)]">{item.title}</h4>
                  {item.description && <p className="text-xs text-[var(--app-muted)] leading-relaxed">{item.description}</p>}
                  <p className="text-[11px] text-[var(--app-muted)]">
                    المسؤول: <strong className="text-[var(--app-text)]">{stripJobTitleSuffix(item.assigneeName)}</strong> · الجهة: {item.reporterOrClient}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold shrink-0">
                  {item.status === 'مصعّد' && <AlertTriangle className="w-4 h-4 text-red-600" />}
                  <span className="px-2.5 py-1 rounded-md border border-[var(--app-border)] bg-[var(--app-surface-2)]">
                    {item.status}
                  </span>
                </div>
              </div>

              {canEdit && (
                <div className="pt-2 border-t border-[var(--app-border)] flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[var(--app-muted)] ml-1">الحالة:</span>
                  {STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleStatusUpdate(item, st)}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                        item.status === st
                          ? 'border-[var(--app-accent)] bg-[var(--app-accent)] text-white'
                          : 'border-[var(--app-border)] bg-[var(--app-surface)]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
