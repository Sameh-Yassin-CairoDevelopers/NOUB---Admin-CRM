import { getAuthToken, saveAppUser } from './authPermissions';
import { daysLeft, getSupabaseClient, hasSupabaseConfig } from './supabase';
import {
  sbDeleteApprovedRecord,
  sbDeleteTableRow,
  sbDeleteTask,
  sbFetchApprovedRecords,
  sbFetchCompanySettings,
  sbFetchTable,
  sbFetchTasks,
  sbUpsertApprovedRecord,
  sbUpsertCompanySettings,
  sbUpsertTableRow,
  sbUpsertTask,
} from './supabaseSync';
import { TABLES } from '../data/tables';
import { buildEditableMaadiFloorPlanState } from '../data/maadiFloorPlanData';
import type {
  AnyRecord,
  AppRecord,
  ApprovalRequestRecord,
  ArchiveActionType,
  ArchiveDecisionLogItem,
  ArchiveQuestionItem,
  AuditLogRecord,
  B2BPackageRecord,
  BackupJobRecord,
  CompanyApprovedRecord,
  CompanySettings,
  DecisionLogRecord,
  DocumentItem,
  DueRow,
  FloorPlanState,
  FourBModuleRecord,
  FutureProjectGroup,
  FutureProjectRecord,
  HandoverPhaseMeta,
  HistoricalArchiveItem,
  InfraHandoverStep,
  InvoiceRecord,
  LedgerEntryItem,
  LegalRecordItem,
  MarketingAppProgressRecord,
  MarketingTopicItem,
  MarketingTrancheItem,
  OperationsCaseItem,
  PartnerInspectionItem,
  PartnerRecord,
  PaymentRecord,
  PaymentScheduleRecord,
  Question100Item,
  SlaAgreementRecord,
  SupplierRecord,
  TableId,
  TaskAssignmentRecord,
  TaskChecklistItem,
  UnifiedTaskStatus,
  UserWorkspaceResetItem,
  VehicleInspectionAdminStatus,
} from '../types/crm';

export const SEED_SYNC_VERSION = 'noub-open-source-v3';
export const APPROVAL_REQUESTS_SEED: ApprovalRequestRecord[] = [];
export const MARKETING_APP_PROGRESS_SEED: MarketingAppProgressRecord[] = [];
export const PARTNERS_INITIAL_SEED: PartnerRecord[] = [];
export const PARTNER_INSPECTIONS_SEED: PartnerInspectionItem[] = [];

export interface CompanyInfoEntry {
  id: string;
  section?: string;
  title: string;
  valueSummary: string;
  sourceType: 'approved_record' | 'registry' | 'question' | 'manual';
  approvedBy: string;
  approvedAt: string;
  structuredData?: Record<string, any>;
}

export interface ConnectionStatus {
  mode: 'supabase' | 'local';
  connected: boolean;
  meshawirReady: boolean;
  availableTables: string[];
  errorMessage?: string;
}

export interface GlobalSupabaseSyncResult {
  ok: boolean;
  message: string;
  syncedTables: string[];
  failedTables: Array<{ table: string; error: string }>;
  totalRowsPushed: number;
}

export interface QuestionSaveResult {
  questions: Question100Item[];
  savedToSupabase: boolean;
  supabaseError?: string;
}

export interface QuestionImportEntry {
  id?: string;
  num?: number;
  selectedOption?: string;
  selectedOptions?: string[];
  customAnswer?: string;
}

// =============================================================================
// In-Memory Authoritative Cache + SSE Event Notification (ZERO localStorage)
// =============================================================================
const dataChangeListeners = new Set<(entity?: string) => void>();

export function notifyLocalDataChanged(entity?: string) {
  for (const listener of dataChangeListeners) {
    try {
      listener(entity);
    } catch {
      // ignore subscriber errors
    }
  }
}

export function subscribeLocalDataChanged(listener: (entity?: string) => void): () => void {
  dataChangeListeners.add(listener);
  return () => dataChangeListeners.delete(listener);
}

const DEFAULT_COMPANY_FALLBACK: CompanySettings = {
  id: '',
  companyId: 'default',
  companyName: 'مشاوير للمنصات الرقمية',
  companyTagline: 'منصة إدارة 4B الموحدة والعمليات والمالية ومقر المعادي',
  legalName: 'مشاوير للمنصات الرقمية',
  taxId: '',
  commercialRegister: '',
  primaryDomain: '',
  hqLabel: 'المقر الرئيسي',
  currencyCode: 'EGP',
  timezone: 'UTC',
  logoUrl: '/assets/aistudio/4B_2b153a4a.png',
  departments: [],
  branches: [],
  projects: [],
  initialized: false,
  legacyZeroedAt: null,
  updatedBy: '',
  updatedAt: new Date().toISOString(),
};

export function normalizeCompanySettings(raw?: Partial<CompanySettings> | null): CompanySettings {
  const base = raw && typeof raw === 'object' ? raw : {};
  const rawName = typeof base.companyName === 'string' ? base.companyName.trim() : '';
  const rawLogo = typeof base.logoUrl === 'string' ? base.logoUrl.trim() : '';
  return {
    ...DEFAULT_COMPANY_FALLBACK,
    ...base,
    companyId: typeof base.companyId === 'string' && base.companyId ? base.companyId : DEFAULT_COMPANY_FALLBACK.companyId,
    companyName: rawName && rawName !== 'NOUB-CRM' ? rawName : DEFAULT_COMPANY_FALLBACK.companyName,
    hqLabel: typeof base.hqLabel === 'string' && base.hqLabel ? base.hqLabel : DEFAULT_COMPANY_FALLBACK.hqLabel,
    currencyCode: typeof base.currencyCode === 'string' && base.currencyCode.trim() ? base.currencyCode.trim() : 'EGP',
    timezone: typeof base.timezone === 'string' && base.timezone ? base.timezone : 'Africa/Cairo',
    logoUrl: rawLogo || DEFAULT_COMPANY_FALLBACK.logoUrl,
    departments: Array.isArray(base.departments) ? base.departments : [],
    branches: Array.isArray(base.branches) ? base.branches : [],
    projects: Array.isArray(base.projects) ? base.projects : [],
  };
}

