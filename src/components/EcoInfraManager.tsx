import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  FolderOutput,
  Globe,
  Network,
  Phone,
  Pencil,
  PlusCircle,
  Save,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteBackupJob,
  deleteSlaAgreement,
  deleteTableRow,
  insertTableRow,
  saveBackupJob,
  saveFutureProjectItem,
  saveSlaAgreement,
  saveTaskAssignmentsBatch,
  updateTableRow,
} from '../lib/dataService';
import type {
  AnyRecord,
  BackupJobRecord,
  FutureProjectGroup,
  SlaAgreementRecord,
} from '../types/crm';

export interface EcoInfraManagerProps {
  subTab: string;
  onSubTabChange: (tab: string) => void;
  search: string;
  canEdit: boolean;
  canDelete: boolean;
  canViewCosts: boolean;
  currency: string;
  telecomLines: AnyRecord[];
  setTelecomLines: React.Dispatch<React.SetStateAction<AnyRecord[]>>;
  domains: AnyRecord[];
  setDomains: React.Dispatch<React.SetStateAction<AnyRecord[]>>;
  sites: AnyRecord[];
  setSites: React.Dispatch<React.SetStateAction<AnyRecord[]>>;
  slaAgreements: SlaAgreementRecord[];
  setSlaAgreements: React.Dispatch<React.SetStateAction<SlaAgreementRecord[]>>;
  backupJobs: BackupJobRecord[];
  setBackupJobs: React.Dispatch<React.SetStateAction<BackupJobRecord[]>>;
}

const FUTURE_GROUPS: Array<{ id: FutureProjectGroup; label: string }> = [
  { id: 'future_ideas', label: 'أفكار ومشاريع مستقبلية' },
  { id: 'kuwait_subsidiary', label: 'الشركة المصرية الكويتية والتابعة' },
  { id: 'wikala', label: 'منصة وكالة (WIKALA)' },
  { id: 'daro', label: 'منصة دارو (DARO) والسياحة' },
];

