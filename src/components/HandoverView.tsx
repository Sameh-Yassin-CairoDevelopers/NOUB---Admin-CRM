import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  FolderOutput,
  GitBranch,
  Globe,
  Mail,
  Pencil,
  PhoneCall,
  PlusCircle,
  Save,
  Send,
  Server,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  deleteInfraHandoverStep,
  fetchApprovedCompanyRecords,
  insertTableRow,
  listTableRows,
  loadInfraHandoverTimeline,
  moveApprovedCompanyRecordsToFutureApi,
  saveApprovedCompanyRecord,
  saveFutureProjectItem,
  saveInfraHandoverStep,
  saveTaskAssignmentsBatch,
  subscribeLocalDataChanged,
  updateTableRow,
} from '../lib/dataService';
import {
  HANDOVER_CHECKLIST,
  PBX_EXTENSIONS,
  PORTAL_ACCOUNTS,
  RACK_ASSETS,
  WE_CLOUD_SERVERS,
  ZOHO_EMAILS,
} from '../data/handoverData';
import type {
  AnyRecord,
  AppUserAccount,
  CompanyApprovedRecord,
  InfraHandoverStep,
} from '../types/crm';
import {
  InfraHandoverTimeline,
  type InfraMoveDestination,
} from './InfraHandoverTimeline';

type HandoverTab = 'timeline' | 'pbx' | 'portals' | 'rack' | 'approved';

export interface HandoverViewProps {
  canEdit?: boolean;
  canDelete?: boolean;
  currentUser?: AppUserAccount | null;
}

const CHECKLIST_STORAGE_KEY = 'noub_handover_checklist_v1';

