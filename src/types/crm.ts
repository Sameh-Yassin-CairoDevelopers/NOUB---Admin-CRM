export type FieldType = 'text' | 'num' | 'date' | 'list' | 'bool' | 'ref';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  bold?: boolean;
  due?: boolean;
  hiddenInGrid?: boolean;
  filterable?: boolean;
  options?: string[];
  refTable?: 'apps';
}

export interface TableDef {
  id: TableId;
  name: string;
  group: 'subscriptions' | 'apps' | 'finance' | 'infrastructure';
  description: string;
  fields: FieldDef[];
}

export type TableId =
  | 'hardware_assets'
  | 'telecom_lines'
  | 'domains'
  | 'wanted_domains'
  | 'providers'
  | 'api_keys'
  | 'sites'
  | 'payments'
  | 'apps'
  | 'deliverables'
  | 'team';

export interface DueRow {
  tableId?: TableId;
  cat: string;
  item: string;
  amount: number | null;
  due_date: string;
  days_left: number;
}

export interface AppRecord {
  id: string;
  created_at?: string;
  project_id?: string | null;
  name: string;
  description: string | null;
  platforms: string | null;
  start_date: string | null;
  launch_date: string | null;
  status: string | null;
  design_pct?: number;
  build_pct?: number;
}

export interface DeliverableRecord {
  id: string;
  created_at?: string;
  app_id: string;
  stage: string | null;
  item: string;
  owner: string | null;
  start_date: string | null;
  end_date: string | null;
  received_on: string | null;
  status: string | null;
  progress_pct?: number;
  acceptance: string | null;
  notes: string | null;
}

export interface TeamRecord {
  id: string;
  created_at?: string;
  app_id: string;
  level: string | null;
  title: string;
  person: string | null;
  party: string | null;
  job_status: string | null;
  reports_to: string | null;
  contact: string | null;
  duties: string | null;
}

export type AnyRecord = Record<string, any> & { id: string; created_at?: string };

export type ViewId =
  | 'dash'
  | 'dash-alerts'
  | 'dash-charts'
  | 'owner-briefing'
  | 'task-routing'
  | 'documents'
  | 'floorplan'
  | 'rack'
  | 'handover'
  | 'eco-4b'
  | 'eco-4b-b2b'
  | 'future-projects'
  | 'eco-infra'
  | 'eco-finance'
  | 'eco-ledger'
  | 'legal-workspace'
  | 'ops-workspace'
  | 'cs-workspace'
  | 'app-workspace'
  | 'approvals'
  | 'org-hub'
  | 'org-sop'
  | 'org-external'
  | 'marketing'
  | 'marketing-budget'
  | 'permissions'
  | 'settings'
  | 'settings-sync'
  | 'settings-alerts'
  | 'settings-audit'
  | 'broadnet-sms'
  | 'partners'
  | 'partner-inspections'
  | 'partner-accounts'
  | 'partner-portal'
  | 'archive-c'
  | 'archive-questions'
  | 'company-setup'
  | TableId;

export type RolePreset =
  | 'admin'
  | 'owner_exec'
  | 'gm'
  | 'cfo'
  | 'accounting'
  | 'app_4b_lead'
  | 'app_4b_ops'
  | 'marketing_head'
  | 'marketing_sub'
  | 'it'
  | 'apps'
  | 'ops'
  | 'cs'
  | 'finance'
  | 'hr'
  | 'legal'
  | 'external_partner'
  | 'field_partner'
  | 'custom';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'reject'
  | 'assign'
  | 'export'
  | 'import'
  | 'download'
  | 'upload'
  | 'print'
  | 'archive'
  | 'restore'
  | 'share'
  | 'manage_permissions';

export interface PermissionOverrideRule {
  id?: string;
  module: string;
  action: PermissionAction;
  granted: boolean;
  expiresAt?: string;
  reason?: string;
}

export interface ViewActionAccess {
  view: boolean;
  add: boolean;
  edit: boolean;
}