export const EcoInfraManager: React.FC<EcoInfraManagerProps> = ({
  subTab,
  onSubTabChange,
  search,
  canEdit,
  canDelete,
  canViewCosts,
  currency,
  telecomLines,
  setTelecomLines,
  domains,
  setDomains,
  sites,
  setSites,
  slaAgreements,
  setSlaAgreements,
  backupJobs,
  setBackupJobs,
}) => {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);
  const [movePicker, setMovePicker] = useState<{
    sourceType: 'telecom_line' | 'domain' | 'site';
    item: AnyRecord;
  } | null>(null);
  const [moveGroup, setMoveGroup] = useState<FutureProjectGroup>('future_ideas');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Telecom Line form
  const [showLineForm, setShowLineForm] = useState(false);
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [lineName, setLineName] = useState('');
  const [lineKind, setLineKind] = useState<'محمول' | 'أرضي'>('محمول');
  const [lineNumber, setLineNumber] = useState('');
  const [lineProvider, setLineProvider] = useState('فودافون مصر (Vodafone Egypt)');
  const [lineService, setLineService] = useState('');
  const [linePlan, setLinePlan] = useState('');
  const [lineCycle, setLineCycle] = useState('شهري');
  const [lineAmount, setLineAmount] = useState('0');
  const [lineDueDate, setLineDueDate] = useState('');
  const [lineNotes, setLineNotes] = useState('');

  // Domain form
  const [showDomainForm, setShowDomainForm] = useState(false);
  const [editingDomainId, setEditingDomainId] = useState<string | null>(null);
  const [domName, setDomName] = useState('');
  const [domKind, setDomKind] = useState('دومين');
  const [domProvider, setDomProvider] = useState('');
  const [domCycle, setDomCycle] = useState('سنوي');
  const [domAmount, setDomAmount] = useState('0');
  const [domDueDate, setDomDueDate] = useState('');
  const [domAutoRenew, setDomAutoRenew] = useState(false);
  const [domNotes, setDomNotes] = useState('');

  // Site / Portal form
  const [showSiteForm, setShowSiteForm] = useState(false);
  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [siteName, setSiteName] = useState('');
  const [siteUrl, setSiteUrl] = useState('');
  const [sitePurpose, setSitePurpose] = useState('');
  const [siteProviders, setSiteProviders] = useState('');
  const [sitePwdType, setSitePwdType] = useState('برايفت (الماستر)');
  const [siteOwner, setSiteOwner] = useState('عماد');
  const [siteNotes, setSiteNotes] = useState('');

  // SLA form
  const [showSlaForm, setShowSlaForm] = useState(false);
  const [editingSlaId, setEditingSlaId] = useState<string | null>(null);
  const [slaProvider, setSlaProvider] = useState('');
  const [slaService, setSlaService] = useState('');
  const [slaUptime, setSlaUptime] = useState('99.9');
  const [slaResponseMin, setSlaResponseMin] = useState('30');
  const [slaRef, setSlaRef] = useState('');
  const [slaNotes, setSlaNotes] = useState('');

  // Backup Job form
  const [showBackupForm, setShowBackupForm] = useState(false);
  const [editingBackupId, setEditingBackupId] = useState<string | null>(null);
  const [bkpName, setBkpName] = useState('');
  const [bkpTarget, setBkpTarget] = useState('');
  const [bkpCron, setBkpCron] = useState('يومياً 03:00 ص');
  const [bkpRetention, setBkpRetention] = useState('30');
  const [bkpLocation, setBkpLocation] = useState('');
  const [bkpStatus, setBkpStatus] = useState<'success' | 'failed' | 'never_run'>('success');
  const [bkpNotes, setBkpNotes] = useState('');

  const q = search.trim().toLowerCase();

  const filteredLines = useMemo(
    () =>
      telecomLines.filter(
        (l) =>
          !q ||
          `${l.name || ''} ${l.number || ''} ${l.provider || ''} ${l.plan || ''} ${l.notes || ''}`
            .toLowerCase()
            .includes(q)
      ),
    [telecomLines, q]
  );

  const filteredDomains = useMemo(
    () =>
      domains.filter(
        (d) =>
          !q ||
          `${d.name || ''} ${d.kind || ''} ${d.provider || ''} ${d.notes || ''}`
            .toLowerCase()
            .includes(q)
      ),
    [domains, q]
  );

  const filteredSites = useMemo(
    () =>
      sites.filter(
        (s) =>
          !q ||
          `${s.name || ''} ${s.url || ''} ${s.purpose || ''} ${s.providers || ''} ${s.it_owner || ''}`
            .toLowerCase()
            .includes(q)
      ),
    [sites, q]
  );

  const filteredSlas = useMemo(
    () =>
      slaAgreements.filter(
        (s) =>
          !q ||
          `${s.provider_name || ''} ${s.service_name || ''} ${s.notes || ''}`
            .toLowerCase()
            .includes(q)
      ),
    [slaAgreements, q]
  );

  const filteredBackups = useMemo(
    () =>
      backupJobs.filter(
        (b) =>
          !q ||
          `${b.job_name || ''} ${b.target_system || ''} ${b.storage_location || ''}`
            .toLowerCase()
            .includes(q)
      ),
    [backupJobs, q]
  );

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  // --- Telecom Lines Handlers ---
  const openAddLine = () => {
    setEditingLineId(null);
    setLineName('');
    setLineKind('محمول');
    setLineNumber('01040000000');
    setLineProvider('فودافون مصر (Vodafone Egypt)');
    setLineService('صوت وبيانات');
    setLinePlan('');
    setLineCycle('شهري');
    setLineAmount('0');
    setLineDueDate('');
    setLineNotes('');
    setShowLineForm(true);
  };

  const openEditLine = (line: AnyRecord) => {
    setEditingLineId(line.id);
    setLineName(String(line.name || ''));
    setLineKind(line.kind === 'أرضي' ? 'أرضي' : 'محمول');
    setLineNumber(String(line.number || ''));
    setLineProvider(String(line.provider || ''));
    setLineService(String(line.service || ''));
    setLinePlan(String(line.plan || ''));
    setLineCycle(String(line.cycle || 'شهري'));
    setLineAmount(String(line.amount ?? 0));
    setLineDueDate(String(line.due_date || ''));
    setLineNotes(String(line.notes || ''));
    setShowLineForm(true);
  };

  const handleSaveLine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lineName.trim() || !canEdit) return;
    setBusyId('line-form');
    try {
      const payload: Record<string, any> = {
        name: lineName.trim(),
        kind: lineKind,
        number: lineNumber.trim(),
        provider: lineProvider.trim(),
        service: lineService.trim(),
        plan: linePlan.trim(),
        cycle: lineCycle,
        amount: Number(lineAmount) || 0,
        due_date: lineDueDate.trim() || null,
        notes: lineNotes.trim(),
        status: 'active',
      };
      if (editingLineId) {
        const updated = await updateTableRow('telecom_lines', editingLineId, payload);
        setTelecomLines((prev) => prev.map((r) => (r.id === editingLineId ? { ...r, ...updated } : r)));
        showToast('تم تحديث بيانات خط الاتصال بنجاح.');
      } else {
        const created = await insertTableRow('telecom_lines', {
          ...payload,
          id: `line-${Date.now().toString(36)}`,
        });
        setTelecomLines((prev) => [created, ...prev]);
        showToast('تم إضافة خط الاتصال الجديد بنجاح.');
      }
      setShowLineForm(false);
    } finally {
      setBusyId(null);
    }
  };

  // --- Domains Handlers ---
  const openAddDomain = () => {
    setEditingDomainId(null);
    setDomName('');
    setDomKind('دومين');
    setDomProvider('المصرية EC');
    setDomCycle('سنوي');
    setDomAmount('0');
    setDomDueDate('');
    setDomAutoRenew(false);
    setDomNotes('');
    setShowDomainForm(true);
  };

  const openEditDomain = (dom: AnyRecord) => {
    setEditingDomainId(dom.id);
    setDomName(String(dom.name || ''));
    setDomKind(String(dom.kind || 'دومين'));
    setDomProvider(String(dom.provider || ''));
    setDomCycle(String(dom.cycle || 'سنوي'));
    setDomAmount(String(dom.amount ?? 0));
    setDomDueDate(String(dom.due_date || ''));
    setDomAutoRenew(Boolean(dom.auto_renew));
    setDomNotes(String(dom.notes || ''));
    setShowDomainForm(true);
  };

  const handleSaveDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domName.trim() || !canEdit) return;
    setBusyId('dom-form');
    try {
      const payload = {
        name: domName.trim(),
        kind: domKind,
        provider: domProvider.trim(),
        cycle: domCycle,
        amount: Number(domAmount) || 0,
        due_date: domDueDate.trim() || null,
        auto_renew: domAutoRenew,
        notes: domNotes.trim(),
      };
      if (editingDomainId) {
        const updated = await updateTableRow('domains', editingDomainId, payload);
        setDomains((prev) => prev.map((r) => (r.id === editingDomainId ? { ...r, ...updated } : r)));
        showToast('تم تحديث بيانات النطاق/الاستضافة.');
      } else {
        const created = await insertTableRow('domains', {
          ...payload,
          id: `dom-${Date.now().toString(36)}`,
        });
        setDomains((prev) => [created, ...prev]);
        showToast('تم إضافة النطاق/الاستضافة.');
      }
      setShowDomainForm(false);
    } finally {
      setBusyId(null);
    }
  };

  // --- Sites / Portals Handlers ---
  const openAddSite = () => {
    setEditingSiteId(null);
    setSiteName('');
    setSiteUrl('https://');
    setSitePurpose('');
    setSiteProviders('مقر المعادي');
    setSitePwdType('برايفت (الماستر)');
    setSiteOwner('عماد');
    setSiteNotes('');
    setShowSiteForm(true);
  };

  const openEditSite = (s: AnyRecord) => {
    setEditingSiteId(s.id);
    setSiteName(String(s.name || ''));
    setSiteUrl(String(s.url || ''));
    setSitePurpose(String(s.purpose || ''));
    setSiteProviders(String(s.providers || ''));
    setSitePwdType(String(s.pwd_type || 'برايفت (الماستر)'));
    setSiteOwner(String(s.it_owner || 'عماد'));
    setSiteNotes(String(s.notes || ''));
    setShowSiteForm(true);
  };

  const handleSaveSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteName.trim() || !canEdit) return;
    setBusyId('site-form');
    try {
      const payload = {
        name: siteName.trim(),
        url: siteUrl.trim(),
        purpose: sitePurpose.trim(),
        providers: siteProviders.trim(),
        pwd_type: sitePwdType,
        it_owner: siteOwner.trim(),
        notes: siteNotes.trim(),
      };
      if (editingSiteId) {
        const updated = await updateTableRow('sites', editingSiteId, payload);
        setSites((prev) => prev.map((r) => (r.id === editingSiteId ? { ...r, ...updated } : r)));
        showToast('تم تحديث بيانات البوابة الإدارية.');
      } else {
        const created = await insertTableRow('sites', {
          ...payload,
          id: `site-${Date.now().toString(36)}`,
        });
        setSites((prev) => [created, ...prev]);
        showToast('تم إضافة البوابة الإدارية الجديدة.');
      }
      setShowSiteForm(false);
    } finally {
      setBusyId(null);
    }
  };

  // --- SLA Handlers ---
  const openAddSla = () => {
    setEditingSlaId(null);
    setSlaProvider('');
    setSlaService('');
    setSlaUptime('99.9');
    setSlaResponseMin('30');
    setSlaRef('');
    setSlaNotes('');
    setShowSlaForm(true);
  };

  const openEditSla = (s: SlaAgreementRecord) => {
    setEditingSlaId(s.id);
    setSlaProvider(s.provider_name || '');
    setSlaService(s.service_name || '');
    setSlaUptime(String(s.uptime_target_pct ?? '99.9'));
    setSlaResponseMin(String(s.response_target_minutes ?? '30'));
    setSlaRef(s.contract_ref || '');
    setSlaNotes(s.notes || '');
    setShowSlaForm(true);
  };

  const handleSaveSla = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slaProvider.trim() || !slaService.trim() || !canEdit) return;
    setBusyId('sla-form');
    try {
      const item: SlaAgreementRecord = {
        id: editingSlaId || `sla-${Date.now().toString(36)}`,
        provider_name: slaProvider.trim(),
        service_name: slaService.trim(),
        uptime_target_pct: Number(slaUptime) || null,
        response_target_minutes: Number(slaResponseMin) || null,
        penalty_clause: null,
        contract_ref: slaRef.trim() || null,
        notes: slaNotes.trim() || null,
      };
      const next = await saveSlaAgreement(item);
      setSlaAgreements(next);
      setShowSlaForm(false);
      showToast(editingSlaId ? 'تم تعديل اتفاقية SLA.' : 'تم إضافة اتفاقية SLA.');
    } finally {
      setBusyId(null);
    }
  };

  // --- Backup Job Handlers ---
  const openAddBackup = () => {
    setEditingBackupId(null);
    setBkpName('');
    setBkpTarget('');
    setBkpCron('يومياً 03:00 ص');
    setBkpRetention('30');
    setBkpLocation('');
    setBkpStatus('success');
    setBkpNotes('');
    setShowBackupForm(true);
  };

  const openEditBackup = (b: BackupJobRecord) => {
    setEditingBackupId(b.id);
    setBkpName(b.job_name || '');
    setBkpTarget(b.target_system || '');
    setBkpCron(b.schedule_cron || '');
    setBkpRetention(String(b.retention_days ?? 30));
    setBkpLocation(b.storage_location || '');
    setBkpStatus(b.last_status || 'success');
    setBkpNotes(b.notes || '');
    setShowBackupForm(true);
  };

  const handleSaveBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bkpName.trim() || !canEdit) return;
    setBusyId('bkp-form');
    try {
      const item: BackupJobRecord = {
        id: editingBackupId || `bkp-${Date.now().toString(36)}`,
        job_name: bkpName.trim(),
        target_system: bkpTarget.trim() || 'خادم المقر / السحابة',
        schedule_cron: bkpCron.trim() || 'يومياً',
        retention_days: Number(bkpRetention) || 30,
        last_run_at: new Date().toISOString(),
        last_status: bkpStatus,
        storage_location: bkpLocation.trim() || 'تخزين آمن',
        notes: bkpNotes.trim() || null,
      };
      const next = await saveBackupJob(item);
      setBackupJobs(next);
      setShowBackupForm(false);
      showToast(editingBackupId ? 'تم تحديث خطة النسخ الاحتياطي.' : 'تم إضافة خطة النسخ الاحتياطي.');
    } finally {
      setBusyId(null);
    }
  };

  // --- Cross-module Convert to Task & Move to Future Projects ---
  const handleConvertToTask = async (title: string, note: string, category = 'البنية التحتية والشبكات') => {
    const now = new Date().toISOString();
    await saveTaskAssignmentsBatch([
      {
        id: `tsk-infra-${Date.now().toString(36)}`,
        taskTitle: title,
        category,
        assigneeUserId: 'usr_it_infra',
        assigneeName: 'عماد',
        assignedBy: 'إدارة النظام',
        priority: 'عالية',
        status: 'لم يبدأ',
        notificationNote: note,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    showToast(`تم إنشاء مهمة لـ "${title}" وإضافتها إلى سجل المهام.`);
  };

  const handleMoveToFuture = async () => {
    if (!movePicker) return;
    const { sourceType, item } = movePicker;
    setBusyId(`move-${item.id}`);
    try {
      const tableMap = {
        telecom_line: 'telecom_lines',
        domain: 'domains',
        site: 'sites',
      } as const;
      await saveFutureProjectItem({
        id: `fp-${sourceType}-${item.id}`,
        projectGroup: moveGroup,
        sourceSection: sourceType,
        sourceId: String(item.id),
        title: String(item.name || item.service || 'بند بنية تحتية'),
        details: [item.number, item.url, item.provider, item.purpose, item.plan, item.notes]
          .filter(Boolean)
          .join(' · '),
        owner: String(item.it_owner || item.provider || 'عماد'),
        status: 'منقول للمشاريع المستقبلية',
        isolatedAt: new Date().toISOString(),
        originalPayload: item,
      });
      await deleteTableRow(tableMap[sourceType], String(item.id));
      if (sourceType === 'telecom_line') {
        setTelecomLines((prev) => prev.filter((r) => r.id !== item.id));
      } else if (sourceType === 'domain') {
        setDomains((prev) => prev.filter((r) => r.id !== item.id));
      } else {
        setSites((prev) => prev.filter((r) => r.id !== item.id));
      }
      setMovePicker(null);
      showToast('تم نقل البند إلى المشاريع المستقبلية بنجاح.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Scope Clarification & Quick Overview */}
      <div className="card-2027 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1 max-w-3xl">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--app-heading)]">
            <Network className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
            <span>دور شاشة «السحابة والشبكات» وإدارة الاشتراكات</span>
          </div>
          <p className="text-xs text-[var(--app-muted)] leading-relaxed">
            تختص هذه الشاشة بحصر وإدارة الخدمات المتجددة والربط الشبكي: <strong className="text-[var(--app-text)]">خطوط الاتصالات وشرائح الموبايل (بما فيها خطوط فودافون)</strong>، <strong className="text-[var(--app-text)]">النطاقات والاستضافة</strong>، <strong className="text-[var(--app-text)]">روابط البوابات الإدارية</strong>، و<strong className="text-[var(--app-text)]">اتفاقيات SLA والنسخ الاحتياطي</strong> — بشكل مستقل عن جرد الأجهزة الفيزيائية ومخطط الراك.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums font-mono">
          <div>
            <span className="text-[var(--app-muted)] block text-[10px]">خطوط الاتصال</span>
            <span className="font-bold text-sm text-[var(--app-heading)]">{telecomLines.length}</span>
          </div>
          <div>
            <span className="text-[var(--app-muted)] block text-[10px]">الدومينات</span>
            <span className="font-bold text-sm text-[var(--app-heading)]">{domains.length}</span>
          </div>
          <div>
            <span className="text-[var(--app-muted)] block text-[10px]">البوابات</span>
            <span className="font-bold text-sm text-[var(--app-heading)]">{sites.length}</span>
          </div>
          <div>
            <span className="text-[var(--app-muted)] block text-[10px]">SLA / نسخ</span>
            <span className="font-bold text-sm text-[var(--app-heading)]">
              {slaAgreements.length + backupJobs.length}
            </span>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Move to Future Modal Inline Strip */}
      {movePicker && (
        <div className="card-2027 p-4 border-amber-500/50 bg-amber-500/5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-amber-800 dark:text-amber-300">
              نقل «{movePicker.item.name}» إلى قسم المشاريع المستقبلية:
            </span>
            <button type="button" onClick={() => setMovePicker(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={moveGroup}
              onChange={(e) => setMoveGroup(e.target.value as FutureProjectGroup)}
              className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold"
            >
              {FUTURE_GROUPS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={busyId === `move-${movePicker.item.id}`}
              onClick={handleMoveToFuture}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold cursor-pointer"
            >
              <FolderOutput className="w-3.5 h-3.5" />
              <span>تأكيد النقل</span>
            </button>
          </div>
        </div>
      )}

      {/* Sub-Tabs */}
      <div className="ui-tab-bar w-fit">
        {[
          { id: 'facility', label: `خطوط الاتصالات والدومينات (${telecomLines.length + domains.length})` },
          { id: 'portals', label: `البوابات والمواقع (${sites.length})` },
          { id: 'backup-sla', label: `SLA والنسخ الاحتياطي (${slaAgreements.length + backupJobs.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSubTabChange(tab.id)}
            className={`ui-tab-btn ${subTab === tab.id ? 'ui-tab-btn-active' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: TELECOM LINES & DOMAINS */}
      {subTab === 'facility' && (
        <div className="space-y-4">
          {/* Telecom Lines */}
          <div className="card-2027 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[var(--app-accent)]" />
                <div>
                  <h3 className="text-sm font-bold">خطوط الاتصالات والشرائح ({filteredLines.length})</h3>
                  <p className="text-[11px] text-[var(--app-muted)]">
                    يشمل خطوط WE الأرضية وراوتر فودافون 5G والـ 3 شرائح فودافون (أكتوبر) — يمكنك تعديل أي رقم مباشرة.
                  </p>
                </div>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={openAddLine}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>إضافة خط اتصال</span>
                </button>
              )}
            </div>

            {showLineForm && canEdit && (
              <form onSubmit={handleSaveLine} className="p-4 rounded-xl border border-[var(--app-accent)]/40 bg-[var(--app-surface-2)]/50 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[var(--app-heading)]">
                    {editingLineId ? 'تعديل خط الاتصال' : 'إضافة خط اتصال جديد'}
                  </span>
                  <button type="button" onClick={() => setShowLineForm(false)} className="cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">اسم / وصف الخط *</label>
                    <input
                      type="text"
                      required
                      value={lineName}
                      onChange={(e) => setLineName(e.target.value)}
                      placeholder="مثال: خط فودافون محمول #1"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">الرقم / المرجع</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={lineNumber}
                      onChange={(e) => setLineNumber(e.target.value)}
                      placeholder="01040000000"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">النوع</label>
                    <select
                      value={lineKind}
                      onChange={(e) => setLineKind(e.target.value as 'محمول' | 'أرضي')}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    >
                      <option value="محمول">محمول</option>
                      <option value="أرضي">أرضي</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">المزود</label>
                    <input
                      type="text"
                      value={lineProvider}
                      onChange={(e) => setLineProvider(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">الخدمة / السرعة</label>
                    <input
                      type="text"
                      value={lineService}
                      onChange={(e) => setLineService(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">الباقة / التعاقد</label>
                    <input
                      type="text"
                      value={linePlan}
                      onChange={(e) => setLinePlan(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">دورة السداد</label>
                    <select
                      value={lineCycle}
                      onChange={(e) => setLineCycle(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    >
                      <option value="شهري">شهري</option>
                      <option value="سنوي">سنوي</option>
                      <option value="مرة واحدة">مرة واحدة</option>
                    </select>
                  </div>
                  {canViewCosts && (
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">التكلفة ({currency})</label>
                      <input
                        type="number"
                        value={lineAmount}
                        onChange={(e) => setLineAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                      />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">الاستحقاق القادم</label>
                    <input
                      type="date"
                      value={lineDueDate}
                      onChange={(e) => setLineDueDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">ملاحظات</label>
                    <input
                      type="text"
                      value={lineNotes}
                      onChange={(e) => setLineNotes(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLineForm(false)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={busyId === 'line-form'}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{busyId === 'line-form' ? 'جاري الحفظ...' : 'حفظ الخط'}</span>
                  </button>
                </div>
              </form>
            )}

            {filteredLines.length === 0 ? (
              <p className="text-xs text-[var(--app-muted)] py-6 text-center">
                لا توجد خطوط اتصالات مطابقة للبحث.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                {filteredLines.map((line) => {
                  const isPlaceholderVf = String(line.number || '').trim() === '01040000000';
                  const delKey = `line-${line.id}`;
                  return (
                    <div
                      key={line.id}
                      className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[11px] text-[var(--app-muted)]">
                            <span className="font-bold text-[var(--app-text)]">{line.kind || 'اتصال'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{line.provider || 'مزود خدمة'}</span>
                            {isPlaceholderVf && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-700 dark:text-amber-300 font-semibold">
                                  رقم مبدئي (شراء أكتوبر)
                                </span>
                              </>
                            )}
                          </div>
                          <h4 className="font-bold text-sm text-[var(--app-heading)] mt-0.5">
                            {line.name || line.service}
                          </h4>
                        </div>
                        {line.number && (
                          <span
                            dir="ltr"
                            className="font-mono tabular-nums font-bold text-xs px-2 py-0.5 rounded bg-[var(--app-surface)] border border-[var(--app-border)] text-[var(--app-accent)] shrink-0"
                          >
                            {line.number}
                          </span>
                        )}
                      </div>

                      <div className="text-[11px] text-[var(--app-muted)] space-y-0.5">
                        {(line.service || line.plan) && (
                          <p>
                            {[line.service, line.plan].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {canViewCosts && Number(line.amount) > 0 && (
                          <p className="font-mono tabular-nums text-[var(--app-text)] font-semibold">
                            التكلفة: {Number(line.amount).toLocaleString('en-US')} {currency} ({line.cycle || 'شهري'})
                          </p>
                        )}
                        {line.notes && <p className="leading-relaxed">{line.notes}</p>}
                      </div>

                      {(canEdit || canDelete) && (
                        <div className="pt-2 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => openEditLine(line)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] font-semibold cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>{isPlaceholderVf ? 'تحديث الرقم' : 'تعديل'}</span>
                              </button>
                            )}
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleConvertToTask(
                                    `متابعة خط الاتصال: ${line.name || line.number}`,
                                    `${line.provider || ''} · ${line.number || ''} · ${line.notes || ''}`
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] font-semibold cursor-pointer"
                              >
                                <Send className="w-3 h-3" />
                                <span>مهمة</span>
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-1">
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setMovePicker({ sourceType: 'telecom_line', item: line })}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-400/60 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-semibold cursor-pointer"
                                title="نقل للمشاريع المستقبلية"
                              >
                                <FolderOutput className="w-3 h-3" />
                                <span>نقل</span>
                              </button>
                            )}
                            {canDelete &&
                              (confirmDeleteKey === delKey ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await deleteTableRow('telecom_lines', line.id);
                                    setTelecomLines((prev) => prev.filter((r) => r.id !== line.id));
                                    setConfirmDeleteKey(null);
                                    showToast('تم حذف خط الاتصال.');
                                  }}
                                  className="px-2 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                                >
                                  تأكيد الحذف
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(delKey)}
                                  className="p-1.5 rounded-lg text-[var(--app-muted)] hover:text-red-600 cursor-pointer"
                                  aria-label="حذف الخط"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Domains & Hosting */}
          <div className="card-2027 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold">النطاقات والاستضافة ({filteredDomains.length})</h3>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={openAddDomain}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>إضافة دومين / استضافة</span>
                </button>
              )}
            </div>

            {showDomainForm && canEdit && (
              <form onSubmit={handleSaveDomain} className="p-4 rounded-xl border border-[var(--app-accent)]/40 bg-[var(--app-surface-2)]/50 space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">اسم النطاق / الخدمة *</label>
                    <input
                      type="text"
                      required
                      value={domName}
                      onChange={(e) => setDomName(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">النوع</label>
                    <select
                      value={domKind}
                      onChange={(e) => setDomKind(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    >
                      <option value="دومين">دومين</option>
                      <option value="استضافة">استضافة</option>
                      <option value="SSL">SSL</option>
                      <option value="بريد">بريد</option>
                      <option value="أخرى">أخرى</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">المزود</label>
                    <input
                      type="text"
                      value={domProvider}
                      onChange={(e) => setDomProvider(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">التجديد القادم</label>
                    <input
                      type="date"
                      value={domDueDate}
                      onChange={(e) => setDomDueDate(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                    />
                  </div>
                  {canViewCosts && (
                    <div>
                      <label className="block text-[11px] font-semibold mb-1">المبلغ ({currency})</label>
                      <input
                        type="number"
                        value={domAmount}
                        onChange={(e) => setDomAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                      />
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold mb-1">ملاحظات</label>
                    <input
                      type="text"
                      value={domNotes}
                      onChange={(e) => setDomNotes(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                  </div>
                  <label className="flex items-center gap-2 pt-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={domAutoRenew}
                      onChange={(e) => setDomAutoRenew(e.target.checked)}
                    />
                    <span>تجديد تلقائي</span>
                  </label>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowDomainForm(false)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={busyId === 'dom-form'}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>حفظ</span>
                  </button>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {filteredDomains.map((dom) => {
                const delKey = `dom-${dom.id}`;
                return (
                  <div
                    key={dom.id}
                    className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] text-[var(--app-muted)]">
                          {dom.kind || 'دومين'} · {dom.provider || '—'}
                        </span>
                        <h4 className="font-bold text-sm text-[var(--app-heading)]">{dom.name}</h4>
                      </div>
                      {dom.due_date && (
                        <span className="font-mono tabular-nums text-[11px] text-[var(--app-muted)]" dir="ltr">
                          {dom.due_date}
                        </span>
                      )}
                    </div>
                    {dom.notes && <p className="text-[11px] text-[var(--app-muted)]">{dom.notes}</p>}
                    {(canEdit || canDelete) && (
                      <div className="pt-2 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditDomain(dom)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] font-semibold cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>تعديل</span>
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() =>
                                handleConvertToTask(`مراجعة/تجديد: ${dom.name}`, `${dom.provider || ''} · ${dom.due_date || ''}`)
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] font-semibold cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              <span>مهمة</span>
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setMovePicker({ sourceType: 'domain', item: dom })}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-400/60 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-semibold cursor-pointer"
                            >
                              <FolderOutput className="w-3 h-3" />
                              <span>نقل</span>
                            </button>
                          )}
                          {canDelete &&
                            (confirmDeleteKey === delKey ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteTableRow('domains', dom.id);
                                  setDomains((prev) => prev.filter((r) => r.id !== dom.id));
                                  setConfirmDeleteKey(null);
                                  showToast('تم حذف النطاق/الخدمة.');
                                }}
                                className="px-2 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                              >
                                تأكيد الحذف
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(delKey)}
                                className="p-1.5 rounded-lg text-[var(--app-muted)] hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PORTALS & SITES */}
      {subTab === 'portals' && (
        <div className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[var(--app-accent)]" />
              <h3 className="text-sm font-bold">البوابات الإدارية والروابط المسجلة ({filteredSites.length})</h3>
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={openAddSite}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>إضافة بوابة / رابط</span>
              </button>
            )}
          </div>

          {showSiteForm && canEdit && (
            <form onSubmit={handleSaveSite} className="p-4 rounded-xl border border-[var(--app-accent)]/40 bg-[var(--app-surface-2)]/50 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">اسم البوابة / النظام *</label>
                  <input
                    type="text"
                    required
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">الرابط URL</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={siteUrl}
                    onChange={(e) => setSiteUrl(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">المسؤول التقني</label>
                  <input
                    type="text"
                    value={siteOwner}
                    onChange={(e) => setSiteOwner(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold mb-1">الغرض / الصلاحيات</label>
                  <input
                    type="text"
                    value={sitePurpose}
                    onChange={(e) => setSitePurpose(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">المقر / المزود</label>
                  <input
                    type="text"
                    value={siteProviders}
                    onChange={(e) => setSiteProviders(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSiteForm(false)}
                  className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={busyId === 'site-form'}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>حفظ البوابة</span>
                </button>
              </div>
            </form>
          )}

          {filteredSites.length === 0 ? (
            <p className="text-xs text-[var(--app-muted)] py-8 text-center">
              لا توجد بوابات أو مواقع مطابقة.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {filteredSites.map((s) => {
                const delKey = `site-${s.id}`;
                return (
                  <div
                    key={s.id}
                    className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] text-[var(--app-muted)]">
                          {s.providers || 'المقر'} · مسؤول: {s.it_owner || 'عماد'}
                        </span>
                        <h4 className="font-bold text-sm text-[var(--app-heading)]">{s.name}</h4>
                      </div>
                      {s.url && String(s.url).startsWith('http') && (
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] text-[var(--app-accent)]"
                          title="فتح الرابط"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                    {s.url && (
                      <p className="text-[11px] font-mono text-[var(--app-muted)] truncate" dir="ltr">
                        {s.url}
                      </p>
                    )}
                    {s.purpose && <p className="text-[11px] text-[var(--app-muted)]">{s.purpose}</p>}
                    {(canEdit || canDelete) && (
                      <div className="pt-2 border-t border-[var(--app-border)] flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditSite(s)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] font-semibold cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>تعديل</span>
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleConvertToTask(`مراجعة بوابة: ${s.name}`, `${s.url || ''} · ${s.purpose || ''}`)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] font-semibold cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              <span>مهمة</span>
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setMovePicker({ sourceType: 'site', item: s })}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-400/60 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-semibold cursor-pointer"
                            >
                              <FolderOutput className="w-3 h-3" />
                              <span>نقل</span>
                            </button>
                          )}
                          {canDelete &&
                            (confirmDeleteKey === delKey ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteTableRow('sites', s.id);
                                  setSites((prev) => prev.filter((r) => r.id !== s.id));
                                  setConfirmDeleteKey(null);
                                  showToast('تم حذف البوابة.');
                                }}
                                className="px-2 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                              >
                                تأكيد الحذف
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(delKey)}
                                className="p-1.5 rounded-lg text-[var(--app-muted)] hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SLA & BACKUPS */}
      {subTab === 'backup-sla' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* SLA Agreements */}
          <div className="card-2027 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold">اتفاقيات مستوى الخدمة SLA ({filteredSlas.length})</h3>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={openAddSla}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>إضافة SLA</span>
                </button>
              )}
            </div>

            {showSlaForm && canEdit && (
              <form onSubmit={handleSaveSla} className="p-3.5 rounded-xl border border-[var(--app-accent)]/40 bg-[var(--app-surface-2)]/50 space-y-2.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="المزود (مثال: WE Cloud)"
                    value={slaProvider}
                    onChange={(e) => setSlaProvider(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                  <input
                    type="text"
                    required
                    placeholder="الخدمة المغطاة"
                    value={slaService}
                    onChange={(e) => setSlaService(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="نسبة التشغيل %"
                    value={slaUptime}
                    onChange={(e) => setSlaUptime(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                  <input
                    type="number"
                    placeholder="زمن الاستجابة (دقيقة)"
                    value={slaResponseMin}
                    onChange={(e) => setSlaResponseMin(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                  />
                </div>
                <input
                  type="text"
                  placeholder="مرجع العقد والملاحظات"
                  value={slaNotes}
                  onChange={(e) => setSlaNotes(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSlaForm(false)}
                    className="px-3 py-1 rounded-lg border border-[var(--app-border)] cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                  >
                    حفظ
                  </button>
                </div>
              </form>
            )}

            {filteredSlas.length === 0 ? (
              <p className="text-xs text-[var(--app-muted)] py-6 text-center">لا توجد اتفاقيات SLA مسجلة.</p>
            ) : (
              filteredSlas.map((s) => {
                const delKey = `sla-${s.id}`;
                return (
                  <div
                    key={s.id}
                    className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 text-xs space-y-1.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-bold">
                        {s.provider_name} — {s.service_name}
                      </p>
                      {s.uptime_target_pct && (
                        <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300">
                          {s.uptime_target_pct}%
                        </span>
                      )}
                    </div>
                    <p className="text-[var(--app-muted)]">{s.notes || 'اتفاقية نشطة'}</p>
                    {(canEdit || canDelete) && (
                      <div className="pt-1.5 border-t border-[var(--app-border)] flex items-center justify-between gap-2">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditSla(s)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>تعديل</span>
                          </button>
                        )}
                        {canDelete &&
                          (confirmDeleteKey === delKey ? (
                            <button
                              type="button"
                              onClick={async () => {
                                const next = await deleteSlaAgreement(s.id);
                                setSlaAgreements(next);
                                setConfirmDeleteKey(null);
                                showToast('تم حذف اتفاقية SLA.');
                              }}
                              className="px-2 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                            >
                              تأكيد الحذف
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(delKey)}
                              className="p-1 text-[var(--app-muted)] hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Backup Jobs */}
          <div className="card-2027 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold">خطط النسخ الاحتياطي ({filteredBackups.length})</h3>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={openAddBackup}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>إضافة خطة نسخ</span>
                </button>
              )}
            </div>

            {showBackupForm && canEdit && (
              <form onSubmit={handleSaveBackup} className="p-3.5 rounded-xl border border-[var(--app-accent)]/40 bg-[var(--app-surface-2)]/50 space-y-2.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="اسم الخطة (مثال: نسخ قاعدة 4B)"
                    value={bkpName}
                    onChange={(e) => setBkpName(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                  <input
                    type="text"
                    placeholder="النظام المستهدف"
                    value={bkpTarget}
                    onChange={(e) => setBkpTarget(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                  <input
                    type="text"
                    placeholder="الجدولة (مثال: يومياً 3 ص)"
                    value={bkpCron}
                    onChange={(e) => setBkpCron(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                  <select
                    value={bkpStatus}
                    onChange={(e) => setBkpStatus(e.target.value as 'success' | 'failed' | 'never_run')}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  >
                    <option value="success">يعمل بنجاح (success)</option>
                    <option value="never_run">لم يُنفذ بعد (never_run)</option>
                    <option value="failed">تعثر (failed)</option>
                  </select>
                </div>
                <input
                  type="text"
                  placeholder="مسار التخزين والملاحظات"
                  value={bkpLocation}
                  onChange={(e) => setBkpLocation(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowBackupForm(false)}
                    className="px-3 py-1 rounded-lg border border-[var(--app-border)] cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                  >
                    حفظ
                  </button>
                </div>
              </form>
            )}

            {filteredBackups.length === 0 ? (
              <p className="text-xs text-[var(--app-muted)] py-6 text-center">لا توجد مهام نسخ احتياطي مسجلة.</p>
            ) : (
              filteredBackups.map((b) => {
                const delKey = `bkp-${b.id}`;
                return (
                  <div
                    key={b.id}
                    className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 text-xs space-y-1.5"
                  >
                    <p className="font-bold">
                      {b.job_name} ({b.target_system})
                    </p>
                    <p className="text-[var(--app-muted)]">
                      {b.schedule_cron} · {b.storage_location || '—'} ·{' '}
                      <span className="font-mono">{b.last_status}</span>
                    </p>
                    {(canEdit || canDelete) && (
                      <div className="pt-1.5 border-t border-[var(--app-border)] flex items-center justify-between gap-2">
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditBackup(b)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>تعديل</span>
                          </button>
                        )}
                        {canDelete &&
                          (confirmDeleteKey === delKey ? (
                            <button
                              type="button"
                              onClick={async () => {
                                const next = await deleteBackupJob(b.id);
                                setBackupJobs(next);
                                setConfirmDeleteKey(null);
                                showToast('تم حذف خطة النسخ الاحتياطي.');
                              }}
                              className="px-2 py-1 rounded-lg bg-red-600 text-white font-bold cursor-pointer"
                            >
                              تأكيد الحذف
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(delKey)}
                              className="p-1 text-[var(--app-muted)] hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