export const HandoverView: React.FC<HandoverViewProps> = ({
  canEdit = true,
  canDelete = false,
  currentUser = null,
}) => {
  const [tab, setTab] = useState<HandoverTab>('timeline');
  const [timelineSteps, setTimelineSteps] = useState<InfraHandoverStep[]>([]);
  const [telecomLines, setTelecomLines] = useState<AnyRecord[]>([]);
  const [hardwareAssetsCount, setHardwareAssetsCount] = useState<number>(0);
  const [approvedInfra, setApprovedInfra] = useState<CompanyApprovedRecord[]>([]);
  const [banner, setBanner] = useState<string | null>(null);

  // Quick inline Vodafone / Telecom line editor inside PBX tab
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [lineDraftNumber, setLineDraftNumber] = useState('');
  const [lineDraftName, setLineDraftName] = useState('');
  const [lineDraftNotes, setLineDraftNotes] = useState('');
  const [savingLine, setSavingLine] = useState(false);

  // Local persistent field checklist
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const showBanner = (msg: string) => {
    setBanner(msg);
    setTimeout(() => setBanner(null), 3500);
  };

  useEffect(() => {
    let mounted = true;
    const loadAll = async () => {
      try {
        const [stepsRows, lineRows, hwRows, approvedRows] = await Promise.all([
          loadInfraHandoverTimeline(),
          listTableRows('telecom_lines'),
          listTableRows('hardware_assets'),
          fetchApprovedCompanyRecords(),
        ]);
        if (!mounted) return;
        setTimelineSteps(
          [...stepsRows].sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
        );
        setTelecomLines(lineRows);
        setHardwareAssetsCount(hwRows.length);
        setApprovedInfra(
          approvedRows.filter((r) =>
            ['infrastructure', 'identity', 'governance'].includes(r.section)
          )
        );
      } catch {
        // ignore transient error
      }
    };
    loadAll();
    const unsub = subscribeLocalDataChanged((tbl) => {
      if (
        tbl === '*' ||
        tbl === 'infra_handover_timeline' ||
        tbl === 'telecom_lines' ||
        tbl === 'hardware_assets' ||
        tbl === 'company_approved_records'
      ) {
        loadAll();
      }
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  const toggleChecklist = (id: string) => {
    const next = { ...checkedMap, [id]: !checkedMap[id] };
    setCheckedMap(next);
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage quota errors
    }
  };

  // --- Timeline CRUD & Actions ---
  const handleAddStep = async (draft: Omit<InfraHandoverStep, 'id' | 'orderNum'>) => {
    const maxOrder = timelineSteps.reduce((m, s) => Math.max(m, s.orderNum || 0), 0);
    const created: InfraHandoverStep = {
      ...draft,
      id: `infra-step-${Date.now().toString(36)}`,
      orderNum: maxOrder + 1,
      updated_at: new Date().toISOString(),
    };
    const next = await saveInfraHandoverStep(created);
    setTimelineSteps([...next].sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0)));
    showBanner('تمت إضافة المرحلة الجديدة إلى تايم لاين البنية التحتية.');
  };

  const handleUpdateStep = async (step: InfraHandoverStep) => {
    const next = await saveInfraHandoverStep({
      ...step,
      updated_at: new Date().toISOString(),
    });
    setTimelineSteps([...next].sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0)));
    showBanner('تم تحديث بيانات المرحلة.');
  };

  const handleDeleteStep = async (stepId: string) => {
    const afterDelete = await deleteInfraHandoverStep(stepId);
    const ordered = [...afterDelete]
      .sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
      .map((s, idx) => ({ ...s, orderNum: idx + 1 }));
    for (const item of ordered) {
      await saveInfraHandoverStep(item);
    }
    setTimelineSteps(ordered);
    showBanner('تم حذف البند وإعادة ترقيم التايم لاين.');
  };

  const commitOrderedList = async (ordered: InfraHandoverStep[]) => {
    const renumbered = ordered.map((s, i) => ({ ...s, orderNum: i + 1 }));
    setTimelineSteps(renumbered);
    for (const item of renumbered) {
      await saveInfraHandoverStep(item);
    }
  };

  const handleReorderDirection = async (stepId: string, direction: 'up' | 'down') => {
    const ordered = [...timelineSteps].sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0));
    const idx = ordered.findIndex((s) => s.id === stepId);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= ordered.length) return;
    const [item] = ordered.splice(idx, 1);
    ordered.splice(swapIdx, 0, item);
    await commitOrderedList(ordered);
  };

  const handleJumpNumber = async (stepId: string, targetNum: number) => {
    const ordered = [...timelineSteps].sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0));
    const idx = ordered.findIndex((s) => s.id === stepId);
    if (idx < 0) return;
    const clampedIdx = Math.max(0, Math.min(ordered.length - 1, targetNum - 1));
    const [item] = ordered.splice(idx, 1);
    ordered.splice(clampedIdx, 0, item);
    await commitOrderedList(ordered);
  };

  const handleConvertStepToTask = async (step: InfraHandoverStep) => {
    const now = new Date().toISOString();
    await saveTaskAssignmentsBatch([
      {
        id: `tsk-handover-${Date.now().toString(36)}`,
        taskTitle: step.title,
        category: 'البنية التحتية والمقر',
        assigneeUserId: 'usr_it_infra',
        assigneeName: step.owner || 'عماد',
        assignedBy: currentUser?.displayLabel || 'إدارة النظام',
        priority: 'عالية',
        status: step.status === 'مكتمل' ? 'مكتمل' : step.status === 'لم يبدأ' ? 'لم يبدأ' : 'جاري',
        progressPct: step.progressPct,
        dueDate: step.targetDate || null,
        notificationNote: `${step.phaseTag} — ${step.details}`,
        createdAt: now,
        updatedAt: now,
      },
    ]);
    showBanner(`تم إنشاء مهمة جديدة من الخطوة #${step.orderNum}: "${step.title}".`);
  };

  const handleMoveStep = async (step: InfraHandoverStep, destination: InfraMoveDestination) => {
    if (destination.type === 'future') {
      await saveFutureProjectItem({
        id: `fp-infra-${step.id}`,
        projectGroup: destination.projectGroup,
        sourceSection: 'infra_handover',
        sourceId: step.id,
        title: step.title,
        details: [step.phaseTag, step.details, step.relatedAsset].filter(Boolean).join(' · '),
        owner: step.owner || 'عماد',
        status: step.status,
        isolatedAt: new Date().toISOString(),
        originalPayload: step,
      });
      await handleDeleteStep(step.id);
      showBanner('تم نقل البند من تايم لاين المقر إلى المشاريع المستقبلية.');
      return;
    }

    if (destination.type === 'deliverable_4b') {
      await insertTableRow('deliverables', {
        id: `dlv-from-infra-${Date.now().toString(36)}`,
        app_id: 'app-4b-unified',
        stage: destination.stage,
        item: step.title,
        owner: step.owner || 'عماد',
        status: step.status === 'مكتمل' ? 'تم الاستلام' : step.status === 'لم يبدأ' ? 'لم يبدأ' : 'جاري',
        progress_pct: step.progressPct,
        acceptance: step.status === 'مكتمل' ? 'اجتاز' : 'لم يُختبر',
        end_date: step.targetDate || null,
        notes: step.details,
      });
      await handleDeleteStep(step.id);
      showBanner('تم نقل البند إلى مراحل استلام تطبيق 4B.');
      return;
    }

    await saveApprovedCompanyRecord({
      section: 'infrastructure',
      title: step.title,
      valueSummary: [step.phaseTag, step.details, step.relatedAsset].filter(Boolean).join(' — '),
    });
    showBanner('تم اعتماد البند وإضافته إلى سجلات البنية التحتية في بيانات الشركة.');
  };

  const handleSaveInlineLine = async (lineId: string) => {
    if (!canEdit) return;
    setSavingLine(true);
    try {
      const updated = await updateTableRow('telecom_lines', lineId, {
        name: lineDraftName.trim(),
        number: lineDraftNumber.trim(),
        notes: lineDraftNotes.trim(),
      });
      setTelecomLines((prev) => prev.map((r) => (r.id === lineId ? { ...r, ...updated } : r)));
      setEditingLineId(null);
      showBanner('تم تحديث بيانات الخط بنجاح.');
    } finally {
      setSavingLine(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="ui-tab-bar flex-wrap">
        {[
          { id: 'timeline', label: `التايم لاين البياني للمقر (${timelineSteps.length})`, icon: GitBranch },
          { id: 'pbx', label: `السنترال والخطوط (${telecomLines.length})`, icon: PhoneCall },
          { id: 'portals', label: `البوابات وإيميلات Zoho (${PORTAL_ACCOUNTS.length})`, icon: Globe },
          { id: 'rack', label: `أصول الراك والفحص (${RACK_ASSETS.length})`, icon: Server },
          { id: 'approved', label: `السجلات المعتمدة (${approvedInfra.length})`, icon: ShieldCheck },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as HandoverTab)}
              className={`ui-tab-btn ${tab === item.id ? 'ui-tab-btn-active' : ''}`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {banner && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {/* TAB 1: INFRASTRUCTURE CHRONOLOGICAL TIMELINE */}
      {tab === 'timeline' && (
        <InfraHandoverTimeline
          steps={timelineSteps}
          canEdit={canEdit}
          canDelete={canDelete}
          onAddStep={handleAddStep}
          onUpdateStep={handleUpdateStep}
          onDeleteStep={handleDeleteStep}
          onReorderDirection={handleReorderDirection}
          onJumpNumber={handleJumpNumber}
          onConvertToTask={handleConvertStepToTask}
          onMoveStep={handleMoveStep}
        />
      )}

      {/* TAB 2: PBX & TELECOM LINES (INCLUDING 3 VODAFONE LINES 01040000000) */}
      {tab === 'pbx' && (
        <div className="space-y-4">
          <div className="card-2027 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[var(--app-heading)]">
                  خطوط الاتصالات والشرائح المسجلة بالمقر ({telecomLines.length})
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  تشمل خطوط WE الأرضية وراوتر فودافون 5G وثلاثة خطوط فودافون محمولة (شراء أكتوبر — رقم مبدئي 01040000000 قابل للتعديل).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {telecomLines.map((ln) => {
                const isPlaceholder = String(ln.number || '').trim() === '01040000000';
                const isEd = editingLineId === ln.id;
                return (
                  <div
                    key={ln.id}
                    className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-2"
                  >
                    {isEd ? (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={lineDraftName}
                          onChange={(e) => setLineDraftName(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
                        />
                        <input
                          type="text"
                          dir="ltr"
                          value={lineDraftNumber}
                          onChange={(e) => setLineDraftNumber(e.target.value)}
                          placeholder="010..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono"
                        />
                        <input
                          type="text"
                          value={lineDraftNotes}
                          onChange={(e) => setLineDraftNotes(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingLineId(null)}
                            className="px-2.5 py-1 rounded-lg border border-[var(--app-border)] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={savingLine}
                            onClick={() => handleSaveInlineLine(ln.id)}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>حفظ الرقم</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-[11px] text-[var(--app-muted)]">
                              {ln.kind || 'خط'} · {ln.provider}
                            </span>
                            <h4 className="font-bold text-[var(--app-heading)]">{ln.name}</h4>
                          </div>
                          <span
                            dir="ltr"
                            className="font-mono tabular-nums font-bold px-2 py-0.5 rounded bg-[var(--app-surface)] border border-[var(--app-border)] text-[var(--app-accent)] shrink-0"
                          >
                            {ln.number}
                          </span>
                        </div>
                        {ln.notes && <p className="text-[11px] text-[var(--app-muted)]">{ln.notes}</p>}
                        {canEdit && (
                          <div className="pt-1.5 border-t border-[var(--app-border)] flex items-center justify-between">
                            <span className="text-[11px] text-[var(--app-muted)]">
                              {isPlaceholder ? 'بانتظار استكمال الرقم النهائي' : ln.plan || ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingLineId(ln.id);
                                setLineDraftName(String(ln.name || ''));
                                setLineDraftNumber(String(ln.number || ''));
                                setLineDraftNotes(String(ln.notes || ''));
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-semibold cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>{isPlaceholder ? 'تحديث الرقم' : 'تعديل'}</span>
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card-2027 p-5 space-y-3">
            <h3 className="text-sm font-bold text-[var(--app-heading)]">
              ترقيم التحويلات الداخلية على سنترال Grandstream UCM6304A (604A)
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {PBX_EXTENSIONS.map((p) => (
                <div
                  key={p.ext}
                  className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 flex items-start justify-between gap-3"
                >
                  <div>
                    <p className="font-bold text-[var(--app-heading)]">{p.department}</p>
                    <p className="text-[var(--app-muted)] mt-0.5">{p.location}</p>
                    <p className="text-[11px] text-[var(--app-muted)] mt-1">{p.notes}</p>
                  </div>
                  <span className="font-mono tabular-nums font-black text-sm px-2.5 py-1 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] text-[var(--app-accent)] shrink-0">
                    {p.ext}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CLOUD PORTALS & ZOHO EMAILS */}
      {tab === 'portals' && (
        <div className="space-y-4">
          <div className="card-2027 p-5 space-y-4">
            <h3 className="text-sm font-bold text-[var(--app-heading)]">
              البوابات السحابية والحسابات التقنية ({PORTAL_ACCOUNTS.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {PORTAL_ACCOUNTS.map((acc) => (
                <div
                  key={acc.id}
                  className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-bold text-[var(--app-heading)]">{acc.service}</h4>
                    {acc.url.startsWith('http') && (
                      <a
                        href={acc.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[var(--app-accent)] hover:underline shrink-0"
                        title="فتح البوابة"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                  <p className="text-[11px] font-mono text-[var(--app-muted)]" dir="ltr">
                    {acc.url}
                  </p>
                  <p className="text-[11px]">
                    <strong className="text-[var(--app-text)]">الحساب:</strong> {acc.username}
                  </p>
                  <p className="text-[11px] text-[var(--app-muted)]">{acc.handoverDetails}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="card-2027 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold">إيميلات Zoho الرسمية ({ZOHO_EMAILS.length})</h3>
              </div>
              <div className="space-y-2 text-xs">
                {ZOHO_EMAILS.map((em) => (
                  <div
                    key={em.id}
                    className="p-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-0.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-[var(--app-heading)]" dir="ltr">
                        {em.email}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--app-muted)]">{em.quota}</span>
                    </div>
                    <p className="text-[11px] text-[var(--app-text)]">{em.role}</p>
                    <p className="text-[11px] text-[var(--app-muted)]">{em.status}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-2027 p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-[var(--app-accent)]" />
                <h3 className="text-sm font-bold">خوادم السحابة WE Cloud ({WE_CLOUD_SERVERS.length})</h3>
              </div>
              <div className="space-y-2 text-xs">
                {WE_CLOUD_SERVERS.map((srv) => (
                  <div
                    key={srv.name}
                    className="p-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-0.5"
                  >
                    <p className="font-bold text-[var(--app-heading)]">{srv.name}</p>
                    <p className="text-[11px] font-mono text-[var(--app-accent)]" dir="ltr">
                      {srv.specs}
                    </p>
                    <p className="text-[11px] text-[var(--app-muted)]">{srv.role}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: RACK ASSETS & CHECKLIST */}
      {tab === 'rack' && (
        <div className="space-y-4">
          <div className="card-2027 p-5 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                أصول غرفة السيرفرات والراك Perla 27U ({RACK_ASSETS.length} · إجمالي أصول الجرد: {hardwareAssetsCount})
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {RACK_ASSETS.map((asset) => (
                <div
                  key={asset.device}
                  className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-bold text-[var(--app-heading)]">{asset.device}</h4>
                    <span className="font-mono text-[11px] text-[var(--app-accent)] shrink-0" dir="ltr">
                      {asset.ip}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--app-muted)]">{asset.location}</p>
                  <p className="text-[11px] text-[var(--app-text)]">{asset.credentialsScope}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card-2027 p-5 space-y-3">
            <h3 className="text-sm font-bold text-[var(--app-heading)]">
              قائمة التحقق الميداني للتسليم ({Object.values(checkedMap).filter(Boolean).length}/{HANDOVER_CHECKLIST.length})
            </h3>
            <div className="space-y-2 text-xs">
              {HANDOVER_CHECKLIST.map((chk) => {
                const done = Boolean(checkedMap[chk.id]);
                return (
                  <label
                    key={chk.id}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                      done
                        ? 'border-emerald-500/40 bg-emerald-500/5'
                        : 'border-[var(--app-border)] bg-[var(--app-surface-2)]/40'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={done}
                      onChange={() => toggleChecklist(chk.id)}
                      className="mt-0.5"
                    />
                    <div>
                      <p className={`font-bold ${done ? 'line-through text-[var(--app-muted)]' : 'text-[var(--app-heading)]'}`}>
                        {chk.title}
                      </p>
                      <p className="text-[11px] text-[var(--app-muted)] mt-0.5">{chk.detail}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: APPROVED COMPANY INFRASTRUCTURE RECORDS */}
      {tab === 'approved' && (
        <div className="card-2027 p-5 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-bold text-[var(--app-heading)]">
                سجلات البنية التحتية المعتمدة للشركة ({approvedInfra.length})
              </h3>
              <p className="text-xs text-[var(--app-muted)] mt-0.5">
                يمكنك دفع أي سجل إلى التايم لاين البياني للمقر أو تحويله لمهمة أو نقله إلى المشاريع المستقبلية.
              </p>
            </div>
          </div>

          {approvedInfra.length === 0 ? (
            <div className="p-8 text-center rounded-xl border border-dashed border-[var(--app-border)] space-y-1.5">
              <p className="text-sm font-bold text-[var(--app-text)]">
                لا توجد عناصر بنية تحتية معتمدة للشركة بعد
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--app-border)]">
              {approvedInfra.map((rec) => (
                <div
                  key={rec.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[var(--app-text)]">{rec.title}</p>
                    <p className="text-[var(--app-muted)] mt-0.5">{rec.valueSummary}</p>
                  </div>
                  {canEdit && (
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await handleAddStep({
                            phaseTag: 'مضاف من سجلات الشركة',
                            title: rec.title,
                            details: rec.valueSummary,
                            category: 'تأسيس_وغرفة',
                            owner: 'عماد',
                            status: 'جاري',
                            progressPct: 50,
                            relatedAsset: `سجل #${rec.recordNumber || ''}`,
                          });
                          setTab('timeline');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] font-semibold cursor-pointer"
                      >
                        <PlusCircle className="w-3 h-3" />
                        <span>أضف للتايم لاين</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const now = new Date().toISOString();
                          await saveTaskAssignmentsBatch([
                            {
                              id: `tsk-ap-${Date.now().toString(36)}`,
                              taskTitle: rec.title,
                              category: 'البنية التحتية والشبكات',
                              assigneeUserId: 'usr_it_infra',
                              assigneeName: 'عماد',
                              assignedBy: currentUser?.displayLabel || 'إدارة النظام',
                              priority: 'عالية',
                              status: 'لم يبدأ',
                              notificationNote: rec.valueSummary,
                              createdAt: now,
                              updatedAt: now,
                            },
                          ]);
                          showBanner(`تم إنشاء مهمة من "${rec.title}".`);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[var(--app-surface-2)] font-semibold cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>مهمة</span>
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await moveApprovedCompanyRecordsToFutureApi(
                              [rec.id],
                              'future_ideas'
                            );
                            setApprovedInfra(
                              res.records.filter((r) =>
                                ['infrastructure', 'identity', 'governance'].includes(r.section)
                              )
                            );
                            showBanner('تم نقل البند إلى المشاريع المستقبلية.');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-amber-400/60 bg-amber-500/10 text-amber-800 dark:text-amber-300 font-semibold cursor-pointer"
                        >
                          <FolderOutput className="w-3 h-3" />
                          <span>نقل للمستقبلية</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
