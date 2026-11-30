import * as XLSX from 'xlsx';
import { ZOHO_EMAILS } from '../data/handoverData';
import { JOINT_TASKS_DATA, type JointTaskItem } from '../data/jointTasks';
import { MASTER_REGISTRY } from '../data/masterRegistry';
import {
  EXTERNAL_SERVICES_17,
  FOURB_GORIDE_TECHNICAL_HANDOVER,
  MARKETING_PENDING_TOPICS_SEED,
  MARKETING_ROLLOUT_SCHEDULE,
  MARKETING_TEAM_MEMBERS,
  MESHAWIR_CCTV_CAMERAS,
  MESHAWIR_FACILITY_ZONES,
  MESHAWIR_HARDWARE,
  MESHAWIR_LEASED_LINES,
  MESHAWIR_LEGAL_DOSSIERS,
  MESHAWIR_MILESTONES,
  MESHAWIR_PROJECTS,
  MESHAWIR_PROVIDERS,
  MESHAWIR_QUOTATIONS,
  MESHAWIR_RACK_DEVICES,
  MESHAWIR_RACK_PORTS,
  MESHAWIR_TASKS,
  MESHAWIR_TEAM_PROFILES,
  MESHAWIR_VOIP_EXTENSIONS,
  OPEN_PROPOSALS_8,
  UNCONFIRMED_CONFLICTS_7,
  VERIFICATION_MATRIX_30,
  WE_CLOUD_AND_FIBER_BREAKDOWN,
  type ProjectTaskItem,
  type RackDevice,
  type RackPort,
  type VerificationMatrixItem,
} from '../data/meshawirMasterData';
import { normalizeUnifiedTaskStatus } from '../data/qbitOperationalSeeds';
import { ARCHIVED_QUESTIONS } from '../data/questions100';
import { getAppUsers } from './authPermissions';
import {
  getBackupJobsLocal,
  getDecisionsLogLocal,
  getInvoicesLocal,
  getMasterRegistryLocal,
  getPaymentScheduleLocal,
  getQuestions100Local,
  getSlaAgreementsLocal,
  getSuppliersLocal,
  getTaskAssignmentsLocal,
} from './dataService';
import type { AnyRecord, MarketingTopicItem, TableId } from '../types/crm';

export interface ExcelBuildInput {
  crmDb?: Partial<Record<TableId, AnyRecord[]>>;
  meshawirTasks?: ProjectTaskItem[];
  jointTasks?: JointTaskItem[];
  rackDevices?: RackDevice[];
  rackPorts?: RackPort[];
  verification30?: VerificationMatrixItem[];
  marketingTopics?: MarketingTopicItem[];
  canViewCosts?: boolean;
}

function appendRtlSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  rows: Array<Record<string, unknown>>,
  colWidths?: number[]
) {
  const safeName = sheetName.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31);
  const safeRows = rows.length > 0 ? rows : [{ ملاحظة: 'لا توجد بيانات مسجلة' }];
  const ws = XLSX.utils.json_to_sheet(safeRows);
  ws['!views'] = [{ rightToLeft: true }];

  if (colWidths && colWidths.length > 0) {
    ws['!cols'] = colWidths.map((wch) => ({ wch }));
  } else {
    const keys = Object.keys(safeRows[0]);
    ws['!cols'] = keys.map((k) => {
      const maxLen = safeRows.reduce((acc, row) => {
        const val = row[k] === null || row[k] === undefined ? '' : String(row[k]);
        return Math.max(acc, val.length);
      }, k.length);
      return { wch: Math.min(Math.max(maxLen + 4, 14), 52) };
    });
  }

  XLSX.utils.book_append_sheet(wb, ws, safeName);
}

