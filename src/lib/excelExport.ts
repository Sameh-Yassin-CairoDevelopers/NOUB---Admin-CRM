import * as XLSX from 'xlsx';
import { getAppUsers } from './authPermissions';
import {
  getBackupJobsLocal,
  getDecisionsLogLocal,
  getInvoicesLocal,
  getLedgerEntriesLocal,
  getMasterRegistryLocal,
  getPaymentScheduleLocal,
  getSlaAgreementsLocal,
  getSuppliersLocal,
  getTaskAssignmentsLocal,
  normalizeUnifiedTaskStatus,
} from './dataService';
import type { AnyRecord, MarketingTopicItem, TableId } from '../types/crm';

export interface ExcelBuildInput {
  crmDb?: Partial<Record<TableId, AnyRecord[]>>;
  projectTasks?: AnyRecord[];
  rackDevices?: AnyRecord[];
  rackPorts?: AnyRecord[];
  verificationItems?: AnyRecord[];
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
  const canViewCosts = input.canViewCosts !== false;
  const maskCost = (val: unknown) => (canViewCosts ? (val ?? '') : 'مخفي حسب الصلاحية');

  const appsList = db.apps || [];
  const deliverablesList = db.deliverables || [];
  const appNameById = new Map(appsList.map((a) => [a.id, a.name]));

  // 1. Telecom Lines
  const telecomRows = db.telecom_lines || [];
  appendRtlSheet(
    wb,
    `الاتصالات (${telecomRows.length})`,
    telecomRows.map((r) => ({
      الاسم_والوصف: r.name || '',
      النوع: r.kind || '',
      الرقم_أو_المرجع: r.number || '',
      الخدمة: r.service || '',
      المزود: r.provider || '',
      الباقة: r.plan || '',
      دورة_السداد: r.cycle || '',
      المبلغ: maskCost(r.amount),
      تاريخ_الاستحقاق: r.due_date || '',
      ملاحظات: r.notes || '',
    }))
  );

  // 2. Domains & Hosting
  const domainRows = db.domains || [];
  appendRtlSheet(
    wb,
    `الدومينات (${domainRows.length})`,
    domainRows.map((d) => ({
      الدومين_أو_الخدمة: d.name || '',
      النوع: d.kind || '',
      المزود: d.provider || '',
      تاريخ_الاشتراك: d.start_date || '',
      الدورة: d.cycle || '',
      المبلغ: maskCost(d.amount),
      التجديد_القادم: d.due_date || '',
      تجديد_تلقائي: d.auto_renew ? 'نعم' : 'لا',
      ملاحظات: d.notes || '',
    }))
  );