export interface AppUserAccount {
  id: string;
  username: string;
  password: string;
  mustChangePassword?: boolean;
  displayLabel: string;
  adminNote: string;
  jobTitle?: string;
  department?: string;
  accountType?: 'internal' | 'external_partner';
  linkedPartnerId?: string;
  linkedPartnerCode?: string;
  reportsTo?: string;
  joinedAt?: string;
  deactivatedAt?: string;
  zohoEmail?: string;
  phone?: string;
  voipExt?: string;
  assignedDevice?: string;
  rolePreset: RolePreset;
  roleCategory?: UserRoleCategory;
  isSuperAdmin?: boolean;
  companyId?: string;
  operationalZeroedAt?: string | null;
  active: boolean;
  allowedViews: ViewId[];
  exportableViews?: ViewId[];
  canAdd: boolean;
  canEdit: boolean;
  canExport: boolean;
  canViewCosts: boolean;
  canViewAdminDetails: boolean;
  canApproveFinancials?: boolean;
  granularActions?: PermissionAction[];
  permissionOverrides?: PermissionOverrideRule[];
  viewPermissions?: Partial<Record<ViewId, ViewActionAccess>>;
  updated_at?: string;
}

export type UserRoleCategory = 'super_admin' | 'admin' | 'sales_manager' | 'team_lead' | 'employee';

export interface MarketingTopicItem {
  id: string;
  topicNumber: number;
  title: string;
  targetApp: string;
  rolloutMonth: string;
  owner: string;
  status: 'معلق' | 'جاري التجهيز' | 'معتمد للنشر' | 'تم النشر';
  notes: string;
  updated_at?: string;
}

export type FloorPlanLayerId =
  | 'rooms'
  | 'cameras'
  | 'fovWaves'
  | 'cabling'
  | 'workstations'
  | 'voip'
  | 'security';

export interface FloorPlanRoomOccupant {
  id: string;
  name: string;
  role: string;
  phone?: string;
}

export interface FloorPlanWallJack {
  id: string;
  jackCode: string;
  ipAddress: string;
  switchPort: number | null;
  vlanId: number;
  deviceLabel: string;
}

export interface FloorPlanDeskPhone {
  id: string;
  ext: string;
  model: string;
  ipAddress: string;
  switchPort: number | null;
}

export interface FloorPlanRoom {
  id: string;
  name: string;
  shortLabel: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dimensionsText: string;
  areaSqm: number;
  owner: string;
  networkDrops: number;
  powerOutlets: number;
  isServerRoom?: boolean;
  isWc?: boolean;
  isCorridor?: boolean;
  doorSide?: 'top' | 'bottom' | 'left' | 'right' | 'none';
  windows?: Array<{ side: 'top' | 'bottom' | 'left' | 'right'; offsetPct?: number }>;
  equipment: string[];
  occupants?: FloorPlanRoomOccupant[];
  wallJacks?: FloorPlanWallJack[];
  deskPhones?: FloorPlanDeskPhone[];
  notes?: string;
  uncertainNote?: string;
}

export interface FloorPlanCamera {
  id: string;
  code: string;
  roomId: string;
  location: string;
  x: number;
  y: number;
  angle: number;
  fov: number;
  range: number;
  hasAudio: boolean;
  model: string;
  ipAddress: string;
  nvrChannel: number;
  notes?: string;
}

export interface FloorPlanVoipPoint {
  id: string;
  ext: string;
  roomId: string;
  label: string;
  x: number;
  y: number;
  model: string;
  vlanPort: string;
  uncertainNote?: string;
}

export interface FloorPlanDeviceNode {
  id: string;
  roomId: string;
  label: string;
  kind: 'rack' | 'server' | 'nvr' | 'workstation' | 'printer' | 'biometric' | 'fire' | 'wifi' | 'wan';
  x: number;
  y: number;
  colorHex: string;
  ip?: string;
  invoiceRef?: string;
  detail: string;
  opensRackView?: boolean;
}

export interface FloorPlanState {
  rooms: FloorPlanRoom[];
  cameras: FloorPlanCamera[];
  voipPoints: FloorPlanVoipPoint[];
  devices: FloorPlanDeviceNode[];
}

