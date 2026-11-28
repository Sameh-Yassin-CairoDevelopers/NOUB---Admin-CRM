import React, { useMemo, useState } from 'react';
import { Search, Download, LayoutGrid, Table2, Eye } from 'lucide-react';
import { MASTER_REGISTRY, type MasterRegistryItem } from '../data/masterRegistry';
import { exportRowsToCsv } from '../lib/supabase';
import { RowInspectorModal } from './RowInspectorModal';

interface MasterRegistryViewProps {
  canExport?: boolean;
}

export const MasterRegistryView: React.FC<MasterRegistryViewProps> = ({
  canExport = true,
}) => {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [limit, setLimit] = useState(60);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  const [selectedRow, setSelectedRow] = useState<MasterRegistryItem | null>(null);

  const categories = useMemo(
    () => Array.from(new Set(MASTER_REGISTRY.map((r) => r.category))),
    []
  );

  const kinds = useMemo(
    () => Array.from(new Set(MASTER_REGISTRY.map((r) => r.kind))),
    []
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MASTER_REGISTRY.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (kindFilter !== 'all' && r.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        String(r.id).includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.owners.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      );
    });
  }, [search, categoryFilter, kindFilter]);

  const visibleRows = useMemo(() => filtered.slice(0, limit), [filtered, limit]);

  const handleExport = () => {
    exportRowsToCsv(
      'noub-master-registry-450',
      ['م', 'التصنيف', 'البيان / المهمة / الفكرة', 'نوع البند', 'الأطراف المشاركة', 'الحالة'],
      filtered.map((r) => [r.id, r.category, r.title, r.kind, r.owners, r.status])
    );
  };

  return (
    <div className="space-y-4">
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
              placeholder="بحث في الـ 450 بند..."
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
              <button
                key={row.id}
                type="button"
                onClick={() => setSelectedRow(row)}
                className="card-2027-interactive p-4 text-right flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-2 w-full">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono tabular-nums font-bold text-[var(--app-accent)]">
                      #{row.id} · {row.category}
                    </span>
                    <span className="text-[var(--app-muted)] font-semibold shrink-0">
                      {row.kind}
                    </span>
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
              </button>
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
          selectedRow?.status.includes('تم') || selectedRow?.status.includes('نشط')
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
              ]
            : []
        }
      />
    </div>
  );
};
