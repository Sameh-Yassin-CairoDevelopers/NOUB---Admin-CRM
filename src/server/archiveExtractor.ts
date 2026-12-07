import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import type {
  ArchiveQuestionItem,
  ArchiveSourceType,
  HistoricalArchiveItem,
} from '../types/crm';
import { isItemDismissedByUserAnswers } from './userAnswersIngestion';
import { MASTER_REGISTRY } from '../data/masterRegistry';
import { JOINT_TASKS_DATA } from '../data/jointTasks';
import { QUESTIONS_100_SEED } from '../data/questions100';
import {
  BACKUP_JOBS_SEED,
  DECISIONS_36_SEED,
  INVOICES_SEED,
  LEDGER_ENTRIES_SEED,
  PAYMENT_SCHEDULE_SEED,
  SLA_AGREEMENTS_SEED,
  SUPPLIERS_SEED,
} from '../data/qbitOperationalSeeds';
import { EXTRACTED_DOCUMENT_BATCH } from '../data/documentExtractionBatch';
import {
  EXTERNAL_SERVICES_17,
  MARKETING_PENDING_TOPICS_SEED,
  MESHAWIR_CCTV_CAMERAS,
  MESHAWIR_ENTERPRISE,
  MESHAWIR_FACILITY_ZONES,
  MESHAWIR_HARDWARE,
  MESHAWIR_INQUIRIES,
  MESHAWIR_LEASED_LINES,
  MESHAWIR_LEGAL_DOSSIERS,
  MESHAWIR_MILESTONES,
  MESHAWIR_PROJECTS,
  MESHAWIR_PROVIDERS,
  MESHAWIR_QUOTATIONS,
  MESHAWIR_RACK_DEVICES,
  MESHAWIR_TASKS,
  MESHAWIR_TEAM_PROFILES,
  MESHAWIR_VOIP_EXTENSIONS,
  VERIFICATION_MATRIX_30,
} from '../data/meshawirMasterData';
import { HANDOVER_PHASES, PORTAL_ACCOUNTS } from '../data/handoverData';
import { MAADI_FLOORPLAN_ROOMS } from '../data/maadiFloorPlanData';

function normalizeKey(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .slice(0, 90);
}

function classifyKind(
  title: string,
  status: string,
  category: string,
  fallback: HistoricalArchiveItem['itemKind'] = 'fact'
): HistoricalArchiveItem['itemKind'] {
  const joined = `${title} ${status} ${category}`.toLowerCase();
  if (/ملغ[ىي]|cancelled|canceled|مستبعد|مرفوض|خطأ/.test(joined)) return 'cancelled';
  if (/تعارض|متعارض|conflict|تضارب|غير مؤكد|يحتاج تحقق/.test(joined)) return 'conflict';
  if (/مقترح|فكرة|idea|proposal|مؤجل|deferred|بانتظار/.test(joined)) return 'idea';
  if (/فاتورة|سداد|invoice|payment|ضريبية|ميزانية/.test(joined)) return 'invoice';
  if (/مهمة|تنفيذ|task|تسليم|deliverable|إسناد/.test(joined)) return 'task';
  return fallback;
}

function resolveConflictGroup(title: string, desc: string, category: string): string | null {
  const txt = `${title} ${desc} ${category}`.toLowerCase();
  if (/ديجيتال دريمز|digital dreams|59,?625|59,?600|so-4-4310/.test(txt)) {
    return 'CONFLICT_DIGITAL_DREAMS_INVOICE';
  }
  if (/715w|435w|-48p-s|-48p-l|qts #1172/.test(txt)) {
    return 'CONFLICT_CISCO_PSU_WATTS';
  }
  if (/q-004|q26-002|حسم تعارض.*otp|broadnet.*whatsapp|whatsapp.*broadnet/.test(txt)) {
    return 'CONFLICT_OTP_GATEWAY_CHOICE';
  }
  if (/q-001|q26-001|التسمية التجارية.*4b|تعارض.*تسمية/.test(txt)) {
    return 'CONFLICT_4B_NAMING_HISTORY';
  }
  if (/we data.*924|we fiber.*151|924,?421|151,?004|ba6020802|e6248558/.test(txt)) {
    return 'CONFLICT_WE_BILLING_VS_CONTRACT';
  }
  if (/(إيجار|ايجار|rent).*(50,?000|550,?000|شهري|2026)/.test(txt)) {
    return 'CONFLICT_HQ_RENT_LEDGER';
  }
  return null;
}