export interface RackDevice {
  id: string;
  rack_id: string;
  name: string;
  arabic_name: string;
  model: string;
  manufacturer: string;
  u_position_start: number;
  u_height: number;
  device_category: 'patch_panel' | 'switch' | 'server' | 'spacer' | 'nvr' | 'pbx' | 'firewall' | 'pdu';
  serial_number: string;
  ip_management: string;
  mac_address: string;
  power_watts: number;
  operating_temp_c: number;
  status: 'online' | 'standby' | 'offline';
  notes: string;
}

export interface RackPort {
  id: string;
  device_id: string;
  port_number: number;
  label: string;
  status: 'active' | 'standby' | 'free';
  connected_device: string;
  device_type: string;
  user_endpoint: string;
  ip_address: string;
  mac_address: string;
  vlan_name: string;
  vlan_id: number;
  speed_duplex: string;
  poe_watts: number;
  cable_color: string;
  patch_panel_cross_port: number | null;
  notes: string;
}

export interface VlanDefinition {
  id: number;
  groupKey: string;
  name: string;
  colorHex: string;
  badgeClass: string;
}

export type QuestionResolutionStatus =
  | 'pending'
  | 'answered'
  | 'cancelled'
  | 'postponed'
  | 'invalid_question'
  | 'assigned'
  | 'reset';

export type QuestionDbStatus = 'open' | 'answered' | 'deferred' | 'reset';

export interface Question100Item {
  id: string;
  num: number;
  number: number;
  category:
    | 'إطلاق 4B والمتاجر'
    | 'المقر والبنية التحتية'
    | 'المالية والعقود'
    | 'التشغيل والحوكمة';
  topic?: string;
  question: string;
  options: string[];
  suggestedOption: string;
  selectedOption: string;
  selectedOptions?: string[];
  customAnswer: string;
  resolutionStatus?: QuestionResolutionStatus;
  status?: QuestionDbStatus;
  source_version?: string;
  merged_from?: string[];
  assignedTo?: string;
  answered: boolean;
  last_verified_at?: string;
  updated_at?: string;
}

export interface DecisionLogRecord {
  id: string;
  legacy_question_id?: string;
  question_num: number;
  category: string;
  question_text: string;
  options: string[];
  suggested_option: string;
  selected_option: string;
  selected_options: string[];
  custom_answer: string;
  resolution_status?: 'answered' | 'cancelled' | 'assigned' | 'deferred';
  assigned_to?: string;
  decided_by: string;
  decided_at: string;
  needs_review: boolean;
  review_note: string;
  source_version: string;
  updated_at?: string;
}

export interface AuditLogRecord {
  id: string;
  table_name: string;
  record_id: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  old_values: Record<string, any> | null;
  new_values: Record<string, any> | null;
  changed_by: string;
  changed_at: string;
}

export interface SupplierRecord {
  id: string;
  name: string;
  tax_id: string | null;
  category: string;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  notes: string | null;
  contract_ref?: string | null;
  created_at?: string;
}

export type InvoiceDeliveryStatus = 'قيد التسليم' | 'قيد المراجعة' | 'مؤكد ومعتمد' | 'مستبعد / خطأ';

export type OwnerFinancialApprovalStatus =
  | 'pending_owner_approval'
  | 'approved_by_owner'
  | 'rejected_by_owner';

export type InvoiceCategory =
  | 'hardware_equipment'
  | 'service_cloud'
  | 'annual_contract_po'
  | 'other';

export interface InvoiceRecord {
  id: string;
  supplier_id: string | null;
  invoice_no: string;
  eta_uuid: string | null;
  issue_date: string | null;
  subtotal: number;
  vat: number;
  total: number;
  is_tax_invoice: boolean;
  delivery_status: InvoiceDeliveryStatus;
  invoiceCategory?: InvoiceCategory;
  ownerApprovalStatus?: OwnerFinancialApprovalStatus;
  ownerApprovedBy?: string | null;
  ownerApprovedAt?: string | null;
  ownerApprovalNote?: string | null;
  title: string;
  notes: string | null;
  last_verified_at?: string | null;
}

