import { getSupabaseClient, hasSupabaseConfig } from './supabase';
import type {
  AppUserAccount,
  CompanyApprovedRecord,
  CompanySettings,
  InfraHandoverStep,
  TaskAssignmentRecord,
} from '../types/crm';

export function isDirectSupabaseAvailable(): boolean {
  return hasSupabaseConfig();
}

function toUserRow(u: AppUserAccount) {
  return {
    id: u.id,
    company_id: u.companyId || 'default-company',
    username: u.username,
    display_label: u.displayLabel,
    job_title: u.jobTitle || '',
    department: u.department || '',
    role_category: u.roleCategory || 'employee',
    role_preset: u.rolePreset || 'cs',
    account_type: u.accountType || 'internal',
    linked_partner_id: u.linkedPartnerId || '',
    linked_partner_code: u.linkedPartnerCode || '',
    voip_ext: u.voipExt || '',
    phone: u.phone || '',
    zoho_email: u.zohoEmail || '',
    assigned_device: u.assignedDevice || '',
    admin_note: u.adminNote || '',
    active: u.active !== false,
    is_super_admin: Boolean(u.isSuperAdmin),
    can_add: Boolean(u.canAdd),
    can_edit: Boolean(u.canEdit),
    can_export: Boolean(u.canExport),
    can_view_costs: Boolean(u.canViewCosts),
    can_view_admin_details: Boolean(u.canViewAdminDetails),
    can_approve_financials: Boolean(u.canApproveFinancials),
    allowed_views: Array.isArray(u.allowedViews) ? u.allowedViews : [],
    exportable_views: Array.isArray(u.exportableViews) ? u.exportableViews : [],
    granular_actions: Array.isArray(u.granularActions) ? u.granularActions : ['view'],
    view_permissions: u.viewPermissions ?? null,
    updated_at: u.updated_at || new Date().toISOString(),
  };
}

function fromUserRow(r: Record<string, any>): AppUserAccount {
  const isSameh = r.id === 'eng-sameh' || String(r.username || '').toLowerCase() === 'sameh';
  const isSa = Boolean(r.is_super_admin) || r.role_category === 'super_admin' || isSameh;
  const allowedViews = Array.isArray(r.allowed_views) ? r.allowed_views : [];
  return {
    id: String(r.id),
    companyId: String(r.company_id || 'default-company'),
    username: String(r.username || ''),
    password: '',
    displayLabel: String(r.display_label || r.username || ''),
    adminNote: String(r.admin_note || ''),
    jobTitle: String(r.job_title || ''),
    department: String(r.department || ''),
    roleCategory: isSa ? 'super_admin' : (r.role_category || 'employee'),
    rolePreset: isSa ? 'owner_exec' : (r.role_preset || 'cs'),
    accountType: r.account_type || 'internal',
    linkedPartnerId: r.linked_partner_id || undefined,
    linkedPartnerCode: r.linked_partner_code || undefined,
    voipExt: r.voip_ext || undefined,
    phone: r.phone || undefined,
    zohoEmail: r.zoho_email || undefined,
    assignedDevice: r.assigned_device || undefined,
    active: r.active !== false,
    isSuperAdmin: isSa,
    canAdd: isSa ? true : Boolean(r.can_add),
    canEdit: isSa ? true : Boolean(r.can_edit),
    canExport: isSa ? true : Boolean(r.can_export),
    canViewCosts: isSa ? true : Boolean(r.can_view_costs),
    canViewAdminDetails: isSa ? true : Boolean(r.can_view_admin_details),
    canApproveFinancials: isSa ? true : Boolean(r.can_approve_financials),
    allowedViews,
    exportableViews: Array.isArray(r.exportable_views) ? r.exportable_views : [],
    granularActions: Array.isArray(r.granular_actions) ? r.granular_actions : ['view'],
    viewPermissions: r.view_permissions || undefined,
    updated_at: r.updated_at || undefined,
  };
}

export async function sbFetchUsers(): Promise<AppUserAccount[] | null> {
  if (!hasSupabaseConfig()) return null;
  try {
    const client = getSupabaseClient();
    const { data, error } = await client.from('app_users').select('*');
    if (error || !Array.isArray(data)) return null;
    return data
      .filter((r) => {
        const id = String(r.id || '');
        const un = String(r.username || '').toLowerCase();
        return id !== 'usr-sa-5b9ee041' && id !== 'usr-sa-zzz' && un !== 'zzz';
      })
      .map(fromUserRow);
  } catch {
    return null;
  }
}

