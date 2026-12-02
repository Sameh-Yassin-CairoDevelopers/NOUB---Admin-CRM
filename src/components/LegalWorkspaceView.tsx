import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FilePlus2,
  Printer,
  Scale,
  Search,
} from 'lucide-react';
import { stripJobTitleSuffix } from '../lib/authPermissions';
import { getLegalRecordsLocal, loadLegalRecords, saveLegalRecord } from '../lib/dataService';
import type { AppUserAccount, LegalRecordItem, LegalRecordKind } from '../types/crm';

interface LegalWorkspaceViewProps {
  currentUser: AppUserAccount;
  canAdd: boolean;
  canEdit: boolean;
  canExport: boolean;
}

const KINDS: LegalRecordKind[] = [
  'عقد',
  'ترخيص LTRA',
  'مذكرة قانونية',
  'خطاب رسمي',
  'قضية / استشارة',
];

const STATUSES: LegalRecordItem['status'][] = [
  'ساري',
  'قيد المراجعة',
  'بانتظار التوقيع',
  'قريب الانتهاء',
  'مغلق',
];

export const LegalWorkspaceView: React.FC<LegalWorkspaceViewProps> = ({
  currentUser,
  canAdd,
  canEdit,
  canExport,
}) => {
  const [records, setRecords] = useState<LegalRecordItem[]>(() => getLegalRecordsLocal());
  const [kindFilter, setKindFilter] = useState<'الكل' | LegalRecordKind>('الكل');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Create form state
  const [kind, setKind] = useState<LegalRecordKind>('مذكرة قانونية');
  const [title, setTitle] = useState('');
  const [counterparty, setCounterparty] = useState('');
  const [departmentScope, setDepartmentScope] = useState('الشؤون القانونية والعمليات');
  const [expiryDate, setExpiryDate] = useState('');
  const [summary, setSummary] = useState('');
  const [bodyText, setBodyText] = useState('');

  useEffect(() => {
    let mounted = true;
    loadLegalRecords().then((loaded) => {
      if (mounted) setRecords(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (kindFilter !== 'الكل' && r.kind !== kindFilter) return false;
      if (q) {
        const hay = `${r.refCode} ${r.title} ${r.counterparty} ${r.counselName} ${r.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [records, kindFilter, search]);

  const selected = useMemo(
    () => records.find((r) => r.id === selectedId) || filtered[0] || null,
    [records, selectedId, filtered]
  );

  const openQuickCreate = (presetKind: LegalRecordKind) => {
    setKind(presetKind);
    setShowForm(true);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const seq = String(records.length + 1).padStart(2, '0');
    const newItem: LegalRecordItem = {
      id: `leg-${Date.now()}`,
      refCode: `LGL-2026-${seq}`,
      kind,
      title: title.trim(),
      counterparty: counterparty.trim() || 'داخلي — مشاوير للمنصات الرقمية',
      departmentScope,
      issueDate: new Date().toISOString().slice(0, 10),
      expiryDate: expiryDate || undefined,
      status: 'قيد المراجعة',
      counselName: stripJobTitleSuffix(currentUser.displayLabel),
      summary: summary.trim(),
      bodyText: bodyText.trim() || summary.trim(),
      updatedAt: new Date().toISOString(),
    };
    const next = await saveLegalRecord(newItem);
    setRecords(next);
    setSelectedId(newItem.id);
    setTitle('');
    setCounterparty('');
    setExpiryDate('');
    setSummary('');
    setBodyText('');
    setShowForm(false);
  };

  const handleStatusChange = async (item: LegalRecordItem, status: LegalRecordItem['status']) => {
    if (!canEdit) return;
    const next = await saveLegalRecord({
      ...item,
      status,
      updatedAt: new Date().toISOString(),
    });
    setRecords(next);
  };

  const handleDownloadWordDoc = (item: LegalRecordItem) => {
    const html = `
      <html dir="rtl" lang="ar">
      <head><meta charset="utf-8"><title>${item.refCode}</title></head>
      <body style="font-family: Arial, sans-serif; direction: rtl; line-height: 1.7; padding: 24px;">
        <h2 style="margin-bottom:4px;">شركة مشاوير للمنصات الرقمية وخدمات النقل الذكي ذ.م.م</h2>
        <p style="color:#475569; margin-top:0;">الشؤون القانونية · المرجع: ${item.refCode} · التصنيف: ${item.kind}</p>
        <hr />
        <h3>${item.title}</h3>
        <p><strong>الطرف المقابل:</strong> ${item.counterparty}</p>
        <p><strong>تاريخ الإصدار:</strong> ${item.issueDate} ${item.expiryDate ? `| <strong>تاريخ الانتهاء:</strong> ${item.expiryDate}` : ''}</p>
        <p><strong>المسؤول:</strong> ${stripJobTitleSuffix(item.counselName)}</p>
        <p><strong>الحالة:</strong> ${item.status}</p>
        <h4>الملخص:</h4>
        <p>${item.summary}</p>
        <h4>النص الكامل والملاحظات القانونية:</h4>
        <p style="white-space: pre-line;">${item.bodyText}</p>
      </body>
      </html>
    `;
    const blob = new Blob(['\ufeff' + html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${item.refCode}.doc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* KPI Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="card-2027 p-4">
          <p className="text-xs font-semibold text-[var(--app-muted)]">إجمالي الملفات القانونية</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-[var(--app-accent)]">{records.length}</p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-xs font-semibold text-[var(--app-muted)]">تراخيص وعقود سارية</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
            {records.filter((r) => r.status === 'ساري').length}
          </p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-xs font-semibold text-[var(--app-muted)]">قيد المراجعة / التوقيع</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-amber-600 dark:text-amber-400">
            {records.filter((r) => r.status === 'قيد المراجعة' || r.status === 'بانتظار التوقيع').length}
          </p>
        </div>
        <div className="card-2027 p-4">
          <p className="text-xs font-semibold text-[var(--app-muted)]">أولوية LTRA (تطبيق 4B)</p>
          <p className="text-2xl font-bold font-mono tabular-nums mt-1 text-[var(--app-text)]">
            {records.filter((r) => r.kind === 'ترخيص LTRA').length}
          </p>
        </div>
      </div>

      {/* Quick Actions & Filter Bar */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setKindFilter('الكل')}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              kindFilter === 'الكل'
                ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                : 'bg-[var(--app-surface)] border-[var(--app-border)] text-[var(--app-muted)]'
            }`}
          >
            الكل ({records.length})
          </button>
          {KINDS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                kindFilter === k
                  ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                  : 'bg-[var(--app-surface)] border-[var(--app-border)] text-[var(--app-muted)]'
              }`}
            >
              {k}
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
              placeholder="بحث بالمرجع أو الجهة..."
              className="pr-8 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs w-48"
            />
          </div>
          {canAdd && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => openQuickCreate('مذكرة قانونية')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>مذكرة جديدة</span>
              </button>
              <button
                type="button"
                onClick={() => openQuickCreate('عقد')}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer hover:bg-[var(--app-surface-2)]"
              >
                عقد جديد
              </button>
              <button
                type="button"
                onClick={() => openQuickCreate('خطاب رسمي')}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer hover:bg-[var(--app-surface-2)]"
              >
                خطاب رسمي
              </button>
              <button
                type="button"
                onClick={() => openQuickCreate('قضية / استشارة')}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-semibold cursor-pointer hover:bg-[var(--app-surface-2)]"
              >
                قضية جديدة
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Create Form */}
      {showForm && canAdd && (
        <form onSubmit={handleCreate} className="card-2027 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
            <h3 className="text-sm font-bold">إنشاء {kind}</h3>
            <span className="text-[11px] text-[var(--app-muted)]">المسؤول: {stripJobTitleSuffix(currentUser.displayLabel)}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">النوع</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as LegalRecordKind)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              >
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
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
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">الجهة / الطرف المقابل</label>
              <input
                type="text"
                value={counterparty}
                onChange={(e) => setCounterparty(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">تاريخ الانتهاء / التجديد</label>
              <input
                type="date"
                dir="ltr"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">الملخص التنفيذي</label>
              <input
                type="text"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">النطاق / الإدارة</label>
              <input
                type="text"
                value={departmentScope}
                onChange={(e) => setDepartmentScope(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">صياغة البنود / نص المذكرة</label>
            <textarea
              rows={4}
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs leading-relaxed"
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
              حفظ في السجل القانوني
            </button>
          </div>
        </form>
      )}

      {/* List & Document Reader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-6 card-2027 divide-y divide-[var(--app-border)]">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className={`w-full text-right p-4 transition-colors cursor-pointer space-y-1 ${
                selected?.id === item.id ? 'bg-[var(--app-surface-2)]' : 'hover:bg-[var(--app-surface-2)]/50'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] text-[var(--app-muted)]">
                <span className="font-mono font-bold text-[var(--app-accent)]">{item.refCode}</span>
                <span className="font-semibold text-[var(--app-text)]">{item.status}</span>
              </div>
              <h4 className="text-sm font-bold text-[var(--app-text)]">{item.title}</h4>
              <p className="text-xs text-[var(--app-muted)]">
                {item.kind} · {item.counterparty}
              </p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-6 card-2027 p-5 space-y-4">
          {selected ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--app-border)] pb-3">
                <div>
                  <span className="text-[11px] font-mono font-bold text-[var(--app-accent)]">{selected.refCode}</span>
                  <h3 className="text-base font-bold text-[var(--app-text)] mt-0.5">{selected.title}</h3>
                  <p className="text-xs text-[var(--app-muted)] mt-1">
                    الطرف المقابل: {selected.counterparty} · المسؤول: {stripJobTitleSuffix(selected.counselName)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {canExport && (
                    <button
                      type="button"
                      onClick={() => handleDownloadWordDoc(selected)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تصدير Word (.doc)</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>طباعة</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)]">
                  <span className="text-[var(--app-muted)]">تاريخ الإصدار: </span>
                  <span className="font-mono font-semibold" dir="ltr">{selected.issueDate}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-[var(--app-surface-2)]">
                  <span className="text-[var(--app-muted)]">تاريخ الانتهاء: </span>
                  <span className="font-mono font-semibold" dir="ltr">{selected.expiryDate || 'غير محدد'}</span>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 text-xs space-y-2 leading-relaxed">
                <p className="font-bold text-[var(--app-text)] flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-[var(--app-accent)]" />
                  <span>{selected.summary}</span>
                </p>
                <p className="text-[var(--app-text)] whitespace-pre-line">{selected.bodyText}</p>
              </div>

              {canEdit && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--app-border)]">
                  <span className="text-xs text-[var(--app-muted)]">تحديث الحالة:</span>
                  {STATUSES.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleStatusChange(selected, st)}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold cursor-pointer ${
                        selected.status === st
                          ? 'border-[var(--app-accent)] bg-[var(--app-accent)] text-white'
                          : 'border-[var(--app-border)] bg-[var(--app-surface)]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-[var(--app-muted)] text-center py-8">اختر بنداً لعرضه.</p>
          )}
        </div>
      </div>
    </div>
  );
};