  // 3. Wanted Domains
  const wantedRows = db.wanted_domains || [];
  appendRtlSheet(
    wb,
    `دومينات مطلوبة (${wantedRows.length})`,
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

  // 4. API Keys & Services
  const apiKeyRows = (db.api_keys || []).map((k) => ({
    المزود: k.provider || '',
    الخدمة: k.service || '',
    التطبيق: k.site || '',
    البيئة: k.env || '',
    اسم_المفتاح: k.key_label || '',
    مكان_الحفظ: k.secret_location || '',
    الفوترة: k.billing || '',
  }));
  appendRtlSheet(wb, 'مفاتيح API', apiKeyRows);

  // 5. Portals & Sites
  const siteRows = (db.sites || []).map((s) => ({
    الاسم: s.name || '',
    الرابط: s.url || '',
    الغرض: s.purpose || '',
    المزودون: s.providers || '',
    المسؤول: s.it_owner || '',
    الحالة: s.pwd_type || '',
  }));
  appendRtlSheet(wb, 'المواقع والبوابات', siteRows);

  // 6. Invoices & Payments
  const paymentRows = db.payments || [];
  const liveInvoices = getInvoicesLocal();
  const combinedFinanceRows = [
    ...liveInvoices.map((inv) => ({
      المصدر: 'فاتورة / أمر شراء',
      رقم_المرجع: inv.invoice_no,
      البيان: inv.title,
      التاريخ: inv.issue_date || '—',
      قبل_الضريبة: maskCost(inv.subtotal),
      الضريبة: maskCost(inv.vat),
      الإجمالي: maskCost(inv.total),
      ضريبية: inv.is_tax_invoice ? inv.eta_uuid || 'ضريبية' : 'غير ضريبية',
      الحالة: inv.delivery_status,
    })),
    ...paymentRows.map((p) => ({
      المصدر: 'سجل السداد',
      رقم_المرجع: p.ref || '—',
      البيان: p.item || '',
      التاريخ: p.paid_on || '',
      قبل_الضريبة: maskCost(p.amount ?? 0),
      الضريبة: canViewCosts ? 0 : 'مخفي حسب الصلاحية',
      الإجمالي: maskCost(p.amount ?? 0),
      ضريبية: p.method || '—',
      الحالة: p.notes || 'مسجل',
    })),
  ];
  appendRtlSheet(wb, 'الفواتير والسداد', combinedFinanceRows);

  // 7. Deliverables & Apps
  appendRtlSheet(
    wb,
    'المشاريع والتسليمات',
    deliverablesList.map((d) => ({
      التطبيق_أو_المشروع: appNameById.get(d.app_id) || d.app_id || '',
      المرحلة: d.stage || '',
      البند: d.item || '',
      المسؤول: d.owner || '',
      المستهدف: d.end_date || d.received_on || '',
      نسبة_القبول: d.acceptance || '',
      الحالة: d.status || '',
      ملاحظات: d.notes || '',
    }))
  );

  // 8. Project Tasks
  const projectTasks = input.projectTasks || [];
  appendRtlSheet(
    wb,
    `مهام المشاريع (${projectTasks.length})`,
    projectTasks.map((t) => ({
      رقم_المهمة: t.task_number || '',
      المشروع: t.project_id || '',
      المحور: t.category || '',
      العنوان: t.title || '',
      الأولوية: t.priority || '',
      الحالة: normalizeUnifiedTaskStatus(t.status),
      تاريخ_الاستحقاق: t.due_date || '—',
      المسؤول: t.assigned_to || '',
      التفاصيل: t.description || '',
    }))
  );

  // 9. Rack Ports
  const rackDevices = input.rackDevices || [];
  const rackPorts = input.rackPorts || [];
  const deviceNameById = new Map(
    rackDevices.map((d) => [d.id, `${d.arabic_name || d.model_name || d.id} (U${d.u_position_start ?? ''})`])
  );
  appendRtlSheet(
    wb,
    'الراك والمنافذ',
    rackPorts.map((p) => ({
      الجهاز: deviceNameById.get(p.device_id) || p.device_id || '',
      المنفذ: p.port_number ?? '',
      التسمية: p.label || '',
      الحالة: p.status || '',
      الجهاز_المتصل: p.connected_device || '',
      الموقع_أو_المستخدم: p.user_endpoint || '',
      IP: p.ip_address || '',
      VLAN: p.vlan_name || '',
      VLAN_ID: p.vlan_id ?? '',
      السرعة: p.speed_duplex || '',
      ملاحظات: p.notes || '',
    }))
  );

  // 10. Verification Checks
  const verItems = input.verificationItems || [];
  appendRtlSheet(
    wb,
    'مصفوفة التحقق',
    verItems.map((v) => ({
      رقم: v.num ?? '',
      المحور: v.category || '',
      البند: v.title || '',
      الحالة: v.status || '',
      السياق: v.contextNote || '',
      ملاحظة_التحقق: v.verificationNote || '—',
    }))
  );

  // 11. Approved Company Records
  const approvedRecords = getMasterRegistryLocal();
  appendRtlSheet(
    wb,
    `بيانات الشركة المعتمدة (${approvedRecords.length})`,
    approvedRecords.map((r) => ({
      المعرف: r.id,
      القسم: r.category || r.section || '',
      البيان: r.title || '',
      الملخص: r.valueSummary || r.description || '',
      الحالة: r.status || 'معتمد',
    }))
  );

  // 12. Marketing Topics
  const mktTopics = input.marketingTopics || [];
  appendRtlSheet(
    wb,
    'مواضيع التسويق',
    mktTopics.map((t) => ({
      رقم: t.topicNumber,
      العنوان: t.title,
      المشروع_المستهدف: t.targetApp,
      الشهر: t.rolloutMonth,
      المسؤول: t.owner,
      الحالة: t.status,
      ملاحظات: t.notes,
    }))
  );

  // 13. RBAC Users
  const appUsers = getAppUsers();
  appendRtlSheet(
    wb,
    `المستخدمون والصلاحيات (${appUsers.length})`,
    appUsers.map((u) => ({
      اسم_المستخدم: u.username,
      الاسم_المعروض: u.displayLabel,
      القسم: u.department || '',
      الفئة_الوظيفية: u.roleCategory || u.rolePreset,
      الحالة: u.active ? 'نشط' : 'موقوف',
      صلاحية_الإضافة: u.canAdd ? 'نعم' : 'لا',
      صلاحية_التعديل: u.canEdit ? 'نعم' : 'لا',
      صلاحية_التصدير: u.canExport ? 'نعم' : 'لا',
      عرض_التكاليف: u.canViewCosts ? 'نعم' : 'لا',
      الشاشات_المسموحة: u.allowedViews.join(' · '),
    }))
  );

  // 14. Task Assignments
  const taskAssignments = getTaskAssignmentsLocal();
  appendRtlSheet(
    wb,
    `المهام الموزعة (${taskAssignments.length})`,
    taskAssignments.map((a) => ({
      المهمة: a.taskTitle,
      القسم: a.category,
      المكلف: a.assigneeName,
      المسؤول_المسند: a.assignedBy,
      الأولوية: a.priority,
      الحالة: normalizeUnifiedTaskStatus(a.status),
      الاستحقاق: a.dueDate || '—',
      ملاحظات: a.notificationNote,
      تاريخ_الإسناد: a.createdAt,
    }))
  );

  // 15. General Ledger
  const ledgerRows = getLedgerEntriesLocal();
  appendRtlSheet(
    wb,
    `الدفتر العام (${ledgerRows.length})`,
    ledgerRows.map((gl) => ({
      رقم_القيد: gl.entryNo,
      التاريخ: gl.entryDate,
      النوع: gl.entryType,
      النطاق: gl.appScope,
      الحساب: gl.accountName,
      البيان: gl.description,
      مدين: maskCost(gl.debitEgp),
      دائن: maskCost(gl.creditEgp),
      المرجع: gl.invoiceRef || '—',
      الحالة: gl.status,
      المسجل: gl.recordedBy,
    }))
  );

  // 16. Suppliers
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

  // 17. Payment Schedule & SLA & Backup Jobs
  const paySchedule = getPaymentScheduleLocal();
  appendRtlSheet(
    wb,
    'الدفعات المجدولة',
    paySchedule.map((p) => ({
      المعرف: p.id,
      المورد: p.vendor,
      المرجع: p.reference,
      البند: p.title,
      القسط: maskCost(p.installment_amount),
      الدورة: p.cycle,
      تاريخ_الاستحقاق: p.due_date || 'غير محدد',
      الحالة: p.status,
      ملاحظات: p.notes || '—',
    }))
  );

  const slas = getSlaAgreementsLocal();
  const backups = getBackupJobsLocal();
  appendRtlSheet(
    wb,
    'SLA والنسخ الاحتياطي',
    [
      ...slas.map((s) => ({
        النوع: 'SLA',
        الجهة_أو_الوظيفة: `${s.provider_name} — ${s.service_name}`,
        المؤشر_أو_الجدولة: s.uptime_target_pct ? `${s.uptime_target_pct}%` : '—',
        الاستجابة_أو_الاحتفاظ: s.response_target_minutes ? `${s.response_target_minutes} دقيقة` : '—',
        الحالة: s.contract_ref || 'مجدول',
        ملاحظات: s.notes || '—',
      })),
      ...backups.map((b) => ({
        النوع: 'نسخ احتياطي',
        الجهة_أو_الوظيفة: `${b.job_name} (${b.target_system})`,
        المؤشر_أو_الجدولة: b.schedule_cron,
        الاستجابة_أو_الاحتفاظ: `${b.retention_days} يوم`,
        الحالة: b.last_status,
        ملاحظات: b.notes || '—',
      })),
    ]
  );

  // 18. Decisions Log
  const decisions = getDecisionsLogLocal();
  appendRtlSheet(
    wb,
    `سجل القرارات (${decisions.length})`,
    decisions.map((d) => ({
      المعرف: d.id,
      القسم: d.category,
      الموضوع: d.question_text,
      القرار: d.selected_option,
      ملاحظات: d.custom_answer || '—',
      صاحب_القرار: d.decided_by,
      التاريخ: d.decided_at,
    }))
  );

  return wb;
}

export function downloadLatestExcelWorkbook(input: ExcelBuildInput = {}): void {
  const wb = buildLatestExcelWorkbook(input);
  XLSX.writeFile(wb, 'NOUB_CRM_Export.xlsx', { compression: true });
}