export async function sbUpsertUser(user: AppUserAccount): Promise<AppUserAccount | null> {
  if (!hasSupabaseConfig()) return null;
  try {
    const client = getSupabaseClient();
    const row = toUserRow(user);
    const { data, error } = await client.from('app_users').upsert(row, { onConflict: 'id' }).select('*').single();
    if (error || !data) return null;
    return fromUserRow(data);
  } catch {
    return null;
  }
}

export async function sbFetchCompanySettings(): Promise<Partial<CompanySettings> | null> {
  if (!hasSupabaseConfig()) return null;
  try {
    const client = getSupabaseClient();
    const { data, error } = await client.from('company_settings').select('*').limit(1).maybeSingle();
    if (error || !data) return null;
    return {
      id: data.id,
      companyId: data.company_id,
      companyName: data.company_name,
      companyTagline: data.company_tagline,
      legalName: data.legal_name,
      taxId: data.tax_id,
      commercialRegister: data.commercial_register,
      primaryDomain: data.primary_domain,
      hqLabel: data.hq_label,
      currencyCode: data.currency_code,
      timezone: data.timezone,
      logoUrl: data.logo_url,
      departments: data.departments || [],
      branches: data.branches || [],
      projects: data.projects || [],
      initialized: Boolean(data.initialized),
      updatedBy: data.updated_by || '',
      updatedAt: data.updated_at || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export async function sbUpsertCompanySettings(cs: CompanySettings): Promise<boolean> {
  if (!hasSupabaseConfig()) return false;
  try {
    const client = getSupabaseClient();
    const { error } = await client.from('company_settings').upsert(
      {
        id: cs.id || 'default',
        company_id: cs.companyId || 'default-company',
        company_name: cs.companyName,
        company_tagline: cs.companyTagline || '',
        legal_name: cs.legalName || '',
        tax_id: cs.taxId || '',
        commercial_register: cs.commercialRegister || '',
        primary_domain: cs.primaryDomain || '',
        hq_label: cs.hqLabel || '',
        currency_code: cs.currencyCode || 'EGP',
        timezone: cs.timezone || 'Africa/Cairo',
        logo_url: cs.logoUrl || '',
        departments: cs.departments || [],
        branches: cs.branches || [],
        projects: cs.projects || [],
        initialized: Boolean(cs.initialized),
        updated_by: cs.updatedBy || '',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

function fromTaskRow(r: Record<string, any>): TaskAssignmentRecord {
  return {
    id: String(r.id),
    companyId: r.company_id || 'default-company',
    sourceArchiveId: r.source_archive_id ?? null,
    sourceQuestionId: r.source_question_id ?? null,
    taskTitle: String(r.task_title || ''),
    category: String(r.category || ''),
    priority: r.priority || 'متوسطة',
    status: r.status || 'جاري',
    progressPct: typeof r.progress_pct === 'number' ? r.progress_pct : 0,
    assigneeUserId: String(r.assignee_user_id || 'eng-sameh'),
    assigneeName: String(r.assignee_name || 'سامح'),
    assigneeUserIds: Array.isArray(r.assignee_user_ids) ? r.assignee_user_ids : [String(r.assignee_user_id || 'eng-sameh')],
    assignedBy: String(r.assigned_by || 'سامح'),
    assignedToSuperadmin: Boolean(r.assigned_to_superadmin),
    notificationNote: String(r.notification_note || ''),
    assigneeResponseNote: String(r.assignee_response_note || ''),
    executionUpdates: Array.isArray(r.execution_updates) ? r.execution_updates : [],
    checklistItems: Array.isArray(r.checklist_items) ? r.checklist_items : [],
    startDate: r.start_date ?? null,
    deferredUntil: r.deferred_until ?? null,
    autoStartedAt: r.auto_started_at ?? null,
    dueDate: r.due_date ?? null,
    cancellationReason: r.cancellation_reason || '',
    reactivatedCount: typeof r.reactivated_count === 'number' ? r.reactivated_count : 0,
    createdAt: r.created_at || new Date().toISOString(),
    updatedAt: r.updated_at || new Date().toISOString(),
  };
}

function toTaskRow(t: TaskAssignmentRecord) {
  return {
    id: t.id,
    company_id: t.companyId || 'default-company',
    source_archive_id: t.sourceArchiveId ?? null,
    source_question_id: t.sourceQuestionId ?? null,
    task_title: t.taskTitle,
    category: t.category || '',
    priority: t.priority || 'متوسطة',
    status: t.status || 'جاري',
    progress_pct: typeof t.progressPct === 'number' ? t.progressPct : t.status === 'مكتمل' ? 100 : 0,
    assignee_user_id: t.assigneeUserId || 'eng-sameh',
    assignee_name: t.assigneeName || 'سامح',
    assignee_user_ids: Array.isArray(t.assigneeUserIds) ? t.assigneeUserIds : [t.assigneeUserId || 'eng-sameh'],
    assigned_by: t.assignedBy || 'سامح',
    assigned_to_superadmin: Boolean(t.assignedToSuperadmin),
    notification_note: t.notificationNote || '',
    assignee_response_note: t.assigneeResponseNote || '',
    execution_updates: Array.isArray(t.executionUpdates) ? t.executionUpdates : [],
    checklist_items: Array.isArray(t.checklistItems) ? t.checklistItems : [],
    start_date: t.startDate ?? null,
    deferred_until: t.deferredUntil ?? null,
    auto_started_at: t.autoStartedAt ?? null,
    due_date: t.dueDate ?? null,
    cancellation_reason: t.cancellationReason || '',
    reactivated_count: t.reactivatedCount || 0,
    created_at: t.createdAt || new Date().toISOString(),
    updated_at: t.updatedAt || new Date().toISOString(),
  };
}

export async function sbFetchTasks(): Promise<TaskAssignmentRecord[] | null> {
  if (!hasSupabaseConfig()) return null;
  try {
    const client = getSupabaseClient();
    const { data, error } = await client.from('task_assignments').select('*');
    if (error || !Array.isArray(data)) return null;
    return data.map(fromTaskRow);
  } catch {
    return null;
  }
}

export async function sbUpsertTask(t: TaskAssignmentRecord): Promise<boolean> {
  if (!hasSupabaseConfig()) return false;
  try {
    const client = getSupabaseClient();
    const { error } = await client.from('task_assignments').upsert(toTaskRow(t), { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

export async function sbDeleteTask(id: string): Promise<boolean> {
  if (!hasSupabaseConfig()) return false;
  try {
    const client = getSupabaseClient();
    const { error } = await client.from('task_assignments').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

export async function sbFetchApprovedRecords(): Promise<CompanyApprovedRecord[] | null> {
  if (!hasSupabaseConfig()) return null;
  try {
    const client = getSupabaseClient();
    const { data, error } = await client
      .from('company_approved_records')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error || !Array.isArray(data)) return null;
    return data.map((r: any) => ({
      id: String(r.id),
      companyId: r.company_id || 'default-company',
      recordNumber: r.record_number,
      sortOrder: r.sort_order,
      section: r.section,
      title: r.title,
      valueSummary: r.value_summary || '',
      structuredData: r.structured_data || {},
      sourceArchiveId: r.source_archive_id ?? null,
      sourceQuestionId: r.source_question_id ?? null,
      approvedBy: r.approved_by || '',
      approvedAt: r.approved_at || '',
      updatedAt: r.updated_at || '',
    }));
  } catch {
    return null;
  }
}

export async function sbUpsertApprovedRecord(r: CompanyApprovedRecord): Promise<boolean> {
  if (!hasSupabaseConfig()) return false;
  try {
    const client = getSupabaseClient();
    const { error } = await client.from('company_approved_records').upsert(
      {
        id: r.id,
        company_id: r.companyId || 'default-company',
        record_number: r.recordNumber || 1,
        sort_order: r.sortOrder || 10,
        section: r.section,
        title: r.title,
        value_summary: r.valueSummary || '',
        structured_data: r.structuredData || {},
        source_archive_id: r.sourceArchiveId ?? null,
        source_question_id: r.sourceQuestionId ?? null,
        approved_by: r.approvedBy || 'سامح',
        approved_at: r.approvedAt || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function sbDeleteApprovedRecord(id: string): Promise<boolean> {
  if (!hasSupabaseConfig()) return false;
  try {
    const client = getSupabaseClient();
    const { error } = await client.from('company_approved_records').delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}

function mapTableRowFromDb(table: string, row: Record<string, any>): Record<string, any> {
  if (table === 'infra_handover_timeline') {
    const r: InfraHandoverStep = {
      id: String(row.id),
      orderNum: Number(row.order_num ?? 1),
      phaseTag: String(row.phase_tag || ''),
      title: String(row.title || ''),
      details: String(row.details || ''),
      category: row.category || 'تأسيس_وغرفة',
      owner: String(row.owner || 'سامح'),
      status: row.status || 'لم يبدأ',
      progressPct: Number(row.progress_pct ?? 0),
      relatedAsset: row.related_asset || '',
      company_id: row.company_id || 'default-company',
      updated_at: row.updated_at || '',
    };
    return r;
  }
  if (table === 'invoices' || table === 'payments') {
    return {
      ...row,
      ownerApprovalStatus: row.owner_approval_status ?? row.ownerApprovalStatus,
      ownerApprovedBy: row.owner_approved_by ?? row.ownerApprovedBy,
      ownerApprovedAt: row.owner_approved_at ?? row.ownerApprovedAt,
      ownerApprovalNote: row.owner_approval_note ?? row.ownerApprovalNote,
    };
  }
  if (table === 'ledger_entries') {
    return {
      ...row,
      entryNo: row.entry_no ?? row.entryNo,
      entryDate: row.entry_date ?? row.entryDate,
      entryType: row.entry_type ?? row.entryType,
      accountName: row.account_name ?? row.accountName,
      appScope: row.app_scope ?? row.appScope,
      debitEgp: Number(row.debit_egp ?? row.debitEgp ?? 0),
      creditEgp: Number(row.credit_egp ?? row.creditEgp ?? 0),
      invoiceRef: row.invoice_ref ?? row.invoiceRef,
      recordedBy: row.recorded_by ?? row.recordedBy,
      ownerApprovalStatus: row.owner_approval_status ?? row.ownerApprovalStatus,
      ownerApprovedBy: row.owner_approved_by ?? row.ownerApprovedBy,
      ownerApprovedAt: row.owner_approved_at ?? row.ownerApprovedAt,
      ownerApprovalNote: row.owner_approval_note ?? row.ownerApprovalNote,
    };
  }
  if (table === 'marketing_topics') {
    return {
      id: row.id,
      topicNumber: Number(row.topic_number ?? 1),
      title: row.title,
      targetApp: row.target_app || '4B',
      rolloutMonth: row.rollout_month || '',
      owner: row.owner || '',
      status: row.status || 'معلق',
      notes: row.notes || '',
      updated_at: row.updated_at,
    };
  }
  if (table === 'partners_4b') {
    return {
      ...row,
      partnerCode: row.partner_code ?? row.partnerCode,
      nameAr: row.name_ar ?? row.nameAr,
      nameEn: row.name_en ?? row.nameEn,
      categoryId: row.category_id ?? row.categoryId,
      tierId: row.tier_id ?? row.tierId,
      contactPerson: row.contact_person ?? row.contactPerson,
      accountManagerName: row.account_manager_name ?? row.accountManagerName,
      partnerStaff: row.partner_staff ?? row.partnerStaff,
      linkedUserId: row.linked_user_id ?? row.linkedUserId,
      linkedUsername: row.linked_username ?? row.linkedUsername,
      inspectionsCount: row.inspections_count ?? row.inspectionsCount ?? 0,
      createdAt: row.created_at ?? row.createdAt,
    };
  }
  if (table === 'partner_vehicle_inspections') {
    return {
      ...row,
      inspectionCode: row.inspection_code ?? row.inspectionCode,
      partnerId: row.partner_id ?? row.partnerId,
      partnerCode: row.partner_code ?? row.partnerCode,
      partnerName: row.partner_name ?? row.partnerName,
      branchName: row.branch_name ?? row.branchName,
      captainName: row.captain_name ?? row.captainName,
      captainPhone: row.captain_phone ?? row.captainPhone,
      plateNumber: row.plate_number ?? row.plateNumber,
      vehicleMake: row.vehicle_make ?? row.vehicleMake,
      vehicleModel: row.vehicle_model ?? row.vehicleModel,
      vehicleYear: row.vehicle_year ?? row.vehicleYear,
      vehicleClass: row.vehicle_class ?? row.vehicleClass,
      technicianNotes: row.technician_notes ?? row.technicianNotes,
      adminReviewStatus: row.admin_review_status ?? row.adminReviewStatus,
      adminReviewNote: row.admin_review_note ?? row.adminReviewNote,
      reviewedBy: row.reviewed_by ?? row.reviewedBy,
      createdAt: row.created_at ?? row.createdAt,
    };
  }
  if (table === 'approval_requests') {
    return {
      ...row,
      requestCode: row.request_code ?? row.requestCode,
      businessUnit: row.business_unit ?? row.businessUnit,
      requestType: row.request_type ?? row.requestType,
      amountEgp: Number(row.amount_egp ?? row.amountEgp ?? 0),
      requesterUserId: row.requester_user_id ?? row.requesterUserId,
      requesterName: row.requester_name ?? row.requesterName,
      requesterDepartment: row.requester_department ?? row.requesterDepartment,
      targetApproverRole: row.target_approver_role ?? row.targetApproverRole,
      decisionNote: row.decision_note ?? row.decisionNote,
      decidedBy: row.decided_by ?? row.decidedBy,
      decidedAt: row.decided_at ?? row.decidedAt,
      createdAt: row.created_at ?? row.createdAt,
      updatedAt: row.updated_at ?? row.updatedAt,
    };
  }
  if (table === 'legal_records') {
    return {
      ...row,
      refCode: row.ref_code ?? row.refCode,
      departmentScope: row.department_scope ?? row.departmentScope,
      issueDate: row.issue_date ?? row.issueDate,
      expiryDate: row.expiry_date ?? row.expiryDate,
      counselName: row.counsel_name ?? row.counselName,
      bodyText: row.body_text ?? row.bodyText,
      updatedAt: row.updated_at ?? row.updatedAt,
    };
  }
  if (table === 'operations_cases') {
    return {
      ...row,
      caseCode: row.case_code ?? row.caseCode,
      assigneeName: row.assignee_name ?? row.assigneeName,
      reporterOrClient: row.reporter_or_client ?? row.reporterOrClient,
      slaTargetHours: Number(row.sla_target_hours ?? row.slaTargetHours ?? 24),
      createdAt: row.created_at ?? row.createdAt,
      updatedAt: row.updated_at ?? row.updatedAt,
    };
  }
  if (table === 'documents') {
    return {
      ...row,
      docCode: row.doc_code ?? row.docCode,
      linkedEntityType: row.linked_entity_type ?? row.linkedEntityType,
      linkedEntityRef: row.linked_entity_ref ?? row.linkedEntityRef,
      fileName: row.file_name ?? row.fileName,
      mimeType: row.mime_type ?? row.mimeType,
      fileSizeLabel: row.file_size_label ?? row.fileSizeLabel,
      contentPreview: row.content_preview ?? row.contentPreview,
      uploadedBy: row.uploaded_by ?? row.uploadedBy,
      uploadedAt: row.uploaded_at ?? row.uploadedAt,
      updatedAt: row.updated_at ?? row.updatedAt,
      accessLog: row.access_log ?? row.accessLog ?? [],
    };
  }
  if (table === 'floor_plan') {
    return {
      ...row,
      voipPoints: row.voip_points ?? row.voipPoints ?? [],
      openHallWorkstations: row.open_hall_workstations ?? row.openHallWorkstations ?? [],
    };
  }
  if (table === 'meshawir_rack_devices') {
    return {
      ...row,
      u_position_start: row.u_position ?? row.u_position_start ?? 1,
    };
  }
  return row;
}

function mapTableRowToDb(table: string, row: Record<string, any>): Record<string, any> {
  if (table === 'infra_handover_timeline') {
    return {
      id: row.id,
      order_num: Number(row.orderNum ?? row.order_num ?? 1),
      phase_tag: row.phaseTag ?? row.phase_tag ?? '',
      title: row.title || '',
      details: row.details || '',
      category: row.category || 'تأسيس_وغرفة',
      owner: row.owner || 'سامح',
      status: row.status || 'لم يبدأ',
      progress_pct: Number(row.progressPct ?? row.progress_pct ?? 0),
      related_asset: row.relatedAsset ?? row.related_asset ?? '',
      company_id: row.company_id || 'default-company',
      updated_at: new Date().toISOString(),
    };
  }
  if (table === 'invoices') {
    const out: Record<string, any> = {
      id: row.id,
      company_id: row.company_id || 'default-company',
      invoice_no: row.invoice_no || '',
      title: row.title || '',
      supplier_id: row.supplier_id ?? null,
      issue_date: row.issue_date || '',
      subtotal: Number(row.subtotal ?? 0),
      vat: Number(row.vat ?? 0),
      total: Number(row.total ?? 0),
      is_tax_invoice: Boolean(row.is_tax_invoice),
      eta_uuid: row.eta_uuid || '',
      delivery_status: row.delivery_status || 'قيد المراجعة',
      notes: row.notes || '',
      owner_approval_status: row.ownerApprovalStatus ?? row.owner_approval_status ?? 'pending_owner_approval',
      owner_approved_by: row.ownerApprovedBy ?? row.owner_approved_by ?? null,
      owner_approved_at: row.ownerApprovedAt ?? row.owner_approved_at ?? null,
      owner_approval_note: row.ownerApprovalNote ?? row.owner_approval_note ?? null,
    };
    return out;
  }
  if (table === 'payments') {
    return {
      id: row.id,
      paid_on: row.paid_on || '',
      item: row.item || '',
      amount: Number(row.amount ?? 0),
      method: row.method || '',
      ref: row.ref || '',
      notes: row.notes || '',
      owner_approval_status: row.ownerApprovalStatus ?? row.owner_approval_status ?? 'pending_owner_approval',
      owner_approved_by: row.ownerApprovedBy ?? row.owner_approved_by ?? null,
      owner_approved_at: row.ownerApprovedAt ?? row.owner_approved_at ?? null,
      owner_approval_note: row.ownerApprovalNote ?? row.owner_approval_note ?? null,
    };
  }
  if (table === 'ledger_entries') {
    return {
      id: row.id,
      company_id: row.company_id || 'default-company',
      entry_no: row.entryNo ?? row.entry_no ?? '',
      entry_date: row.entryDate ?? row.entry_date ?? '',
      entry_type: row.entryType ?? row.entry_type ?? '',
      account_name: row.accountName ?? row.account_name ?? '',
      app_scope: row.appScope ?? row.app_scope ?? 'عام',
      description: row.description || '',
      debit_egp: Number(row.debitEgp ?? row.debit_egp ?? 0),
      credit_egp: Number(row.creditEgp ?? row.credit_egp ?? 0),
      invoice_ref: row.invoiceRef ?? row.invoice_ref ?? '',
      status: row.status || 'مراجعة',
      recorded_by: row.recordedBy ?? row.recorded_by ?? '',
      owner_approval_status: row.ownerApprovalStatus ?? row.owner_approval_status ?? 'pending_owner_approval',
      owner_approved_by: row.ownerApprovedBy ?? row.owner_approved_by ?? null,
      owner_approved_at: row.ownerApprovedAt ?? row.owner_approved_at ?? null,
      owner_approval_note: row.ownerApprovalNote ?? row.owner_approval_note ?? null,
    };
  }
  if (table === 'marketing_topics') {
    return {
      id: row.id,
      topic_number: Number(row.topicNumber ?? 1),
      title: row.title || '',
      target_app: row.targetApp ?? '4B',
      rollout_month: row.rolloutMonth ?? '',
      owner: row.owner ?? '',
      status: row.status ?? 'معلق',
      notes: row.notes ?? '',
      updated_at: new Date().toISOString(),
    };
  }
  if (table === 'partners_4b') {
    return {
      id: row.id,
      company_id: row.company_id || 'default-company',
      partner_code: row.partnerCode ?? row.partner_code ?? '',
      name_ar: row.nameAr ?? row.name_ar ?? '',
      name_en: row.nameEn ?? row.name_en ?? '',
      category_id: row.categoryId ?? row.category_id ?? 'automotive',
      tier_id: row.tierId ?? row.tier_id ?? 'standard',
      status: row.status || 'active',
      contact_person: row.contactPerson ?? row.contact_person ?? '',
      phone: row.phone || '',
      email: row.email || '',
      governorate: row.governorate || '',
      address: row.address || '',
      account_manager_name: row.accountManagerName ?? row.account_manager_name ?? '',
      branches: row.branches || [],
      partner_staff: row.partnerStaff ?? row.partner_staff ?? [],
      linked_user_id: row.linkedUserId ?? row.linked_user_id ?? '',
      linked_username: row.linkedUsername ?? row.linked_username ?? '',
      inspections_count: Number(row.inspectionsCount ?? row.inspections_count ?? 0),
      created_at: row.createdAt ?? row.created_at ?? new Date().toISOString(),
    };
  }
  if (table === 'partner_vehicle_inspections') {
    return {
      id: row.id,
      company_id: row.company_id || 'default-company',
      inspection_code: row.inspectionCode ?? row.inspection_code ?? '',
      partner_id: row.partnerId ?? row.partner_id ?? '',
      partner_code: row.partnerCode ?? row.partner_code ?? '',
      partner_name: row.partnerName ?? row.partner_name ?? '',
      branch_name: row.branchName ?? row.branch_name ?? '',
      captain_name: row.captainName ?? row.captain_name ?? '',
      captain_phone: row.captainPhone ?? row.captain_phone ?? '',
      plate_number: row.plateNumber ?? row.plate_number ?? '',
      vehicle_make: row.vehicleMake ?? row.vehicle_make ?? '',
      vehicle_model: row.vehicleModel ?? row.vehicle_model ?? '',
      vehicle_year: row.vehicleYear ?? row.vehicle_year ?? '',
      vehicle_class: row.vehicleClass ?? row.vehicle_class ?? '',
      checks: row.checks || {},
      verdict: row.verdict || 'fit',
      photos: row.photos || [],
      technician_notes: row.technicianNotes ?? row.technician_notes ?? '',
      admin_review_status: row.adminReviewStatus ?? row.admin_review_status ?? 'pending_review',
      admin_review_note: row.adminReviewNote ?? row.admin_review_note ?? '',
      reviewed_by: row.reviewedBy ?? row.reviewed_by ?? '',
      created_at: row.createdAt ?? row.created_at ?? new Date().toISOString(),
    };
  }
  if (table === 'approval_requests') {
    return {
      id: row.id,
      request_code: row.requestCode ?? row.request_code ?? '',
      business_unit: row.businessUnit ?? row.business_unit ?? '',
      request_type: row.requestType ?? row.request_type ?? '',
      title: row.title || '',
      description: row.description || '',
      amount_egp: Number(row.amountEgp ?? row.amount_egp ?? 0),
      requester_user_id: row.requesterUserId ?? row.requester_user_id ?? '',
      requester_name: row.requesterName ?? row.requester_name ?? '',
      requester_department: row.requesterDepartment ?? row.requester_department ?? '',
      target_approver_role: row.targetApproverRole ?? row.target_approver_role ?? 'cfo',
      status: row.status || 'في انتظار الموافقة',
      decision_note: row.decisionNote ?? row.decision_note ?? '',
      decided_by: row.decidedBy ?? row.decided_by ?? '',
      decided_at: row.decidedAt ?? row.decided_at ?? '',
      created_at: row.createdAt ?? row.created_at ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }
  if (table === 'legal_records') {
    return {
      id: row.id,
      ref_code: row.refCode ?? row.ref_code ?? '',
      kind: row.kind || '',
      title: row.title || '',
      counterparty: row.counterparty || '',
      department_scope: row.departmentScope ?? row.department_scope ?? '',
      issue_date: row.issueDate ?? row.issue_date ?? '',
      expiry_date: row.expiryDate ?? row.expiry_date ?? '',
      status: row.status || '',
      counsel_name: row.counselName ?? row.counsel_name ?? '',
      summary: row.summary || '',
      body_text: row.bodyText ?? row.body_text ?? '',
      updated_at: new Date().toISOString(),
    };
  }
  if (table === 'operations_cases') {
    return {
      id: row.id,
      case_code: row.caseCode ?? row.case_code ?? '',
      domain: row.domain || '',
      category: row.category || '',
      title: row.title || '',
      description: row.description || '',
      priority: row.priority || '',
      status: row.status || '',
      assignee_name: row.assigneeName ?? row.assignee_name ?? '',
      reporter_or_client: row.reporterOrClient ?? row.reporter_or_client ?? '',
      sla_target_hours: Number(row.slaTargetHours ?? row.sla_target_hours ?? 24),
      created_at: row.createdAt ?? row.created_at ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
  }
  if (table === 'documents') {
    return {
      id: row.id,
      doc_code: row.docCode ?? row.doc_code ?? '',
      title: row.title || '',
      category: row.category || '',
      department: row.department || '',
      linked_entity_type: row.linkedEntityType ?? row.linked_entity_type ?? 'none',
      linked_entity_ref: row.linkedEntityRef ?? row.linked_entity_ref ?? '',
      confidentiality: row.confidentiality || '',
      version: Number(row.version ?? 1),
      file_name: row.fileName ?? row.file_name ?? '',
      mime_type: row.mimeType ?? row.mime_type ?? 'application/pdf',
      file_size_label: row.fileSizeLabel ?? row.file_size_label ?? '',
      content_preview: row.contentPreview ?? row.content_preview ?? '',
      uploaded_by: row.uploadedBy ?? row.uploaded_by ?? '',
      uploaded_at: row.uploadedAt ?? row.uploaded_at ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
      archived: Boolean(row.archived),
      access_log: row.accessLog ?? row.access_log ?? [],
    };
  }
  if (table === 'floor_plan') {
    return {
      id: row.id || 'maadi-hq-v1',
      company_id: row.company_id || 'default-company',
      version: Number(row.version ?? 1),
      rooms: row.rooms || [],
      devices: row.devices || [],
      cameras: row.cameras || [],
      voip_points: row.voipPoints ?? row.voip_points ?? [],
      open_hall_workstations: row.openHallWorkstations ?? row.open_hall_workstations ?? [],
      updated_at: new Date().toISOString(),
    };
  }
  if (table === 'meshawir_rack_devices') {
    const { u_position_start, ...rest } = row;
    return {
      ...rest,
      u_position: u_position_start ?? row.u_position ?? 1,
    };
  }
  return row;
}

const SUPABASE_DIRECT_TABLES = new Set([
  'apps',
  'deliverables',
  'team',
  'hardware_assets',
  'telecom_lines',
  'domains',
  'wanted_domains',
  'providers',
  'api_keys',
  'sites',
  'payments',
  'suppliers',
  'invoices',
  'payment_schedule',
  'sla_agreements',
  'backup_jobs',
  'documents',
  'legal_records',
  'operations_cases',
  'ledger_entries',
  'approval_requests',
  'marketing_topics',
  'partners_4b',
  'partner_vehicle_inspections',
  'decisions_log',
  'floor_plan',
  'meshawir_rack_devices',
  'meshawir_rack_ports',
  'infra_handover_timeline',
]);

export async function sbFetchTable(table: string): Promise<Record<string, any>[] | null> {
  if (!hasSupabaseConfig() || !SUPABASE_DIRECT_TABLES.has(table)) return null;
  try {
    const client = getSupabaseClient();
    const { data, error } = await client.from(table).select('*');
    if (error || !Array.isArray(data)) return null;
    return data.map((r) => mapTableRowFromDb(table, r));
  } catch {
    return null;
  }
}

export async function sbUpsertTableRow(table: string, row: Record<string, any>): Promise<boolean> {
  if (!hasSupabaseConfig() || !SUPABASE_DIRECT_TABLES.has(table)) return false;
  try {
    const client = getSupabaseClient();
    const mapped = mapTableRowToDb(table, row);
    const { error } = await client.from(table).upsert(mapped, { onConflict: 'id' });
    return !error;
  } catch {
    return false;
  }
}

export async function sbDeleteTableRow(table: string, id: string): Promise<boolean> {
  if (!hasSupabaseConfig() || !SUPABASE_DIRECT_TABLES.has(table)) return false;
  try {
    const client = getSupabaseClient();
    const { error } = await client.from(table).delete().eq('id', id);
    return !error;
  } catch {
    return false;
  }
}