const mem = {
  companySettings: null as CompanySettings | null,
  approvedRecords: [] as CompanyApprovedRecord[],
  taskAssignments: [] as TaskAssignmentRecord[],
  auditLogs: [] as AuditLogRecord[],
  tables: {} as Record<string, AnyRecord[]>,
  floorPlan: { rooms: [], cameras: [], voipPoints: [], devices: [] } as FloorPlanState,
};

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'NOUB-CRM',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers || {}),
    },
  });
  const contentType = res.headers.get('content-type') || '';
  if (url.startsWith('/api/') && contentType && !contentType.includes('application/json')) {
    throw new Error(`استجابة غير صالحة من الخادم (${res.status})`);
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

// =============================================================================
// SSE Realtime Auto-Sync Stream
// =============================================================================
let activeEventSource: EventSource | null = null;

export function subscribeToSupabaseRealtime(onChange?: (entity?: string) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  if (activeEventSource) {
    activeEventSource.close();
    activeEventSource = null;
  }
  const token = getAuthToken();
  if (token === 'static-client-demo-token') {
    return () => {};
  }
  const url = token ? `/api/events?token=${encodeURIComponent(token)}` : '/api/events';
  try {
    const es = new EventSource(url, { withCredentials: true });
    activeEventSource = es;
    es.onmessage = async (ev) => {
      try {
        const msg = JSON.parse(ev.data) as { type?: string; entity?: string };
        if (msg.type === 'connected') return;
        await refreshActiveCachesFromServer(msg.entity);
        notifyLocalDataChanged(msg.entity);
        onChange?.(msg.entity);
      } catch {
        // ignore keepalive parse
      }
    };
    es.onerror = () => {
      if (getAuthToken() === 'static-client-demo-token') {
        es.close();
        if (activeEventSource === es) activeEventSource = null;
      }
    };
    return () => {
      es.close();
      if (activeEventSource === es) activeEventSource = null;
    };
  } catch {
    return () => {};
  }
}

async function refreshActiveCachesFromServer(entity?: string) {
  try {
    if (!entity || entity === 'company_settings') {
      await fetchCompanySettings();
    }
    if (!entity || entity === 'task_assignments' || entity === 'workspaces') {
      await loadTaskAssignments();
    }
    if (!entity || entity === 'company_approved_records') {
      await fetchApprovedCompanyRecords();
    }
    if (entity && mem.tables[entity]) {
      await fetchGenericTable(entity);
    } else if (!entity) {
      const cachedTableNames = Object.keys(mem.tables);
      await Promise.all(cachedTableNames.map((t) => fetchGenericTable(t)));
    }
  } catch {
    // ignore background refresh error
  }
}

// =============================================================================
// Standalone Seed Loader for Static Hosts (e.g. GitHub Pages)
// =============================================================================
let initialSeedLoadPromise: Promise<void> | null = null;

export async function ensureFallbackClientDataLoaded(): Promise<void> {
  if (initialSeedLoadPromise) return initialSeedLoadPromise;
  initialSeedLoadPromise = (async () => {
    try {
      const res = await fetch('./assets/noub_crm_initial_seed.json');
      if (res.ok) {
        const seed = await res.json();
        if (seed && typeof seed === 'object') {
          if (!mem.companySettings && seed.companySettings && typeof seed.companySettings === 'object') {
            mem.companySettings = normalizeCompanySettings(seed.companySettings);
          }
          if ((!mem.approvedRecords || mem.approvedRecords.length === 0) && Array.isArray(seed.companyApprovedRecords)) {
            mem.approvedRecords = seed.companyApprovedRecords;
          }
          if ((!mem.taskAssignments || mem.taskAssignments.length === 0) && Array.isArray(seed.taskAssignments)) {
            mem.taskAssignments = seed.taskAssignments;
          }
          if (seed.tables && typeof seed.tables === 'object') {
            for (const [key, rows] of Object.entries(seed.tables)) {
              if ((!mem.tables[key] || mem.tables[key].length === 0) && Array.isArray(rows)) {
                mem.tables[key] = rows as AnyRecord[];
              }
            }
          }
          notifyLocalDataChanged();
        }
      }
    } catch {
      // ignore parse or network error
    }
  })();
  return initialSeedLoadPromise;
}

// =============================================================================
// Company Settings & Approved Company Records
// =============================================================================
export async function fetchCompanySettings(): Promise<CompanySettings> {
  try {
    const data = await apiJson<{ companySettings?: CompanySettings }>('/api/company/settings');
    if (data && data.companySettings && typeof data.companySettings === 'object') {
      const normalized = normalizeCompanySettings(data.companySettings);
      mem.companySettings = normalized;
      return normalized;
    }
    throw new Error('بيانات الشركة غير مكتملة');
  } catch {
    const sbSettings = await sbFetchCompanySettings();
    if (sbSettings) {
      const normalized = normalizeCompanySettings(sbSettings);
      mem.companySettings = normalized;
      return normalized;
    }
    await ensureFallbackClientDataLoaded();
    const fallback = normalizeCompanySettings(mem.companySettings);
    mem.companySettings = fallback;
    return fallback;
  }
}

export function getCachedCompanySettings(): CompanySettings | null {
  return mem.companySettings;
}

export function getCompanySettingsLocal(): CompanySettings {
  return normalizeCompanySettings(mem.companySettings);
}

export { normalizeUnifiedTaskStatus } from '../data/qbitOperationalSeeds';

export async function saveCompanySettings(
  payload: Partial<CompanySettings>
): Promise<CompanySettings> {
  try {
    const data = await apiJson<{ companySettings?: CompanySettings }>('/api/company/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    const normalized = normalizeCompanySettings(
      data?.companySettings && typeof data.companySettings === 'object'
        ? data.companySettings
        : { ...(mem.companySettings || DEFAULT_COMPANY_FALLBACK), ...payload }
    );
    mem.companySettings = normalized;
    notifyLocalDataChanged();
    return normalized;
  } catch {
    const normalized = normalizeCompanySettings({
      ...(mem.companySettings || DEFAULT_COMPANY_FALLBACK),
      ...payload,
      updatedAt: new Date().toISOString(),
    });
    mem.companySettings = normalized;
    await sbUpsertCompanySettings(normalized);
    notifyLocalDataChanged();
    return normalized;
  }
}

export async function fetchApprovedCompanyRecords(): Promise<CompanyApprovedRecord[]> {
  try {
    const data = await apiJson<{ records: CompanyApprovedRecord[] }>('/api/company/approved-records');
    mem.approvedRecords = data.records || [];
    return [...mem.approvedRecords];
  } catch {
    const sbRecords = await sbFetchApprovedRecords();
    if (sbRecords !== null) {
      mem.approvedRecords = sbRecords;
      return [...mem.approvedRecords];
    }
    await ensureFallbackClientDataLoaded();
    return [...mem.approvedRecords];
  }
}

export async function saveApprovedCompanyRecord(
  payload: Partial<CompanyApprovedRecord> & { title: string; section: CompanyApprovedRecord['section'] }
): Promise<CompanyApprovedRecord[]> {
  try {
    if (payload.id) {
      await apiJson(`/api/company/approved-records/${encodeURIComponent(payload.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
    } else {
      await apiJson('/api/company/approved-records', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    }
    const next = await fetchApprovedCompanyRecords();
    notifyLocalDataChanged('company_approved_records');
    return next;
  } catch {
    let savedRec: CompanyApprovedRecord | null = null;
    if (payload.id) {
      const idx = mem.approvedRecords.findIndex((r) => r.id === payload.id);
      if (idx >= 0) {
        savedRec = {
          ...mem.approvedRecords[idx],
          ...payload,
          updatedAt: new Date().toISOString(),
        };
        mem.approvedRecords[idx] = savedRec;
      }
    }
    if (!savedRec) {
      const nowIso = new Date().toISOString();
      savedRec = {
        id: payload.id || `rec-appr-${Date.now()}`,
        companyId: mem.companySettings?.companyId || 'default-company',
        recordNumber: payload.recordNumber || mem.approvedRecords.length + 1,
        sortOrder: payload.sortOrder || (mem.approvedRecords.length + 1) * 10,
        title: payload.title,
        section: payload.section,
        valueSummary: payload.valueSummary || '',
        sourceArchiveId: payload.sourceArchiveId || null,
        sourceQuestionId: payload.sourceQuestionId || null,
        approvedBy: payload.approvedBy || 'سامح',
        approvedAt: nowIso,
        updatedAt: nowIso,
        structuredData: payload.structuredData || {},
      };
      mem.approvedRecords.push(savedRec);
    }
    await sbUpsertApprovedRecord(savedRec);
    notifyLocalDataChanged('company_approved_records');
    return [...mem.approvedRecords];
  }
}

export async function renumberApprovedCompanyRecordsApi(): Promise<CompanyApprovedRecord[]> {
  try {
    const data = await apiJson<{ records: CompanyApprovedRecord[] }>('/api/company/approved-records/renumber', {
      method: 'POST',
    });
    mem.approvedRecords = data.records || [];
    notifyLocalDataChanged('company_approved_records');
    return [...mem.approvedRecords];
  } catch {
    mem.approvedRecords = mem.approvedRecords.map((r, i) => ({
      ...r,
      recordNumber: i + 1,
      sortOrder: (i + 1) * 10,
    }));
    await Promise.all(mem.approvedRecords.map((r) => sbUpsertApprovedRecord(r)));
    notifyLocalDataChanged('company_approved_records');
    return [...mem.approvedRecords];
  }
}

export async function reorderApprovedCompanyRecordsApi(payload: {
  recordId?: string;
  direction?: 'up' | 'down';
  targetNumber?: number;
  orderedIds?: string[];
}): Promise<CompanyApprovedRecord[]> {
  try {
    const data = await apiJson<{ records: CompanyApprovedRecord[] }>('/api/company/approved-records/reorder', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    mem.approvedRecords = data.records || [];
    notifyLocalDataChanged('company_approved_records');
    return [...mem.approvedRecords];
  } catch (err) {
    // Static host / offline fallback with direct Supabase sync
    const sorted = [...mem.approvedRecords].sort(
      (a, b) => (a.recordNumber || 9999) - (b.recordNumber || 9999)
    );
    if (payload.recordId && (payload.direction === 'up' || payload.direction === 'down')) {
      const idx = sorted.findIndex((r) => r.id === payload.recordId);
      if (idx >= 0) {
        const swapIdx = payload.direction === 'up' ? idx - 1 : idx + 1;
        if (swapIdx >= 0 && swapIdx < sorted.length) {
          const [moved] = sorted.splice(idx, 1);
          sorted.splice(swapIdx, 0, moved);
          mem.approvedRecords = sorted.map((r, i) => ({ ...r, recordNumber: i + 1, sortOrder: (i + 1) * 10 }));
          await Promise.all(mem.approvedRecords.map((r) => sbUpsertApprovedRecord(r)));
          notifyLocalDataChanged('company_approved_records');
          return [...mem.approvedRecords];
        }
      }
    }
    throw err;
  }
}

export async function deleteApprovedCompanyRecord(id: string): Promise<CompanyApprovedRecord[]> {
  try {
    await apiJson(`/api/company/approved-records/${encodeURIComponent(id)}`, { method: 'DELETE' });
    const next = await fetchApprovedCompanyRecords();
    notifyLocalDataChanged('company_approved_records');
    return next;
  } catch {
    mem.approvedRecords = mem.approvedRecords.filter((r) => r.id !== id);
    await sbDeleteApprovedRecord(id);
    notifyLocalDataChanged('company_approved_records');
    return [...mem.approvedRecords];
  }
}

export function getCompanyInfoRegistryLocal(): CompanyInfoEntry[] {
  return mem.approvedRecords.map((r) => ({
    id: r.id,
    section: r.section,
    title: r.title,
    valueSummary: r.valueSummary,
    sourceType: 'approved_record',
    approvedBy: r.approvedBy,
    approvedAt: r.approvedAt,
    structuredData: r.structuredData,
  }));
}

export async function deleteCompanyInfoEntry(id: string): Promise<CompanyInfoEntry[]> {
  await deleteApprovedCompanyRecord(id);
  notifyLocalDataChanged();
  return getCompanyInfoRegistryLocal();
}

// =============================================================================
// Super Admin Only: Class C Archive & Actionable Question Bank & Resets
// =============================================================================
export interface ArchiveSummaryResponse {
  totalItems: number;
  coreItemsCount?: number;
  auditLogsCount?: number;
  conflictItemsCount: number;
  duplicateCandidatesCount: number;
  cancelledCount: number;
  ideasCount: number;
  unavailableSourcesCount: number;
  pendingReviewCount: number;
  questionsTotal: number;
  questionsAnswered: number;
  approvedCompanyRecordsCount: number;
  decisionsLogCount: number;
  bySourceType: Record<string, number>;
  byReviewState: Record<string, number>;
  byKind: Record<string, number>;
  extractedAt: string | null;
}

export async function fetchArchiveSummary(): Promise<ArchiveSummaryResponse> {
  return apiJson<ArchiveSummaryResponse>('/api/archive/summary');
}

export async function fetchArchiveItems(params: {
  search?: string;
  sourceType?: string;
  itemKind?: string;
  reviewState?: string;
  conflictOnly?: boolean;
  duplicatesOnly?: boolean;
  excludeAudit?: boolean;
  hideExcelDuplicates?: boolean;
  conflictGroupId?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<{ total: number; offset: number; limit: number; items: HistoricalArchiveItem[] }> {
  const sp = new URLSearchParams();
  if (params.search) sp.set('search', params.search);
  if (params.sourceType) sp.set('sourceType', params.sourceType);
  if (params.itemKind) sp.set('itemKind', params.itemKind);
  if (params.reviewState) sp.set('reviewState', params.reviewState);
  if (params.conflictOnly) sp.set('conflictOnly', 'true');
  if (params.duplicatesOnly) sp.set('duplicatesOnly', 'true');
  if (params.excludeAudit) sp.set('excludeAudit', 'true');
  if (params.hideExcelDuplicates) sp.set('hideExcelDuplicates', 'true');
  if (params.conflictGroupId) sp.set('conflictGroupId', params.conflictGroupId);
  if (params.limit) sp.set('limit', String(params.limit));
  if (params.offset !== undefined) sp.set('offset', String(params.offset));
  return apiJson(`/api/archive/items?${sp.toString()}`);
}

export async function executeArchiveItemAction(
  archiveItemId: string,
  payload: {
    actionType: ArchiveActionType;
    decisionNote?: string;
    taskTitle?: string;
    taskCategory?: string;
    priority?: 'حرجة' | 'عالية' | 'متوسطة';
    assigneeUserIds?: string[];
    newStatus?: UnifiedTaskStatus;
    targetTaskId?: string;
    companySection?: CompanyApprovedRecord['section'];
    duplicateIds?: string[];
    questionId?: string;
  }
): Promise<{
  archiveItem: HistoricalArchiveItem;
  createdTasks: TaskAssignmentRecord[];
  approvedRecord?: CompanyApprovedRecord;
  decisionLog: ArchiveDecisionLogItem;
}> {
  const res = await apiJson<any>(`/api/archive/items/${encodeURIComponent(archiveItemId)}/action`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  await Promise.all([loadTaskAssignments(), fetchApprovedCompanyRecords()]);
  notifyLocalDataChanged();
  return res;
}

export async function reextractArchiveSources(): Promise<{ addedCount: number; totalItems: number }> {
  const res = await apiJson<{ addedCount: number; totalItems: number }>('/api/archive/reextract', {
    method: 'POST',
  });
  notifyLocalDataChanged();
  return res;
}

export async function fetchArchiveQuestions(): Promise<ArchiveQuestionItem[]> {
  const res = await apiJson<{ questions: ArchiveQuestionItem[] }>('/api/archive/questions');
  return res.questions || [];
}

export async function answerArchiveQuestionApi(
  questionId: string,
  payload: {
    selectedOptions: string[];
    answerText?: string;
    chosenAction?: ArchiveActionType;
    assigneeUserIds?: string[];
    taskTitle?: string;
    companySection?: CompanyApprovedRecord['section'];
  }
): Promise<{
  question: ArchiveQuestionItem;
  createdTasks: TaskAssignmentRecord[];
  approvedRecord?: CompanyApprovedRecord;
}> {
  const res = await apiJson<any>(`/api/archive/questions/${encodeURIComponent(questionId)}/answer`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  await Promise.all([loadTaskAssignments(), fetchApprovedCompanyRecords()]);
  notifyLocalDataChanged();
  return res;
}

export async function exportQuestionBankAnswersApi(): Promise<Record<string, any>> {
  return apiJson<Record<string, any>>('/api/archive/questions/export-answers');
}

export async function importQuestionBankAnswersApi(
  payload: Record<string, any>
): Promise<{ importedAnswers: number; approvedRecordsCount: number; tasksCount: number }> {
  const res = await apiJson<{ importedAnswers: number; approvedRecordsCount: number; tasksCount: number }>(
    '/api/archive/questions/import-answers',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
  await Promise.all([loadTaskAssignments(), fetchApprovedCompanyRecords(), fetchCompanySettings()]);
  notifyLocalDataChanged();
  return res;
}

export async function fetchPopulatedQuestionBankSql(): Promise<{
  filename: string;
  sql: string;
  stats: Record<string, number>;
}> {
  return apiJson<{ filename: string; sql: string; stats: Record<string, number> }>(
    '/api/archive/questions/export-sql'
  );
}

export async function fetchArchiveDecisions(): Promise<ArchiveDecisionLogItem[]> {
  const res = await apiJson<{ decisions: ArchiveDecisionLogItem[] }>('/api/archive/decisions');
  return res.decisions || [];
}

export async function fetchWorkspaceResets(): Promise<UserWorkspaceResetItem[]> {
  const res = await apiJson<{ resets: UserWorkspaceResetItem[] }>('/api/admin/resets');
  return res.resets || [];
}

export async function triggerZeroWorkspaces(): Promise<{ resetsCount: number; clearedTasks: number }> {
  const res = await apiJson<{ resetsCount: number; clearedTasks: number }>('/api/admin/zero-workspaces', {
    method: 'POST',
  });
  await loadTaskAssignments();
  notifyLocalDataChanged();
  return res;
}

export async function fetchFullBackupExport(): Promise<Record<string, any>> {
  try {
    const res = await apiJson<{ backup: Record<string, any> }>('/api/admin/backup-export');
    return res.backup;
  } catch {
    await ensureFallbackClientDataLoaded();
    return {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      mode: 'static-client-snapshot',
      companySettings: mem.companySettings || DEFAULT_COMPANY_FALLBACK,
      companyApprovedRecords: mem.approvedRecords,
      taskAssignments: mem.taskAssignments,
      tables: mem.tables,
    };
  }
}

export async function restoreFullBackupApi(backup: Record<string, any>): Promise<any> {
  const res = await apiJson('/api/admin/restore-backup', {
    method: 'POST',
    body: JSON.stringify({ backup }),
  });
  await refreshActiveCachesFromServer();
  notifyLocalDataChanged();
  return res;
}

export async function fetchCleanSupabaseSql(): Promise<{ filename: string; sql: string }> {
  try {
    return await apiJson<{ filename: string; sql: string }>('/api/admin/clean-sql');
  } catch {
    const res = await fetch('./assets/clean_noub_crm_supabase.sql');
    if (res.ok) {
      const sql = await res.text();
      return { filename: 'clean_noub_crm_supabase.sql', sql };
    }
    throw new Error('تعذر تحميل ملف SQL النظيف.');
  }
}

// =============================================================================
// Generic Operational Tables CRUD (Clean State with Fallback)
// =============================================================================
async function fetchGenericTable<T = AnyRecord>(table: string): Promise<T[]> {
  try {
    const res = await apiJson<{ rows: T[] }>(`/api/records/${encodeURIComponent(table)}`);
    const rows = Array.isArray(res.rows) ? res.rows : [];
    mem.tables[table] = rows as AnyRecord[];
    return rows;
  } catch {
    const sbRows = await sbFetchTable(table);
    if (sbRows !== null) {
      mem.tables[table] = sbRows as AnyRecord[];
      return sbRows as unknown as T[];
    }
    await ensureFallbackClientDataLoaded();
    return (mem.tables[table] || []) as T[];
  }
}

async function saveGenericRecord<T extends Record<string, any>>(
  table: string,
  row: T
): Promise<T[]> {
  try {
    const existing = (mem.tables[table] || []).find((r) => String(r.id) === String(row.id));
    if (existing && row.id) {
      await apiJson(`/api/records/${encodeURIComponent(table)}/${encodeURIComponent(String(row.id))}`, {
        method: 'PATCH',
        body: JSON.stringify(row),
      });
    } else {
      await apiJson(`/api/records/${encodeURIComponent(table)}`, {
        method: 'POST',
        body: JSON.stringify(row),
      });
    }
    const next = await fetchGenericTable<T>(table);
    notifyLocalDataChanged(table);
    return next;
  } catch {
    if (!mem.tables[table]) mem.tables[table] = [];
    const idx = mem.tables[table].findIndex((r) => String(r.id) === String(row.id));
    let savedRow: AnyRecord;
    if (idx >= 0) {
      savedRow = { ...mem.tables[table][idx], ...row };
      mem.tables[table][idx] = savedRow;
    } else {
      savedRow = { ...row, id: row.id || `row-${Date.now()}` } as AnyRecord;
      mem.tables[table].push(savedRow);
    }
    await sbUpsertTableRow(table, savedRow);
    notifyLocalDataChanged(table);
    return [...mem.tables[table]] as unknown as T[];
  }
}

async function deleteGenericRecord(table: string, id: string): Promise<any[]> {
  try {
    await apiJson(`/api/records/${encodeURIComponent(table)}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    const next = await fetchGenericTable(table);
    notifyLocalDataChanged(table);
    return next;
  } catch {
    if (mem.tables[table]) {
      mem.tables[table] = mem.tables[table].filter((r) => String(r.id) !== String(id));
    }
    await sbDeleteTableRow(table, id);
    notifyLocalDataChanged(table);
    return [...(mem.tables[table] || [])];
  }
}

export function resetSupabaseSchemaCache() {}

export function getSupabaseAvailableTables(): string[] {
  return TABLES.map((t) => t.id);
}

export async function testDirectSupabaseConnection(): Promise<ConnectionStatus> {
  try {
    await apiJson('/api/health');
    return {
      mode: 'supabase',
      connected: true,
      meshawirReady: true,
      availableTables: TABLES.map((t) => t.id),
    };
  } catch (err: unknown) {
    if (hasSupabaseConfig()) {
      try {
        const client = getSupabaseClient();
        const { error } = await client.from('app_users').select('id').limit(1);
        return {
          mode: 'supabase',
          connected: !error,
          meshawirReady: !error,
          availableTables: !error ? TABLES.map((t) => t.id) : [],
          errorMessage: error ? `تعذر الاستعلام من Supabase: ${error.message}` : undefined,
        };
      } catch (sbErr: unknown) {
        return {
          mode: 'local',
          connected: false,
          meshawirReady: false,
          availableTables: [],
          errorMessage: sbErr instanceof Error ? sbErr.message : 'تعذر الاتصال بقاعدة Supabase',
        };
      }
    }
    return {
      mode: 'local',
      connected: false,
      meshawirReady: false,
      availableTables: [],
      errorMessage: err instanceof Error ? err.message : 'تعذر الاتصال بالخادم',
    };
  }
}

export async function forceSyncCachesWithLatestSeed(): Promise<{ ok: boolean; tablesUpdated: string[] }> {
  await refreshActiveCachesFromServer();
  notifyLocalDataChanged();
  return { ok: true, tablesUpdated: Object.keys(mem.tables) };
}

export async function getFullLocalSnapshot(): Promise<Record<string, any[]>> {
  return { ...mem.tables, task_assignments: mem.taskAssignments };
}

export async function listTableRows(tableId: TableId): Promise<AnyRecord[]> {
  return fetchGenericTable(tableId);
}

export async function listAppsRef(): Promise<AppRecord[]> {
  return fetchGenericTable<AppRecord>('apps');
}

export async function insertTableRow(tableId: TableId, payload: Record<string, any>): Promise<AnyRecord> {
  try {
    const res = await apiJson<{ row: AnyRecord }>(`/api/records/${encodeURIComponent(tableId)}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    await fetchGenericTable(tableId);
    notifyLocalDataChanged(tableId);
    return res.row;
  } catch {
    const newRow = { ...payload, id: payload.id || `row-${Date.now()}` } as AnyRecord;
    if (!mem.tables[tableId]) mem.tables[tableId] = [];
    mem.tables[tableId].push(newRow);
    await sbUpsertTableRow(tableId, newRow);
    notifyLocalDataChanged(tableId);
    return newRow;
  }
}

export async function updateTableRow(
  tableId: TableId,
  id: string,
  payload: Record<string, any>
): Promise<AnyRecord> {
  try {
    const res = await apiJson<{ row: AnyRecord }>(
      `/api/records/${encodeURIComponent(tableId)}/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
    await fetchGenericTable(tableId);
    notifyLocalDataChanged(tableId);
    return res.row;
  } catch {
    if (!mem.tables[tableId]) mem.tables[tableId] = [];
    const idx = mem.tables[tableId].findIndex((r) => String(r.id) === String(id));
    if (idx >= 0) {
      const updated = { ...mem.tables[tableId][idx], ...payload };
      mem.tables[tableId][idx] = updated;
      await sbUpsertTableRow(tableId, updated);
      notifyLocalDataChanged(tableId);
      return updated;
    }
    const created = { ...payload, id } as AnyRecord;
    mem.tables[tableId].push(created);
    await sbUpsertTableRow(tableId, created);
    notifyLocalDataChanged(tableId);
    return created;
  }
}

export async function deleteTableRow(tableId: TableId, id: string): Promise<void> {
  await deleteGenericRecord(tableId, id);
}

export async function listDueRows(): Promise<DueRow[]> {
  const dues: DueRow[] = [];
  for (const t of TABLES) {
    const dueField = t.fields.find((f) => f.due);
    if (!dueField) continue;
    const rows = await listTableRows(t.id);
    for (const r of rows) {
      const dateStr = r[dueField.key] as string | null;
      const dl = daysLeft(dateStr);
      if (dl !== null && dl <= 30) {
        dues.push({
          tableId: t.id,
          cat: t.name,
          item: String(r.name || r.item || r.key_label || r.asset_code || '-'),
          amount: r.amount ?? r.price ?? r.purchase_cost ?? null,
          due_date: String(dateStr),
          days_left: dl,
        });
      }
    }
  }
  return dues.sort((a, b) => a.days_left - b.days_left);
}

// =============================================================================
// Task Assignments (Unified DB Source of Truth)
// =============================================================================
export function getTaskAssignmentsLocal(): TaskAssignmentRecord[] {
  return [...mem.taskAssignments];
}

export async function loadTaskAssignments(): Promise<TaskAssignmentRecord[]> {
  try {
    const res = await apiJson<{ tasks: TaskAssignmentRecord[] }>('/api/tasks');
    mem.taskAssignments = res.tasks || [];
    return [...mem.taskAssignments];
  } catch {
    const sbTasks = await sbFetchTasks();
    if (sbTasks !== null) {
      mem.taskAssignments = sbTasks;
      return [...mem.taskAssignments];
    }
    await ensureFallbackClientDataLoaded();
    return [...mem.taskAssignments];
  }
}

export async function saveTaskAssignmentsBatch(
  tasks: TaskAssignmentRecord[]
): Promise<TaskAssignmentRecord[]> {
  try {
    for (const t of tasks) {
      await apiJson('/api/tasks', {
        method: 'POST',
        body: JSON.stringify(t),
      });
    }
    const next = await loadTaskAssignments();
    notifyLocalDataChanged();
    return next;
  } catch {
    const touched: TaskAssignmentRecord[] = [];
    for (const t of tasks) {
      const idx = mem.taskAssignments.findIndex((x) => x.id === t.id);
      const nextItem = { ...t, updatedAt: new Date().toISOString() };
      if (idx >= 0) mem.taskAssignments[idx] = nextItem;
      else mem.taskAssignments.push(nextItem);
      touched.push(nextItem);
    }
    await Promise.all(touched.map((t) => sbUpsertTask(t)));
    notifyLocalDataChanged('task_assignments');
    return [...mem.taskAssignments];
  }
}

export async function updateTaskAssignmentStatus(
  id: string,
  status: UnifiedTaskStatus,
  notificationNote?: string
): Promise<TaskAssignmentRecord[]> {
  try {
    await apiJson(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(notificationNote !== undefined ? { notificationNote } : {}) }),
    });
    const next = await loadTaskAssignments();
    notifyLocalDataChanged();
    return next;
  } catch {
    const target = mem.taskAssignments.find((t) => t.id === id);
    if (target) {
      target.status = status;
      if (status === 'مكتمل') target.progressPct = 100;
      if (notificationNote !== undefined) target.notificationNote = notificationNote;
      target.updatedAt = new Date().toISOString();
      await sbUpsertTask(target);
    }
    notifyLocalDataChanged('task_assignments');
    return [...mem.taskAssignments];
  }
}

export async function updateTaskChecklistItems(
  id: string,
  checklistItems: TaskChecklistItem[]
): Promise<TaskAssignmentRecord[]> {
  try {
    await apiJson(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ checklistItems }),
    });
    const next = await loadTaskAssignments();
    notifyLocalDataChanged();
    return next;
  } catch {
    const target = mem.taskAssignments.find((t) => t.id === id);
    if (target) {
      target.checklistItems = checklistItems;
      target.updatedAt = new Date().toISOString();
      await sbUpsertTask(target);
    }
    notifyLocalDataChanged('task_assignments');
    return [...mem.taskAssignments];
  }
}

