import React, { useEffect, useMemo, useState } from 'react';
import { Search, Download, LayoutGrid, Table2, Eye, ShieldCheck, CheckCircle2, Circle } from 'lucide-react';
import type { MasterRegistryItem } from '../data/masterRegistry';
import {
  getMasterRegistryLocal,
  loadMasterRegistryItems,
  updateMasterRegistryVerification,
} from '../lib/dataService';
import { exportRowsToCsv } from '../lib/supabase';
import { RowInspectorModal } from './RowInspectorModal';

interface MasterRegistryViewProps {
  canExport?: boolean;
  canEdit?: boolean;
  actorName?: string;
}

export const MasterRegistryView: React.FC<MasterRegistryViewProps> = ({
  canExport = true,
  canEdit = false,
  actorName = 'النظام',
}) => {
  const [items, setItems] = useState<MasterRegistryItem[]>(() => getMasterRegistryLocal());
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [verifyFilter, setVerifyFilter] = useState<'all' | 'verified' | 'unverified'>('all');
  const [limit, setLimit] = useState(60);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  const [selectedRow, setSelectedRow] = useState<MasterRegistryItem | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    loadMasterRegistryItems().then((loaded) => {
      if (mounted) setItems(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const categories = useMemo(
    () => Array.from(new Set(items.map((r) => r.category))),
    [items]
  );

  const kinds = useMemo(
    () => Array.from(new Set(items.map((r) => r.kind))),
    [items]
  );

  const verifiedCount = useMemo(
    () => items.filter((r) => Boolean(r.verified)).length,
    [items]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (kindFilter !== 'all' && r.kind !== kindFilter) return false;
      if (verifyFilter === 'verified' && !r.verified) return false;
      if (verifyFilter === 'unverified' && r.verified) return false;
      if (!q) return true;
      return (
        String(r.id).includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.owners.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, kindFilter, verifyFilter]);

  const visibleRows = useMemo(() => filtered.slice(0, limit), [filtered, limit]);

  const handleToggleVerification = async (
    e: React.MouseEvent,
    row: MasterRegistryItem
  ) => {
    e.stopPropagation();
    if (!canEdit) return;
    setTogglingId(row.id);
    const updated = await updateMasterRegistryVerification(row.id, !row.verified, actorName);
    setItems(updated);
    if (selectedRow?.id === row.id) {
      setSelectedRow(updated.find((x) => x.id === row.id) || null);
    }
    setTogglingId(null);
  };

  const handleExport = () => {
    exportRowsToCsv(
      `noub-master-registry-${items.length}`,
      ['م', 'التصنيف', 'البيان / المهمة / الفكرة', 'نوع البند', 'الأطراف المشاركة', 'الحالة', 'حالة التوثيق', 'تم التوثيق بواسطة'],
      filtered.map((r) => [
        r.id,
        r.category,
        r.title,
        r.kind,
        r.owners,
        r.status,
        r.verified ? 'موثق' : 'غير موثق',
        r.verified_by || '',
      ])
    );
  };

  return (
    <div className="space-y-4">
      {/* Verification Summary Strip */}
      <div className="card-2027 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-bold text-[var(--app-text)]">
            <ShieldCheck className="w-4 h-4 text-[var(--app-accent)]" />
            <span>إجمالي بنود السجل المرجعي الحي: {items.length} بنداً</span>
          </span>
          <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold tabular-nums">
            موثق: {verifiedCount}
          </span>
          <span className="px-2.5 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold tabular-nums">
            غير موثق: {Math.max(0, items.length - verifiedCount)}
          </span>
        </div>
        <span className="text-[11px] text-[var(--app-muted)]">
          {canEdit
            ? 'يمكنك توثيق أي بند مباشرة عبر الضغط على شارة التوثيق (يحفظ سحابياً في Supabase)'
            : 'عرض القراءة فقط — التوثيق متاح لحسابات التعديل والأدمن'}
        </span>
      </div>

      {/* Toolbar */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="بحث في السجل الشامل"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`بحث في الـ ${items.length} بنداً...`}
              className="w-full pr-9 pl-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
            />
          </div>

          <select
            aria-label="تصفية حسب التصنيف"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setLimit(100);
            }}
            className="px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] max-w-[220px]"
          >
            <option value="all">كل التصنيفات ({categories.length})</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية حسب نوع البند"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] max-w-[180px]"
          >
            <option value="all">كل أنواع البنود</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية حسب التوثيق"
            value={verifyFilter}
            onChange={(e) => setVerifyFilter(e.target.value as 'all' | 'verified' | 'unverified')}
            className="px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)]"
          >
            <option value="all">كل حالات التوثيق</option>
            <option value="verified">موثق فقط ({verifiedCount})</option>
            <option value="unverified">غير موثق فقط ({Math.max(0, items.length - verifiedCount)})</option>
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-1 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)]">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-[var(--app-surface)] text-[var(--app-accent)] shadow-xs'
                  : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>عرض بطاقات</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-[var(--app-surface)] text-[var(--app-accent)] shadow-xs'
                  : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>جدول منسق</span>
            </button>
          </div>

          {canExport && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)] rounded-lg cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[var(--app-accent)]" />
              <span>تصدير Excel ({filtered.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Content View */}
      {viewMode === 'cards' ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {visibleRows.map((row) => (
              <div
                key={row.id}
                onClick={() => setSelectedRow(row)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setSelectedRow(row);
                }}
                className="card-2027-interactive p-4 text-right flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-2 w-full">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono tabular-nums font-bold text-[var(--app-accent)]">
                      #{row.id} · {row.category}
                    </span>
                    <button
                      type="button"
                      disabled={!canEdit || togglingId === row.id}
                      onClick={(e) => handleToggleVerification(e, row)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-semibold text-[10px] ${
                        row.verified
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-[var(--app-surface-2)] text-[var(--app-muted)]'
                      } ${canEdit ? 'cursor-pointer hover:opacity-80' : 'cursor-default'}`}
                    >
                      {row.verified ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Circle className="w-3 h-3" />
                      )}
                      <span>{row.verified ? 'موثق' : 'غير موثق'}</span>
                    </button>
                  </div>
                  <p className="text-sm font-bold text-[var(--app-text)] leading-snug line-clamp-2">
                    {row.title}
                  </p>
                </div>
                <div className="pt-2.5 border-t border-[var(--app-border)] w-full flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-[var(--app-muted)] truncate">{row.owners}</span>
                  <span className="font-semibold text-[var(--app-text)] shrink-0 inline-flex items-center gap-1">
                    <span>{row.status}</span>
                    <Eye className="w-3 h-3 text-[var(--app-accent)]" />
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="card-2027 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--app-muted)]">
            <span>
              معروض <b className="font-mono tabular-nums text-[var(--app-text)]">{visibleRows.length}</b> من{' '}
              <b className="font-mono tabular-nums text-[var(--app-text)]">{filtered.length}</b> بند
            </span>
            {visibleRows.length < filtered.length && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLimit((l) => l + 100)}
                  className="px-3 py-1.5 bg-[var(--app-surface)] border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)] font-semibold rounded-md cursor-pointer"
                >
                  عرض 100 إضافية
                </button>
                <button
                  type="button"
                  onClick={() => setLimit(filtered.length)}
                  className="px-3 py-1.5 bg-[var(--app-accent)] text-white font-semibold rounded-md cursor-pointer"
                >
                  عرض الكل ({filtered.length})
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="card-2027 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-xs text-[var(--app-muted)]">
                  <th className="py-3 px-4 text-right font-bold w-14">م</th>
                  <th className="py-3 px-4 text-right font-bold whitespace-nowrap">التصنيف</th>
                  <th className="py-3 px-4 text-right font-bold">البيان / المهمة / المعلومة</th>
                  <th className="py-3 px-4 text-right font-bold whitespace-nowrap">نوع البند</th>
                  <th className="py-3 px-4 text-right font-bold whitespace-nowrap">الأطراف المشاركة</th>
                  <th className="py-3 px-4 text-right font-bold whitespace-nowrap">الحالة</th>
                  <th className="py-3 px-4 text-right font-bold whitespace-nowrap">التوثيق</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {visibleRows.map((row, idx) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedRow(row)}
                    className={`cursor-pointer transition-colors hover:bg-[var(--app-surface-2)] ${
                      idx % 2 === 1 ? 'bg-[var(--app-surface-2)]/35' : ''
                    }`}
                  >
                    <td className="py-2.5 px-4 font-mono tabular-nums font-bold text-[var(--app-muted)]">
                      {row.id}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-semibold text-[var(--app-accent)] whitespace-nowrap">
                      {row.category}
                    </td>
                    <td className="py-2.5 px-4 text-[var(--app-text)] font-medium">{row.title}</td>
                    <td className="py-2.5 px-4 text-xs text-[var(--app-muted)] whitespace-nowrap">
                      {row.kind}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-[var(--app-text)]">{row.owners}</td>
                    <td className="py-2.5 px-4 text-xs font-semibold text-[var(--app-text)] whitespace-nowrap">
                      {row.status}
                    </td>
                    <td className="py-2.5 px-4 text-xs whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        disabled={!canEdit || togglingId === row.id}
                        onClick={(e) => handleToggleVerification(e, row)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-bold ${
                          row.verified
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            : 'bg-[var(--app-surface-2)] text-[var(--app-muted)] border-[var(--app-border)]'
                        } ${canEdit ? 'cursor-pointer hover:opacity-85' : 'cursor-default'}`}
                        title={
                          row.verified_by
                            ? `موثق بواسطة: ${row.verified_by}${row.verified_at ? ` (${row.verified_at.slice(0, 10)})` : ''}`
                            : 'تبديل حالة التوثيق'
                        }
                      >
                        {row.verified ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Circle className="w-3.5 h-3.5" />
                        )}
                        <span>{row.verified ? 'موثق' : 'غير موثق'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="px-4 py-3 bg-[var(--app-surface-2)] border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--app-muted)]">
            <span>
              معروض <b className="font-mono tabular-nums text-[var(--app-text)]">{visibleRows.length}</b> من{' '}
              <b className="font-mono tabular-nums text-[var(--app-text)]">{filtered.length}</b> بند — اضغط على أي صف للتكبير
            </span>
            {visibleRows.length < filtered.length && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLimit((l) => l + 100)}
                  className="px-3 py-1.5 bg-[var(--app-surface)] border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)] font-semibold rounded-md cursor-pointer"
                >
                  عرض 100 إضافية
                </button>
                <button
                  type="button"
                  onClick={() => setLimit(filtered.length)}
                  className="px-3 py-1.5 bg-[var(--app-accent)] text-white font-semibold rounded-md cursor-pointer"
                >
                  عرض الكل ({filtered.length})
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <RowInspectorModal
        open={Boolean(selectedRow)}
        onClose={() => setSelectedRow(null)}
        title={selectedRow ? `البند المرجعي #${selectedRow.id}` : ''}
        subtitle={selectedRow?.category}
        statusLabel={selectedRow?.status}
        statusTone={
          selectedRow?.verified || selectedRow?.status.includes('تم') || selectedRow?.status.includes('نشط')
            ? 'ok'
            : selectedRow?.status.includes('انتظار') || selectedRow?.status.includes('تأكيد')
              ? 'warn'
              : 'neutral'
        }
        fields={
          selectedRow
            ? [
                { label: 'التصنيف الرئيسي', value: selectedRow.category },
                { label: 'نوع البند', value: selectedRow.kind },
                { label: 'البيان / المهمة / المعلومة الكاملة', value: selectedRow.title, fullWidth: true },
                { label: 'الأطراف المشاركة / المسؤولون', value: selectedRow.owners },
                { label: 'الحالة الحالية', value: selectedRow.status },
                { label: 'حالة التوثيق الميداني', value: selectedRow.verified ? 'موثق' : 'غير موثق' },
                { label: 'تم التوثيق بواسطة', value: selectedRow.verified_by || '—' },
                { label: 'تاريخ التوثيق', value: selectedRow.verified_at ? selectedRow.verified_at.slice(0, 10) : '—', dir: 'ltr' },
              ]
            : []
        }
      />
    </div>
  );
};