export interface PaymentRecord {
  id: string;
  paid_on: string;
  item: string;
  amount: number;
  method: string;
  ref: string;
  notes: string | null;
  company_id?: string;
  ownerApprovalStatus?: OwnerFinancialApprovalStatus;
  ownerApprovedBy?: string | null;
  ownerApprovedAt?: string | null;
  ownerApprovalNote?: string | null;
  updated_at?: string;
}

export interface PaymentScheduleRecord {
  id: string;
  vendor: string;
  reference: string;
  title: string;
  installment_amount: number;
  cycle: string;
  due_date: string | null;
  status: string;
  notes: string | null;
}

export interface SlaAgreementRecord {
  id: string;
  provider_name: string;
  service_name: string;
  uptime_target_pct: number | null;
  response_target_minutes: number | null;
  penalty_clause: string | null;
  contract_ref: string | null;
  notes: string | null;
}

export interface BackupJobRecord {
  id: string;
  job_name: string;
  target_system: string;
  schedule_cron: string;
  retention_days: number;
  last_run_at: string | null;
  last_status: 'success' | 'failed' | 'never_run';
  storage_location: string;
  notes: string | null;
}

export interface RegistryVerificationRecord {
  registry_id: number;
  verified: boolean;
  verified_by: string;
  verified_at: string;
  note?: string;
}

export type DecisionRecord = DecisionLogRecord;

export type UnifiedTaskStatus = 'لم يبدأ' | 'جاري' | 'مكتمل' | 'متوقف' | 'ملغي';
export const UNIFIED_TASK_STATUSES: UnifiedTaskStatus[] = ['لم يبدأ', 'جاري', 'مكتمل', 'متوقف', 'ملغي'];

export interface TaskChecklistItem {
  id: string;
  text: string;
  done: boolean;
  refId?: string;
  completedBy?: string;
  completedAt?: string | null;
  resultNote?: string;
}

export interface TaskExecutionUpdate {
  id: string;
  actorId: string;
  actorName: string;
  message: string;
  progressPct?: number;
  statusAtTime?: UnifiedTaskStatus;
  createdAt: string;
}

export interface TaskAssignmentRecord {
  id: string;
  companyId?: string;
  sourceRegistryId?: number;
  sourceArchiveId?: string | null;
  sourceQuestionId?: string | null;
  redefinedFromTaskId?: string | null;
  assignedToSuperadmin?: boolean;
  assigneeUserIds?: string[];
  checklistItems?: TaskChecklistItem[];
  cancellationReason?: string;
  reactivatedCount?: number;
  reactivatedAt?: string | null;
  startDate?: string | null;
  deferredUntil?: string | null;
  autoStartedAt?: string | null;
  dueDate?: string | null;
  progressPct?: number;
  assigneeResponseNote?: string;
  executionUpdates?: TaskExecutionUpdate[];
  taskTitle: string;
  category: string;
  assigneeUserId: string;
  assigneeName: string;
  assignedBy: string;
  priority: 'حرجة' | 'عالية' | 'متوسطة';
  status: UnifiedTaskStatus;
  notificationNote: string;
  createdAt: string;
  updatedAt?: string;
}

export interface MarketingAppProgressRecord {
  id: string;
  appCode: '4B' | 'WIKALA' | 'DARO';
  appName: string;
  currentStage: string;
  progressPct: number;
  publishedCount: number;
  activeChannels: string;
  leadsCount: number;
  updatedBy: string;
  notes: string;
  updatedAt: string;
}

export type ApprovalBusinessUnit =
  | 'الإدارة العامة'
  | 'إدارة المبيعات'
  | 'إدارة العمليات'
  | 'التسويق والحملات'
  | 'البنية التحتية والتقنية'
  | 'الشؤون القانونية';

export type ApprovalRequestType =
  | 'ميزانية / مصروف'
  | 'أمر شراء / اشتراك'
  | 'تعيين / عهدة'
  | 'إطلاق / تغيير نطاق'
  | 'موافقة تعاقدية';