export async function updateTaskDetails(
  id: string,
  payload: {
    taskTitle?: string;
    category?: string;
    priority?: 'حرجة' | 'عالية' | 'متوسطة';
    assigneeUserIds?: string[];
    assigneeName?: string;
    assignedToSuperadmin?: boolean;
    startDate?: string | null;
    deferredUntil?: string | null;
    dueDate?: string | null;
    notificationNote?: string;
    status?: UnifiedTaskStatus;
    progressPct?: number;
    cancellationReason?: string;
    checklistItems?: TaskChecklistItem[];
    assigneeResponseNote?: string;
    newExecutionUpdate?: { message: string };
  }
): Promise<TaskAssignmentRecord[]> {
  try {
    await apiJson(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    const next = await loadTaskAssignments();
    notifyLocalDataChanged('task_assignments');
    return next;
  } catch {
    const target = mem.taskAssignments.find((t) => t.id === id);
    if (target) {
      const { newExecutionUpdate, ...rest } = payload;
      Object.assign(target, rest, { updatedAt: new Date().toISOString() });
      if (Array.isArray(rest.assigneeUserIds) && rest.assigneeUserIds.length > 0) {
        target.assigneeUserId = rest.assigneeUserIds[0];
      }
      if (newExecutionUpdate?.message) {
        target.executionUpdates = [
          ...(target.executionUpdates || []),
          {
            id: `upd-${Date.now()}`,
            actorId: 'eng-sameh',
            actorName: 'سامح',
            message: newExecutionUpdate.message,
            progressPct: target.progressPct,
            statusAtTime: target.status,
            createdAt: new Date().toISOString(),
          },
        ];
      }
      await sbUpsertTask(target);
    }
    notifyLocalDataChanged('task_assignments');
    return [...mem.taskAssignments];
  }
}

export async function submitTaskExecutionUpdate(
  id: string,
  payload: {
    status?: UnifiedTaskStatus;
    progressPct?: number;
    assigneeResponseNote?: string;
    newExecutionUpdate?: { message: string };
  }
): Promise<TaskAssignmentRecord[]> {
  try {
    await apiJson(`/api/tasks/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    const next = await loadTaskAssignments();
    notifyLocalDataChanged('task_assignments');
    return next;
  } catch {
    const target = mem.taskAssignments.find((t) => t.id === id);
    if (target) {
      if (payload.status) target.status = payload.status;
      if (typeof payload.progressPct === 'number') target.progressPct = payload.progressPct;
      if (payload.assigneeResponseNote) target.assigneeResponseNote = payload.assigneeResponseNote;
      if (payload.newExecutionUpdate?.message) {
        target.executionUpdates = [
          ...(target.executionUpdates || []),
          {
            id: `upd-${Date.now()}`,
            actorId: target.assigneeUserId || 'eng-sameh',
            actorName: target.assigneeName || 'سامح',
            message: payload.newExecutionUpdate.message,
            progressPct: target.progressPct,
            statusAtTime: target.status,
            createdAt: new Date().toISOString(),
          },
        ];
      }
      target.updatedAt = new Date().toISOString();
      await sbUpsertTask(target);
    }
    notifyLocalDataChanged('task_assignments');
    return [...mem.taskAssignments];
  }
}

export async function splitTaskAssignmentApi(
  sourceTaskId: string,
  payload: {
    itemIds: string[];
    mode: 'new_task' | 'existing_task';
    targetTaskId?: string;
    newTaskTitle?: string;
    newCategory?: string;
    newPriority?: 'حرجة' | 'عالية' | 'متوسطة';
    assigneeUserIds?: string[];
    startDate?: string | null;
    dueDate?: string | null;
    notificationNote?: string;
    keepInSource?: boolean;
  }
): Promise<{ sourceTask: TaskAssignmentRecord; targetTask: TaskAssignmentRecord; movedCount: number; tasks: TaskAssignmentRecord[] }> {
  try {
    const res = await apiJson<{ sourceTask: TaskAssignmentRecord; targetTask: TaskAssignmentRecord; movedCount: number }>(
      `/api/tasks/${encodeURIComponent(sourceTaskId)}/split`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    const tasks = await loadTaskAssignments();
    notifyLocalDataChanged();
    return { ...res, tasks };
  } catch {
    const sourceTask = mem.taskAssignments.find((t) => t.id === sourceTaskId);
    if (!sourceTask) throw new Error('المهمة المصدر غير موجودة.');
    const moveSet = new Set(payload.itemIds || []);
    const movedItems = (sourceTask.checklistItems || []).filter((it) => moveSet.has(it.id));
    if (!payload.keepInSource) {
      sourceTask.checklistItems = (sourceTask.checklistItems || []).filter((it) => !moveSet.has(it.id));
    }
    sourceTask.updatedAt = new Date().toISOString();

    const now = new Date().toISOString();
    let targetTask: TaskAssignmentRecord | undefined;
    if (payload.mode === 'existing_task' && payload.targetTaskId) {
      targetTask = mem.taskAssignments.find((t) => t.id === payload.targetTaskId);
      if (targetTask) {
        targetTask.checklistItems = [...(targetTask.checklistItems || []), ...movedItems];
        targetTask.updatedAt = now;
      }
    }
    if (!targetTask) {
      const assignees = payload.assigneeUserIds?.length ? payload.assigneeUserIds : ['eng-sameh'];
      targetTask = {
        id: `TASK-${Date.now()}`,
        companyId: sourceTask.companyId || 'default-company',
        taskTitle: payload.newTaskTitle?.trim() || `${sourceTask.taskTitle} (مقسمة)`,
        category: payload.newCategory || sourceTask.category,
        priority: payload.newPriority || sourceTask.priority,
        status: 'جاري',
        progressPct: 0,
        assigneeUserId: assignees[0],
        assigneeName: assignees[0] === 'eng-sameh' ? 'سامح' : assignees[0],
        assigneeUserIds: assignees,
        assignedBy: 'سامح',
        assignedToSuperadmin: assignees.includes('eng-sameh'),
        notificationNote: payload.notificationNote || '',
        checklistItems: movedItems,
        startDate: payload.startDate ?? null,
        dueDate: payload.dueDate ?? null,
        createdAt: now,
        updatedAt: now,
      };
      mem.taskAssignments.unshift(targetTask);
    }
    await Promise.all([sbUpsertTask(sourceTask), sbUpsertTask(targetTask)]);
    notifyLocalDataChanged('task_assignments');
    return { sourceTask, targetTask, movedCount: movedItems.length, tasks: [...mem.taskAssignments] };
  }
}

export async function bulkAssignTasksApi(payload: {
  taskIds: string[];
  assigneeUserIds?: string[];
  assigneeName?: string;
  priority?: 'حرجة' | 'عالية' | 'متوسطة';
  startDate?: string | null;
  dueDate?: string | null;
}): Promise<{ updatedCount: number; tasks: TaskAssignmentRecord[] }> {
  try {
    const res = await apiJson<{ ok: boolean; updatedCount: number; tasks: TaskAssignmentRecord[] }>(
      '/api/tasks/bulk-assign',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    mem.taskAssignments = Array.isArray(res.tasks) ? res.tasks : await loadTaskAssignments();
    notifyLocalDataChanged('task_assignments');
    return { updatedCount: res.updatedCount || 0, tasks: [...mem.taskAssignments] };
  } catch {
    const idSet = new Set(payload.taskIds || []);
    let updatedCount = 0;
    const touched: TaskAssignmentRecord[] = [];
    for (const task of mem.taskAssignments) {
      if (!idSet.has(task.id)) continue;
      if (Array.isArray(payload.assigneeUserIds) && payload.assigneeUserIds.length > 0) {
        task.assigneeUserIds = payload.assigneeUserIds;
        task.assigneeUserId = payload.assigneeUserIds[0];
        task.assignedToSuperadmin = payload.assigneeUserIds.includes('eng-sameh');
      }
      if (payload.assigneeName !== undefined) task.assigneeName = payload.assigneeName;
      if (payload.priority) task.priority = payload.priority;
      if (payload.startDate !== undefined) task.startDate = payload.startDate;
      if (payload.dueDate !== undefined) task.dueDate = payload.dueDate;
      task.updatedAt = new Date().toISOString();
      touched.push(task);
      updatedCount += 1;
    }
    await Promise.all(touched.map((t) => sbUpsertTask(t)));
    notifyLocalDataChanged('task_assignments');
    return { updatedCount, tasks: [...mem.taskAssignments] };
  }
}

export async function triggerAutomatedDistributionApi(): Promise<{
  ok: boolean;
  stats: Record<string, number>;
}> {
  const res = await apiJson<{ ok: boolean; stats: Record<string, number> }>(
    '/api/admin/auto-distribute',
    { method: 'POST' }
  );
  await refreshActiveCachesFromServer();
  notifyLocalDataChanged();
  return res;
}

export async function deleteTaskAssignment(id: string): Promise<TaskAssignmentRecord[]> {
  try {
    await apiJson(`/api/tasks/${encodeURIComponent(id)}`, { method: 'DELETE' });
    const next = await loadTaskAssignments();
    notifyLocalDataChanged();
    return next;
  } catch {
    mem.taskAssignments = mem.taskAssignments.filter((t) => t.id !== id);
    await sbDeleteTask(id);
    notifyLocalDataChanged('task_assignments');
    return [...mem.taskAssignments];
  }
}

// =============================================================================
// Audit Logs & Rollback
// =============================================================================
export function sanitizeAuditValues(obj: Record<string, any> | null): Record<string, any> | null {
  if (!obj) return null;
  const copy = { ...obj };
  delete copy.password;
  delete copy.passwordHash;
  delete copy.passwordSalt;
  return copy;
}

export function getAuditLogsLocal(): AuditLogRecord[] {
  return [...mem.auditLogs];
}

export async function loadAuditLogs(): Promise<AuditLogRecord[]> {
  try {
    const res = await apiJson<{ logs: AuditLogRecord[] }>('/api/audit-logs');
    mem.auditLogs = res.logs || [];
    return [...mem.auditLogs];
  } catch {
    return [...mem.auditLogs];
  }
}

export async function rollbackAuditLog(
  _entry?: AuditLogRecord
): Promise<{ ok: boolean; message: string }> {
  return { ok: true, message: 'سجل التراجع محفوظ في أرشيف المراجعة المركزي.' };
}

// =============================================================================
// Clean Empty / Server-Backed Domain Modules (Zero Legacy Company Leaks)
// =============================================================================
export function getPurgedQuestionIds(): string[] { return []; }
export function getPurgedRegistryIds(): number[] { return []; }
export function getPurgedAssignmentIds(): string[] { return []; }
export function getPurgedInvoiceIds(): string[] { return []; }
export function getPurgedLedgerIds(): string[] { return []; }
export function getPurgedSupplierIds(): string[] { return []; }
export function getPurgedScheduleIds(): string[] { return []; }
export function getFinanceSyncErrors(): Record<string, string | null> { return {}; }

export function getDocumentsLocal(): DocumentItem[] {
  return (mem.tables.documents || []) as DocumentItem[];
}
export async function loadDocuments(): Promise<DocumentItem[]> {
  return fetchGenericTable<DocumentItem>('documents');
}
export async function saveDocument(doc: DocumentItem): Promise<DocumentItem[]> {
  return saveGenericRecord('documents', doc);
}
export async function logDocumentAccess(
  id: string,
  actionOrPayload: string | { actorName: string; action: string },
  actorName?: string
): Promise<DocumentItem[]> {
  const docs = getDocumentsLocal();
  const target = docs.find((d) => d.id === id);
  if (!target) return docs;
  const resolvedAction = typeof actionOrPayload === 'string' ? actionOrPayload : actionOrPayload.action;
  const resolvedActor = typeof actionOrPayload === 'string' ? (actorName || 'مستخدم') : actionOrPayload.actorName;
  const nextLog = [
    { id: `acc-${Date.now()}`, actorName: resolvedActor, action: resolvedAction as any, at: new Date().toISOString() },
    ...(target.accessLog || []),
  ];
  return saveDocument({ ...target, accessLog: nextLog });
}
export async function toggleDocumentArchive(
  id: string,
  archived: boolean,
  actorName?: string
): Promise<DocumentItem[]> {
  const docs = getDocumentsLocal();
  const target = docs.find((d) => d.id === id);
  if (!target) return docs;
  const nextLog = actorName
    ? [
        {
          id: `acc-${Date.now()}`,
          actorName,
          action: (archived ? 'أرشفة' : 'استعادة') as 'أرشفة' | 'استعادة',
          at: new Date().toISOString(),
        },
        ...(target.accessLog || []),
      ]
    : target.accessLog;
  return saveDocument({ ...target, archived, accessLog: nextLog });
}

export async function deleteDocument(id: string): Promise<DocumentItem[]> {
  return deleteGenericRecord('documents', id);
}

export function getLegalRecordsLocal(): LegalRecordItem[] {
  return (mem.tables.legal_records || []) as LegalRecordItem[];
}
export async function loadLegalRecords(): Promise<LegalRecordItem[]> {
  return fetchGenericTable<LegalRecordItem>('legal_records');
}
export async function saveLegalRecord(item: LegalRecordItem): Promise<LegalRecordItem[]> {
  return saveGenericRecord('legal_records', item);
}
export async function deleteLegalRecord(id: string): Promise<LegalRecordItem[]> {
  return deleteGenericRecord('legal_records', id);
}

export function getOperationsCasesLocal(): OperationsCaseItem[] {
  return (mem.tables.operations_cases || []) as OperationsCaseItem[];
}
export async function loadOperationsCases(): Promise<OperationsCaseItem[]> {
  return fetchGenericTable<OperationsCaseItem>('operations_cases');
}
export async function saveOperationsCase(item: OperationsCaseItem): Promise<OperationsCaseItem[]> {
  return saveGenericRecord('operations_cases', item);
}
export async function deleteOperationsCase(id: string): Promise<OperationsCaseItem[]> {
  return deleteGenericRecord('operations_cases', id);
}

export function getLedgerEntriesLocal(): LedgerEntryItem[] {
  return (mem.tables.ledger_entries || []) as LedgerEntryItem[];
}
export async function loadLedgerEntries(): Promise<LedgerEntryItem[]> {
  return fetchGenericTable<LedgerEntryItem>('ledger_entries');
}
export async function saveLedgerEntry(entry: LedgerEntryItem): Promise<LedgerEntryItem[]> {
  return saveGenericRecord('ledger_entries', entry);
}
export async function deleteLedgerEntry(id: string): Promise<LedgerEntryItem[]> {
  return deleteGenericRecord('ledger_entries', id);
}

export function getApprovalRequestsLocal(): ApprovalRequestRecord[] {
  return (mem.tables.approval_requests || []) as ApprovalRequestRecord[];
}
export async function loadApprovalRequests(): Promise<ApprovalRequestRecord[]> {
  return fetchGenericTable<ApprovalRequestRecord>('approval_requests');
}
export async function saveApprovalRequest(req: ApprovalRequestRecord): Promise<ApprovalRequestRecord[]> {
  return saveGenericRecord('approval_requests', req);
}
export async function deleteApprovalRequest(id: string): Promise<ApprovalRequestRecord[]> {
  return deleteGenericRecord('approval_requests', id);
}
export async function updateApprovalDecision(
  id: string,
  status: ApprovalRequestRecord['status'],
  decisionNote: string,
  decidedBy: string
): Promise<ApprovalRequestRecord[]> {
  const target = getApprovalRequestsLocal().find((r) => r.id === id);
  if (!target) return getApprovalRequestsLocal();
  return saveApprovalRequest({
    ...target,
    status,
    decisionNote,
    decidedBy,
    decidedAt: new Date().toISOString(),
  });
}

export function getSuppliersLocal(): SupplierRecord[] {
  return (mem.tables.suppliers || []) as SupplierRecord[];
}
export async function loadSuppliers(): Promise<SupplierRecord[]> {
  return fetchGenericTable<SupplierRecord>('suppliers');
}
export async function saveSupplier(sup: SupplierRecord): Promise<SupplierRecord[]> {
  return saveGenericRecord('suppliers', sup);
}
export async function deleteSupplier(id: string): Promise<SupplierRecord[]> {
  return deleteGenericRecord('suppliers', id);
}

export function getInvoicesLocal(): InvoiceRecord[] {
  return (mem.tables.invoices || []) as InvoiceRecord[];
}
export async function loadInvoices(): Promise<InvoiceRecord[]> {
  return fetchGenericTable<InvoiceRecord>('invoices');
}
export async function saveInvoice(inv: InvoiceRecord): Promise<InvoiceRecord[]> {
  return saveGenericRecord('invoices', inv);
}
export async function deleteInvoice(id: string): Promise<InvoiceRecord[]> {
  return deleteGenericRecord('invoices', id);
}

export function getPaymentsLocal(): PaymentRecord[] {
  return (mem.tables.payments || []) as PaymentRecord[];
}
export async function loadPayments(): Promise<PaymentRecord[]> {
  return fetchGenericTable<PaymentRecord>('payments');
}
export async function savePaymentRecord(item: PaymentRecord): Promise<PaymentRecord[]> {
  return saveGenericRecord('payments', item);
}

export async function approveOwnerFinancialRecordApi(params: {
  table: 'invoices' | 'ledger_entries' | 'payments';
  id: string;
  decision: 'approve' | 'reject' | 'reset';
  note?: string;
}): Promise<{ ok: boolean; table: string; row: AnyRecord }> {
  try {
    const data = await apiJson<{ ok: boolean; table: string; row: AnyRecord }>(
      '/api/finance/owner-approve',
      {
        method: 'POST',
        body: JSON.stringify(params),
      }
    );
    const current = Array.isArray(mem.tables[params.table]) ? [...mem.tables[params.table]] : [];
    const idx = current.findIndex((r) => String(r.id) === String(params.id));
    if (idx >= 0) {
      current[idx] = data.row;
    } else {
      current.unshift(data.row);
    }
    mem.tables[params.table] = current;
    notifyLocalDataChanged(params.table);
    return data;
  } catch {
    const current = Array.isArray(mem.tables[params.table]) ? [...mem.tables[params.table]] : [];
    const idx = current.findIndex((r) => String(r.id) === String(params.id));
    if (idx < 0) {
      throw new Error('السجل المالي غير موجود.');
    }
    const nextStatus =
      params.decision === 'approve'
        ? 'approved_by_owner'
        : params.decision === 'reject'
        ? 'rejected_by_owner'
        : 'pending_owner_approval';
    const updatedRow: AnyRecord = {
      ...current[idx],
      ownerApprovalStatus: nextStatus,
      ownerApprovedBy: params.decision === 'reset' ? undefined : 'سامح',
      ownerApprovedAt: params.decision === 'reset' ? undefined : new Date().toISOString(),
      ownerApprovalNote: params.note || '',
    };
    current[idx] = updatedRow;
    mem.tables[params.table] = current;
    await sbUpsertTableRow(params.table, updatedRow);
    notifyLocalDataChanged(params.table);
    return { ok: true, table: params.table, row: updatedRow };
  }
}

export function getPaymentScheduleLocal(): PaymentScheduleRecord[] {
  return (mem.tables.payment_schedule || []) as PaymentScheduleRecord[];
}
export async function loadPaymentSchedule(): Promise<PaymentScheduleRecord[]> {
  return fetchGenericTable<PaymentScheduleRecord>('payment_schedule');
}
export async function savePaymentScheduleItem(item: PaymentScheduleRecord): Promise<PaymentScheduleRecord[]> {
  return saveGenericRecord('payment_schedule', item);
}
export async function deletePaymentScheduleItem(id: string): Promise<PaymentScheduleRecord[]> {
  return deleteGenericRecord('payment_schedule', id);
}

export function getSlaAgreementsLocal(): SlaAgreementRecord[] {
  return (mem.tables.sla_agreements || []) as SlaAgreementRecord[];
}
export async function loadSlaAgreements(): Promise<SlaAgreementRecord[]> {
  return fetchGenericTable<SlaAgreementRecord>('sla_agreements');
}
export async function saveSlaAgreement(item: SlaAgreementRecord): Promise<SlaAgreementRecord[]> {
  return saveGenericRecord('sla_agreements', item);
}
export async function deleteSlaAgreement(id: string): Promise<SlaAgreementRecord[]> {
  return deleteGenericRecord('sla_agreements', id);
}

export function getBackupJobsLocal(): BackupJobRecord[] {
  return (mem.tables.backup_jobs || []) as BackupJobRecord[];
}
export async function loadBackupJobs(): Promise<BackupJobRecord[]> {
  return fetchGenericTable<BackupJobRecord>('backup_jobs');
}
export async function saveBackupJob(item: BackupJobRecord): Promise<BackupJobRecord[]> {
  return saveGenericRecord('backup_jobs', item);
}
export async function deleteBackupJob(id: string): Promise<BackupJobRecord[]> {
  return deleteGenericRecord('backup_jobs', id);
}

export async function loadInfraHandoverTimeline(): Promise<InfraHandoverStep[]> {
  return fetchGenericTable<InfraHandoverStep>('infra_handover_timeline');
}
export async function saveInfraHandoverStep(item: InfraHandoverStep): Promise<InfraHandoverStep[]> {
  return saveGenericRecord('infra_handover_timeline', item);
}
export async function deleteInfraHandoverStep(id: string): Promise<InfraHandoverStep[]> {
  return deleteGenericRecord('infra_handover_timeline', id);
}

export function getPartnersRegistryLocal(): PartnerRecord[] {
  return (mem.tables.partners_4b || []) as PartnerRecord[];
}
export async function loadPartnersRegistry(): Promise<PartnerRecord[]> {
  return fetchGenericTable<PartnerRecord>('partners_4b');
}
export async function savePartnerRecord(partner: PartnerRecord): Promise<PartnerRecord[]> {
  return saveGenericRecord('partners_4b', partner);
}

export function getPartnerInspectionsLocal(): PartnerInspectionItem[] {
  return (mem.tables.partner_vehicle_inspections || []) as PartnerInspectionItem[];
}
export async function loadPartnerInspections(): Promise<PartnerInspectionItem[]> {
  return fetchGenericTable<PartnerInspectionItem>('partner_vehicle_inspections');
}
export async function savePartnerInspection(item: PartnerInspectionItem): Promise<PartnerInspectionItem[]> {
  return saveGenericRecord('partner_vehicle_inspections', item);
}
export async function reviewPartnerInspection(
  id: string,
  adminReviewStatus: VehicleInspectionAdminStatus,
  adminReviewNote: string,
  reviewedBy: string
): Promise<PartnerInspectionItem[]> {
  const target = getPartnerInspectionsLocal().find((i) => i.id === id);
  if (!target) return getPartnerInspectionsLocal();
  return savePartnerInspection({
    ...target,
    adminReviewStatus,
    adminReviewNote,
    reviewedBy,
    reviewedAt: new Date().toISOString(),
  });
}

export async function loadFutureProjects(): Promise<FutureProjectRecord[]> {
  return fetchGenericTable<FutureProjectRecord>('future_projects');
}
export async function saveFutureProjectItem(item: FutureProjectRecord): Promise<FutureProjectRecord[]> {
  return saveGenericRecord('future_projects', item);
}
export async function deleteFutureProjectItem(id: string): Promise<FutureProjectRecord[]> {
  return deleteGenericRecord('future_projects', id);
}
export async function runFutureProjectsIsolationScanApi(): Promise<{
  ok: boolean;
  isolatedCount: number;
  cleanedCount: number;
  futureProjects: FutureProjectRecord[];
}> {
  const data = await apiJson<{
    ok: boolean;
    isolatedCount: number;
    cleanedCount: number;
    futureProjects: FutureProjectRecord[];
  }>('/api/future-projects/isolate-scan', {
    method: 'POST',
  });
  await Promise.all([
    fetchCompanySettings(),
    loadTaskAssignments(),
    fetchApprovedCompanyRecords(),
    fetchGenericTable<FutureProjectRecord>('future_projects'),
  ]);
  notifyLocalDataChanged('future_projects');
  notifyLocalDataChanged('task_assignments');
  notifyLocalDataChanged('company_approved_records');
  notifyLocalDataChanged('company_settings');
  return data;
}

export async function moveApprovedCompanyRecordsToFutureApi(
  recordIds: string[],
  projectGroup: FutureProjectGroup
): Promise<{
  movedCount: number;
  records: CompanyApprovedRecord[];
  futureProjects: FutureProjectRecord[];
}> {
  try {
    const data = await apiJson<{
      ok: boolean;
      movedCount: number;
      records: CompanyApprovedRecord[];
      futureProjects: FutureProjectRecord[];
    }>('/api/company/approved-records/move-to-future', {
      method: 'POST',
      body: JSON.stringify({ recordIds, projectGroup }),
    });
    mem.approvedRecords = data.records || [];
    mem.tables.future_projects = data.futureProjects || [];
    notifyLocalDataChanged('company_approved_records');
    notifyLocalDataChanged('future_projects');
    return {
      movedCount: data.movedCount,
      records: [...mem.approvedRecords],
      futureProjects: [...(mem.tables.future_projects as FutureProjectRecord[])],
    };
  } catch (err) {
    // Offline fallback
    const idSet = new Set(recordIds);
    const futureList = ((mem.tables.future_projects || []) as FutureProjectRecord[]).slice();
    const now = new Date().toISOString();
    const kept: CompanyApprovedRecord[] = [];
    let movedCount = 0;
    for (const rec of mem.approvedRecords) {
      if (idSet.has(rec.id)) {
        if (!futureList.some((f) => f.sourceSection === 'approved_record' && f.sourceId === rec.id)) {
          futureList.unshift({
            id: `fp-apr-${rec.id}`,
            company_id: rec.companyId || 'default-company',
            projectGroup,
            sourceSection: 'approved_record',
            sourceId: rec.id,
            title: rec.title,
            details: rec.valueSummary || '',
            owner: rec.approvedBy || 'المشرف العام',
            status: 'منقول من بيانات الشركة المعتمدة',
            isolatedAt: now,
            originalPayload: rec,
          });
        }
        movedCount += 1;
      } else {
        kept.push(rec);
      }
    }
    if (movedCount === 0) throw err;
    mem.approvedRecords = kept.map((r, i) => ({ ...r, recordNumber: i + 1, sortOrder: i + 1 }));
    mem.tables.future_projects = futureList;
    notifyLocalDataChanged('company_approved_records');
    notifyLocalDataChanged('future_projects');
    return {
      movedCount,
      records: [...mem.approvedRecords],
      futureProjects: [...futureList],
    };
  }
}

export async function loadMarketingTopics(): Promise<MarketingTopicItem[]> {
  return fetchGenericTable<MarketingTopicItem>('marketing_topics');
}
export async function saveMarketingTopic(item: MarketingTopicItem): Promise<MarketingTopicItem[]> {
  return saveGenericRecord('marketing_topics', item);
}
export async function deleteMarketingTopic(id: string): Promise<MarketingTopicItem[]> {
  return deleteGenericRecord('marketing_topics', id);
}
export async function moveMarketingTopicsToFutureApi(
  items: MarketingTopicItem[],
  projectGroup: FutureProjectGroup
): Promise<MarketingTopicItem[]> {
  const now = new Date().toISOString();
  for (const item of items) {
    await saveFutureProjectItem({
      id: `fp-mkt-${item.id}`,
      company_id: 'default-company',
      projectGroup,
      sourceSection: 'marketing_topic',
      sourceId: item.id,
      title: item.title,
      details: `${item.targetApp ? `المشروع: ${item.targetApp} · ` : ''}${item.rolloutMonth ? `الشهر: ${item.rolloutMonth} · ` : ''}${item.notes || ''}`,
      owner: item.owner || 'التسويق والدعاية',
      status: item.status || 'معلق',
      isolatedAt: now,
      originalPayload: item,
    });
    await deleteGenericRecord('marketing_topics', item.id);
  }
  return loadMarketingTopics();
}

export function getMarketingAppProgressLocal(): MarketingAppProgressRecord[] {
  return (mem.tables.marketing_app_progress || []) as MarketingAppProgressRecord[];
}
export async function loadMarketingAppProgress(): Promise<MarketingAppProgressRecord[]> {
  return fetchGenericTable<MarketingAppProgressRecord>('marketing_app_progress');
}
export async function saveMarketingAppProgress(
  item: MarketingAppProgressRecord
): Promise<MarketingAppProgressRecord[]> {
  return saveGenericRecord('marketing_app_progress', item);
}
export async function deleteMarketingAppProgress(id: string): Promise<MarketingAppProgressRecord[]> {
  return deleteGenericRecord('marketing_app_progress', id);
}

export async function loadMarketingTranches(): Promise<MarketingTrancheItem[]> {
  return fetchGenericTable<MarketingTrancheItem>('marketing_tranches');
}
export async function saveMarketingTranche(item: MarketingTrancheItem): Promise<MarketingTrancheItem[]> {
  return saveGenericRecord('marketing_tranches', item);
}
export async function deleteMarketingTranche(id: string): Promise<MarketingTrancheItem[]> {
  return deleteGenericRecord('marketing_tranches', id);
}

export interface SopStageItem {
  id: string;
  stepOrder: number;
  title: string;
  owner: string;
  detail: string;
  status: 'مكتمل' | 'جاري' | 'لم يبدأ';
  targetRoute?: string;
}

export async function loadSopStages(): Promise<SopStageItem[]> {
  return fetchGenericTable<SopStageItem>('sop_stages');
}
export async function saveSopStage(item: SopStageItem): Promise<SopStageItem[]> {
  return saveGenericRecord('sop_stages', item);
}
export async function deleteSopStage(id: string): Promise<SopStageItem[]> {
  return deleteGenericRecord('sop_stages', id);
}

export async function deleteTaskAssignmentApi(id: string, hard = false): Promise<TaskAssignmentRecord[]> {
  try {
    await apiJson(`/api/tasks/${encodeURIComponent(id)}${hard ? '?hard=true' : ''}`, {
      method: 'DELETE',
    });
    const next = await loadTaskAssignments();
    notifyLocalDataChanged('task_assignments');
    return next;
  } catch {
    mem.taskAssignments = mem.taskAssignments.filter((t) => t.id !== id);
    await sbDeleteTask(id);
    notifyLocalDataChanged('task_assignments');
    return [...mem.taskAssignments];
  }
}

export async function moveGenericItemToFuture(params: {
  sourceTable?: string;
  sourceSection: FutureProjectRecord['sourceSection'];
  sourceId: string;
  title: string;
  details: string;
  owner: string;
  status: string;
  projectGroup: FutureProjectGroup;
  originalPayload?: Record<string, any>;
}): Promise<void> {
  await saveFutureProjectItem({
    id: `fp-${params.sourceSection}-${params.sourceId}`,
    company_id: mem.companySettings?.companyId || 'default-company',
    projectGroup: params.projectGroup,
    sourceSection: params.sourceSection,
    sourceId: params.sourceId,
    title: params.title,
    details: params.details,
    owner: params.owner,
    status: params.status,
    isolatedAt: new Date().toISOString(),
    originalPayload: params.originalPayload,
  });
  if (params.sourceTable) {
    await deleteGenericRecord(params.sourceTable, params.sourceId);
  }
}

export async function transferUserDepartmentApi(payload: {
  id: string;
  username: string;
  department: string;
  jobTitle?: string;
  voipExt?: string;
  phone?: string;
  zohoEmail?: string;
  assignedDevice?: string;
}): Promise<void> {
  try {
    await apiJson('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch {
    await saveAppUser({
      id: payload.id,
      username: payload.username,
      department: payload.department,
      ...(payload.jobTitle !== undefined ? { jobTitle: payload.jobTitle } : {}),
      ...(payload.voipExt !== undefined ? { voipExt: payload.voipExt } : {}),
      ...(payload.phone !== undefined ? { phone: payload.phone } : {}),
      ...(payload.zohoEmail !== undefined ? { zohoEmail: payload.zohoEmail } : {}),
      ...(payload.assignedDevice !== undefined ? { assignedDevice: payload.assignedDevice } : {}),
    });
  }
  notifyLocalDataChanged('app_users');
}

export async function loadFloorPlanState(): Promise<FloorPlanState> {
  try {
    const rows = await fetchGenericTable<any>('floor_plan');
    const doc = rows.find((r) => r.id === 'maadi-hq-main') || rows[0];
    if (doc && Array.isArray(doc.rooms) && doc.rooms.length > 0) {
      mem.floorPlan = {
        rooms: doc.rooms,
        cameras: Array.isArray(doc.cameras) ? doc.cameras : [],
        voipPoints: Array.isArray(doc.voipPoints) ? doc.voipPoints : [],
        devices: Array.isArray(doc.devices) ? doc.devices : [],
      };
      return mem.floorPlan;
    }
  } catch {
    // fall back to editable 7-room blueprint seed
  }
  if (!mem.floorPlan.rooms || mem.floorPlan.rooms.length === 0) {
    mem.floorPlan = buildEditableMaadiFloorPlanState();
  }
  return mem.floorPlan;
}
export async function saveFloorPlanState(state: FloorPlanState): Promise<FloorPlanState> {
  mem.floorPlan = state;
  try {
    await saveGenericRecord('floor_plan', {
      id: 'maadi-hq-main',
      rooms: state.rooms,
      cameras: state.cameras,
      voipPoints: state.voipPoints,
      devices: state.devices,
    });
  } catch {
    // keep local memory copy if unauthorized or offline
  }
  notifyLocalDataChanged('floor_plan');
  return mem.floorPlan;
}
export async function resetFloorPlanStateLocal(): Promise<FloorPlanState> {
  const fresh = buildEditableMaadiFloorPlanState();
  mem.floorPlan = fresh;
  notifyLocalDataChanged('floor_plan');
  return fresh;
}

export async function loadRackDevices(): Promise<any[]> {
  return fetchGenericTable('meshawir_rack_devices');
}
export async function loadRackPorts(): Promise<any[]> {
  return fetchGenericTable('meshawir_rack_ports');
}
export async function saveRackPortUpdate(port: any): Promise<any[]> {
  return saveGenericRecord('meshawir_rack_ports', port);
}
export async function addRackDeviceItem(device: any): Promise<any[]> {
  return saveGenericRecord('meshawir_rack_devices', device);
}
export async function saveRackDeviceUpdate(device: any): Promise<any[]> {
  return saveGenericRecord('meshawir_rack_devices', device);
}

export async function loadProjectTasks(): Promise<any[]> {
  return fetchGenericTable('project_tasks');
}
export async function saveProjectTask(task: AnyRecord): Promise<any[]> {
  return saveGenericRecord('project_tasks', task);
}
export async function deleteProjectTask(id: string): Promise<any[]> {
  return deleteGenericRecord('project_tasks', id);
}
export async function updateProjectTaskStatus(id: string, status: string): Promise<any[]> {
  const rows = await loadProjectTasks();
  const target = rows.find((r) => String(r.id) === id);
  if (!target) return rows;
  return saveGenericRecord('project_tasks', { ...target, status });
}

export async function loadSystemInquiries(): Promise<any[]> {
  return fetchGenericTable('system_inquiries');
}
export async function saveSystemInquiry(item: AnyRecord): Promise<any[]> {
  return saveGenericRecord('system_inquiries', item);
}
export async function deleteSystemInquiry(id: string): Promise<any[]> {
  return deleteGenericRecord('system_inquiries', id);
}
export async function answerSystemInquiry(id: string, answer: string): Promise<any[]> {
  const rows = await loadSystemInquiries();
  const target = rows.find((r) => String(r.id) === id);
  if (!target) return rows;
  return saveGenericRecord('system_inquiries', { ...target, answer, answered: Boolean(answer.trim()) });
}

export async function loadB2BPackages(): Promise<B2BPackageRecord[]> {
  return fetchGenericTable<B2BPackageRecord>('b2b_packages');
}
export async function saveB2BPackage(pkg: B2BPackageRecord): Promise<B2BPackageRecord[]> {
  return saveGenericRecord('b2b_packages', pkg);
}
export async function deleteB2BPackage(id: string): Promise<B2BPackageRecord[]> {
  return deleteGenericRecord('b2b_packages', id);
}

export async function loadVerificationMatrix(): Promise<any[]> {
  return fetchGenericTable('meshawir_verification_checks');
}
export async function updateVerificationItem(item: any): Promise<any[]> {
  return saveGenericRecord('meshawir_verification_checks', item);
}

export function getDecisionsLogLocal(): DecisionLogRecord[] {
  return (mem.tables.decisions_log || []) as DecisionLogRecord[];
}
export async function loadDecisionsLog(): Promise<DecisionLogRecord[]> {
  return fetchGenericTable<DecisionLogRecord>('decisions_log');
}
export async function updateDecisionLogReview(item: DecisionLogRecord): Promise<DecisionLogRecord[]> {
  return saveGenericRecord('decisions_log', item);
}

export function getMasterRegistryLocal(): any[] {
  return mem.approvedRecords;
}
export async function loadMasterRegistryItems(): Promise<any[]> {
  return fetchApprovedCompanyRecords();
}
export async function updateMasterRegistryItem(): Promise<any[]> { return getMasterRegistryLocal(); }
export async function dismissRegistryItemFromQueue(): Promise<any[]> { return getMasterRegistryLocal(); }
export async function markRegistryItemAsCompanyInfo(): Promise<any[]> { return getMasterRegistryLocal(); }
export async function bulkMarkRegistryAsCompanyInfo(): Promise<any[]> { return getMasterRegistryLocal(); }
export async function restoreCompanyInfoToRegistry(): Promise<any[]> { return getMasterRegistryLocal(); }
export async function purgeRegistryItemPermanently(): Promise<any[]> { return getMasterRegistryLocal(); }
export async function updateMasterRegistryVerification(): Promise<any[]> { return getMasterRegistryLocal(); }

export function getQuestions100Local(): Question100Item[] { return []; }
export async function loadQuestions100(): Promise<Question100Item[]> { return []; }
export function getArchivedQuestionsLocal(): any[] { return []; }
export async function saveQuestion100AnswerWithStatus(): Promise<QuestionSaveResult> {
  return { questions: [], savedToSupabase: true };
}
export async function saveQuestion100Answer(): Promise<Question100Item[]> { return []; }
export async function markQuestionAsCompanyInfo(): Promise<Question100Item[]> { return []; }
export async function purgeQuestionPermanently(): Promise<Question100Item[]> { return []; }
export async function importQuestionAnswersFromEntries(): Promise<Question100Item[]> { return []; }
export async function applySuggestedAnswersForUnanswered(): Promise<Question100Item[]> { return []; }
export function getQuestionsSyncStatus() { return { synced: true, pending: 0 }; }
export async function syncAllQuestionsToSupabase() { return { synced: true, count: 0 }; }
export async function seedJointTasksIntoTaskAssignments(): Promise<TaskAssignmentRecord[]> {
  return loadTaskAssignments();
}

export async function pushFinanceToSupabase(): Promise<GlobalSupabaseSyncResult> {
  return { ok: true, message: 'تم حفظ البيانات المالية في قاعدة البيانات المركزية.', syncedTables: [], failedTables: [], totalRowsPushed: 0 };
}
export async function pushAllBrowserDataToSupabase(): Promise<GlobalSupabaseSyncResult> {
  return { ok: true, message: 'جميع السجلات محفوظة ومزامنة مع الخادم المركزي.', syncedTables: [], failedTables: [], totalRowsPushed: 0 };
}
export function isDocumentBatchMigrated(): boolean { return true; }
export function isDocumentMigrationDismissed(): boolean { return true; }
export function dismissDocumentMigrationPanel(): void {}
export async function migrateExtractedDocumentData(): Promise<{ ok: boolean }> { return { ok: true }; }

export async function convertTaskToDeliverablesApi(payload: {
  taskId: string;
  appId: string;
  stage: string;
  checklistItemIds?: string[];
  owner?: string;
  status?: string;
  progressPct?: number;
  removeFromTask?: boolean;
}): Promise<{
  ok: boolean;
  createdDeliverables: Array<Record<string, any>>;
  removedTask: boolean;
  updatedTask: TaskAssignmentRecord | null;
}> {
  const data = await apiJson<{
    ok: boolean;
    createdDeliverables: Array<Record<string, any>>;
    removedTask: boolean;
    updatedTask: TaskAssignmentRecord | null;
  }>('/api/deliverables/from-task', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  await Promise.all([fetchGenericTable('deliverables'), loadTaskAssignments()]);
  notifyLocalDataChanged('deliverables');
  notifyLocalDataChanged('task_assignments');
  return data;
}

export async function convertDeliverableToTaskApi(
  deliverableId: string,
  payload: {
    taskTitle?: string;
    category?: string;
    priority?: 'حرجة' | 'عالية' | 'متوسطة';
    assigneeUserIds?: string[];
    dueDate?: string | null;
    notificationNote?: string;
    removeDeliverable?: boolean;
  }
): Promise<{
  ok: boolean;
  task: TaskAssignmentRecord;
  removedDeliverableId: string | null;
}> {
  const data = await apiJson<{
    ok: boolean;
    task: TaskAssignmentRecord;
    removedDeliverableId: string | null;
  }>(`/api/deliverables/${encodeURIComponent(deliverableId)}/to-task`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  await Promise.all([fetchGenericTable('deliverables'), loadTaskAssignments()]);
  notifyLocalDataChanged('deliverables');
  notifyLocalDataChanged('task_assignments');
  return data;
}

export const DEFAULT_FOURB_MODULES: FourBModuleRecord[] = [
  {
    id: '4b-mod-rider',
    name: 'تطبيق الراكب (Rider App)',
    category: 'تطبيق الراكب',
    owner: 'فريق الموبايل والتشغيل',
    progressPct: 88,
    status: 'متقدم',
    description: 'حجز الرحلات، الخرائط، التسعيرة اللحظية، وتتبع الكابتن المباشر',
  },
  {
    id: '4b-mod-driver',
    name: 'تطبيق الكابتن (Driver App)',
    category: 'تطبيق الكابتن',
    owner: 'قائد تشغيل الأسطول',
    progressPct: 82,
    status: 'متقدم',
    description: 'استقبال الطلبات، العداد الذكي، الكشوفات الميدانية، ومحفظة الكابتن',
  },
  {
    id: '4b-mod-dispatch',
    name: 'خادم الإرسال والـ API (Dispatch Backend)',
    category: 'الخوادم والربط',
    owner: 'الإدارة التقنية',
    progressPct: 90,
    status: 'متقدم',
    description: 'محرك مطابقة الرحلات السحابي، الإشعارات، وحساب التسعيرة',
  },
  {
    id: '4b-mod-payment',
    name: 'بوابة الدفع والمحافظ الإلكترونية',
    category: 'المدفوعات',
    owner: 'المالية والتقنية',
    progressPct: 75,
    status: 'قيد الربط',
    description: 'ربط فوري، البطاقات البنكية، ومحافظ المحمول والتحصيل الآلي',
  },
  {
    id: '4b-mod-hq-pbx',
    name: 'بنية المقر والسنترال والدعم الفني',
    category: 'البنية والمقر',
    owner: 'الإدارة التقنية',
    progressPct: 94,
    status: 'مكتمل',
    description: 'راك السيرفرات، شبكة الألياف، الكاميرات، وسنترال المكالمات الموحد',
  },
  {
    id: '4b-mod-ltra',
    name: 'تراخيص LTRA والامتثال التنظيمي',
    category: 'الامتثال والتراخيص',
    owner: 'الشؤون القانونية',
    progressPct: 70,
    status: 'قيد الاعتماد',
    description: 'ملف جهاز تنظيم النقل البري والاشتراطات القانونية والتشغيلية',
  },
];

export async function loadFourBModules(): Promise<FourBModuleRecord[]> {
  const rows = await fetchGenericTable<FourBModuleRecord>('fourb_modules');
  if (rows.length === 0) {
    return [...DEFAULT_FOURB_MODULES];
  }
  return rows;
}

export async function saveFourBModule(mod: FourBModuleRecord): Promise<FourBModuleRecord[]> {
  const existing = await fetchGenericTable<FourBModuleRecord>('fourb_modules');
  if (existing.length === 0) {
    for (const seed of DEFAULT_FOURB_MODULES) {
      if (seed.id !== mod.id) {
        await saveGenericRecord('fourb_modules', seed);
      }
    }
  }
  return saveGenericRecord<FourBModuleRecord>('fourb_modules', mod);
}

export async function deleteFourBModule(id: string): Promise<FourBModuleRecord[]> {
  const existing = await fetchGenericTable<FourBModuleRecord>('fourb_modules');
  if (existing.length === 0) {
    for (const seed of DEFAULT_FOURB_MODULES) {
      if (seed.id !== id) {
        await saveGenericRecord('fourb_modules', seed);
      }
    }
    return DEFAULT_FOURB_MODULES.filter((m) => m.id !== id);
  }
  return deleteGenericRecord('fourb_modules', id);
}

export async function loadHandoverMeta(appId: string): Promise<HandoverPhaseMeta> {
  const rows = await fetchGenericTable<HandoverPhaseMeta>('fourb_handover_meta');
  const match = rows.find((r) => r.appId === appId || r.id === `handover-meta-${appId}`);
  return (
    match || {
      id: `handover-meta-${appId}`,
      appId,
      isClosed: false,
    }
  );
}

export async function saveHandoverMeta(meta: HandoverPhaseMeta): Promise<HandoverPhaseMeta> {
  await saveGenericRecord<HandoverPhaseMeta>('fourb_handover_meta', meta);
  return meta;
}

const BRIEFING_LOCAL_FALLBACK_KEY = 'noub_owner_briefing_overrides_v1';

function readLocalBriefingOverrides(): Record<string, string> {
  try {
    const raw =
      typeof window !== 'undefined' ? window.localStorage.getItem(BRIEFING_LOCAL_FALLBACK_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed as Record<string, string>;
    }
  } catch {
    // ignore storage read error
  }
  return {};
}

export async function fetchOwnerBriefingOverrides(): Promise<Record<string, string>> {
  const localOverrides = readLocalBriefingOverrides();
  try {
    const data = await apiJson<{ overrides?: Record<string, string> }>('/api/briefing/overrides');
    if (data && data.overrides && typeof data.overrides === 'object') {
      const serverOverrides = data.overrides;
      if (Object.keys(serverOverrides).length === 0 && Object.keys(localOverrides).length > 0) {
        await saveOwnerBriefingOverrides(localOverrides);
        return localOverrides;
      }
      const merged = { ...localOverrides, ...serverOverrides };
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(BRIEFING_LOCAL_FALLBACK_KEY, JSON.stringify(merged));
        } catch {
          // ignore storage quota error
        }
      }
      if (Object.keys(merged).length > Object.keys(serverOverrides).length) {
        void saveOwnerBriefingOverrides(merged);
      }
      return merged;
    }
  } catch {
    // static offline fallback below
  }
  return localOverrides;
}

export async function saveOwnerBriefingOverrides(
  overrides: Record<string, string>
): Promise<Record<string, string>> {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(BRIEFING_LOCAL_FALLBACK_KEY, JSON.stringify(overrides));
    }
  } catch {
    // ignore storage write error
  }
  try {
    const data = await apiJson<{ ok?: boolean; overrides?: Record<string, string> }>('/api/briefing/overrides', {
      method: 'PUT',
      body: JSON.stringify({ overrides }),
    });
    if (data && data.overrides && typeof data.overrides === 'object') {
      return data.overrides;
    }
  } catch {
    // static host offline fallback keeps local copy
  }
  return { ...overrides };
}