export function extractAllHistoricalArchive(companyId = 'default-company'): {
  items: HistoricalArchiveItem[];
  questions: ArchiveQuestionItem[];
  stats: Record<string, number>;
} {
  const nowIso = new Date().toISOString();
  const items: HistoricalArchiveItem[] = [];
  let seq = 1;

  const pushItem = (params: {
    id?: string;
    sourceType: ArchiveSourceType;
    sourceName: string;
    sourceReference: string;
    historicalDate?: string;
    previousStatus?: string;
    previousOwner?: string;
    category: string;
    itemKind?: HistoricalArchiveItem['itemKind'];
    title: string;
    description?: string;
    rawPayload: Record<string, any>;
    conflictGroupId?: string | null;
    availabilityStatus?: HistoricalArchiveItem['availabilityStatus'];
    skipAtomicSplit?: boolean;
  }) => {
    const title = String(params.title || 'بند تاريخي بدون عنوان').trim().slice(0, 320);
    const description = String(params.description || '').trim();
    const prevStatus = String(params.previousStatus || '').trim();
    const prevOwner = String(params.previousOwner || '').trim();
    const kind =
      params.itemKind || classifyKind(title, prevStatus, params.category, 'fact');
    if (
      isItemDismissedByUserAnswers({
        id: params.id,
        sourceReference: params.sourceReference,
        title,
        prevStatus,
        itemKind: kind,
      })
    ) {
      return;
    }
    const conflictGroupId =
      params.conflictGroupId ?? resolveConflictGroup(title, description, params.category);

    const id = params.id || `arc-c-${String(seq++).padStart(5, '0')}`;
    items.push({
      id,
      companyId,
      reviewCode: 'C',
      sourceType: params.sourceType,
      sourceName: params.sourceName,
      sourceReference: params.sourceReference,
      historicalDate: params.historicalDate || '',
      previousStatus: prevStatus || 'غير محدد',
      previousOwner: prevOwner || 'غير مسند',
      category: params.category || 'بيانات عامة',
      itemKind: kind,
      title,
      description,
      rawPayload: params.rawPayload,
      conflictGroupId,
      duplicateGroupId: null,
      mergedIntoId: null,
      mergedSources: [],
      availabilityStatus: params.availabilityStatus || 'available',
      reviewState: 'pending_review',
      linkedTaskIds: [],
      linkedCompanyRecordId: null,
      decisionNote: '',
      decidedBy: '',
      decidedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  };

  // 1. Live Supabase Snapshot (captured before re-establishment)
  const backupPath = path.resolve(
    process.cwd(),
    'database/backups/pre_reestablishment_backup_2026_12_04.json'
  );
  if (fs.existsSync(backupPath)) {
    try {
      const backup = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
      const liveTables = backup.liveTables || {};
      for (const [tableName, rows] of Object.entries(liveTables)) {
        if (!Array.isArray(rows)) continue;
        rows.forEach((row: Record<string, any>, idx: number) => {
          if (tableName === 'audit_logs') {
            const summaryTitle = `سجل تدقيق [${row.action || 'CHANGE'}] على ${row.table_name || 'جدول'} (${row.record_id || idx + 1})`;
            pushItem({
              sourceType: 'audit_diff',
              sourceName: 'Supabase Live · audit_logs',
              sourceReference: `supabase:audit_logs:${row.id || idx + 1}`,
              historicalDate: String(row.created_at || row.changed_at || '').slice(0, 10),
              previousStatus: String(row.action || 'AUDIT'),
              previousOwner: String(row.actor_name || row.changed_by || 'النظام'),
              category: `سجل التغييرات (${row.table_name || 'عام'})`,
              itemKind: 'audit_change',
              title: summaryTitle,
              description: JSON.stringify(row.new_state || row.new_values || row.previous_state || {}),
              rawPayload: row,
              skipAtomicSplit: true,
            });
          } else {
            pushItem({
              sourceType: 'supabase_live',
              sourceName: `Supabase Live · ${tableName}`,
              sourceReference: `supabase:${tableName}:${row.id || idx + 1}`,
              historicalDate: String(
                row.issue_date || row.entry_date || row.created_at || row.updated_at || ''
              ).slice(0, 10),
              previousStatus: String(row.status || 'مخزن في Supabase'),
              previousOwner: String(
                row.uploaded_by || row.counsel_name || row.assignee_name || row.recorded_by || 'غير مسند'
              ),
              category: `قاعدة البيانات الحية (${tableName})`,
              itemKind:
                tableName === 'ledger_entries'
                  ? 'invoice'
                  : tableName === 'operations_cases'
                    ? 'task'
                    : 'fact',
              title: String(row.title || row.description || row.account_name || row.doc_code || `${tableName} #${idx + 1}`),
              description: String(row.summary || row.description || row.body_text || row.notes || ''),
              rawPayload: row,
            });
          }
        });
      }
    } catch {
      pushItem({
        sourceType: 'source_unavailable',
        sourceName: 'Supabase Backup JSON',
        sourceReference: 'database/backups/pre_reestablishment_backup_2026_12_04.json',
        category: 'حالة المصادر',
        itemKind: 'unavailable_source',
        title: 'تعذر قراءة ملف النسخة الاحتياطية لـ Supabase',
        availabilityStatus: 'source_unavailable',
        rawPayload: { backupPath },
      });
    }
  }

  // 2. Excel Workbook (all 22 sheets in public/exports/NOUB_CRM_Meshawir_Latest.xlsx)
  const excelPath = path.resolve(process.cwd(), 'public/exports/NOUB_CRM_Meshawir_Latest.xlsx');
  if (fs.existsSync(excelPath)) {
    const fileBuf = fs.readFileSync(excelPath);
    const wb = XLSX.read(fileBuf, { type: 'buffer' });
    for (const sheetName of wb.SheetNames) {
      const sheetRows = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[sheetName], {
        defval: '',
      });
      sheetRows.forEach((row, idx) => {
        const vals = Object.entries(row)
          .filter(([, v]) => String(v ?? '').trim() !== '')
          .map(([k, v]) => `${k}: ${String(v).trim()}`);
        if (vals.length === 0) return;
        const firstVal =
          row['العنوان'] ||
          row['البند'] ||
          row['الاسم'] ||
          row['المهمة'] ||
          row['المشروع'] ||
          row['السؤال'] ||
          row['الوصف'] ||
          row['الجهة'] ||
          Object.values(row).find((v) => String(v ?? '').trim().length > 2) ||
          `${sheetName} صف ${idx + 2}`;
        const statusVal = String(row['الحالة'] || row['حالة التحقق'] || row['حالة الاعتماد'] || '');
        const ownerVal = String(row['المسؤول'] || row['المالك'] || row['الجهة المسؤولة'] || '');
        const dateVal = String(row['التاريخ'] || row['تاريخ الاستحقاق'] || '');
        pushItem({
          sourceType: 'excel_sheet',
          sourceName: `Excel · ${sheetName}`,
          sourceReference: `NOUB_CRM_Meshawir_Latest.xlsx#${sheetName}:R${idx + 2}`,
          historicalDate: dateVal.slice(0, 32),
          previousStatus: statusVal,
          previousOwner: ownerVal,
          category: `إكسل (${sheetName})`,
          title: String(firstVal),
          description: vals.slice(0, 8).join(' | '),
          rawPayload: row,
          skipAtomicSplit: sheetRows.length > 150,
        });
      });
    }
  }

  // 3. Master Registry (450 rows)
  MASTER_REGISTRY.forEach((row) => {
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'السجل العام (masterRegistry.ts)',
      sourceReference: `master_registry#${row.id}`,
      previousStatus: row.status,
      previousOwner: row.owners,
      category: `السجل العام · ${row.category}`,
      itemKind: classifyKind(row.title, row.status, `${row.category} ${row.kind}`, 'fact'),
      title: row.title,
      description: `النوع: ${row.kind} | التصنيف: ${row.category} | الحالة: ${row.status}`,
      rawPayload: row,
    });
  });

  // 4. Joint Tasks (105 rows)
  JOINT_TASKS_DATA.forEach((t, idx) => {
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'المهام المشتركة (jointTasks.ts)',
      sourceReference: `joint_tasks#${t.id || idx + 1}`,
      previousStatus: t.status || 'غير محدد',
      previousOwner: t.owner || 'مشترك',
      category: `المهام المشتركة · ${t.section || 'تشغيل'}`,
      itemKind: 'task',
      title: t.title || `مهمة مشتركة #${idx + 1}`,
      description: `القسم: ${t.section} — المسؤول: ${t.owner}`,
      rawPayload: t,
    });
  });

  // 5. Open Questions Seed (86) & Archived/Cancelled Questions (14)
  QUESTIONS_100_SEED.forEach((q) => {
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'بنك الأسئلة التاريخي (questions100.ts)',
      sourceReference: `questions_100#${q.id}`,
      previousStatus: q.answered ? 'مجاب' : 'معلق',
      previousOwner: q.assignedTo || 'الإدارة العليا',
      category: `أسئلة تاريخية · ${q.category}`,
      itemKind: /تعارض|ملغى/.test(q.question) ? 'conflict' : 'idea',
      title: q.question,
      description: `الخيارات: ${q.options.join(' | ')} | المقترح: ${q.suggestedOption}`,
      rawPayload: q,
      skipAtomicSplit: true,
    });
  });

  // ARCHIVED_QUESTIONS excluded permanently per user purge policy (zero cancelled/dismissed items in archive)

  // 6. 36 Decisions Seed (including cancelled & deferred decisions!)
  DECISIONS_36_SEED.forEach((d) => {
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'سجل القرارات الـ36 (qbitOperationalSeeds.ts)',
      sourceReference: `decisions_36#${d.id}`,
      historicalDate: d.decided_at?.slice(0, 10) || '',
      previousStatus: d.resolution_status || (d.needs_review ? 'يحتاج مراجعة' : 'محسوم'),
      previousOwner: d.assigned_to || d.decided_by || 'الإدارة',
      category: `قرارات سابقة · ${d.category}`,
      itemKind: d.resolution_status === 'cancelled' ? 'cancelled' : 'fact',
      title: `${d.question_text} => ${d.selected_option}`,
      description: d.review_note || d.custom_answer || '',
      rawPayload: d,
    });
  });

  // 7. Financial & Operational Seeds + Document Extraction Batch + PDF Invoice
  SUPPLIERS_SEED.forEach((s) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'الموردون (qbitOperationalSeeds.ts)',
      sourceReference: `suppliers#${s.id}`,
      previousStatus: 'مورد مسجل سابقاً',
      previousOwner: s.contact_name || '',
      category: `الموردون · ${s.category}`,
      title: s.name,
      description: s.notes || '',
      rawPayload: s,
    })
  );

  INVOICES_SEED.forEach((inv) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'الفواتير (qbitOperationalSeeds.ts)',
      sourceReference: `invoices#${inv.id}`,
      historicalDate: inv.issue_date || '',
      previousStatus: inv.delivery_status,
      previousOwner: 'المالية',
      category: 'المالية والفواتير',
      itemKind: 'invoice',
      title: `${inv.title} (${inv.invoice_no}) — ${inv.total} ج.م`,
      description: inv.notes || '',
      rawPayload: inv,
    })
  );

  PAYMENT_SCHEDULE_SEED.forEach((ps) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'جدول السداد (qbitOperationalSeeds.ts)',
      sourceReference: `payment_schedule#${ps.id}`,
      historicalDate: ps.due_date || '',
      previousStatus: ps.status,
      previousOwner: ps.vendor,
      category: 'الالتزامات والمدفوعات',
      itemKind: 'invoice',
      title: `${ps.title} (${ps.vendor}) — ${ps.installment_amount} ج.م / ${ps.cycle}`,
      description: ps.notes || '',
      rawPayload: ps,
    })
  );

  LEDGER_ENTRIES_SEED.forEach((le) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'دفتر القيود (qbitOperationalSeeds.ts)',
      sourceReference: `ledger_seed#${le.id}`,
      historicalDate: le.entryDate,
      previousStatus: le.status,
      previousOwner: le.recordedBy,
      category: `القيود المحاسبية · ${le.entryType}`,
      itemKind: 'invoice',
      title: `${le.entryNo}: ${le.accountName} — ${le.description}`,
      description: `مدين: ${le.debitEgp} | دائن: ${le.creditEgp} | مرجع: ${le.invoiceRef || '-'}`,
      rawPayload: le,
    })
  );

  SLA_AGREEMENTS_SEED.forEach((sla) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'اتفاقيات SLA (qbitOperationalSeeds.ts)',
      sourceReference: `sla#${sla.id}`,
      previousStatus: 'اتفاقية تاريخية',
      previousOwner: sla.provider_name,
      category: 'الاتفاقيات ومستوى الخدمة SLA',
      title: `${sla.provider_name} — ${sla.service_name}`,
      description: sla.notes || sla.penalty_clause || '',
      rawPayload: sla,
    })
  );

  BACKUP_JOBS_SEED.forEach((bj) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'سياسات النسخ الاحتياطي (qbitOperationalSeeds.ts)',
      sourceReference: `backup_jobs#${bj.id}`,
      previousStatus: bj.last_status,
      previousOwner: 'البنية التحتية',
      category: 'البنية التحتية والنسخ الاحتياطي',
      title: `${bj.job_name} (${bj.target_system})`,
      description: bj.notes || '',
      rawPayload: bj,
    })
  );

  EXTRACTED_DOCUMENT_BATCH.sourceFiles.forEach((sf, i) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'دفعة استخراج المستندات (documentExtractionBatch.ts)',
      sourceReference: `doc_batch_file#${i + 1}`,
      previousStatus: 'مستخرج من مستند',
      category: 'المستندات المستخرجة',
      title: `${sf.label} (${sf.fileName})`,
      description: sf.extractedSummary,
      rawPayload: sf,
    })
  );

  EXTRACTED_DOCUMENT_BATCH.teamUpdates.forEach((tu) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'تحديثات الموظفين بالمستندات',
      sourceReference: `doc_team_update#${tu.id}`,
      previousOwner: tu.person,
      category: 'الموارد البشرية والاتصالات',
      title: `${tu.person} — ${tu.contact}`,
      description: tu.duties,
      rawPayload: tu,
    })
  );

  // 8. Legacy Enterprise Ecosystem, Team, Projects, Infra, Handover, Floorplan
  pushItem({
    sourceType: 'code_seed',
    sourceName: 'بيانات الكيان السابقة (meshawirMasterData.ts)',
    sourceReference: 'meshawir_enterprise#1',
    previousStatus: 'بيانات شركة تاريخية',
    category: 'تعريف الشركة التاريخي',
    title: `الكيان التاريخي: ${MESHAWIR_ENTERPRISE.legal_name || MESHAWIR_ENTERPRISE.name || 'مشاوير للمنصات الرقمية'}`,
    description: JSON.stringify(MESHAWIR_ENTERPRISE),
    rawPayload: MESHAWIR_ENTERPRISE,
    skipAtomicSplit: true,
  });

  MESHAWIR_PROJECTS.forEach((p) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'المشاريع والتطبيقات السابقة (meshawirMasterData.ts)',
      sourceReference: `meshawir_project#${p.id}`,
      previousStatus: `${p.status} (${p.knowledge_status})`,
      category: 'المشاريع والتطبيقات',
      title: `${p.name} (${p.code}) — ${p.category}`,
      description: p.description,
      rawPayload: p,
    })
  );

  MESHAWIR_MILESTONES.forEach((m) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'معالم المشاريع (meshawirMasterData.ts)',
      sourceReference: `milestone#${m.id}`,
      historicalDate: m.target_date,
      previousStatus: m.status,
      previousOwner: m.sign_off_by,
      category: 'مراحل التنفيذ',
      itemKind: 'task',
      title: `${m.phase_code}: ${m.title}`,
      description: m.deliverables_summary,
      rawPayload: m,
    })
  );

  MESHAWIR_TEAM_PROFILES.forEach((tp) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'ملفات الفريق السابقة (meshawirMasterData.ts)',
      sourceReference: `team_profile#${tp.id}`,
      previousStatus: tp.readiness_status,
      previousOwner: tp.full_name,
      category: `الفريق والهيكل · ${tp.category}`,
      title: `${tp.full_name} — ${tp.title}`,
      description: `${tp.role_description} | البريد: ${tp.email} | الهاتف: ${tp.phone}`,
      rawPayload: tp,
    })
  );

  MESHAWIR_PROVIDERS.forEach((pr) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'مزودو الخدمات (meshawirMasterData.ts)',
      sourceReference: `provider#${pr.id}`,
      previousStatus: pr.status,
      previousOwner: pr.account_manager,
      category: `المزودون والبوابات · ${pr.category}`,
      title: `${pr.name} — ${pr.cost_or_plan}`,
      description: `الحساب: ${pr.username} | الهاتف: ${pr.contact_phone} | البريد: ${pr.contact_email}`,
      rawPayload: pr,
    })
  );

  MESHAWIR_RACK_DEVICES.forEach((rd) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'أجهزة الراك والشبكة (meshawirMasterData.ts)',
      sourceReference: `rack_device#${rd.id}`,
      previousStatus: rd.status || 'مركب',
      category: 'البنية التحتية والراك',
      title: `${rd.arabic_name} (${rd.model}) — U${rd.u_position_start}`,
      description: `${rd.manufacturer} | ${rd.notes || ''}`,
      rawPayload: rd,
    })
  );

  [...MESHAWIR_LEASED_LINES, ...MESHAWIR_CCTV_CAMERAS, ...MESHAWIR_VOIP_EXTENSIONS, ...MESHAWIR_FACILITY_ZONES, ...MESHAWIR_HARDWARE].forEach((hw: any, idx) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'أصول المقر والاتصالات (meshawirMasterData.ts)',
      sourceReference: `infra_asset#${hw.id || idx + 1}`,
      previousStatus: hw.status || 'مسجل سابقاً',
      category: 'المقر والشبكات والكاميرات والسنترال',
      title: hw.name || hw.line_name || hw.location || hw.label || hw.zone_name || `أصل مقر #${idx + 1}`,
      description: JSON.stringify(hw),
      rawPayload: hw,
      skipAtomicSplit: true,
    })
  );

  MESHAWIR_QUOTATIONS.forEach((q) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'عروض الأسعار (meshawirMasterData.ts)',
      sourceReference: `quotation#${q.id}`,
      previousStatus: q.status,
      category: 'عروض الأسعار والمشتريات',
      itemKind: 'invoice',
      title: `${q.provider_id} (${q.quote_number}) — ${q.title}`,
      description: JSON.stringify(q),
      rawPayload: q,
      skipAtomicSplit: true,
    })
  );

  MESHAWIR_LEGAL_DOSSIERS.forEach((ld) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'الملفات القانونية (meshawirMasterData.ts)',
      sourceReference: `legal_dossier#${ld.id}`,
      previousStatus: ld.status,
      category: 'القانونية والتراخيص',
      title: `${ld.dossier_title} (${ld.authority_name})`,
      description: JSON.stringify(ld),
      rawPayload: ld,
      skipAtomicSplit: true,
    })
  );

  MESHAWIR_TASKS.forEach((t) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'مهام المشاريع (meshawirMasterData.ts)',
      sourceReference: `meshawir_task#${t.id}`,
      previousStatus: t.status,
      previousOwner: t.assigned_to,
      category: 'مهام المشاريع',
      itemKind: 'task',
      title: t.title,
      description: JSON.stringify(t),
      rawPayload: t,
      skipAtomicSplit: true,
    })
  );

  MESHAWIR_INQUIRIES.forEach((inq) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'استفسارات وملاحظات معلقة (meshawirMasterData.ts)',
      sourceReference: `inquiry#${inq.id}`,
      previousStatus: inq.answered ? 'تمت الإجابة' : 'مفتوح للمراجعة',
      category: 'الاستفسارات والتضاربات',
      itemKind: 'conflict',
      title: inq.question,
      description: JSON.stringify(inq),
      rawPayload: inq,
      skipAtomicSplit: true,
    })
  );

  VERIFICATION_MATRIX_30.forEach((vm) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'مصفوفة التحقق الـ30 (meshawirMasterData.ts)',
      sourceReference: `verification_30#${vm.id}`,
      previousStatus: vm.status,
      category: 'التحقق والتدقيق',
      itemKind: vm.status?.includes('تحقق') || vm.status?.includes('تعارض') ? 'conflict' : 'fact',
      title: `${vm.title}: ${vm.contextNote || vm.verificationNote || ''}`,
      description: JSON.stringify(vm),
      rawPayload: vm,
      skipAtomicSplit: true,
    })
  );

  MARKETING_PENDING_TOPICS_SEED.forEach((mt) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'مواضيع الدعاية المعلقة (meshawirMasterData.ts)',
      sourceReference: `marketing_topic#${mt.topicNumber}`,
      previousStatus: mt.status,
      previousOwner: mt.owner,
      category: 'التسويق والدعاية',
      itemKind: 'idea',
      title: `${mt.title} (${mt.targetApp} · ${mt.rolloutMonth})`,
      description: mt.notes,
      rawPayload: mt,
    })
  );

  EXTERNAL_SERVICES_17.forEach((es, i) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'الخدمات الخارجية الـ17 (meshawirMasterData.ts)',
      sourceReference: `external_service#${i + 1}`,
      previousStatus: es.knowledgeStatus || 'خارجي',
      category: 'الخدمات والتكاملات الخارجية',
      title: es.name || `خدمة #${i + 1}`,
      description: JSON.stringify(es),
      rawPayload: es,
      skipAtomicSplit: true,
    })
  );

  HANDOVER_PHASES.forEach((hp, i) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'مراحل التسليم (handoverData.ts)',
      sourceReference: `handover_phase#${i + 1}`,
      previousStatus: 'خطة تسليم',
      category: 'التسليم والصلاحيات',
      itemKind: 'task',
      title: `${hp.phase}: ${hp.title}`,
      description: hp.detail,
      rawPayload: hp,
    })
  );

  PORTAL_ACCOUNTS.forEach((pa) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'حسابات البوابات (handoverData.ts)',
      sourceReference: `portal_account#${pa.id}`,
      previousStatus: 'حساب بوابة خارجية',
      previousOwner: pa.contact,
      category: 'البوابات والحسابات التقنية',
      title: `${pa.service} (${pa.username})`,
      description: `${pa.url} | ${pa.handoverDetails}`,
      rawPayload: pa,
    })
  );

  MAADI_FLOORPLAN_ROOMS.forEach((rm) =>
    pushItem({
      sourceType: 'code_seed',
      sourceName: 'مخطط المقر والغرف (maadiFloorPlanData.ts)',
      sourceReference: `floorplan_room#${rm.id}`,
      previousStatus: 'مسجل بالمخطط',
      previousOwner: rm.owner,
      category: 'المخطط الهندسي للمقر',
      title: `${rm.name} (${rm.dimensionsText} · ${rm.areaSqm} م²)`,
      description: rm.notes || rm.uncertainNote || rm.equipment.join(' | '),
      rawPayload: rm,
    })
  );

  // 9. Uploaded Digital Dreams ETA Tax Invoice PDF (DJS8K95P056MXPZYZ61QTH7M10)
  pushItem({
    sourceType: 'pdf_invoice',
    sourceName: 'فاتورة PDF المرفوعة (ETA الضريبية)',
    sourceReference: 'DJS8K95P056MXPZYZ61QTH7M10_4e8f72e1.pdf#SO-4-4310',
    historicalDate: '2026-11-16',
    previousStatus: 'صحيح (ETA)',
    previousOwner: 'الإدارة المالية',
    category: 'الفواتير الضريبية المرفوعة',
    itemKind: 'invoice',
    conflictGroupId: 'CONFLICT_DIGITAL_DREAMS_INVOICE',
    title: 'فاتورة ديجيتال دريمز الضريبية رقم SO-4-4310 — الإجمالي 59,625.00 ج.م (شامل ض.ق.م 7,322.37 ج.م)',
    description:
      'البائع: أسامة محمد مبروك وشركاه ديجيتال دريمز (421164506) | المشتري: مشاوير للمنصات الرقمية (757315518) | البنود: Grandstream UCM6304A + TP-Link ER8411 + 2x GRP2601P + Cat6 Patch Cords',
    rawPayload: {
      etaUuid: 'DJS8K95P056MXPZYZ61QTH7M10',
      internalRef: 'SO-4-4310',
      subtotal: 52302.6318,
      vat: 7322.36845,
      total: 59625.00025,
      historicalDiscrepancyNote: 'ذُكر في مراجعات سابقة 59,600 أو رقم بملايين بالخطأ؛ الفاتورة الضريبية الرسمية تثبت 59,625.00 ج.م.',
    },
  });

  // 10. Honest Unavailable Sources Records (Never Fabricate)
  pushItem({
    sourceType: 'source_unavailable',
    sourceName: 'Supabase · public.api_secrets',
    sourceReference: 'supabase:api_secrets',
    previousStatus: 'غير متاح للفحص (HTTP 401)',
    category: 'مصادر مقيدة / غير متاحة',
    itemKind: 'unavailable_source',
    availabilityStatus: 'source_unavailable',
    title: 'جدول api_secrets في Supabase محمي بسياسات RLS ويرفض الوصول بمفتاح التشغيل الحالي',
    description:
      'تم رصد رفض الوصول (HTTP 401 / 42501) عند فحص قاعدة البيانات؛ لم يتم تخمين أو توليد أي مفاتيح من هذا الجدول.',
    rawPayload: { httpStatus: 401, table: 'public.api_secrets' },
  });

  pushItem({
    sourceType: 'source_unavailable',
    sourceName: 'محادثات خارجية غير مرفقة على القرص',
    sourceReference: 'external_chat_history',
    previousStatus: 'مصدر غير متاح للمراجعة',
    category: 'مصادر مقيدة / غير متاحة',
    itemKind: 'unavailable_source',
    availabilityStatus: 'source_unavailable',
    title: 'سجلات المحادثات الخارجية السابقة غير المخزنة داخل ملفات المشروع',
    description:
      'أي تفاصيل من محادثات سابقة لم تُحفظ داخل ملفات المشروع أو جداول قاعدة البيانات أو ملف Excel لا يمكن اختلاقها؛ يمكن للمشرف العام إضافتها يدوياً عند الحاجة.',
    rawPayload: { reason: 'Not present in workspace filesystem' },
  });

  // 11. Detect duplicate candidates across sources WITHOUT deleting or dropping any copy!
  const titleBuckets = new Map<string, HistoricalArchiveItem[]>();
  for (const item of items) {
    const key = normalizeKey(item.title);
    if (key.length < 10) continue;
    const list = titleBuckets.get(key) || [];
    list.push(item);
    titleBuckets.set(key, list);
  }
  let dupSeq = 1;
  for (const [, bucket] of titleBuckets.entries()) {
    if (bucket.length > 1) {
      const grp = `DUP-GRP-${String(dupSeq++).padStart(4, '0')}`;
      bucket.forEach((it) => {
        it.duplicateGroupId = grp;
      });
    }
  }

  const questions = buildArchiveQuestionBank(items, companyId);

  const stats = {
    total: items.length,
    conflicts: items.filter((i) => Boolean(i.conflictGroupId)).length,
    duplicateCandidates: items.filter((i) => Boolean(i.duplicateGroupId)).length,
    cancelled: items.filter((i) => i.itemKind === 'cancelled').length,
    ideas: items.filter((i) => i.itemKind === 'idea').length,
    unavailable: items.filter((i) => i.availabilityStatus === 'source_unavailable').length,
    questions: questions.length,
  };

  return { items, questions, stats };
}