export type ApprovalStatus =
  | 'في انتظار الموافقة'
  | 'معتمد مالياً'
  | 'معتمد نهائياً'
  | 'مرفوض'
  | 'مُعاد للمراجعة';

export interface ApprovalRequestRecord {
  id: string;
  requestCode: string;
  businessUnit: ApprovalBusinessUnit;
  requestType: ApprovalRequestType;
  title: string;
  description: string;
  amountEgp: number;
  requesterUserId: string;
  requesterName: string;
  requesterDepartment: string;
  targetApproverRole: 'cfo' | 'accounting' | 'gm' | 'admin';
  status: ApprovalStatus;
  decisionNote: string;
  decidedBy: string;
  decidedAt?: string;
  changeImpact?: string;
  riskLevel?: 'low' | 'medium' | 'high' | 'critical';
  rollbackPlan?: string;
  plannedDowntimeMinutes?: number;
  affectedSystems?: string;
  createdAt: string;
  updatedAt?: string;
}

export type DocumentConfidentiality = 'عام داخلي' | 'مقيد بالقسم' | 'سري إداري' | 'سري للغاية';

export interface DocumentAccessLogEntry {
  id: string;
  actorName: string;
  action: 'رفع' | 'معاينة' | 'تحميل' | 'تعديل إصدار' | 'أرشفة' | 'استعادة';
  at: string;
}

export interface DocumentItem {
  id: string;
  docCode: string;
  title: string;
  category: 'عقد' | 'ترخيص' | 'فاتورة' | 'مذكرة داخلية' | 'خطاب رسمي' | 'ملف فني' | 'مستند مالي';
  department: string;
  linkedEntityType?: 'request' | 'task' | 'invoice' | 'contract' | 'project' | 'user' | 'none';
  linkedEntityRef?: string;
  confidentiality: DocumentConfidentiality;
  version: number;
  fileName: string;
  mimeType: string;
  fileSizeLabel: string;
  contentPreview?: string;
  dataUrl?: string;
  uploadedBy: string;
  uploadedAt: string;
  updatedAt: string;
  archived: boolean;
  accessLog: DocumentAccessLogEntry[];
}

export type LegalRecordKind = 'عقد' | 'ترخيص LTRA' | 'مذكرة قانونية' | 'خطاب رسمي' | 'قضية / استشارة';

export interface LegalRecordItem {
  id: string;
  refCode: string;
  kind: LegalRecordKind;
  title: string;
  counterparty: string;
  departmentScope: string;
  issueDate: string;
  expiryDate?: string;
  status: 'ساري' | 'قيد المراجعة' | 'بانتظار التوقيع' | 'قريب الانتهاء' | 'مغلق';
  counselName: string;
  summary: string;
  bodyText: string;
  updatedAt: string;
}

