import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Download,
  Pencil,
  Trash2,
  ArrowUpDown,
  RefreshCw,
  AlertTriangle,
  LayoutGrid,
  List,
} from 'lucide-react';
import {
  deleteTableRow,
  insertTableRow,
  listAppsRef,
  listTableRows,
  subscribeLocalDataChanged,
  updateTableRow,
} from '../lib/dataService';
import { daysLeft, exportRowsToCsv, formatMoney, getDueStatus } from '../lib/supabase';
import type { AnyRecord, FieldDef, TableDef } from '../types/crm';
import { RecordModal } from './RecordModal';
import { RowInspectorModal, type InspectorField } from './RowInspectorModal';

interface DataGridViewProps {
  table: TableDef;
  canAdd?: boolean;
  canEdit?: boolean;
  canExport?: boolean;
  canViewCosts?: boolean;
  canViewAdminDetails?: boolean;
  refreshTick?: number;
}

export const DataGridView: React.FC<DataGridViewProps> = ({
  table,
  canAdd = true,
  canEdit = true,
  canExport = true,
  canViewCosts = true,
  canViewAdminDetails = false,
  refreshTick = 0,
}) => {
  const [rows, setRows] = useState<AnyRecord[]>([]);
  const [appsRef, setAppsRef] = useState<Array<{ id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [viewLayout, setViewLayout] = useState<'cards' | 'table'>('table');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AnyRecord | null>(null);
  const [inspectedRow, setInspectedRow] = useState<AnyRecord | null>(null);

  const fetchTable = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(null);
    try {
      const needsApps = table.fields.some((f) => f.type === 'ref');
      const [rowsData, appsData] = await Promise.all([
        listTableRows(table.id),
        needsApps ? listAppsRef() : Promise.resolve([]),
      ]);
      setRows(rowsData);
      setAppsRef(appsData);
    } catch (err: any) {
      if (!silent) {
        setError(err?.message || `تعذر تحميل جدول ${table.name}`);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [table.id, table.fields, table.name]);

  useEffect(() => {
    setSearch('');
    setFilters({});
    setSortKey(null);
    setConfirmDeleteId(null);
    setInspectedRow(null);
    fetchTable(false);
  }, [table.id, fetchTable]);

  useEffect(() => {
    if (refreshTick > 0) {
      fetchTable(true);
    }
  }, [refreshTick, fetchTable]);

  useEffect(() => {
    return subscribeLocalDataChanged((tbl) => {
      if (tbl === '*' || tbl === table.id || tbl === 'apps') {
        fetchTable(true);
      }
    });
  }, [table.id, fetchTable]);

  const filterableFields = useMemo(
    () => table.fields.filter((f) => f.filterable).slice(0, 3),
    [table]
  );

  const visibleFields = useMemo(
    () =>
      table.fields.filter((f) => {
        if (f.hiddenInGrid) return false;
        if (!canViewAdminDetails && table.id === 'team' && f.key === 'duties') return false;
        if (!canViewCosts && (f.key === 'amount' || f.key === 'price' || f.key === 'purchase_cost')) {
          return false;
        }
        return true;
      }),
    [table, canViewAdminDetails, canViewCosts]
  );

  const appNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    appsRef.forEach((a) => {
      map[a.id] = a.name;
    });
    return map;
  }, [appsRef]);

  const filteredAndSortedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter((row) => {
      for (const [key, val] of Object.entries(filters)) {
        if (val && String(row[key] ?? '') !== val) return false;
      }
      if (!q) return true;
      return table.fields.some((f) => {
        let raw = row[f.key];
        if (f.type === 'ref' && raw) raw = appNameMap[raw] || raw;
        return String(raw ?? '')
          .toLowerCase()
          .includes(q);
      });
    });

    if (!sortKey) return list;
    return [...list].sort((a, b) => {
      const va = a[sortKey] ?? '';
      const vb = b[sortKey] ?? '';
      if (typeof va === 'number' && typeof vb === 'number') {
        return sortAsc ? va - vb : vb - va;
      }
      return sortAsc
        ? String(va).localeCompare(String(vb), 'ar')
        : String(vb).localeCompare(String(va), 'ar');
    });
  }, [rows, filters, search, sortKey, sortAsc, table.fields, appNameMap]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortAsc((prev) => !prev);
    } else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const handleSave = async (payload: Record<string, any>, existingId?: string) => {
    if (existingId) {
      await updateTableRow(table.id, existingId, payload);
    } else {
      await insertTableRow(table.id, payload);
    }
    await fetchTable();
  };

  const handleDelete = async (id: string) => {
    if (!canEdit) return;
    try {
      await deleteTableRow(table.id, id);
      setConfirmDeleteId(null);
      await fetchTable();
    } catch (err: any) {
      setError(err?.message || 'تعذر حذف السجل.');
    }
  };

  const handleExport = () => {
    const exportFields = table.fields.filter(
      (f) => canViewCosts || (f.key !== 'amount' && f.key !== 'price')
    );
    exportRowsToCsv(
      table.id,
      exportFields.map((f) => f.label),
      filteredAndSortedRows.map((row) =>
        exportFields.map((f) => {
          const val = row[f.key];
          if (f.type === 'ref') return appNameMap[val] || '';
          if (f.type === 'bool') return val ? 'نعم' : 'لا';
          return val ?? '';
        })
      )
    );
  };

  const formatFieldDisplay = (f: FieldDef, row: AnyRecord): string => {
    const val = row[f.key];
    if (f.type === 'bool') return val ? 'نعم' : 'لا';
    if (f.type === 'ref') return appNameMap[val] || '—';
    if (f.type === 'num') return val == null ? '—' : formatMoney(val);
    return val ? String(val) : '—';
  };

  const inspectedFields = useMemo<InspectorField[]>(() => {
    if (!inspectedRow) return [];
    return table.fields
      .filter((f) => canViewCosts || (f.key !== 'amount' && f.key !== 'price'))
      .map((f) => ({
        label: f.label,
        value: formatFieldDisplay(f, inspectedRow),
        dir: f.type === 'date' || f.type === 'num' ? 'ltr' : undefined,
        fullWidth: f.key === 'notes' || f.key === 'duties' || f.key === 'url' || f.key === 'login_url',
      }));
  }, [inspectedRow, table.fields, canViewCosts, appNameMap]);

  const primaryField = table.fields.find((f) => f.bold) || table.fields[0];

  const renderCell = (f: FieldDef, row: AnyRecord) => {
    const val = row[f.key];
    if (f.due) {
      const status = getDueStatus(daysLeft(val));
      const statusTone =
        status?.tone === 'bad'
          ? 'text-red-600 dark:text-red-400'
          : status?.tone === 'warn'
            ? 'text-amber-600 dark:text-amber-400'
            : 'text-emerald-600 dark:text-emerald-400';
      return (
        <td key={f.key} className={`py-2.5 px-4 whitespace-nowrap ${f.bold ? 'font-bold' : ''}`}>
          <span className="font-mono tabular-nums" dir="ltr">
            {val || '—'}
          </span>
          {status && f.key !== 'end_date' && (
            <span className={`mr-2 text-xs font-bold ${statusTone}`}>{status.label}</span>
          )}
        </td>
      );
    }

    if (f.type === 'bool') {
      return (
        <td key={f.key} className="py-2.5 px-4 whitespace-nowrap">
          {val ? 'نعم' : 'لا'}
        </td>
      );
    }

    if (f.type === 'ref') {
      return (
        <td key={f.key} className="py-2.5 px-4 font-bold text-[var(--app-accent)] whitespace-nowrap">
          {appNameMap[val] || '—'}
        </td>
      );
    }

    if (f.type === 'num') {
      return (
        <td
          key={f.key}
          className={`py-2.5 px-4 font-mono tabular-nums whitespace-nowrap ${
            f.bold ? 'font-bold' : 'text-[var(--app-muted)]'
          }`}
        >
          {val == null ? '—' : formatMoney(val)}
        </td>
      );
    }

    if (f.type === 'date') {
      return (
        <td
          key={f.key}
          className={`py-2.5 px-4 font-mono tabular-nums whitespace-nowrap ${
            f.bold ? 'font-bold' : 'text-[var(--app-muted)]'
          }`}
          dir="ltr"
        >
          {val || '—'}
        </td>
      );
    }

    return (
      <td
        key={f.key}
        title={String(val || '')}
        className={`max-w-[240px] truncate ${f.bold ? 'font-bold' : 'text-[var(--app-muted)]'}`}
      >
        {val || '—'}
      </td>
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
              aria-label={`بحث في ${table.name}`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`بحث في ${table.name}...`}
              className="w-full pr-9 pl-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
            />
          </div>

          {filterableFields.map((f) => (
            <select
              key={f.key}
              aria-label={`تصفية حسب ${f.label}`}
              value={filters[f.key] || ''}
              onChange={(e) => setFilters((prev) => ({ ...prev, [f.key]: e.target.value }))}
              className="px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
            >
              <option value="">كل {f.label}</option>
              {f.type === 'ref'
                ? appsRef.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))
                : (f.options || []).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
            </select>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="ui-tab-bar">
            <button
              type="button"
              onClick={() => setViewLayout('cards')}
              className={`ui-tab-btn ${viewLayout === 'cards' ? 'ui-tab-btn-active' : ''}`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>بطاقات</span>
            </button>
            <button
              type="button"
              onClick={() => setViewLayout('table')}
              className={`ui-tab-btn ${viewLayout === 'table' ? 'ui-tab-btn-active' : ''}`}
            >
              <List className="w-3.5 h-3.5" />
              <span>جدول منسق</span>
            </button>
          </div>

          {canExport && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير Excel</span>
            </button>
          )}

          {canAdd && (
            <button
              type="button"
              onClick={() => {
                setEditingRecord(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[var(--app-accent)] hover:opacity-90 text-white rounded-lg whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة جديد</span>
            </button>
          )}
        </div>
      </div>

      {/* Data Display */}
      {loading ? (
        <div className="card-2027 p-4 space-y-2.5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-10 bg-[var(--app-surface-2)] rounded" />
          ))}
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-red-800 space-y-3">
          <div className="flex items-center gap-2 font-bold">
            <AlertTriangle className="w-5 h-5" />
            <span>تعذر تحميل البيانات</span>
          </div>
          <p className="text-sm">{error}</p>
          <button
            type="button"
            onClick={() => fetchTable(false)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>إعادة المحاولة</span>
          </button>
        </div>
      ) : viewLayout === 'cards' ? (
        <div className="space-y-3">
          {filteredAndSortedRows.length === 0 ? (
            <div className="card-2027 p-10 text-center text-sm text-[var(--app-muted)]">
              لا توجد سجلات مطابقة في جدول {table.name}.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredAndSortedRows.map((row) => (
                <div
                  key={row.id}
                  onClick={() => setInspectedRow(row)}
                  className="card-2027 card-2027-interactive p-4 flex flex-col justify-between gap-3 cursor-pointer"
                >
                  <div className="space-y-2">
                    <h4 className="text-sm font-bold leading-snug">
                      {formatFieldDisplay(primaryField, row)}
                    </h4>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {visibleFields
                        .filter((f) => f.key !== primaryField.key)
                        .slice(0, 4)
                        .map((f) => (
                          <div key={f.key} className="min-w-0">
                            <span className="block text-[10px] text-[var(--app-muted)]">{f.label}</span>
                            <span className="font-medium truncate block">
                              {formatFieldDisplay(f, row)}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                  <div
                    className="pt-2 border-t border-[var(--app-border)] flex items-center justify-between text-[11px]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => setInspectedRow(row)}
                      className="text-[var(--app-accent)] font-semibold cursor-pointer"
                    >
                      عرض البطاقة كاملة
                    </button>
                    {canEdit && (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRecord(row);
                            setModalOpen(true);
                          }}
                          className="p-1.5 text-[var(--app-muted)] hover:text-blue-600 rounded cursor-pointer"
                          title="تعديل"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(row.id)}
                          className="p-1.5 text-[var(--app-muted)] hover:text-red-600 rounded cursor-pointer"
                          title="حذف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="card-2027 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full ui-table-compact border-collapse">
              <thead>
                <tr className="bg-[var(--app-surface-2)] border-b border-[var(--app-border)] text-[var(--app-muted)]">
                  {visibleFields.map((f) => (
                    <th key={f.key} className="py-3 px-4 text-right font-bold whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleSort(f.key)}
                        className="inline-flex items-center gap-1 hover:text-[var(--app-text)] cursor-pointer"
                      >
                        <span>{f.label}</span>
                        <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </button>
                    </th>
                  ))}
                  {canEdit && <th className="py-3 px-4 text-right font-bold whitespace-nowrap">إجراءات</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {filteredAndSortedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={visibleFields.length + (canEdit ? 1 : 0)}
                      className="py-12 text-center text-sm text-[var(--app-muted)]"
                    >
                      <p>لا توجد سجلات مطابقة في جدول {table.name}.</p>
                      {canAdd && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRecord(null);
                            setModalOpen(true);
                          }}
                          className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[var(--app-accent)] text-white rounded-lg cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>إضافة أول سجل</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  filteredAndSortedRows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => setInspectedRow(row)}
                      className="hover:bg-[var(--app-surface-2)]/60 cursor-pointer"
                    >
                      {visibleFields.map((f) => renderCell(f, row))}
                      {canEdit && (
                        <td className="py-2.5 px-4 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {confirmDeleteId === row.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDelete(row.id)}
                                className="px-2.5 py-1 text-xs font-semibold bg-red-600 text-white rounded cursor-pointer"
                              >
                                تأكيد الحذف
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1 text-xs font-medium bg-[var(--app-surface-2)] rounded cursor-pointer"
                              >
                                تراجع
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingRecord(row);
                                  setModalOpen(true);
                                }}
                                className="p-1.5 text-[var(--app-muted)] hover:text-blue-600 rounded cursor-pointer"
                                title="تعديل"
                                aria-label="تعديل"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(row.id)}
                                className="p-1.5 text-[var(--app-muted)] hover:text-red-600 rounded cursor-pointer"
                                title="حذف"
                                aria-label="حذف"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 bg-[var(--app-surface-2)] border-t border-[var(--app-border)] flex items-center justify-between text-xs text-[var(--app-muted)]">
            <span>عدد السجلات المعروضة · اضغط على أي صف لفتح البطاقة المنبثقة</span>
            <span className="font-mono tabular-nums font-bold text-[var(--app-text)]">
              {filteredAndSortedRows.length} من {rows.length}
            </span>
          </div>
        </div>
      )}

      <RecordModal
        open={modalOpen}
        table={table}
        record={editingRecord}
        appsRef={appsRef}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />

      <RowInspectorModal
        open={Boolean(inspectedRow)}
        onClose={() => setInspectedRow(null)}
        title={inspectedRow ? formatFieldDisplay(primaryField, inspectedRow) : ''}
        subtitle={table.name}
        fields={inspectedFields}
        onEdit={
          canEdit && inspectedRow
            ? () => {
                setEditingRecord(inspectedRow);
                setModalOpen(true);
              }
            : undefined
        }
      />
    </div>
  );
};