function buildArchiveQuestionBank(
  archiveItems: HistoricalArchiveItem[],
  companyId: string
): ArchiveQuestionItem[] {
  const nowIso = new Date().toISOString();
  const questions: ArchiveQuestionItem[] = [];
  let qNum = 1;

  const findRelatedIds = (regex: RegExp, limit = 12): string[] =>
    archiveItems
      .filter((i) => regex.test(`${i.title} ${i.category} ${i.description}`))
      .slice(0, limit)
      .map((i) => i.id);

  const findIdBySourceRef = (ref: string): string[] => {
    const match = archiveItems.find((i) => i.sourceReference === ref);
    return match ? [match.id] : [];
  };

  const addQ = (params: {
    id?: string;
    sectionCode: string;
    sectionTitle: string;
    questionText: string;
    questionContext: string;
    questionType: ArchiveQuestionItem['questionType'];
    options: string[];
    relatedArchiveIds: string[];
    conflictGroupId?: string | null;
    selectedOptions?: string[];
    answerText?: string;
    answered?: boolean;
    answeredBy?: string;
    answeredAt?: string | null;
    chosenAction?: ArchiveQuestionItem['chosenAction'];
  }) => {
    if (
      isItemDismissedByUserAnswers({
        id: params.id,
        title: params.questionText,
        itemKind: params.chosenAction === 'cancel_task' ? 'cancelled' : undefined,
      })
    ) {
      return;
    }
    questions.push({
      id: params.id || `aq-${String(qNum).padStart(4, '0')}`,
      companyId,
      sectionCode: params.sectionCode,
      sectionTitle: params.sectionTitle,
      questionNumber: qNum++,
      questionText: params.questionText,
      questionContext: params.questionContext,
      questionType: params.questionType,
      relatedArchiveIds: params.relatedArchiveIds,
      conflictGroupId: params.conflictGroupId || null,
      options: params.options,
      selectedOptions: params.selectedOptions || [],
      answerText: params.answerText || '',
      chosenAction: params.chosenAction || null,
      answered: Boolean(params.answered),
      answeredBy: params.answeredBy || '',
      answeredAt: params.answeredAt || null,
      resultingTaskIds: [],
      resultingCompanyRecordId: null,
      updatedAt: nowIso,
    });
  };

  // A. الأسئلة التنفيذية المفتوحة الأصلية (Q26-001 .. Q26-086)
  for (const q of QUESTIONS_100_SEED) {
    const linked = findIdBySourceRef(`questions_100#${q.id}`);
    addQ({
      id: `q26-${q.id}`,
      sectionCode: 'SEC_Q26',
      sectionTitle: '1. الأسئلة التنفيذية المفتوحة الأصلية (Q26 · 86 سؤالاً)',
      questionText: `[${q.id}] ${q.question}`,
      questionContext: `المحور: ${q.category} · الموضوع: ${q.topic} · المقترح السابق: ${q.suggestedOption}`,
      questionType: /تعارض|ملغى/.test(q.question) ? 'conflict_resolution' : 'single_choice',
      options: q.options.length > 0 ? q.options : [q.suggestedOption, 'مؤجل للمراجعة لاحقاً'],
      relatedArchiveIds: linked,
      conflictGroupId: resolveConflictGroup(q.question, q.topic || '', q.category || ''),
      selectedOptions: q.selectedOptions?.length
        ? q.selectedOptions
        : q.selectedOption
          ? [q.selectedOption]
          : [],
      answerText: q.customAnswer || '',
      answered: Boolean(q.answered),
      answeredBy: q.answered ? 'السجل السابق' : '',
    });
  }

  // B. سجل القرارات الـ 36 السابقة بإجاباتها المحفوظة (q-001 .. q-036)
  for (const d of DECISIONS_36_SEED) {
    const linked = findIdBySourceRef(`decisions_36#${d.id}`);
    const isCancelled = d.resolution_status === 'cancelled';
    const hasPrevAnswer = Boolean(d.selected_option && !isCancelled);
    addQ({
      id: `dec36-${d.id}`,
      sectionCode: 'SEC_DECISIONS_36',
      sectionTitle: '2. القرارات الـ 36 السابقة وإجاباتها المحفوظة',
      questionText: `[${d.legacy_question_id || d.id}] ${d.question_text}`,
      questionContext: `التصنيف: ${d.category} | الحالة السابقة: ${d.resolution_status}${d.review_note ? ` | ملاحظة: ${d.review_note}` : ''}`,
      questionType: isCancelled ? 'reactivation' : 'company_approval',
      options: d.options && d.options.length > 0 ? d.options : [d.selected_option || 'مؤكد'],
      relatedArchiveIds: linked,
      conflictGroupId: resolveConflictGroup(d.question_text, d.review_note || '', d.category),
      selectedOptions: d.selected_options?.length
        ? d.selected_options
        : d.selected_option
          ? [d.selected_option]
          : [],
      answerText: d.custom_answer || d.review_note || '',
      answered: hasPrevAnswer && !d.needs_review,
      answeredBy: d.decided_by || '',
      answeredAt: d.decided_at || null,
      chosenAction: isCancelled
        ? 'cancel_task'
        : hasPrevAnswer
          ? 'approve_company_info'
          : null,
    });
  }

  // C. مصفوفة التحقق والتضاربات الـ 30 + الاستفسارات المفتوحة
  for (const vm of VERIFICATION_MATRIX_30) {
    const linked = findIdBySourceRef(`verification_30#${vm.id}`);
    const note = vm.contextNote || vm.verificationNote || '';
    addQ({
      id: `ver-${vm.id}`,
      sectionCode: 'SEC_VERIFY_INQUIRIES',
      sectionTitle: '3. مصفوفة التحقق والاستفسارات الفنية',
      questionText: `[تحقق] ${vm.title}`,
      questionContext: `المجال: ${vm.category || 'عام'} | الحالة السابقة: ${vm.status}${note ? ` | ${note}` : ''}`,
      questionType: vm.status?.includes('تعارض') ? 'conflict_resolution' : 'single_choice',
      options: [
        'تأكيد صحة المعلومة واعتمادها لملف الشركة',
        'تحويل إلى مهمة تحقق ميداني وتوزيعها على مختص',
        'الإبقاء قيد المراجعة اللاحقة',
        'استبعاد المعلومة كغير معتمدة',
      ],
      relatedArchiveIds: linked,
      conflictGroupId: resolveConflictGroup(vm.title, note, vm.category || ''),
      answerText: vm.verificationNote || '',
    });
  }

  for (const inq of MESHAWIR_INQUIRIES) {
    const linked = findIdBySourceRef(`inquiry#${inq.id}`);
    addQ({
      id: `inq-${inq.id}`,
      sectionCode: 'SEC_VERIFY_INQUIRIES',
      sectionTitle: '3. مصفوفة التحقق والاستفسارات الفنية',
      questionText: `[استفسار] ${inq.question}`,
      questionContext: `القسم: ${inq.category || 'عام'} | الحالة: ${inq.answered ? 'مجاب سابقاً' : 'بانتظار الحسم'}`,
      questionType: 'single_choice',
      options: [
        'اعتماد الإجابة كمعلومة رسمية للشركة',
        'تحويل الاستفسار إلى مهمة متابعة',
        'تأجيل الحسم لاحقاً',
      ],
      relatedArchiveIds: linked,
      answered: Boolean(inq.answered),
      answerText: inq.answer || '',
    });
  }

  // D. أسئلة تدقيق السجل الأصلي سؤالاً بسؤال (MASTER_REGISTRY — 363 بنداً)
  for (const row of MASTER_REGISTRY) {
    const linked = findIdBySourceRef(`master_registry#${row.id}`);
    addQ({
      id: `reg-audit-${row.id}`,
      sectionCode: 'SEC_REGISTRY_AUDIT',
      sectionTitle: `4. تدقيق السجل الأصلي سؤالاً بسؤال (${MASTER_REGISTRY.length} بنداً)`,
      questionText: `[سجل #${row.id} · ${row.category}] هل تُعتمد هذه المعلومة أم تُحوّل لمهمة أم تُلغى: «${row.title}»؟`,
      questionContext: `النوع: ${row.kind} | المسؤول التاريخي: ${row.owners || 'غير محدد'} | الحالة السابقة: ${row.status}`,
      questionType: row.status?.includes('ملغ') ? 'reactivation' : 'company_approval',
      options: [
        'اعتماد كبند رسمي في تعريف الشركة',
        'تحويل إلى مهمة تنفيذية وإسنادها لموظف',
        'تأجيل للمراجعة لاحقاً',
        'غير معتمد / أرشيف تاريخي فقط',
      ],
      relatedArchiveIds: linked,
      conflictGroupId: resolveConflictGroup(row.title, row.kind, row.category),
      answered: Boolean(row.verified),
      answeredBy: row.verified_by || '',
      answeredAt: row.verified_at || null,
      answerText: row.resolutionNote || '',
    });
  }

  // E. أسئلة الحسم الاستراتيجي والتعارضات المجمعة (14 سؤالاً جامعاً)
  addQ({
    id: 'aq-con-01',
    sectionCode: 'SEC_ARCHIVE_CONFLICTS',
    sectionTitle: '5. أسئلة حسم التضاربات وإعادة التأسيس (14 سؤالاً جامعاً)',
    questionText: 'حسم الهوية القانونية: هل تُعتمد بيانات الكيان التاريخي (مشاوير للمنصات الرقمية — س.ت/ب.ض 757315518) في تعريف الشركة الرسمي أم تأسيس شركة مختلفة بالكامل؟',
    questionContext: 'تم عزل كل أسماء الشركات القديمة عن الواجهة العامّة حتى يقرّر المشرف العام.',
    questionType: 'company_approval',
    options: [
      'اعتماد الاسم التاريخي وبياناته الضريبية في ملف الشركة الرسمي',
      'إدخال اسم شركة جديد بالكامل من شاشة تأسيس الشركة',
      'حفظ السجل القديم في الأرشيف فقط دون اعتماده للواجهة',
    ],
    relatedArchiveIds: findRelatedIds(/757315518|الكيان التاريخي|مشاوير للمنصات/),
  });

  addQ({
    id: 'aq-con-02',
    sectionCode: 'SEC_ARCHIVE_CONFLICTS',
    sectionTitle: '5. أسئلة حسم التضاربات وإعادة التأسيس (14 سؤالاً جامعاً)',
    questionText: 'حسم تعارض فاتورة ديجيتال دريمز (SO-4-4310 / الأثاث والشبكة): الإجمالي الضريبي الموثق PDF هو 59,625.00 ج.م مقابل أرقام سابقة (59,600 أو ملايين)',
    questionContext: 'فاتورة ETA الرسمية رقم DJS8K95P056MXPZYZ61QTH7M10 تثبت المبلغ 59,625.00 ج.م شاملة الضريبة.',
    questionType: 'conflict_resolution',
    conflictGroupId: 'CONFLICT_DIGITAL_DREAMS_INVOICE',
    options: [
      'اعتماد فاتورة ETA الرسمية بقيمة 59,625.00 ج.م واستبعاد القيود الخاطئة',
      'فتح مهمة مراجعة محاسبية لمطابقة الفاتورة مع قيود الأثاث والشبكة',
      'دمج السجلات المكررة مع الاحتفاظ بكل النسخ في الأرشيف',
    ],
    relatedArchiveIds: archiveItems
      .filter((i) => i.conflictGroupId === 'CONFLICT_DIGITAL_DREAMS_INVOICE')
      .map((i) => i.id),
  });

  addQ({
    id: 'aq-con-03',
    sectionCode: 'SEC_ARCHIVE_CONFLICTS',
    sectionTitle: '5. أسئلة حسم التضاربات وإعادة التأسيس (14 سؤالاً جامعاً)',
    questionText: 'حسم جدول الإيجارات (من 02/2026 حتى 12/2026 بواقع 50,000 ج.م/شهرياً = 550,000 ج.م) وفواتير WE Data السنوية والربعية',
    questionContext: 'عقد WE بقيمة 924,421.44 ج.م/سنة وفاتورة 151,004.97 ج.م وإيجارات المقر للمطابقة والاعتماد المالي.',
    questionType: 'conflict_resolution',
    conflictGroupId: 'CONFLICT_WE_BILLING_VS_CONTRACT',
    options: [
      'اعتماد جدول الإيجارات (50,000 شهرياً) وعقد WE في السجل المالي الرسمي',
      'تحويل مطابقة فواتير WE والإيجارات إلى مهمة مراجعة مالية',
      'حفظها في الأرشيف للمراجعة لاحقاً',
    ],
    relatedArchiveIds: archiveItems
      .filter(
        (i) =>
          i.conflictGroupId === 'CONFLICT_WE_BILLING_VS_CONTRACT' ||
          i.conflictGroupId === 'CONFLICT_HQ_RENT_LEDGER'
      )
      .map((i) => i.id),
  });

  addQ({
    id: 'aq-con-04',
    sectionCode: 'SEC_ARCHIVE_CONFLICTS',
    sectionTitle: '5. أسئلة حسم التضاربات وإعادة التأسيس (14 سؤالاً جامعاً)',
    questionText: 'حسم تعارض مواصفات سويتش Cisco 3850 في الراك (QTS #1172 Dual 715W مقابل الجدول القديم 435W)',
    questionContext: 'التحقق الميداني يثبت نوع وحدة الطاقة الفعلية المركّبة داخل كابينة السيرفرات.',
    questionType: 'conflict_resolution',
    conflictGroupId: 'CONFLICT_CISCO_PSU_WATTS',
    options: [
      'اعتماد مواصفات الفاتورة Dual 715W (-48P-S) كمعلومة رسمية',
      'إسناد مهمة فحص فعلي داخل غرفة السيرفرات',
      'ترك النسختين في الأرشيف للمراجعة لاحقاً',
    ],
    relatedArchiveIds: archiveItems
      .filter((i) => i.conflictGroupId === 'CONFLICT_CISCO_PSU_WATTS')
      .map((i) => i.id),
  });

  addQ({
    id: 'aq-con-05',
    sectionCode: 'SEC_ARCHIVE_CONFLICTS',
    sectionTitle: '5. أسئلة حسم التضاربات وإعادة التأسيس (14 سؤالاً جامعاً)',
    questionText: 'حسم تعارض بوابة OTP والرسائل المعتمدة (BroadNet SMS مقابل WhatsApp Cloud API)',
    questionContext: 'تحديد القناة المعتمدة لإرسال رموز التحقق وإشعارات النظام.',
    questionType: 'conflict_resolution',
    conflictGroupId: 'CONFLICT_OTP_GATEWAY_CHOICE',
    options: [
      'اعتماد BroadNet SMS + WhatsApp Cloud API وتحديث مفاتيح .env بالخادم',
      'الاعتماد على BroadNet SMS فقط مبدئياً',
      'تأجيل ربط بوابة الرسائل لحين جاهزية الإطلاق',
    ],
    relatedArchiveIds: archiveItems
      .filter((i) => i.conflictGroupId === 'CONFLICT_OTP_GATEWAY_CHOICE')
      .map((i) => i.id),
  });

  addQ({
    id: 'aq-con-06',
    sectionCode: 'SEC_ARCHIVE_CONFLICTS',
    sectionTitle: '5. أسئلة حسم التضاربات وإعادة التأسيس (14 سؤالاً جامعاً)',
    questionText: 'مصادر غير متاحة آلياً: جدول api_secrets (مرفوض HTTP 401 RLS) والمحادثات الخارجية خارج ملفات المشروع',
    questionContext: 'لم تُختلق أي مفاتيح أو نصوص غير موجودة بالملفات؛ يتولى المشرف العام استكمال أي أسرار يدوياً.',
    questionType: 'single_choice',
    options: [
      'إنشاء مهمة للمشرف العام لإدخال أي مفاتيح مطلوبة بأمان في متغيرات البيئة',
      'إغلاق الفحص وعدم استيراد أي مفاتيح قديمة',
    ],
    relatedArchiveIds: archiveItems
      .filter((i) => i.availabilityStatus === 'source_unavailable')
      .map((i) => i.id),
  });

  return questions;
}