export interface OperationsCaseItem {
  id: string;
  caseCode: string;
  domain: 'operations' | 'customer_service';
  category: string;
  title: string;
  description: string;
  priority: 'حرجة' | 'عالية' | 'متوسطة' | 'منخفضة';
  status: 'جديد' | 'قيد المتابعة' | 'مصعّد' | 'تم الحل' | 'مغلق';
  assigneeName: string;
  reporterOrClient: string;
  slaTargetHours: number;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerEntryItem {
  id: string;
  entryNo: string;
  entryDate: string;
  entryType: 'إيراد' | 'مصروف' | 'تسوية' | 'أصل';
  accountName: string;
  appScope: string;
  description: string;
  debitEgp: number;
  creditEgp: number;
  invoiceRef?: string;
  status: 'مرحّل' | 'مراجعة';
  recordedBy: string;
  ownerApprovalStatus?: OwnerFinancialApprovalStatus;
  ownerApprovedBy?: string | null;
  ownerApprovedAt?: string | null;
  ownerApprovalNote?: string | null;
}

export interface PartnerBranchRecord {
  id: string;
  branchCode: string;
  branchName: string;
  governorate: string;
  district?: string;
  address: string;
  workingHours: string;
  branchManagerName: string;
  branchManagerPhone: string;
  dailyCapacityVehicles?: number;
  isMainBranch: boolean;
  active: boolean;
}

export interface PartnerStaffMember {
  id: string;
  name: string;
  roleTitle: string;
  department: 'إدارة عليا' | 'تشغيل وفحص' | 'استقبال' | 'مالية وحسابات' | 'فني ميداني';
  phone: string;
  branchName?: string;
  internalLiaisonName?: string;
  notes?: string;
}

export interface PartnerRecord {
  id: string;
  partnerCode: string;
  nameAr: string;
  nameEn: string;
  categoryId: 'community' | 'automotive' | 'brand' | 'enterprise';
  tierId: 'standard' | 'silver' | 'gold' | 'platinum';
  status: 'active' | 'pending_review' | 'suspended';
  // Internal Mashawir / 4B ownership & contract lifecycle
  acquiredByName?: string;
  contractedByName?: string;
  accountManagerName?: string;
  contractStartDate?: string;
  contractEndDate?: string;
  contractSummary?: string;
  // Partner-side leadership & multi-role contacts
  ownerName?: string;
  ownerPhone?: string;
  contactPerson: string;
  phone: string;
  email: string;
  operationsContactName?: string;
  operationsContactPhone?: string;
  financeContactName?: string;
  financeContactPhone?: string;
  // Geography & Branches (Single vs Multi-branch)
  governorate: string;
  address: string;
  hasMultipleBranches?: boolean;
  branches?: PartnerBranchRecord[];
  partnerStaff?: PartnerStaffMember[];
  // Legal & Operational Metadata
  commercialRegister: string;
  taxCard: string;
  workingHours?: string;
  servicesOffered?: string;
  linkedUserId?: string;
  linkedUsername?: string;
  inspectionsCount: number;
  createdAt: string;
  updatedAt?: string;
}

export type VehicleInspectionVerdict = 'fit' | 'conditional' | 'unfit';
export type VehicleInspectionAdminStatus = 'pending_review' | 'approved_for_4b' | 'rejected';

export interface PartnerInspectionPhoto {
  id: string;
  label: string;
  dataUrl: string;
  capturedAt: string;
}

export interface PartnerInspectionChecklist {
  engineAndCooling: boolean;
  brakesAndTires: boolean;
  acAndLights: boolean;
  bodyAndInterior: boolean;
  safetyKit: boolean;
}

export interface PartnerInspectionItem {
  id: string;
  inspectionCode: string;
  partnerId: string;
  partnerCode: string;
  partnerName: string;
  branchId?: string;
  branchName?: string;
  submittedByUserId: string;
  submittedByName: string;
  captainName: string;
  captainPhone: string;
  captainNationalId?: string;
  plateNumber: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear: string;
  vehicleColor: string;
  vehicleClass: 'سيدان اقتصادي' | 'سيدان مميز (VIP)' | 'فان 7 مقاعد' | 'SUV عائلي' | 'نقل سياحي / ميكروباص';
  odometerKm: string;
  checks: PartnerInspectionChecklist;
  verdict: VehicleInspectionVerdict;
  photos: PartnerInspectionPhoto[];
  technicianNotes: string;
  adminReviewStatus: VehicleInspectionAdminStatus;
  adminReviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export type ArchiveActionType =
  | 'approve_company_info'
  | 'convert_to_new_task'
  | 'redefine_old_task'
  | 'assign_single_user'
  | 'assign_multi_users'
  | 'assign_superadmin_personal'
  | 'cancel_task'
  | 'reactivate_task'
  | 'update_task_status'
  | 'merge_duplicates'
  | 'move_to_company_definition'
  | 'defer_for_later'
  | 'mark_unapproved'
  | 'record_superadmin_decision';

export interface CompanyDepartmentDef {
  id: string;
  name: string;
  headTitle?: string;
  description?: string;
}

export interface CompanyBranchDef {
  id: string;
  name: string;
  city?: string;
  address?: string;
}

export interface CompanyProjectDef {
  id: string;
  code: string;
  name: string;
  description?: string;
}

export interface CompanySettings {
  id: string;
  companyId: string;
  companyName: string;
  companyTagline: string;
  legalName: string;
  taxId: string;
  commercialRegister: string;
  primaryDomain: string;
  hqLabel: string;
  currencyCode: string;
  timezone: string;
  logoUrl: string;
  departments: CompanyDepartmentDef[];
  branches: CompanyBranchDef[];
  projects: CompanyProjectDef[];
  initialized: boolean;
  legacyZeroedAt: string | null;
  updatedBy: string;
  updatedAt: string;
}

export type ArchiveSourceType =
  | 'supabase_live'
  | 'excel_sheet'
  | 'sql_dump'
  | 'code_seed'
  | 'pdf_invoice'
  | 'audit_diff'
  | 'source_unavailable';

export type ArchiveReviewState =
  | 'pending_review'
  | 'approved_company_info'
  | 'converted_to_task'
  | 'redefined_task'
  | 'assigned'
  | 'cancelled'
  | 'reactivated'
  | 'merged'
  | 'deferred'
  | 'rejected_unapproved'
  | 'archived_later';

export interface HistoricalArchiveItem {
  id: string;
  companyId: string;
  reviewCode: 'C';
  sourceType: ArchiveSourceType;
  sourceName: string;
  sourceReference: string;
  historicalDate: string;
  previousStatus: string;
  previousOwner: string;
  category: string;
  itemKind:
    | 'fact'
    | 'task'
    | 'invoice'
    | 'conflict'
    | 'idea'
    | 'cancelled'
    | 'duplicate_candidate'
    | 'audit_change'
    | 'unavailable_source';
  title: string;
  description: string;
  rawPayload: Record<string, any>;
  conflictGroupId: string | null;
  duplicateGroupId: string | null;
  mergedIntoId: string | null;
  mergedSources: Array<{ id: string; sourceName: string; sourceReference: string }>;
  availabilityStatus: 'available' | 'partial' | 'source_unavailable';
  reviewState: ArchiveReviewState;
  linkedTaskIds: string[];
  linkedCompanyRecordId: string | null;
  decisionNote: string;
  decidedBy: string;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CompanyApprovedRecord {
  id: string;
  companyId: string;
  recordNumber?: number;
  sortOrder?: number;
  section:
    | 'identity'
    | 'departments'
    | 'employees'
    | 'apps'
    | 'partners'
    | 'finance'
    | 'legal'
    | 'infrastructure'
    | 'governance';
  title: string;
  valueSummary: string;
  structuredData: Record<string, any>;
  sourceArchiveId: string | null;
  sourceQuestionId: string | null;
  approvedBy: string;
  approvedAt: string;
  updatedAt: string;
}

export interface ArchiveDecisionLogItem {
  id: string;
  companyId: string;
  archiveItemId: string | null;
  questionId: string | null;
  actionType: ArchiveActionType;
  actorUserId: string;
  actorName: string;
  decisionNote: string;
  targetTaskIds: string[];
  targetAssigneeIds: string[];
  beforeSnapshot?: Record<string, any> | null;
  afterSnapshot?: Record<string, any> | null;
  createdAt: string;
}

export interface ArchiveQuestionItem {
  id: string;
  companyId: string;
  sectionCode: string;
  sectionTitle: string;
  questionNumber: number;
  questionText: string;
  questionContext: string;
  questionType:
    | 'single_choice'
    | 'multi_choice'
    | 'conflict_resolution'
    | 'reactivation'
    | 'company_approval';
  relatedArchiveIds: string[];
  conflictGroupId: string | null;
  options: string[];
  selectedOptions: string[];
  answerText: string;
  chosenAction: ArchiveActionType | null;
  answered: boolean;
  answeredBy: string;
  answeredAt: string | null;
  resultingTaskIds: string[];
  resultingCompanyRecordId: string | null;
  updatedAt: string;
}

export interface UserWorkspaceResetItem {
  id: string;
  companyId: string;
  userId: string;
  username: string;
  roleCategory: UserRoleCategory;
  clearedTaskCount: number;
  archivedLegacyCount: number;
  resetReason: string;
  resetBy: string;
  resetAt: string;
}

export type FutureProjectGroup = 'daro' | 'wikala' | 'kuwait_subsidiary' | 'future_ideas';

export interface FutureProjectRecord {
  id: string;
  company_id?: string;
  projectGroup: FutureProjectGroup;
  sourceSection:
    | 'app'
    | 'project_def'
    | 'deliverable'
    | 'team'
    | 'user_account'
    | 'tourism_supplier'
    | 'task'
    | 'task_checklist'
    | 'domain'
    | 'provider'
    | 'decision'
    | 'marketing_topic'
    | 'approved_record'
    | 'infra_handover'
    | 'telecom_line'
    | 'domain'
    | 'site'
    | 'sla'
    | 'backup_job'
    | 'operations_case'
    | 'legal_record'
    | 'supplier'
    | 'ledger_entry'
    | 'approval_request'
    | 'sop_stage'
    | 'marketing_tranche'
    | 'manual_idea';
  sourceId: string;
  title: string;
  details: string;
  owner: string;
  status: string;
  isolatedAt: string;
  originalPayload?: Record<string, any>;
  updated_at?: string;
}

export interface MarketingTrancheAllocation {
  id: string;
  channel: string;
  sharePct: number;
  amount: number;
  targetKpi: string;
  notes?: string;
}

export interface MarketingTrancheItem {
  id: string;
  trancheNumber: number;
  title: string;
  targetApp: string;
  plannedDate: string;
  totalAmount: number;
  status: 'مخطط' | 'معتمد للصرف' | 'جاري الصرف' | 'منصرف بالكامل' | 'مؤجل';
  summary: string;
  notes?: string;
  allocations: MarketingTrancheAllocation[];
  disbursedAmount?: number;
  approvalRequestId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type InfraHandoverStatus = 'مكتمل' | 'جاري' | 'لم يبدأ' | 'يحتاج متابعة';

export type InfraHandoverCategory =
  | 'تأسيس_وغرفة'
  | 'شبكات_واتصالات'
  | 'خوادم_وأجهزة'
  | 'سنترال_وأمان'
  | 'سحابة_ونطاقات'
  | 'تسليم_وتشغيل';

export interface InfraHandoverStep {
  id: string;
  orderNum: number;
  phaseTag: string;
  title: string;
  details: string;
  category: InfraHandoverCategory;
  owner: string;
  status: InfraHandoverStatus;
  progressPct: number;
  targetDate?: string;
  completedDate?: string;
  relatedAsset?: string;
  company_id?: string;
  updated_at?: string;
}

export type B2BPackageStatus =
  | 'مسودة'
  | 'عرض مرسل'
  | 'قيد التفاوض'
  | 'معتمد ومفعل'
  | 'مؤرشف';

export interface B2BPackageRecord {
  id: string;
  packageCode: string;
  title: string;
  clientName: string;
  partnerId?: string | null;
  partnerName?: string | null;
  packageType: 'كوبونات مسبقة الدفع' | 'اشتراك شهري للشركات' | 'نقل موظفين ومدارس' | 'أسطول ميداني';
  budget: number;
  couponsCount: number;
  issuancePct: number;
  discountPct: number;
  redeemPct: number;
  validityDays: number;
  status: B2BPackageStatus;
  ownerName: string;
  terms: string;
  notes?: string;
  updated_at?: string;
}

export interface FourBModuleRecord {
  id: string;
  name: string;
  category: 'تطبيق الراكب' | 'تطبيق الكابتن' | 'الخوادم والربط' | 'المدفوعات' | 'البنية والمقر' | 'الامتثال والتراخيص' | 'تشغيل';
  owner: string;
  progressPct: number;
  status: 'مكتمل' | 'متقدم' | 'قيد التطوير' | 'قيد الربط' | 'قيد الاعتماد' | 'مخطط';
  description: string;
  notes?: string;
  updated_at?: string;
}

export interface HandoverPhaseMeta {
  id: string;
  appId: string;
  isClosed: boolean;
  closedBy?: string;
  closedAt?: string;
  closureNote?: string;
  reopenedBy?: string;
  reopenedAt?: string;
  updated_at?: string;
}
