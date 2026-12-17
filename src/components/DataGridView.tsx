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
  CheckCircle2,
  Circle,
  HardDrive,
  Save,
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
  const [viewLayout, setViewLayout] = useState<'cards' | 'table'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'cards' : 'table'
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<AnyRecord | null>(null);
  const [inspectedRow, setInspectedRow] = useState<AnyRecord | null>(null);

  // Hardware Physical Verification Checklist state (for hardware_assets table)
  const [hwCheckFilter, setHwCheckFilter] = useState<'all' | 'verified' | 'unverified'>('all');
  const [savingHwId, setSavingHwId] = useState<string | null>(null);
  const [hwNoteDrafts, setHwNoteDrafts] = useState<Record<string, string>>({});
  const [hwSavedId, setHwSavedId] = useState<string | null>(null);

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
    setHwCheckFilter('all');
    fetchTable(false);
  }, [table.id, fetchTable]);

  useEffect(() => {
    if (table.id !== 'hardware_assets') return;
    setHwNoteDrafts((prev) => {
      const next = { ...prev };
      for (const row of rows) {
        if (next[row.id] === undefined) {
          next[row.id] = String(row.verification_note || '');
        }
      }
      return next;
    });
  }, [table.id, rows]);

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

  const handleToggleHardwareExists = async (row: AnyRecord) => {
    if (!canEdit || table.id !== 'hardware_assets') return;
    const nextVal = !Boolean(row.verified_exists);
    setSavingHwId(row.id);
    setRows((prev) =>
      prev.map((r) => (r.id === row.id ? { ...r, verified_exists: nextVal } : r))
    );
    try {
      await updateTableRow('hardware_assets', row.id, { verified_exists: nextVal });
      await fetchTable(true);
    } catch (err: any) {
      setError(err?.message || 'تعذر حفظ حالة تأكيد الجهاز.');
      await fetchTable(true);
    } finally {
      setSavingHwId(null);
    }
  };

  const handleSaveHardwareNote = async (row: AnyRecord) => {
    if (!canEdit || table.id !== 'hardware_assets') return;
    const noteText = hwNoteDrafts[row.id] ?? String(row.verification_note || '');
    setSavingHwId(row.id);
    try {
      await updateTableRow('hardware_assets', row.id, { verification_note: noteText });
      await fetchTable(true);
      setHwSavedId(row.id);
      setTimeout(() => setHwSavedId((curr) => (curr === row.id ? null : curr)), 2000);
    } catch (err: any) {
      setError(err?.message || 'تعذر حفظ ملاحظة الجرد.');
    } finally {
      setSavingHwId(null);
    }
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

  const hardwareVerifiedCount = useMemo(
    () => (table.id === 'hardware_assets' ? rows.filter((r) => Boolean(r.verified_exists)).length : 0),
    [table.id, rows]
  );

  const hardwareChecklistRows = useMemo(() => {
    if (table.id !== 'hardware_assets') return [];
    return rows.filter((r) => {
      if (hwCheckFilter === 'verified') return Boolean(r.verified_exists);
      if (hwCheckFilter === 'unverified') return !Boolean(r.verified_exists);
      return true;
    });
  }, [table.id, rows, hwCheckFilter]);

  return (
    <div className="space-y-4">
      {/* Interactive Hardware Verification Checklist Panel */}
      {table.id === 'hardware_assets' && !loading && (
        <div className="card-2027 overflow-hidden border-[var(--app-accent)]/35">
          <div className="p-4 bg-[var(--app-surface-2)] border-b border-[var(--app-border)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[var(--app-accent)]/15 text-[var(--app-accent)] flex items-center justify-center shrink-0">
                <HardDrive className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  بيان جرد وتأكيد وجود الأجهزة الفعلي (Checkbox)
                </h3>
                <p className="text-xs text-[var(--app-muted)]">
                  علّم صح أمام كل جهاز أو معدة متواجدة فعلياً بالمقر أو الراك، وسجّل ملاحظة الحالة أو الفحص.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="text-left">
                <div className="text-xs font-bold font-mono tabular-nums text-[var(--app-text)]">
                  {hardwareVerifiedCount} / {rows.length} مؤكد وجوده (
                  {rows.length > 0 ? Math.round((hardwareVerifiedCount / rows.length) * 100) : 0}%)
                </div>
                <div className="w-36 h-2 rounded-full bg-[var(--app-border)] overflow-hidden mt-1">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{
                      width: `${
                        rows.length > 0 ? Math.round((hardwareVerifiedCount / rows.length) * 100) : 0
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div className="ui-tab-bar">
                <button
                  type="button"
                  onClick={() => setHwCheckFilter('all')}
                  className={`ui-tab-btn ${hwCheckFilter === 'all' ? 'ui-tab-btn-active' : ''}`}
                >
                  الكل ({rows.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHwCheckFilter('verified')}
                  className={`ui-tab-btn ${hwCheckFilter === 'verified' ? 'ui-tab-btn-active' : ''}`}
                >
                  مؤكد وجوده ({hardwareVerifiedCount})
                </button>
                <button
                  type="button"
                  onClick={() => setHwCheckFilter('unverified')}
                  className={`ui-tab-btn ${hwCheckFilter === 'unverified' ? 'ui-tab-btn-active' : ''}`}
                >
                  غير مؤكد ({rows.length - hardwareVerifiedCount})
                </button>
              </div>
            </div>
          </div>

          <div className="divide-y divide-[var(--app-border)] max-h-[420px] overflow-y-auto">
            {hardwareChecklistRows.length === 0 ? (
              <div className="p-6 text-center text-xs text-[var(--app-muted)]">
                لا توجد أجهزة ضمن هذا التصنيف.
              </div>
            ) : (
              hardwareChecklistRows.map((row) => {
                const isVerified = Boolean(row.verified_exists);
                const isSaving = savingHwId === row.id;
                const isJustSaved = hwSavedId === row.id;
                const noteDraft =
                  hwNoteDrafts[row.id] !== undefined
                    ? hwNoteDrafts[row.id]
                    : String(row.verification_note || '');
                const noteDirty = noteDraft !== String(row.verification_note || '');

                return (
                  <div
                    key={row.id}
                    className={`p-3 flex flex-wrap items-center justify-between gap-3 transition-colors ${
                      isVerified ? 'bg-emerald-500/5' : 'bg-amber-500/5'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-[260px] flex-1">
                      <button
                        type="button"
                        disabled={!canEdit || isSaving}
                        onClick={() => handleToggleHardwareExists(row)}
                        aria-label={`تأكيد وجود ${row.name}`}
                        className={`mt-0.5 p-1 rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${
                          isVerified
                            ? 'text-emerald-600 hover:bg-emerald-500/15'
                            : 'text-[var(--app-muted)] hover:bg-[var(--app-surface-2)]'
                        }`}
                      >
                        {isVerified ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {row.asset_code && (
                            <span className="px-1.5 py-0.5 rounded bg-[var(--app-surface-2)] border border-[var(--app-border)] font-mono text-[10px] font-bold">
                              {row.asset_code}
                            </span>
                          )}
                          <span className="text-xs font-bold text-[var(--app-text)]">
                            {row.name}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              isVerified
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {isVerified ? 'موجود فعلياً' : 'غير مؤكد / مطلوب جرد'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--app-muted)]">
                          {row.assigned_to && (
                            <span className="font-semibold text-[var(--app-accent)]">
                              العهدة: {row.assigned_to}
                            </span>
                          )}
                          {(row.location || row.location_room) && (
                            <span>الموقع: {row.location || row.location_room}</span>
                          )}
                          {row.vendor && <span>المورد: {row.vendor}</span>}
                          {row.invoice_ref && <span>الفاتورة: {row.invoice_ref}</span>}
                          {row.status && <span>الحالة: {row.status}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 w-full sm:w-auto sm:min-w-[300px]">
                      <input
                        type="text"
                        disabled={!canEdit}
                        value={noteDraft}
                        onChange={(e) =>
                          setHwNoteDrafts((prev) => ({ ...prev, [row.id]: e.target.value }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && canEdit) {
                            e.preventDefault();
                            handleSaveHardwareNote(row);
                          }
                        }}
                        placeholder="ملاحظة الجرد (مثال: تم الفحص ويعمل 100%)"
                        className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                      {canEdit && (
                        <button
                          type="button"
                          disabled={isSaving || (!noteDirty && !isJustSaved)}
                          onClick={() => handleSaveHardwareNote(row)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                            isJustSaved
                              ? 'bg-emerald-600 text-white'
                              : noteDirty
                                ? 'bg-[var(--app-accent)] text-white'
                                : 'border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-muted)] opacity-60'
                          }`}
                        >
                          <Save className="w-3.5 h-3.5" />
                          <span>{isJustSaved ? 'تم الحفظ' : 'حفظ'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="card-2027 p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0 w-full sm:w-auto">
          <div className="relative flex-1 min-w-[180px] w-full sm:w-auto sm:max-w-xs">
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
              className="w-full sm:w-auto px-3 py-2 text-xs border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)]"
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

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-between sm:justify-end shrink-0">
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
            <span>السجلات</span>
            <span className="font-mono tabular-nums font-bold text-[var(--app-text)]">
              {filteredAndSortedRows.length} / {rows.length}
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
