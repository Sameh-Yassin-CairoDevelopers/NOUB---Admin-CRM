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
  cat: string;
  item: string;
  amount: number | null;
  due_date: string;
  days_left: number;
}

export interface AppRecord {
  id: string;
  created_at?: string;
  name: string;
  description: string | null;
  platforms: string | null;
  start_date: string | null;
  launch_date: string | null;
  status: string | null;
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
  | 'task-routing'
  | 'floorplan'
  | 'rack'
  | 'joint-tasks'
  | 'handover'
  | 'eco-overview'
  | 'eco-4b'
  | 'eco-wikala-daro'
  | 'eco-infra'
  | 'eco-finance'
  | 'eco-verification'
  | 'questions-100'
  | 'app-workspace'
  | 'approvals'
  | 'org-hub'
  | 'marketing'
  | 'marketing-budget'
  | 'master-registry'
  | 'permissions'
  | 'settings'
  | TableId;

export type RolePreset =
  | 'admin'
  | 'owner_exec'
  | 'gm'
  | 'cfo'
  | 'accounting'
  | 'app_4b_lead'
  | 'app_4b_ops'
  | 'app_wikala_lead'
  | 'app_daro_lead'
  | 'marketing_head'
  | 'marketing_sub'
  | 'it'
  | 'apps'
  | 'ops'
  | 'finance'
  | 'hr'
  | 'legal'
  | 'custom';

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
  zohoEmail?: string;
  phone?: string;
  voipExt?: string;
  assignedDevice?: string;
  rolePreset: RolePreset;
  active: boolean;
  allowedViews: ViewId[];
  exportableViews?: ViewId[];
  canAdd: boolean;
  canEdit: boolean;
  canExport: boolean;
  canViewCosts: boolean;
  canViewAdminDetails: boolean;
  viewPermissions?: Partial<Record<ViewId, ViewActionAccess>>;
  updated_at?: string;
}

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
  phone: string;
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

export type QuestionResolutionStatus =
  | 'pending'
  | 'answered'
  | 'cancelled'
  | 'postponed'
  | 'invalid_question'
  | 'assigned';

export interface Question100Item {
  id: string;
  num: number;
  number: number;
  category:
    | '4B الموحد (العملاء والكباتن)'
    | 'WIKALA و DARO'
    | 'مقر المعادي والراك 27U'
    | 'السحابة والشبكات والدومينات'
    | 'الحوكمة والقانونية والصلاحيات'
    | 'فريق الدعاية والتسويق'
    | 'المالية والفواتير والأولويات'
    | 'تنظيف البيانات وحذف التكرار'
    | 'هيكلة الـ CRM بنظام 2027'
    | 'توحيد التواريخ والأرقام الحقيقية'
    | 'حسم المقر والتشغيل النهائي'
    | 'بريد زوهو وصلاحيات الإدارة العليا'
    | 'حصر الأجهزة والعُهد والتقارير'
    | 'تدقيق السجل الشامل الـ 450';
  question: string;
  options: string[];
  suggestedOption: string;
  selectedOption: string;
  selectedOptions?: string[];
  customAnswer: string;
  resolutionStatus?: QuestionResolutionStatus;
  assignedTo?: string;
  answered: boolean;
  updated_at?: string;
}

export interface TaskAssignmentRecord {
  id: string;
  sourceRegistryId?: number;
  taskTitle: string;
  category: string;
  assigneeUserId: string;
  assigneeName: string;
  assignedBy: string;
  priority: 'حرجة' | 'عالية' | 'متوسطة';
  status: 'مُرسل' | 'تم الاطلاع' | 'قيد التنفيذ' | 'مكتمل';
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
  | '4B الموحد'
  | 'WIKALA'
  | 'DARO'
  | 'الدعاية والتسويق'
  | 'البنية التحتية'
  | 'الإدارة العامة';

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
  createdAt: string;
  updatedAt?: string;
}