export function buildLatestExcelWorkbook(input: ExcelBuildInput = {}): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const db = input.crmDb || {};
  const tasks = input.meshawirTasks || MESHAWIR_TASKS;
  const jointTasks = input.jointTasks || JOINT_TASKS_DATA;
  const rackDevices = input.rackDevices || MESHAWIR_RACK_DEVICES;
  const rackPorts = input.rackPorts || MESHAWIR_RACK_PORTS;
  const ver30 = input.verification30 || VERIFICATION_MATRIX_30;

  const canViewCosts = input.canViewCosts !== false;
  const maskCost = (val: unknown) =>
    canViewCosts ? (val ?? '') : 'مخفي حسب الصلاحية';

  // 1. Projects Summary
  appendRtlSheet(
    wb,
    `ملخص المشاريع (${MESHAWIR_PROJECTS.length})`,
    MESHAWIR_PROJECTS.map((p) => ({
      الكود: p.code,
      اسم_المشروع: p.name,
      الأولوية: p.priority_tier,
      التصنيف: p.category,
      حالة_المعرفة: p.knowledge_status,
      الحالة_التنفيذية: p.status,
      نسبة_Figma: `${p.figma_completion_pct}%`,
      الوصف: p.description,
      المستودع: p.repo_url,
      الرابط_الحي: p.live_url,
    }))
  );

  // 2. Telecom Lines
  const telecomRows =
    db.telecom_lines && db.telecom_lines.length > 0
      ? db.telecom_lines
      : MESHAWIR_LEASED_LINES.map((l) => ({
          name: l.service_type,
          kind: l.bandwidth_mbps <= 1 ? 'أرضي' : 'إنترنت/فايبر',
          number: l.circuit_reference,
          service: `${l.source_endpoint} → ${l.destination_endpoint}`,
          provider: l.provider_name,
          plan: `${l.bandwidth_mbps} Mbps`,
          cycle: 'شهري',
          amount: l.monthly_cost_egp,
          due_date: '',
          notes: l.notes,
        }));
  appendRtlSheet(
    wb,
    'الاتصالات',
    telecomRows.map((r) => ({
      الاسم_والوصف: r.name || '',
      النوع: r.kind || '',
      الرقم_أو_المرجع: r.number || '',
      الخدمة: r.service || '',
      المزود: r.provider || '',
      الباقة: r.plan || '',
      دورة_السداد: r.cycle || '',
      المبلغ_ج_م: maskCost(r.amount),
      تاريخ_الاستحقاق: r.due_date || '',
      ملاحظات: r.notes || '',
    }))
  );

  // 3. Domains & Hosting
  const domainRows =
    db.domains && db.domains.length > 0
      ? db.domains
      : [
          {
            name: 'mashawer.com.eg',
            kind: 'دومين',
            provider: 'المصرية EC (م/ محمد الحلو)',
            start_date: '2026-08-09',
            cycle: 'سنوي',
            amount: 1254,
            due_date: '2027-08-09',
            auto_renew: false,
            notes: 'مطلوب التجديد لسنتين قادمتين',
          },
          {
            name: 'استضافة الموقع الرئيسي Host1',
            kind: 'استضافة',
            provider: 'المصرية EC (م/ محمد الحلو)',
            start_date: '2026-08-11',
            cycle: 'سنوي',
            amount: 2508,
            due_date: '2027-08-11',
            auto_renew: false,
            notes: 'استضافة الموقع الرسمي',
          },
        ];
  appendRtlSheet(
    wb,
    'الدومينات والاستضافة',
    domainRows.map((d) => ({
      الدومين_أو_الخدمة: d.name || '',
      النوع: d.kind || '',
      المزود: d.provider || '',
      تاريخ_الاشتراك: d.start_date || '',
      الدورة: d.cycle || '',
      المبلغ_ج_م: maskCost(d.amount),
      التجديد_القادم: d.due_date || '',
      تجديد_تلقائي: d.auto_renew ? 'نعم' : 'لا',
      ملاحظات: d.notes || '',
    }))
  );

  // 4. Wanted Domains
  const wantedRows =
    db.wanted_domains && db.wanted_domains.length > 0
      ? db.wanted_domains
      : [
          { name: 'mashweer.net', ext: '.net', provider: 'EC / مسجل خارجي', price: '', priority: 'عالية', status: 'محجوز', project: 'عدة تطبيقات', notes: 'مقترح تجديده مع mashawer.com.eg' },
          { name: 'wikala.com.eg', ext: '.com.eg', provider: 'المصرية EC', price: '', priority: 'عالية', status: 'متاح', project: 'WIKALA', notes: 'بانتظار السجل التجاري (مؤجل)' },
          { name: 'daro.eg', ext: '.eg', provider: 'المصرية EC', price: '', priority: 'عالية', status: 'متاح', project: 'DARO', notes: 'النطاق الرسمي لدارو (مؤجل)' },
        ];
  appendRtlSheet(
    wb,
    'دومينات مطلوبة',
    wantedRows.map((w) => ({
      الاسم_المقترح: w.name || '',
      الامتداد: w.ext || '',
      المزود: w.provider || '',
      السعر_السنوي: maskCost(w.price),
      الأولوية: w.priority || '',
      الحالة: w.status || '',
      المشروع: w.project || '',
      ملاحظات: w.notes || '',
    }))
  );

  // 5. Service Providers
  appendRtlSheet(
    wb,
    `مزودو الخدمات (${MESHAWIR_PROVIDERS.length})`,
    MESHAWIR_PROVIDERS.map((p) => ({
      المزود: p.name,
      التصنيف: p.category,
      مدير_الحساب: p.account_manager,
      اسم_المستخدم: p.username,
      رابط_الدخول: p.portal_url,
      الحالة: p.status,
      التكلفة_أو_الخطة: canViewCosts ? p.cost_or_plan : 'مخفي حسب الصلاحية',
      الاعتماد: p.official_badge,
      الخدمات_النشطة: p.active_services.join(' · '),
    }))
  );

  // 6. API Keys & 17 External Services
  const apiKeyRows = [
    ...((db.api_keys || []).map((k) => ({
      المصدر: 'سجل مفاتيح API',
      المزود: k.provider || '',
      الخدمة: k.service || '',
      التطبيق: k.site || '',
      البيئة: k.env || '',
      اسم_المفتاح: k.key_label || '',
      مكان_الحفظ: k.secret_location || '',
      الفوترة: k.billing || '',
      الحالة: 'مفعل',
    })) as Array<Record<string, unknown>>),
    ...EXTERNAL_SERVICES_17.map((s) => ({
      المصدر: 'الخدمات الـ 17 بالمنظومة',
      المزود: s.name,
      الخدمة: s.role,
      التطبيق: '4B / كابتن / المنظومة',
      البيئة: 'Production / Review',
      اسم_المفتاح: 'راجع خزنة الأسرار',
      مكان_الحفظ: 'Bitwarden / .env',
      الفوترة: s.knowledgeStatus,
      الحالة: s.notes,
    })),
  ];
  appendRtlSheet(wb, 'مفاتيح API والخدمات', apiKeyRows);

  // 7. Sites & Zoho Emails
  const sitesAndEmailRows = [
    ...((db.sites || []).map((s) => ({
      النوع: 'بوابة / موقع إداري',
      الاسم_أو_البريد: s.name || '',
      الرابط: s.url || '',
      الغرض_أو_الدور: s.purpose || '',
      المزود_أو_السعة: s.providers || '',
      المسؤول: s.it_owner || '',
      الحالة: s.pwd_type || 'برايفت',
    })) as Array<Record<string, unknown>>),
    ...ZOHO_EMAILS.map((e) => ({
      النوع: 'بريد إلكتروني Zoho',
      الاسم_أو_البريد: e.email,
      الرابط: 'https://mail.zoho.com',
      الغرض_أو_الدور: e.role,
      المزود_أو_السعة: e.quota,
      المسؤول: 'فريق مشاوير المعادي',
      الحالة: e.status,
    })),
  ];
  appendRtlSheet(wb, 'المواقع والبريد (Zoho)', sitesAndEmailRows);

  // 8. Invoices, Quotations & Payments (ETA + CRM Payments including 45,000 EGP Marketing Contract)
  const paymentRows =
    db.payments && db.payments.length > 0
      ? db.payments
      : [
          {
            paid_on: '2026-11-27',
            item: 'عقد دعاية وتسويق سنوي (12 شهراً) — 4 أفراد',
            amount: 45000,
            method: 'تحويل بنكي',
            ref: 'عقد دعاية 12 شهر',
            notes: 'فريق الدعاية المكون من 4 أفراد (نشر 4B ثم WIKALA ثم DARO واستدامة عام كامل)',
          },
          {
            paid_on: '2026-11-12',
            item: 'فاتورة BroadNet الضريبية SA/2026/668 (20,000 SMS: 10k OTP + 10k Bulk)',
            amount: 5399.04,
            method: 'InstaPay #901178292895',
            ref: 'ETA SA/2026/668 · Client #219197',
            notes: 'UUID: 15XYS9GFWGF1964VCZ4ZH77M10 · Senders: 4B / Daro / Wikala / EPL / BROADNET',
          },
        ];
  const combinedFinanceRows = [
    ...MESHAWIR_QUOTATIONS.map((q) => ({
      المصدر: 'فاتورة / أمر شراء ETA',
      رقم_المرجع: q.quote_number,
      البيان: q.title,
      التاريخ: q.submission_date,
      قبل_الضريبة_ج_م: maskCost(q.subtotal_egp),
      الضريبة_ج_م: maskCost(q.vat_egp),
      الإجمالي_ج_م: maskCost(q.total_egp),
      طريقة_السداد_أو_ETA: q.is_tax_invoice ? `ETA: ${q.eta_uuid || 'ضريبية'}` : 'غير ضريبي',
      الحالة: 'قيد التسليم',
    })),
    ...paymentRows.map((p) => ({
      المصدر: 'سجل السداد والعقود',
      رقم_المرجع: p.ref || '—',
      البيان: p.item || '',
      التاريخ: p.paid_on || '',
      قبل_الضريبة_ج_م: maskCost(p.amount ?? 0),
      الضريبة_ج_م: canViewCosts ? 0 : 'مخفي حسب الصلاحية',
      الإجمالي_ج_م: maskCost(p.amount ?? 0),
      طريقة_السداد_أو_ETA: p.method || '—',
      الحالة: p.notes || 'قيد التسليم',
    })),
  ];
  appendRtlSheet(wb, 'الفواتير والسداد والعقود', combinedFinanceRows);

  // 9. Apps, Milestones & Deliverables
  const appsList = db.apps || [];
  const deliverablesList = db.deliverables || [];
  const appNameById = new Map(appsList.map((a) => [a.id, a.name]));
  const appDeliverableRows = [
    ...MESHAWIR_MILESTONES.map((m) => ({
      السجل: 'مرحلة 4B التنفيذية',
      التطبيق: '4B الموحد (العملاء + الكابتن)',
      المرحلة: m.phase_code,
      البند: m.title,
      المسؤول: m.sign_off_by,
      المستهدف: m.target_date,
      نسبة_الإنجاز: `${m.completion_percentage}%`,
      الحالة: m.status,
      الملخص: m.deliverables_summary,
    })),
    ...deliverablesList.map((d) => ({
      السجل: 'بند مسار الاستلام',
      التطبيق: appNameById.get(d.app_id) || d.app_id,
      المرحلة: d.stage || '',
      البند: d.item || '',
      المسؤول: d.owner || '',
      المستهدف: d.end_date || d.received_on || '',
      نسبة_الإنجاز: d.acceptance || '',
      الحالة: d.status || '',
      الملخص: d.notes || '',
    })),
  ];
  appendRtlSheet(wb, 'التطبيقات ومسار الاستلام', appDeliverableRows);

  // 10. Team Profiles
  appendRtlSheet(
    wb,
    `الهيكل الوظيفي (${MESHAWIR_TEAM_PROFILES.length})`,
    MESHAWIR_TEAM_PROFILES.map((t) => ({
      الترتيب: t.priority_order,
      الاسم_الكامل: t.full_name,
      المسمى_الوظيفي: t.title,
      القطاع: t.category,
      الكفاءة: `${t.efficiency_rate}%`,
      البريد: t.email || '—',
      الهاتف: t.phone || '—',
      الحالة: t.readiness_status,
      المسؤوليات: t.role_description,
    }))
  );

  // 11. Executive Project Tasks (with Due Dates)
  appendRtlSheet(
    wb,
    `المهام التنفيذية (${tasks.length})`,
    tasks.map((t) => ({
      رقم_المهمة: t.task_number,
      المشروع: t.project_id,
      المحور: t.category,
      العنوان: t.title,
      الأولوية: t.priority,
      الحالة: normalizeUnifiedTaskStatus(t.status),
      تاريخ_الاستحقاق: t.due_date || '—',
      المسؤول: t.assigned_to,
      التفاصيل: t.description,
    }))
  );

  // 12. Joint Tasks
  appendRtlSheet(
    wb,
    `المهام المشتركة (${jointTasks.length})`,
    jointTasks.map((jt) => ({
      رقم_البند: jt.id,
      القسم: jt.section,
      البند: jt.title,
      الحالة: normalizeUnifiedTaskStatus(jt.status),
      المسؤول: jt.owner,
    }))
  );

  // 13. Rack Devices & All 58 Ports
  const deviceNameById = new Map(rackDevices.map((d) => [d.id, `${d.arabic_name} (U${d.u_position_start})`]));
  appendRtlSheet(
    wb,
    'الراك والمنافذ (27U)',
    rackPorts.map((p) => ({
      الجهاز_بالراك: deviceNameById.get(p.device_id) || p.device_id,
      رقم_المنفذ: p.port_number,
      التسمية: p.label,
      الحالة: p.status,
      الجهاز_المتصل: p.connected_device,
      الموقع_أو_المستخدم: p.user_endpoint,
      عنوان_IP: p.ip_address,
      اسم_VLAN: p.vlan_name,
      VLAN_ID: p.vlan_id,
      السرعة: p.speed_duplex,
      PoE_Watts: p.poe_watts,
      رقم_الباتش_بانل: p.patch_panel_cross_port ?? '—',
      ملاحظات: p.notes,
    }))
  );

  // 14. CCTV, VoIP, Hardware & Legal
  const infraRows = [
    ...MESHAWIR_CCTV_CAMERAS.map((c) => ({
      الفئة: 'كاميرات المراقبة CCTV (16)',
      المرجع: `كاميرا #${c.camera_number} (NVR Ch${c.nvr_channel})`,
      الاسم_أو_الموقع: c.location_in_office,
      التفاصيل: `${c.model} ${c.has_audio_mic ? '· صوتية' : ''}`,
      الشبكة_أو_المنفذ: `${c.ip_address} · Gi1/0/${c.switch_port}`,
      الحالة: c.status,
    })),
    ...MESHAWIR_VOIP_EXTENSIONS.map((v) => ({
      الفئة: 'تحويلات السنترال 604A',
      المرجع: `تحويلة ${v.extension_number}`,
      الاسم_أو_الموقع: v.user_name,
      التفاصيل: `${v.department} · ${v.device_model}`,
      الشبكة_أو_المنفذ: `${v.ip_address} · VLAN ${v.vlan_id}`,
      الحالة: v.status,
    })),
    ...MESHAWIR_HARDWARE.map((h) => ({
      الفئة: 'العتاد والأجهزة (8)',
      المرجع: h.invoice_ref,
      الاسم_أو_الموقع: `${h.name} (${h.location})`,
      التفاصيل: `${h.role} — ${h.specs}`,
      الشبكة_أو_المنفذ: h.vendor,
      الحالة: h.status,
    })),
    ...MESHAWIR_FACILITY_ZONES.map((z) => ({
      الفئة: 'توزيع غرف المقر (10)',
      المرجع: z.dimensions_text,
      الاسم_أو_الموقع: z.zone_name,
      التفاصيل: `${z.allocated_purpose} (${z.assigned_staff})`,
      الشبكة_أو_المنفذ: `${z.workstation_ports_count} نقطة شبكة · ${z.cctv_cameras_count} كاميرا`,
      الحالة: `${z.capacity_people} أفراد`,
    })),
    ...MESHAWIR_LEGAL_DOSSIERS.map((l) => ({
      الفئة: 'الملفات القانونية (4)',
      المرجع: l.case_reference,
      الاسم_أو_الموقع: l.dossier_title,
      التفاصيل: `${l.authority_name} — ${l.action_required}`,
      الشبكة_أو_المنفذ: l.lead_counsel,
      الحالة: l.status,
    })),
  ];
  appendRtlSheet(wb, 'الكاميرات والتحويلات', infraRows);

  // 15. Verification Matrix 30
  appendRtlSheet(
    wb,
    'مصفوفة التحقق (30)',
    ver30.map((v) => ({
      رقم: v.num,
      المحور: v.category,
      البند: v.title,
      حالة_المعرفة: v.status,
      السياق_والتحفظ: v.contextNote,
      ملاحظة_التحقق: v.verificationNote || '—',
    }))
  );

  // 16. Master Registry (with Verification Status)
  const masterReg = getMasterRegistryLocal().length > 0 ? getMasterRegistryLocal() : MASTER_REGISTRY;
  appendRtlSheet(
    wb,
    `السجل الشامل (${masterReg.length})`,
    masterReg.map((r) => ({
      رقم_البند: r.id,
      القسم: r.category,
      النوع: r.kind,
      البيان: r.title,
      المسؤول: r.owners,
      الحالة: r.status,
      تم_التوثيق: r.verified ? 'نعم' : 'لا',
      الموثق: r.verified_by || '—',
    }))
  );

  // 17. Marketing Team, 12-Month Rollout & Pending Topics
  const mktTopics = input.marketingTopics || MARKETING_PENDING_TOPICS_SEED;
  const marketingRows: Array<Record<string, unknown>> = [
    ...MARKETING_TEAM_MEMBERS.map((m) => ({
      القسم: 'فريق الدعاية (4 أفراد)',
      العنوان_أو_الاسم: m.name,
      التطبيق_أو_الدور: m.role,
      التوقيت_أو_الحساب: m.accountUsername,
      المسؤول: m.name,
      الحالة: m.status,
      ملاحظات: 'عقد سنوي لمدة عام كامل',
    })),
    ...MARKETING_ROLLOUT_SCHEDULE.map((r) => ({
      القسم: 'خطة النشر والاستدامة (12 شهراً)',
      العنوان_أو_الاسم: r.monthLabel,
      التطبيق_أو_الدور: r.primaryLaunch,
      التوقيت_أو_الحساب: r.sustainability,
      المسؤول: 'فريق الدعاية (4 أفراد)',
      الحالة: 'مجدول',
      ملاحظات: r.summary,
    })),
    ...mktTopics.map((t) => ({
      القسم: 'المواضيع المعلقة للدعاية',
      العنوان_أو_الاسم: t.title,
      التطبيق_أو_الدور: t.targetApp,
      التوقيت_أو_الحساب: t.rolloutMonth,
      المسؤول: t.owner,
      الحالة: t.status,
      ملاحظات: t.notes,
    })),
  ];
  appendRtlSheet(wb, 'فريق ومواضيع الدعاية', marketingRows);

  // 18. RBAC Account Permissions (No raw passwords exported)
  const appUsers = getAppUsers();
  appendRtlSheet(
    wb,
    `صلاحيات الحسابات (${appUsers.length})`,
    appUsers.map((u) => ({
      اسم_المستخدم: u.username,
      التسمية: u.displayLabel,
      الدور: u.rolePreset,
      الحالة: u.active ? 'نشط' : 'موقوف',
      صلاحية_الإضافة: u.canAdd ? 'نعم' : 'لا',
      صلاحية_التعديل: u.canEdit ? 'نعم' : 'لا',
      صلاحية_التصدير: u.canExport ? 'نعم' : 'لا',
      عرض_التكاليف: u.canViewCosts ? 'نعم' : 'لا',
      بيانات_الإدارة: u.canViewAdminDetails ? 'نعم' : 'لا',
      الشاشات_المسموحة: u.allowedViews.join(' · '),
      ملاحظة_الإدارة: u.adminNote,
    }))
  );

  // 19. Unconfirmed Conflicts (7) & Open Proposals (8)
  const conflictProposalRows: Array<Record<string, unknown>> = [
    ...UNCONFIRMED_CONFLICTS_7.map((c) => ({
      النوع: 'تضارب غير مؤكد (7)',
      رقم: c.num,
      المعرف: c.id,
      البند: c.title,
      الطرف_الأول_أو_الاقتراح_1: c.sideA,
      الطرف_الثاني_أو_الاقتراح_2: c.sideB,
      الحالة_والقرار: c.statusTag,
    })),
    ...OPEN_PROPOSALS_8.map((p) => ({
      النوع: 'مقترح معلق (8)',
      رقم: p.num,
      المعرف: p.id,
      البند: p.title,
      الطرف_الأول_أو_الاقتراح_1: p.option1,
      الطرف_الثاني_أو_الاقتراح_2: p.option2,
      الحالة_والقرار: p.statusTag,
    })),
  ];
  appendRtlSheet(wb, 'التضاربات والمقترحات (15)', conflictProposalRows);

  // 20. 4B / GoRide Technical Handover Bugs & WE Cloud/Fiber Breakdown
  const techAndWeRows: Array<Record<string, unknown>> = [
    ...FOURB_GORIDE_TECHNICAL_HANDOVER.criticalBugs5.map((b) => ({
      القسم: 'ثغرات 4B / GoRide الحرجة قبل الإطلاق',
      المرجع: b.id,
      البند: b.title,
      التصنيف_أو_المواصفة: b.severity,
      التفاصيل: b.detail,
      الإجراء_أو_القيمة_السنوية_ج_م: b.remediation,
      الربع_سنوية_ج_م: '',
    })),
    ...WE_CLOUD_AND_FIBER_BREAKDOWN.items.map((l) => ({
      القسم: 'بنود WE سحابة + فايبر',
      المرجع: l.poNumber,
      البند: l.item,
      التصنيف_أو_المواصفة: l.specs,
      التفاصيل: l.notes,
      الإجراء_أو_القيمة_السنوية_ج_م: maskCost(l.annualEgp),
      الربع_سنوية_ج_م: maskCost(l.quarterlyEgp),
    })),
    ...WE_CLOUD_AND_FIBER_BREAKDOWN.maadiCircuits.map((c) => ({
      القسم: 'دوائر ربط مقر المعادي (L3VPN/DR)',
      المرجع: c.ref,
      البند: `${c.provider} (${c.ip})`,
      التصنيف_أو_المواصفة: `Port ${c.port}`,
      التفاصيل: c.role,
      الإجراء_أو_القيمة_السنوية_ج_م: c.monthlyEgp > 0 ? maskCost(c.monthlyEgp * 12) : 0,
      الربع_سنوية_ج_م: c.monthlyEgp > 0 ? maskCost(c.monthlyEgp * 3) : 0,
    })),
  ];
  appendRtlSheet(wb, 'تسليم 4B وتفصيل WE', techAndWeRows);

  // 21. Task Assignments & Routing
  const taskAssignments = getTaskAssignmentsLocal();
  appendRtlSheet(
    wb,
    'توزيع وإسناد المهام',
    taskAssignments.map((a) => ({
      رقم_البند_الشامل: a.sourceRegistryId ?? '—',
      المهمة: a.taskTitle,
      القسم: a.category,
      المكلف: a.assigneeName,
      المسؤول_المسند: a.assignedBy,
      الأولوية: a.priority,
      الحالة: normalizeUnifiedTaskStatus(a.status),
      ملاحظة_الإشعار: a.notificationNote,
      تاريخ_الإسناد: a.createdAt,
    }))
  );

  // 22. Open Strategic Questions (86 Q26)
  const questions100 = getQuestions100Local();
  appendRtlSheet(
    wb,
    `الأسئلة المفتوحة (${questions100.length})`,
    questions100.map((q) => ({
      المعرف: q.id,
      رقم: q.number,
      المحور: q.category,
      السؤال: q.question,
      الاقتراح_المعروض: q.suggestedOption,
      الإجابة_المختارة: q.selectedOption || '—',
      نص_حر_إضافي: q.customAnswer || '—',
      تمت_الإجابة: q.answered ? 'نعم' : 'لا',
    }))
  );

  // 23. 36 Protected Key Decisions Log
  const decisions36 = getDecisionsLogLocal();
  appendRtlSheet(
    wb,
    'سجل القرارات (36)',
    decisions36.map((d) => ({
      المعرف: d.id,
      السؤال_الأصلي: d.legacy_question_id || '',
      رقم: d.question_num,
      المحور: d.category,
      نص_السؤال_وقت_القرار: d.question_text,
      القرار_المختار: d.selected_option,
      نص_إضافي: d.custom_answer || '—',
      يحتاج_مراجعة: d.needs_review ? 'نعم' : 'لا',
      ملاحظة_التدقيق: d.review_note || '—',
      صاحب_القرار: d.decided_by,
      التاريخ: d.decided_at,
    }))
  );

  // 24. Archived Questions
  appendRtlSheet(
    wb,
    'الأسئلة المؤرشفة',
    ARCHIVED_QUESTIONS.map((a) => ({
      المعرف: a.id,
      السؤال_الأصلي: a.original_id,
      التصنيف: a.category,
      نص_السؤال: a.question,
      سبب_الأرشفة: a.archive_reason,
    }))
  );

  // 25. Invoices (Locked to قيد التسليم)
  const invoices = getInvoicesLocal();
  appendRtlSheet(
    wb,
    'الفواتير (قيد التسليم)',
    invoices.map((inv) => ({
      رقم_الفاتورة: inv.invoice_no,
      البيان: inv.title,
      التاريخ: inv.issue_date || '—',
      قبل_الضريبة: maskCost(inv.subtotal),
      الضريبة: maskCost(inv.vat),
      الإجمالي: maskCost(inv.total),
      ضريبية_ETA: inv.is_tax_invoice ? inv.eta_uuid || 'نعم' : 'لا',
      حالة_التسليم: 'قيد التسليم',
      ملاحظات: inv.notes || '—',
    }))
  );

  // 26. Suppliers
  const suppliers = getSuppliersLocal();
  appendRtlSheet(
    wb,
    `الموردون (${suppliers.length})`,
    suppliers.map((s) => ({
      المعرف: s.id,
      الاسم: s.name,
      الرقم_الضريبي: s.tax_id || '—',
      التصنيف: s.category,
      المسؤول: s.contact_name || '—',
      الهاتف: s.phone || '—',
      البريد: s.email || '—',
      ملاحظات: s.notes || '—',
    }))
  );

  // 27. Payment Schedule (WE Quarterly)
  const paySchedule = getPaymentScheduleLocal();
  appendRtlSheet(
    wb,
    'جدول الدفعات WE',
    paySchedule.map((p) => ({
      المعرف: p.id,
      المورد: p.vendor,
      المرجع: p.reference,
      البند: p.title,
      القسط_ج_م: maskCost(p.installment_amount),
      الدورة: p.cycle,
      تاريخ_الاستحقاق: p.due_date || 'غير محدد (يلزم تفعيل فعلي)',
      الحالة: p.status,
      ملاحظات: p.notes || '—',
    }))
  );

  // 28. SLA Agreements & Backup Jobs
  const slas = getSlaAgreementsLocal();
  const backups = getBackupJobsLocal();
  appendRtlSheet(
    wb,
    'SLA والنسخ الاحتياطي',
    [
      ...slas.map((s) => ({
        النوع: 'اتفاقية مستوى الخدمة SLA',
        الجهة_أو_الوظيفة: `${s.provider_name} — ${s.service_name}`,
        المؤشر_أو_الجدولة: s.uptime_target_pct ? `${s.uptime_target_pct}% Uptime` : '—',
        الاستجابة_أو_الاحتفاظ: s.response_target_minutes ? `${s.response_target_minutes} دقيقة` : '—',
        الحالة: s.contract_ref || 'مجدول',
        الموقع_أو_الشرط: s.penalty_clause || '—',
        ملاحظات: s.notes || '—',
      })),
      ...backups.map((b) => ({
        النوع: 'خطة نسخ احتياطي',
        الجهة_أو_الوظيفة: `${b.job_name} (${b.target_system})`,
        المؤشر_أو_الجدولة: b.schedule_cron,
        الاستجابة_أو_الاحتفاظ: `${b.retention_days} يوم`,
        الحالة: b.last_status,
        الموقع_أو_الشرط: b.storage_location,
        ملاحظات: b.notes || '—',
      })),
    ]
  );

  return wb;
}

export function downloadLatestExcelWorkbook(input: ExcelBuildInput = {}): void {
  const wb = buildLatestExcelWorkbook(input);
  XLSX.writeFile(wb, 'NOUB_CRM_Meshawir_Latest.xlsx', { compression: true });
}
