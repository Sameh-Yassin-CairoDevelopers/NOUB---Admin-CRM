import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRightLeft,
  ArrowUp,
  BadgeCheck,
  Building2,
  Check,
  Clock,
  Edit3,
  ExternalLink,
  FolderOutput,
  Handshake,
  Layers,
  LayoutGrid,
  List,
  ListTree,
  Plus,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  getAppUsers,
  hasUserGranularAction,
  isSuperAdminAccount,
  loadAppUsersFromSupabase,
  normalizeDepartmentName,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import {
  deleteApprovalRequest,
  deleteSopStage,
  deleteSupplier,
  fetchCompanySettings,
  getApprovalRequestsLocal,
  getCompanySettingsLocal,
  loadApprovalRequests,
  loadSopStages,
  loadSuppliers,
  moveGenericItemToFuture,
  saveApprovalRequest,
  saveCompanySettings,
  saveSopStage,
  saveSupplier,
  saveTaskAssignmentsBatch,
  transferUserDepartmentApi,
  updateApprovalDecision,
  type SopStageItem,
} from '../lib/dataService';
import { getSemanticToneForStatus, SEMANTIC_TONE_MAP } from '../lib/semanticColors';
import { IconActionButton } from './IconActionButton';
import {
  UniversalTimelineInfographic,
  type TimelineInfographicNode,
} from './UniversalTimelineInfographic';
import type {
  AppUserAccount,
  ApprovalBusinessUnit,
  ApprovalRequestRecord,
  ApprovalRequestType,
  CompanyDepartmentDef,
  CompanySettings,
  FutureProjectGroup,
  SupplierRecord,
  TaskAssignmentRecord,
  ViewId,
} from '../types/crm';

interface OrgGovernanceViewProps {
  currentUser: AppUserAccount;
  onUsersChanged?: (users: AppUserAccount[]) => void;
  onNavigateView?: (view: ViewId) => void;
  sectionMode?: 'depts' | 'sop' | 'partners';
}

const DEFAULT_SOP_SEED: Omit<SopStageItem, 'id'>[] = [
  {
    stepOrder: 1,
    title: 'رفع الطلب من الإدارة',
    owner: 'الإدارات التشغيلية والخدمية',
    detail: 'تسجيل الميزانية أو طلب التغيير أو التعاقد برقم متابعة من شاشة دورة الاعتماد.',
    status: 'مكتمل',
    targetRoute: 'approvals',
  },
  {
    stepOrder: 2,
    title: 'المراجعة الفنية والتشغيلية',
    owner: 'إدارة التكنولوجيا والعمليات',
    detail: 'التحقق من الجاهزية الفنية والتشغيلية وتوافق المتطلبات مع خطة الشركة المعتمدة.',
    status: 'مكتمل',
    targetRoute: 'ops-workspace',
  },
  {
    stepOrder: 3,
    title: 'الاعتماد المالي والمحاسبي',
    owner: 'الإدارة المالية',
    detail: 'مراجعة البند المالي والمستندات الضريبية وإصدار الاعتماد المالي المباشر (فصل المهام).',
    status: 'جاري',
    targetRoute: 'eco-finance',
  },
  {
    stepOrder: 4,
    title: 'التوثيق والأرشفة والتسليم',
    owner: 'الوثائق والشؤون القانونية',
    detail: 'توثيق العقد أو العهدة في مركز الوثائق وتفعيل الخدمة أو الصلاحيات.',
    status: 'جاري',
    targetRoute: 'documents',
  },
  {
    stepOrder: 5,
    title: 'الاعتماد النهائي والإغلاق',
    owner: 'الإدارة التنفيذية والإدارة المالية',
    detail: 'الاعتماد التنفيذي النهائي للطلبات الكبرى وقيد الفاتورة أو التسوية بالدفتر العام.',
    status: 'لم يبدأ',
    targetRoute: 'eco-ledger',
  },
];

const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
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

const FUTURE_GROUP_OPTIONS: Array<{ id: FutureProjectGroup; label: string }> = [
  { id: 'future_ideas', label: 'أفكار ومشاريع مستقبلية' },
  { id: 'kuwait_subsidiary', label: 'الشركة المصرية الكويتية والتابعة' },
  { id: 'wikala', label: 'منصة وكالة (WIKALA)' },
  { id: 'daro', label: 'منصة دارو (DARO)' },
];

const SUPPLIER_CATEGORIES = [
  'قانوني وتراخيص',
  'استشارات محاسبية وضريبية',
  'تقنية وسحابة وشبكات',
  'توريدات ومقر المعادي',
  'تسويق وإعلانات',
  'شريك استراتيجي خارجي',
];

export const OrgGovernanceView: React.FC<OrgGovernanceViewProps> = ({
  currentUser,
  onUsersChanged,
  onNavigateView,
  sectionMode = 'depts',
}) => {
  const [users, setUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [companySettings, setCompanySettings] = useState<CompanySettings>(
    () => getCompanySettingsLocal() || DEFAULT_COMPANY_SETTINGS
  );
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [sopStages, setSopStages] = useState<SopStageItem[]>([]);
  const [approvals, setApprovals] = useState<ApprovalRequestRecord[]>(() =>
    getApprovalRequestsLocal()
  );
  const [activeSubTab, setActiveSubTab] = useState<'depts' | 'sop' | 'partners'>(sectionMode);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Department Reorder / Edit / Add / Employee Transfer state
  const [showAddDept, setShowAddDept] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [editingDeptId, setEditingDeptId] = useState<string | null>(null);
  const [editingDeptName, setEditingDeptName] = useState('');
  const [jumpDeptId, setJumpDeptId] = useState<string | null>(null);
  const [jumpDeptNum, setJumpDeptNum] = useState('');
  const [transferringUser, setTransferringUser] = useState<{
    user: AppUserAccount;
    targetDept: string;
    targetJobTitle: string;
    targetVoipExt: string;
    targetPhone: string;
    targetEmail: string;
    targetDevice: string;
  } | null>(null);
  const [savingDeptAction, setSavingDeptAction] = useState(false);

  // SOP View & CRUD + Embedded Operational Requests
  const [sopViewMode, setSopViewMode] = useState<'cards' | 'timeline'>('timeline');
  const [showAddSop, setShowAddSop] = useState(false);
  const [newSopTitle, setNewSopTitle] = useState('');
  const [newSopOwner, setNewSopOwner] = useState('');
  const [newSopDetail, setNewSopDetail] = useState('');
  const [newSopStatus, setNewSopStatus] = useState<SopStageItem['status']>('لم يبدأ');
  const [editingSop, setEditingSop] = useState<SopStageItem | null>(null);

  // Embedded Operational Request Composer inside SOP
  const [showQuickReqForm, setShowQuickReqForm] = useState(false);
  const [reqUnit, setReqUnit] = useState<ApprovalBusinessUnit>('إدارة العمليات');
  const [reqType, setReqType] = useState<ApprovalRequestType>('إطلاق / تغيير نطاق');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [reqAmount, setReqAmount] = useState('0');
  const [reqDecisionNote, setReqDecisionNote] = useState<Record<string, string>>({});

  // External Parties CRUD & View Mode
  const [partnersViewMode, setPartnersViewMode] = useState<'cards' | 'table' | 'timeline'>('cards');
  const [partnerSearch, setPartnerSearch] = useState('');
  const [showAddSupplier, setShowAddSupplier] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<SupplierRecord | null>(null);
  const [supName, setSupName] = useState('');
  const [supCategory, setSupCategory] = useState(SUPPLIER_CATEGORIES[0]);
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [supContractRef, setSupContractRef] = useState('');
  const [supNotes, setSupNotes] = useState('');
  const [moveModal, setMoveModal] = useState<{
    kind: 'sop' | 'supplier';
    item: any;
    group: FutureProjectGroup;
  } | null>(null);

  useEffect(() => {
    setActiveSubTab(sectionMode);
  }, [sectionMode]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      loadAppUsersFromSupabase(),
      fetchCompanySettings(),
      loadSuppliers(),
      loadSopStages(),
      loadApprovalRequests(),
    ]).then(async ([loadedUsers, settings, loadedSuppliers, loadedSops, loadedApprovals]) => {
      if (!mounted) return;
      setUsers(loadedUsers);
      setCompanySettings(settings || DEFAULT_COMPANY_SETTINGS);
      setSuppliers(loadedSuppliers);
      setApprovals(loadedApprovals);

      if (loadedSops.length === 0) {
        // Initialize persistent SOP stages from standard template
        let seeded: SopStageItem[] = [];
        for (let i = 0; i < DEFAULT_SOP_SEED.length; i++) {
          const item: SopStageItem = {
            id: `sop-${i + 1}`,
            ...DEFAULT_SOP_SEED[i],
          };
          seeded = await saveSopStage(item);
        }
        if (mounted) setSopStages(seeded);
      } else {
        setSopStages(loadedSops);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const flashBanner = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 4000);
  };

  const canManageRoster =
    isSuperAdminAccount(currentUser) ||
    Boolean(currentUser.canViewAdminDetails) ||
    currentUser.rolePreset === 'hr' ||
    currentUser.rolePreset === 'owner_exec';

  const canFinancialApprove = hasUserGranularAction(
    currentUser,
    'approvals_financial',
    'approve'
  );
  const isApprover =
    isSuperAdminAccount(currentUser) ||
    canFinancialApprove ||
    ['cfo', 'accounting', 'owner_exec', 'gm'].includes(currentUser.rolePreset);

  const internalUsers = useMemo(
    () => users.filter((u) => u.accountType !== 'external_partner' && !isSuperAdminAccount(u)),
    [users]
  );

  const externalPartnerUsers = useMemo(
    () => users.filter((u) => u.accountType === 'external_partner'),
    [users]
  );

  const dynamicDepartments = useMemo(() => {
    const configured = (companySettings?.departments || []).map((d, index) => {
      const title = typeof d === 'string' ? d : d.name;
      const id = typeof d === 'string' ? `dept-${index + 1}` : d.id || `dept-${index + 1}`;
      return {
        id,
        number: String(index + 1).padStart(2, '0'),
        title: String(title || ''),
        isConfigured: true,
      };
    });

    const seen = new Set(configured.map((d) => normalizeDepartmentName(d.title)));
    users.forEach((u) => {
      if (isSuperAdminAccount(u) || u.accountType === 'external_partner') return;
      const deptName = normalizeDepartmentName(u.department);
      if (deptName && !seen.has(deptName)) {
        seen.add(deptName);
        configured.push({
          id: `dept-user-${configured.length + 1}`,
          number: String(configured.length + 1).padStart(2, '0'),
          title: deptName,
          isConfigured: false,
        });
      }
    });

    return configured;
  }, [companySettings?.departments, users]);

  const persistDepartmentList = async (nextList: Array<{ id: string; title: string }>) => {
    setSavingDeptAction(true);
    try {
      const normalizedDefs: CompanyDepartmentDef[] = nextList.map((d, idx) => ({
        id: d.id.startsWith('dept-user-') ? `dept-${idx + 1}` : d.id,
        name: d.title.trim(),
        headName: '',
        description: '',
      }));
      const saved = await saveCompanySettings({ departments: normalizedDefs });
      setCompanySettings(saved);
    } finally {
      setSavingDeptAction(false);
    }
  };

  const handleReorderDept = async (deptId: string, direction: 'up' | 'down') => {
    if (!canManageRoster) return;
    const list = dynamicDepartments.map((d) => ({ id: d.id, title: d.title }));
    const idx = list.findIndex((d) => d.id === deptId);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= list.length) return;
    const [moved] = list.splice(idx, 1);
    list.splice(swapIdx, 0, moved);
    await persistDepartmentList(list);
    flashBanner(`تم تعديل ترتيب قسم «${moved.title}» إلى المركز #${swapIdx + 1}.`);
  };

  const handleJumpDeptOrder = async (deptId: string) => {
    if (!canManageRoster) return;
    const targetNum = Math.max(1, Math.min(dynamicDepartments.length, Number(jumpDeptNum) || 1));
    const list = dynamicDepartments.map((d) => ({ id: d.id, title: d.title }));
    const idx = list.findIndex((d) => d.id === deptId);
    if (idx < 0) return;
    const [moved] = list.splice(idx, 1);
    list.splice(targetNum - 1, 0, moved);
    await persistDepartmentList(list);
    setJumpDeptId(null);
    flashBanner(`تم تثبيت قسم «${moved.title}» في الترتيب #${targetNum}.`);
  };

  const handleAddDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageRoster || !newDeptName.trim()) return;
    const list = dynamicDepartments.map((d) => ({ id: d.id, title: d.title }));
    list.push({ id: `dept-${Date.now()}`, title: newDeptName.trim() });
    await persistDepartmentList(list);
    setNewDeptName('');
    setShowAddDept(false);
    flashBanner('تمت إضافة القسم الجديد وحفظه في تعريف الشركة.');
  };

  const handleRenameDepartment = async (deptId: string) => {
    if (!canManageRoster || !editingDeptName.trim()) return;
    const oldDept = dynamicDepartments.find((d) => d.id === deptId);
    const list = dynamicDepartments.map((d) =>
      d.id === deptId ? { ...d, title: editingDeptName.trim() } : { id: d.id, title: d.title }
    );
    await persistDepartmentList(list);
    // Also update any users who belonged to oldDept name
    if (oldDept && oldDept.title !== editingDeptName.trim()) {
      const affected = internalUsers.filter(
        (u) => normalizeDepartmentName(u.department) === normalizeDepartmentName(oldDept.title)
      );
      for (const emp of affected) {
        await transferUserDepartmentApi({
          id: emp.id,
          username: emp.username,
          department: editingDeptName.trim(),
          jobTitle: emp.jobTitle,
        });
      }
      const reloaded = await loadAppUsersFromSupabase();
      setUsers(reloaded);
      onUsersChanged?.(reloaded);
    }
    setEditingDeptId(null);
    flashBanner(`تم تحديث اسم الإدارة إلى «${editingDeptName.trim()}».`);
  };

  const handleConfirmTransferUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferringUser || !canManageRoster) return;
    setSavingDeptAction(true);
    try {
      await transferUserDepartmentApi({
        id: transferringUser.user.id,
        username: transferringUser.user.username,
        department: transferringUser.targetDept,
        jobTitle: transferringUser.targetJobTitle.trim() || transferringUser.user.jobTitle,
        voipExt: transferringUser.targetVoipExt.trim(),
        phone: transferringUser.targetPhone.trim(),
        zohoEmail: transferringUser.targetEmail.trim(),
        assignedDevice: transferringUser.targetDevice.trim(),
      });
      const reloaded = await loadAppUsersFromSupabase();
      setUsers(reloaded);
      onUsersChanged?.(reloaded);
      flashBanner(
        `تم نقل ${stripJobTitleSuffix(transferringUser.user.displayLabel)} إلى قسم «${transferringUser.targetDept}» بنجاح.`
      );
      setTransferringUser(null);
    } finally {
      setSavingDeptAction(false);
    }
  };

  // SOP Handlers
  const sortedSopStages = useMemo(
    () => [...sopStages].sort((a, b) => (a.stepOrder || 0) - (b.stepOrder || 0)),
    [sopStages]
  );

  const handleAddSopStage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSopTitle.trim() || !canManageRoster) return;
    const nextOrder =
      sortedSopStages.reduce((mx, s) => Math.max(mx, Number(s.stepOrder || 0)), 0) + 1;
    const saved = await saveSopStage({
      id: `sop-${Date.now()}`,
      stepOrder: nextOrder,
      title: newSopTitle.trim(),
      owner: newSopOwner.trim() || 'الإدارة التشغيلية',
      detail: newSopDetail.trim(),
      status: newSopStatus,
    });
    setSopStages(saved);
    setNewSopTitle('');
    setNewSopOwner('');
    setNewSopDetail('');
    setShowAddSop(false);
    flashBanner('تمت إضافة مرحلة جديدة في دورة التشغيل.');
  };

  const handleSaveSopEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSop || !canManageRoster) return;
    const saved = await saveSopStage(editingSop);
    setSopStages(saved);
    setEditingSop(null);
    flashBanner('تم حفظ تعديلات المرحلة في دورة التشغيل.');
  };

  const handleDeleteSopStage = async (id: string) => {
    if (!canManageRoster) return;
    const next = await deleteSopStage(id);
    setSopStages(next);
    flashBanner('تم حذف المرحلة من دورة التشغيل.');
  };

  const handleReorderSop = async (id: string, dir: 'up' | 'down') => {
    if (!canManageRoster) return;
    const list = [...sortedSopStages];
    const idx = list.findIndex((s) => s.id === id);
    const swapIdx = dir === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) return;
    const [moved] = list.splice(idx, 1);
    list.splice(swapIdx, 0, moved);
    let latest = list;
    for (let i = 0; i < list.length; i++) {
      latest = await saveSopStage({ ...list[i], stepOrder: i + 1 });
    }
    setSopStages(latest);
  };

  const handleCreateSopTask = async (stage: SopStageItem) => {
    const now = new Date().toISOString();
    const newTask: TaskAssignmentRecord = {
      id: `tsk-sop-${Date.now()}`,
      companyId: currentUser.companyId || 'default-company',
      assigneeUserIds: [currentUser.id],
      assigneeUserId: currentUser.id,
      assigneeName: stripJobTitleSuffix(currentUser.displayLabel),
      assignedBy: stripJobTitleSuffix(currentUser.displayLabel),
      taskTitle: `متابعة دورة التشغيل: ${stage.title}`,
      category: 'دورة التشغيل الموحدة',
      priority: 'عالية',
      status: 'لم يبدأ',
      notificationNote: `${stage.owner} — ${stage.detail}`,
      createdAt: now,
      updatedAt: now,
    };
    await saveTaskAssignmentsBatch([newTask]);
    flashBanner(`تم تحويل المرحلة «${stage.title}» إلى مهمة تنفيذية في مهام الفريق.`);
  };

  // Embedded Requests inside SOP
  const handleSubmitQuickRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reqTitle.trim()) return;
    const seq = String(approvals.length + 1).padStart(3, '0');
    const newReq: ApprovalRequestRecord = {
      id: `apr-${Date.now()}`,
      requestCode: `REQ-2026-${seq}`,
      businessUnit: reqUnit,
      requestType: reqType,
      title: reqTitle.trim(),
      description: reqDesc.trim(),
      amountEgp: Math.max(0, Number(reqAmount) || 0),
      requesterUserId: currentUser.id,
      requesterName: stripJobTitleSuffix(currentUser.displayLabel),
      requesterDepartment: currentUser.department || reqUnit,
      targetApproverRole: 'gm',
      status: 'في انتظار الموافقة',
      decisionNote: '',
      decidedBy: '',
      createdAt: new Date().toISOString(),
    };
    const next = await saveApprovalRequest(newReq);
    setApprovals(next);
    setReqTitle('');
    setReqDesc('');
    setReqAmount('0');
    setShowQuickReqForm(false);
    flashBanner(`تم رفع الطلب (${newReq.requestCode}) بنجاح في دورة التشغيل.`);
  };

  const handleQuickApprovalDecision = async (
    req: ApprovalRequestRecord,
    status: ApprovalRequestRecord['status']
  ) => {
    const note = (reqDecisionNote[req.id] || '').trim();
    const next = await updateApprovalDecision(
      req.id,
      status,
      note,
      stripJobTitleSuffix(currentUser.displayLabel)
    );
    setApprovals(next);
    flashBanner(`تم تحديث حالة الطلب (${req.requestCode}) إلى: ${status}.`);
  };

  // External Parties (Suppliers) CRUD
  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim() || !canManageRoster) return;
    const item: SupplierRecord = {
      id: `sup-${Date.now()}`,
      name: supName.trim(),
      category: supCategory,
      contact_name: supContact.trim() || supName.trim(),
      phone: supPhone.trim(),
      email: supEmail.trim(),
      tax_id: '',
      contract_ref: supContractRef.trim(),
      notes: supNotes.trim(),
      created_at: new Date().toISOString(),
    };
    const next = await saveSupplier(item);
    setSuppliers(next);
    setSupName('');
    setSupContact('');
    setSupPhone('');
    setSupEmail('');
    setSupContractRef('');
    setSupNotes('');
    setShowAddSupplier(false);
    flashBanner(`تمت إضافة الجهة الخارجية «${item.name}» بنجاح.`);
  };

  const handleSaveEditSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSupplier || !canManageRoster) return;
    const next = await saveSupplier(editingSupplier);
    setSuppliers(next);
    setEditingSupplier(null);
    flashBanner('تم تحديث بيانات الجهة الخارجية المتعاقدة.');
  };

  const handleDeleteSupplierItem = async (id: string) => {
    if (!canManageRoster) return;
    const next = await deleteSupplier(id);
    setSuppliers(next);
    flashBanner('تم حذف الجهة الخارجية من السجل.');
  };

  const handleCreateSupplierTask = async (sup: SupplierRecord) => {
    const now = new Date().toISOString();
    const newTask: TaskAssignmentRecord = {
      id: `tsk-sup-${Date.now()}`,
      companyId: currentUser.companyId || 'default-company',
      assigneeUserIds: [currentUser.id],
      assigneeUserId: currentUser.id,
      assigneeName: stripJobTitleSuffix(currentUser.displayLabel),
      assignedBy: stripJobTitleSuffix(currentUser.displayLabel),
      taskTitle: `متابعة جهة متعاقدة: ${sup.name}`,
      category: 'الجهات الخارجية والتعاقدات',
      priority: 'عالية',
      status: 'لم يبدأ',
      notificationNote: `${sup.category} · تواصل: ${sup.contact_name || sup.phone || '—'} · ${sup.notes || ''}`,
      createdAt: now,
      updatedAt: now,
    };
    await saveTaskAssignmentsBatch([newTask]);
    flashBanner(`تم إنشاء مهمة متابعة للجهة «${sup.name}» بنجاح.`);
  };

  const handleConfirmMoveToFuture = async () => {
    if (!moveModal) return;
    if (moveModal.kind === 'sop') {
      const st = moveModal.item as SopStageItem;
      await moveGenericItemToFuture({
        sourceTable: 'sop_stages',
        sourceSection: 'sop_stage',
        sourceId: st.id,
        title: st.title,
        details: st.detail,
        owner: st.owner,
        status: st.status,
        projectGroup: moveModal.group,
        originalPayload: st,
      });
      setSopStages(await loadSopStages());
    } else {
      const sup = moveModal.item as SupplierRecord;
      await moveGenericItemToFuture({
        sourceTable: 'suppliers',
        sourceSection: 'supplier',
        sourceId: sup.id,
        title: sup.name,
        details: `${sup.category} · ${sup.notes || sup.contact_name || ''}`,
        owner: sup.contact_name || sup.name,
        status: 'منقول من الجهات المتعاقدة',
        projectGroup: moveModal.group,
        originalPayload: sup,
      });
      setSuppliers(await loadSuppliers());
    }
    setMoveModal(null);
    flashBanner('تم نقل البند إلى «المشاريع المستقبلية والأفكار» بنجاح.');
  };

  const activeDeptsCount = useMemo(
    () =>
      dynamicDepartments.filter((d) =>
        internalUsers.some(
          (u) => normalizeDepartmentName(u.department) === normalizeDepartmentName(d.title)
        )
      ).length,
    [dynamicDepartments, internalUsers]
  );

  const filteredSuppliers = useMemo(() => {
    const q = partnerSearch.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) =>
      `${s.name} ${s.category} ${s.contact_name || ''} ${s.notes || ''} ${s.contract_ref || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [suppliers, partnerSearch]);

  const sopTimelineItems: TimelineInfographicNode[] = useMemo(
    () =>
      sortedSopStages.map((stage, idx) => {
        const toneMeta = getSemanticToneForStatus({ status: stage.status });
        return {
          id: stage.id,
          orderNumber: idx + 1,
          phaseLabel: `STAGE ${String(idx + 1).padStart(2, '0')}`,
          title: stage.title,
          subtitle: stage.owner,
          description: stage.detail,
          statusLabel: stage.status,
          tone: toneMeta.tone,
          canEdit: canManageRoster,
          canDelete: canManageRoster,
          canMove: canManageRoster,
          canConvertToTask: true,
          canReorder: canManageRoster,
          onEdit: () => setEditingSop({ ...stage }),
          onDelete: () => handleDeleteSopStage(stage.id),
          onMove: () => setMoveModal({ kind: 'sop', item: stage, group: 'future_ideas' }),
          onConvertToTask: () => handleCreateSopTask(stage),
          onMoveUp: idx > 0 ? () => handleReorderSop(stage.id, 'up') : undefined,
          onMoveDown:
            idx < sortedSopStages.length - 1
              ? () => handleReorderSop(stage.id, 'down')
              : undefined,
          extraFooter:
            stage.targetRoute && onNavigateView ? (
              <button
                type="button"
                onClick={() => onNavigateView(stage.targetRoute as ViewId)}
                className="text-[11px] font-bold text-[var(--app-accent)] hover:underline cursor-pointer"
              >
                فتح الشاشة المختصة ←
              </button>
            ) : undefined,
        };
      }),
    [sortedSopStages, canManageRoster, onNavigateView]
  );

  const partnersTimelineItems: TimelineInfographicNode[] = useMemo(() => {
    const combined: TimelineInfographicNode[] = [];
    filteredSuppliers.forEach((sup, idx) => {
      combined.push({
        id: sup.id,
        orderNumber: idx + 1,
        phaseLabel: sup.category,
        title: sup.name,
        subtitle: sup.contract_ref ? `مرجع العقد: ${sup.contract_ref}` : 'مورد / جهة متعاقدة',
        description: sup.notes || sup.contact_name || 'جهة خارجية متعاقدة مع الشركة.',
        ownerLabel: sup.contact_name || sup.phone || 'مسؤول التواصل',
        dateLabel: (sup.created_at || '').slice(0, 10),
        statusLabel: 'متعاقد نشط',
        tone: 'emerald',
        canEdit: canManageRoster,
        canDelete: canManageRoster,
        canMove: canManageRoster,
        canConvertToTask: true,
        onEdit: () => setEditingSupplier({ ...sup }),
        onDelete: () => handleDeleteSupplierItem(sup.id),
        onMove: () => setMoveModal({ kind: 'supplier', item: sup, group: 'future_ideas' }),
        onConvertToTask: () => handleCreateSupplierTask(sup),
      });
    });
    externalPartnerUsers.forEach((p, idx) => {
      combined.push({
        id: p.id,
        orderNumber: filteredSuppliers.length + idx + 1,
        phaseLabel: 'حساب شريك بالبوابة',
        title: stripJobTitleSuffix(p.displayLabel),
        subtitle: p.department || 'شريك خارجي',
        description: p.adminNote || 'حساب شريك خارجي مرتبط ببوابة الشركاء.',
        statusLabel: p.active ? 'حساب نشط' : 'موقوف',
        tone: p.active ? 'blue' : 'onyx',
      });
    });
    return combined;
  }, [filteredSuppliers, externalPartnerUsers, canManageRoster]);

  return (
    <div className="space-y-6">
      {/* KPI Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="royal-kpi-card royal-kpi-blue">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الأقسام والإدارات المعتمدة
              </p>
              <Building2 className="w-6 h-6 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums royal-kpi-value">
              {dynamicDepartments.length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-sand">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الأعضاء الداخليون
              </p>
              <Users className="w-6 h-6 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums royal-kpi-value">
              {internalUsers.length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-green">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الجهات والموردون الخارجيون
              </p>
              <Handshake className="w-6 h-6 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums royal-kpi-value">
              {externalPartnerUsers.length + suppliers.length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>

        <div className="royal-kpi-card royal-kpi-red">
          <div className="p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-danger)]">الإدارات النشطة حالياً</p>
              <Clock className="w-6 h-6 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-extrabold font-mono tabular-nums royal-kpi-value">
              {activeDeptsCount} / {dynamicDepartments.length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
      </div>

      {statusBanner && (
        <div className="p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
          {statusBanner}
        </div>
      )}

      {/* Sub-Navigation Pills + Quick Admin Shortcuts */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ui-tab-bar">
          <button
            type="button"
            onClick={() => setActiveSubTab('depts')}
            className={`ui-tab-btn ${activeSubTab === 'depts' ? 'ui-tab-btn-active' : ''}`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>الهيكل التنظيمي والأقسام ({dynamicDepartments.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('sop')}
            className={`ui-tab-btn ${activeSubTab === 'sop' ? 'ui-tab-btn-active' : ''}`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>دورة التشغيل والطلبات ({sortedSopStages.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('partners')}
            className={`ui-tab-btn ${activeSubTab === 'partners' ? 'ui-tab-btn-active' : ''}`}
          >
            <Handshake className="w-3.5 h-3.5" />
            <span>الجهات الخارجية المتعاقدة ({suppliers.length + externalPartnerUsers.length})</span>
          </button>
        </div>

        {canManageRoster && onNavigateView && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigateView('company-setup')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>تعديل تعريف الشركة</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateView('permissions')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
            >
              <Users className="w-3.5 h-3.5" />
              <span>الصلاحيات والموظفون</span>
            </button>
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* 1. DEPARTMENTS HUB (Reorder, Add/Edit, Transfer Employee Between Depts) */}
      {/* ==================================================================== */}
      {activeSubTab === 'depts' && (
        <div className="space-y-4">
          {canManageRoster && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowAddDept(true)}
                className="royal-btn-green inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة إدارة / قسم جديد</span>
              </button>
            </div>
          )}

          {showAddDept && canManageRoster && (
            <div
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setShowAddDept(false)}
            >
              <form
                onSubmit={handleAddDepartment}
                onClick={(e) => e.stopPropagation()}
                className="card-2027 w-full max-w-lg p-5 space-y-4 bg-[var(--app-surface)] text-xs shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
                  <h3 className="text-sm font-bold">إضافة إدارة / قسم جديد للهيكل التنظيمي</h3>
                  <button
                    type="button"
                    onClick={() => setShowAddDept(false)}
                    className="p-1 rounded-lg hover:bg-[var(--app-surface-2)] text-[var(--app-muted)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--app-muted)] mb-1">
                    اسم الإدارة الجديدة *
                  </label>
                  <input
                    type="text"
                    required
                    value={newDeptName}
                    onChange={(e) => setNewDeptName(e.target.value)}
                    placeholder="مثال: إدارة التطوير والجودة..."
                    className="w-full px-3 py-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
                  <button
                    type="button"
                    onClick={() => setShowAddDept(false)}
                    className="px-4 py-2 rounded-xl border border-[var(--app-border)] font-semibold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={savingDeptAction}
                    className="px-4 py-2 rounded-xl bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                  >
                    حفظ الإدارة في الهيكل
                  </button>
                </div>
              </form>
            </div>
          )}

          {dynamicDepartments.length === 0 ? (
            <div className="card-2027 p-8 text-center space-y-3">
              <Building2 className="w-10 h-10 text-[var(--app-muted)] mx-auto" />
              <h3 className="text-sm font-bold">لم يتم تعريف أقسام الشركة بعد</h3>
              <p className="text-xs text-[var(--app-muted)] max-w-md mx-auto">
                أضف الأقسام من الزر أعلاه لتظهر فوراً في الهيكل التنظيمي.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {dynamicDepartments.map((dept, idx) => {
                const members = internalUsers.filter(
                  (u) => normalizeDepartmentName(u.department) === normalizeDepartmentName(dept.title)
                );
                const hasMembers = members.length > 0;
                const isCore = /تنفيذ|مال|تكنولوج|عمليات/.test(dept.title);
                const headerTheme = !hasMembers
                  ? 'royal-card-header-crimson'
                  : isCore
                    ? 'royal-card-header-emerald'
                    : 'royal-card-header-blue';

                return (
                  <div key={dept.id} className="royal-dept-card flex flex-col justify-between">
                    <div>
                      <div
                        className={`rounded-t-[15px] px-4 py-3 flex items-center justify-between gap-2 ${headerTheme}`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {jumpDeptId === dept.id ? (
                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                              <input
                                type="number"
                                min={1}
                                max={dynamicDepartments.length}
                                value={jumpDeptNum}
                                onChange={(e) => setJumpDeptNum(e.target.value)}
                                className="w-12 px-1.5 py-0.5 rounded bg-white text-slate-900 font-mono text-xs font-bold"
                              />
                              <button
                                type="button"
                                onClick={() => handleJumpDeptOrder(dept.id)}
                                className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                              >
                                تثبيت
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (!canManageRoster) return;
                                setJumpDeptId(dept.id);
                                setJumpDeptNum(String(idx + 1));
                              }}
                              title={canManageRoster ? 'انقر لتغيير رقم الترتيب مباشرة' : undefined}
                              className="px-2 py-0.5 rounded-full font-mono text-xs font-extrabold tabular-nums royal-dept-num-badge shrink-0 cursor-pointer"
                            >
                              {dept.number}
                            </button>
                          )}

                          <Building2 className="w-4 h-4 text-[var(--app-gold)] shrink-0" />
                          {editingDeptId === dept.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={editingDeptName}
                                onChange={(e) => setEditingDeptName(e.target.value)}
                                className="px-2 py-0.5 rounded bg-white text-slate-900 text-xs font-bold"
                              />
                              <button
                                type="button"
                                onClick={() => handleRenameDepartment(dept.id)}
                                className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                              >
                                حفظ
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingDeptId(null)}
                                className="px-1.5 py-0.5 rounded bg-white/20 text-white text-[10px] cursor-pointer"
                              >
                                ✕
                              </button>
                            </div>
                          ) : (
                            <h4 className="text-sm font-bold truncate">{dept.title}</h4>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {canManageRoster && (
                            <div className="flex items-center gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0 || savingDeptAction}
                                onClick={() => handleReorderDept(dept.id, 'up')}
                                title="رفع ترتيب الإدارة"
                                className="p-1 rounded bg-white/10 hover:bg-white/25 disabled:opacity-35 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === dynamicDepartments.length - 1 || savingDeptAction}
                                onClick={() => handleReorderDept(dept.id, 'down')}
                                title="خفض ترتيب الإدارة"
                                className="p-1 rounded bg-white/10 hover:bg-white/25 disabled:opacity-35 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDeptId(dept.id);
                                  setEditingDeptName(dept.title);
                                }}
                                title="تعديل اسم الإدارة"
                                className="p-1 rounded bg-white/10 hover:bg-white/25 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                          <span className="inline-flex items-center gap-1 text-xs font-bold font-mono tabular-nums">
                            <Users className="w-3.5 h-3.5 text-[var(--app-gold)]" />
                            <span>{hasMembers ? `${members.length} عضو` : 'بدون تسكين'}</span>
                          </span>
                        </div>
                      </div>

                      <div className="p-4 space-y-3">
                        <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-[var(--app-border)]">
                          <p className="text-xs text-[var(--app-muted)] tabular-nums">
                            {hasMembers ? `${members.length} عضو` : 'بدون أعضاء حالياً'}
                          </p>
                          {onNavigateView && (
                            <button
                              type="button"
                              onClick={() => onNavigateView('task-routing')}
                              className="royal-btn-green inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <span>مهام القسم</span>
                              <ArrowLeft className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="divide-y divide-[var(--app-border)]">
                          {members.length === 0 ? (
                            <p className="py-1.5 text-xs text-[var(--app-muted)]">
                              لا يوجد أعضاء مسكنون
                            </p>
                          ) : (
                            members.map((member) => (
                              <div
                                key={member.id}
                                className="py-2 first:pt-0 last:pb-0 flex items-start justify-between gap-2"
                              >
                                <div className="flex items-start gap-2 min-w-0">
                                  <UserCheck
                                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                      member.active ? 'text-[var(--app-success)]' : 'text-amber-500'
                                    }`}
                                  />
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="text-xs font-bold text-[var(--app-heading,var(--app-text))] truncate">
                                        {stripJobTitleSuffix(member.displayLabel)}
                                      </span>
                                      {member.voipExt && (
                                        <span
                                          dir="ltr"
                                          className="px-1.5 py-0.5 rounded bg-[var(--app-surface-2)] border border-[var(--app-border)] font-mono text-[10px] font-bold text-[var(--app-accent)]"
                                        >
                                          Wave {member.voipExt}
                                        </span>
                                      )}
                                      {!member.active && (
                                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                          قيد التعيين
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-[11px] text-[var(--app-accent)] font-semibold block">
                                      {member.jobTitle || dept.title}
                                    </span>
                                    {(member.phone || member.zohoEmail || member.assignedDevice) && (
                                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-[var(--app-muted)]">
                                        {member.phone && (
                                          <span dir="ltr" className="font-mono">
                                            {member.phone}
                                          </span>
                                        )}
                                        {member.zohoEmail && (
                                          <span dir="ltr" className="font-mono">
                                            {member.zohoEmail}
                                          </span>
                                        )}
                                        {member.assignedDevice && (
                                          <span>العهدة: {member.assignedDevice}</span>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {canManageRoster && (
                                  <IconActionButton
                                    icon={ArrowRightLeft}
                                    label="تعديل بيانات الموظف أو نقله"
                                    tone="purple"
                                    onClick={() =>
                                      setTransferringUser({
                                        user: member,
                                        targetDept: dept.title,
                                        targetJobTitle: member.jobTitle || '',
                                        targetVoipExt: member.voipExt || '',
                                        targetPhone: member.phone || '',
                                        targetEmail: member.zohoEmail || '',
                                        targetDevice: member.assignedDevice || '',
                                      })
                                    }
                                  />
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* 2. SOP UNIFIED OPERATING CYCLE + EMBEDDED REQUESTS & TIMELINE        */}
      {/* ==================================================================== */}
      {activeSubTab === 'sop' && (
        <div className="space-y-6">
          <div className="card-2027 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[var(--app-accent)]" />
                <div>
                  <h3 className="text-sm font-bold">
                    دورة التشغيل والحوكمة وفصل المهام بين الإدارات
                  </h3>
                  <p className="text-[11px] text-[var(--app-muted)]">
                    إدارة كاملة للمراحل مع التعديل والترتيب والتحويل لمهام أو مشاريع مستقبلية، بالإضافة لمتابعة الطلبات بالأسفل مباشرة.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="ui-tab-bar">
                  <button
                    type="button"
                    onClick={() => setSopViewMode('timeline')}
                    className={`ui-tab-btn ui-tab-btn-timeline ${sopViewMode === 'timeline' ? 'ui-tab-btn-active' : ''}`}
                  >
                    <ListTree className="w-3.5 h-3.5" />
                    <span>تايم لاين</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSopViewMode('cards')}
                    className={`ui-tab-btn ${sopViewMode === 'cards' ? 'ui-tab-btn-active' : ''}`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>بطاقات</span>
                  </button>
                </div>

                {canManageRoster && (
                  <button
                    type="button"
                    onClick={() => setShowAddSop((v) => !v)}
                    className="royal-btn-green inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة مرحلة تشغيلية</span>
                  </button>
                )}
              </div>
            </div>

            {showAddSop && canManageRoster && (
              <div
                className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
                onClick={() => setShowAddSop(false)}
              >
                <form
                  onSubmit={handleAddSopStage}
                  onClick={(e) => e.stopPropagation()}
                  className="card-2027 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-4 bg-[var(--app-surface)] text-xs shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
                    <h3 className="text-sm font-bold">إضافة مرحلة تشغيلية جديدة (SOP)</h3>
                    <button
                      type="button"
                      onClick={() => setShowAddSop(false)}
                      className="p-1 rounded-lg hover:bg-[var(--app-surface-2)] text-[var(--app-muted)] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold text-[var(--app-muted)] mb-1">عنوان المرحلة *</label>
                      <input
                        type="text"
                        required
                        value={newSopTitle}
                        onChange={(e) => setNewSopTitle(e.target.value)}
                        placeholder="عنوان المرحلة *"
                        className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--app-muted)] mb-1">الإدارة المسؤولة</label>
                      <input
                        type="text"
                        value={newSopOwner}
                        onChange={(e) => setNewSopOwner(e.target.value)}
                        placeholder="الإدارة المسؤولة"
                        className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--app-muted)] mb-1">الحالة</label>
                      <select
                        value={newSopStatus}
                        onChange={(e) => setNewSopStatus(e.target.value as SopStageItem['status'])}
                        className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      >
                        <option value="لم يبدأ">لم يبدأ</option>
                        <option value="جاري">جاري</option>
                        <option value="مكتمل">مكتمل</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-semibold text-[var(--app-muted)] mb-1">تفاصيل الإجراء</label>
                      <input
                        type="text"
                        value={newSopDetail}
                        onChange={(e) => setNewSopDetail(e.target.value)}
                        placeholder="تفاصيل الإجراء القياسي..."
                        className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
                    <button
                      type="button"
                      onClick={() => setShowAddSop(false)}
                      className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
                    >
                      حفظ المرحلة
                    </button>
                  </div>
                </form>
              </div>
            )}

            {sopViewMode === 'timeline' ? (
              <UniversalTimelineInfographic
                title="مراحل دورة التشغيل القياسية (SOP)"
                items={sopTimelineItems}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3">
                {sortedSopStages.map((stage, idx) => {
                  const toneMeta = getSemanticToneForStatus({ status: stage.status });
                  return (
                    <div key={stage.id} className="royal-task-card flex flex-col justify-between overflow-hidden">
                      <div>
                        <div className={`px-3 py-2 flex items-center justify-between ${toneMeta.headerClass}`}>
                          <span className="font-mono text-xs font-extrabold">
                            STAGE {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="text-[10px] font-bold text-amber-100">{stage.status}</span>
                        </div>
                        <div className="p-3.5 space-y-1.5">
                          <h4 className="text-xs font-bold text-[var(--app-text)]">{stage.title}</h4>
                          <p className="text-[11px] font-semibold text-[var(--app-accent)]">{stage.owner}</p>
                          <p className="text-[11px] text-[var(--app-muted)] leading-relaxed">
                            {stage.detail}
                          </p>
                        </div>
                      </div>
                      <div className="px-3 py-2 border-t border-[var(--app-border)] flex items-center justify-between gap-1">
                        <div className="flex items-center gap-1">
                          {canManageRoster && (
                            <>
                              <IconActionButton
                                icon={Edit3}
                                label="تعديل المرحلة"
                                tone="amber"
                                onClick={() => setEditingSop({ ...stage })}
                              />
                              <IconActionButton
                                icon={Trash2}
                                label="حذف"
                                tone="red"
                                onClick={() => handleDeleteSopStage(stage.id)}
                              />
                            </>
                          )}
                          <IconActionButton
                            icon={Send}
                            label="تحويل لمهمة"
                            tone="blue"
                            onClick={() => handleCreateSopTask(stage)}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Embedded Interactive Quick Requests & Approvals Panel inside SOP */}
          <div className="card-2027 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--app-border)] pb-3">
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <BadgeCheck className="w-4 h-4 text-[var(--app-success)]" />
                  <span>طلبات التشغيل والاعتمادات الفورية داخل الدورة ({approvals.length})</span>
                </h3>
                <p className="text-[11px] text-[var(--app-muted)] mt-0.5">
                  ارفع طلباً تشغيلياً أو مالياً جديداً أو اتخذ قراراً بالاعتماد والإعادة مباشرة من نفس الصفحة.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowQuickReqForm(true)}
                  className="royal-btn-green inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>رفع طلب تشغيل / اعتماد</span>
                </button>
                {onNavigateView && (
                  <button
                    type="button"
                    onClick={() => onNavigateView('approvals')}
                    className="px-3 py-2 rounded-xl border border-[var(--app-border)] text-xs font-semibold text-[var(--app-accent)] hover:bg-[var(--app-surface-2)] cursor-pointer"
                  >
                    عرض شاشة الاعتمادات الكاملة ←
                  </button>
                )}
              </div>
            </div>

            {showQuickReqForm && (
              <div
                className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
                onClick={() => setShowQuickReqForm(false)}
              >
                <form
                  onSubmit={handleSubmitQuickRequest}
                  onClick={(e) => e.stopPropagation()}
                  className="card-2027 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 space-y-4 bg-[var(--app-surface)] text-xs shadow-2xl"
                >
                  <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
                    <h3 className="text-sm font-bold">رفع طلب تشغيل / اعتماد فوري</h3>
                    <button
                      type="button"
                      onClick={() => setShowQuickReqForm(false)}
                      className="p-1 rounded-lg hover:bg-[var(--app-surface-2)] text-[var(--app-muted)] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <input
                      type="text"
                      required
                      value={reqTitle}
                      onChange={(e) => setReqTitle(e.target.value)}
                      placeholder="عنوان الطلب (مثال: تفعيل خدمة أو شراء تجهيزات) *"
                      className="md:col-span-2 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <select
                      value={reqUnit}
                      onChange={(e) => setReqUnit(e.target.value as ApprovalBusinessUnit)}
                      className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    >
                      <option value="إدارة العمليات">إدارة العمليات</option>
                      <option value="الإدارة العامة">الإدارة العامة</option>
                      <option value="البنية التحتية والتقنية">البنية التحتية والتقنية</option>
                      <option value="الشؤون القانونية">الشؤون القانونية</option>
                      <option value="التسويق والحملات">التسويق والحملات</option>
                      <option value="إدارة المبيعات">إدارة المبيعات</option>
                    </select>
                    <select
                      value={reqType}
                      onChange={(e) => setReqType(e.target.value as ApprovalRequestType)}
                      className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    >
                      <option value="إطلاق / تغيير نطاق">إطلاق / تغيير نطاق</option>
                      <option value="ميزانية / مصروف">ميزانية / مصروف</option>
                      <option value="أمر شراء / اشتراك">أمر شراء / اشتراك</option>
                      <option value="تعيين / عهدة">تعيين / عهدة</option>
                      <option value="موافقة تعاقدية">موافقة تعاقدية</option>
                    </select>
                    <input
                      type="text"
                      value={reqDesc}
                      onChange={(e) => setReqDesc(e.target.value)}
                      placeholder="المبررات وتفاصيل الطلب..."
                      className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                    />
                    <input
                      type="number"
                      min={0}
                      dir="ltr"
                      value={reqAmount}
                      onChange={(e) => setReqAmount(e.target.value)}
                      placeholder="القيمة ج.م (0 لغير المالي)"
                      className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                    />
                  </div>
                  <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
                    <button
                      type="button"
                      onClick={() => setShowQuickReqForm(false)}
                      className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
                    >
                      إرسال الطلب الآن
                    </button>
                  </div>
                </form>
              </div>
            )}

            {approvals.length === 0 ? (
              <p className="text-xs text-[var(--app-muted)] text-center py-6">
                لا توجد طلبات مسجلة بعد — اضغط «رفع طلب تشغيل / اعتماد» لبدء دورة الاعتماد.
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {approvals.slice(0, 8).map((req) => {
                  const toneMeta = getSemanticToneForStatus({ status: req.status });
                  const isSelf = req.requesterUserId === currentUser.id;
                  return (
                    <div key={req.id} className="royal-task-card overflow-hidden">
                      <div className={`px-4 py-2.5 flex items-center justify-between gap-2 ${toneMeta.headerClass}`}>
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-mono text-[11px] font-bold text-amber-200 shrink-0">
                            {req.requestCode}
                          </span>
                          <h4 className="text-xs font-bold truncate">{req.title}</h4>
                        </div>
                        <span className="text-[11px] font-bold text-amber-100 shrink-0">
                          {req.status}
                        </span>
                      </div>
                      <div className="p-3.5 space-y-2 text-xs">
                        <p className="text-[11px] text-[var(--app-muted)]">
                          {req.businessUnit} · {req.requestType} · بواسطة{' '}
                          <strong className="text-[var(--app-text)]">
                            {stripJobTitleSuffix(req.requesterName)}
                          </strong>
                        </p>
                        {req.description && (
                          <p className="text-xs text-[var(--app-muted)] line-clamp-2">
                            {req.description}
                          </p>
                        )}
                        {isApprover && (
                          <div className="pt-2 border-t border-[var(--app-border)] flex flex-wrap items-center gap-1.5">
                            <input
                              type="text"
                              value={reqDecisionNote[req.id] ?? req.decisionNote ?? ''}
                              onChange={(e) =>
                                setReqDecisionNote((prev) => ({ ...prev, [req.id]: e.target.value }))
                              }
                              placeholder="ملاحظة القرار..."
                              className="flex-1 min-w-[120px] px-2.5 py-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[11px]"
                            />
                            <IconActionButton
                              icon={Check}
                              label="اعتماد نهائي"
                              tone="emerald"
                              disabled={isSelf}
                              onClick={() => handleQuickApprovalDecision(req, 'معتمد نهائياً')}
                            />
                            <IconActionButton
                              icon={X}
                              label="رفض"
                              tone="red"
                              disabled={isSelf}
                              onClick={() => handleQuickApprovalDecision(req, 'مرفوض')}
                            />
                            {canManageRoster && (
                              <IconActionButton
                                icon={Trash2}
                                label="حذف الطلب"
                                tone="neutral"
                                onClick={async () => {
                                  const next = await deleteApprovalRequest(req.id);
                                  setApprovals(next);
                                }}
                              />
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* 3. EXTERNAL CONTRACTING PARTIES (Full CRUD + Task + Move + Timeline) */}
      {/* ==================================================================== */}
      {activeSubTab === 'partners' && (
        <div className="card-2027 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--app-border)] pb-3">
            <div className="flex items-center gap-2">
              <ExternalLink className="w-4 h-4 text-[var(--app-accent)]" />
              <div>
                <h3 className="text-sm font-bold text-[var(--app-text)]">
                  الجهات الخارجية والموردون المتعاقدون ({externalPartnerUsers.length + suppliers.length})
                </h3>
                <p className="text-xs text-[var(--app-muted)] mt-0.5">
                  إدارة كاملة للمكاتب الاستشارية والمحاماة والموردين الخارجيين مع التحويل لمهام أو مشاريع مستقبلية.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={partnerSearch}
                  onChange={(e) => setPartnerSearch(e.target.value)}
                  placeholder="بحث في الجهات..."
                  className="pr-8 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs w-44"
                />
              </div>

              <div className="ui-tab-bar">
                <button
                  type="button"
                  onClick={() => setPartnersViewMode('cards')}
                  className={`ui-tab-btn ${partnersViewMode === 'cards' ? 'ui-tab-btn-active' : ''}`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>بطاقات</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPartnersViewMode('table')}
                  className={`ui-tab-btn ${partnersViewMode === 'table' ? 'ui-tab-btn-active' : ''}`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>جدول</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPartnersViewMode('timeline')}
                  className={`ui-tab-btn ui-tab-btn-timeline ${partnersViewMode === 'timeline' ? 'ui-tab-btn-active' : ''}`}
                >
                  <ListTree className="w-3.5 h-3.5" />
                  <span>تايم لاين</span>
                </button>
              </div>

              {canManageRoster && (
                <button
                  type="button"
                  onClick={() => setShowAddSupplier((v) => !v)}
                  className="royal-btn-green inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة جهة خارجية</span>
                </button>
              )}
            </div>
          </div>

          {showAddSupplier && canManageRoster && (
            <div
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setShowAddSupplier(false)}
            >
              <form
                onSubmit={handleCreateSupplier}
                onClick={(e) => e.stopPropagation()}
                className="card-2027 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 space-y-4 bg-[var(--app-surface)] text-xs shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
                  <h3 className="text-sm font-bold">إضافة جهة خارجية / مورد متعاقد جديد</h3>
                  <button
                    type="button"
                    onClick={() => setShowAddSupplier(false)}
                    className="p-1 rounded-lg hover:bg-[var(--app-surface-2)] text-[var(--app-muted)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={supName}
                    onChange={(e) => setSupName(e.target.value)}
                    placeholder="اسم المكتب / المورد / الجهة *"
                    className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                  <select
                    value={supCategory}
                    onChange={(e) => setSupCategory(e.target.value)}
                    className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  >
                    {SUPPLIER_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={supContact}
                    onChange={(e) => setSupContact(e.target.value)}
                    placeholder="اسم مسؤول التواصل"
                    className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                  <input
                    type="text"
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    placeholder="رقم الهاتف"
                    dir="ltr"
                    className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                  <input
                    type="email"
                    value={supEmail}
                    onChange={(e) => setSupEmail(e.target.value)}
                    placeholder="البريد الإلكتروني"
                    dir="ltr"
                    className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                  <input
                    type="text"
                    value={supContractRef}
                    onChange={(e) => setSupContractRef(e.target.value)}
                    placeholder="مرجع العقد أو الرقم الضريبي"
                    className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                  />
                </div>
                <input
                  type="text"
                  value={supNotes}
                  onChange={(e) => setSupNotes(e.target.value)}
                  placeholder="ملاحظات التعاقد ونطاق الخدمة..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
                  <button
                    type="button"
                    onClick={() => setShowAddSupplier(false)}
                    className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                  >
                    حفظ الجهة الخارجية
                  </button>
                </div>
              </form>
            </div>
          )}

          {partnersTimelineItems.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--app-muted)] space-y-2">
              <p>لا توجد جهات خارجية أو موردون مسجلون حتى الآن.</p>
            </div>
          ) : partnersViewMode === 'timeline' ? (
            <UniversalTimelineInfographic
              title="تايم لاين الجهات الخارجية المتعاقدة"
              items={partnersTimelineItems}
            />
          ) : partnersViewMode === 'table' ? (
            <div className="table-responsive-container border border-[var(--app-border)]">
              <table className="w-full text-right ui-table-compact">
                <thead>
                  <tr className="border-b border-[var(--app-border)]">
                    <th>الجهة</th>
                    <th>التصنيف</th>
                    <th>مسؤول التواصل</th>
                    <th>الهاتف / العقد</th>
                    <th>الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)]">
                  {filteredSuppliers.map((sup) => (
                    <tr key={sup.id} className="hover:bg-[var(--app-surface-2)]/50">
                      <td className="font-bold">{sup.name}</td>
                      <td>{sup.category}</td>
                      <td>{sup.contact_name || '—'}</td>
                      <td className="font-mono">{sup.phone || sup.contract_ref || '—'}</td>
                      <td>
                        <div className="flex items-center gap-1">
                          <IconActionButton
                            icon={Send}
                            label="تحويل لمهمة"
                            tone="blue"
                            onClick={() => handleCreateSupplierTask(sup)}
                          />
                          {canManageRoster && (
                            <>
                              <IconActionButton
                                icon={Edit3}
                                label="تعديل"
                                tone="amber"
                                onClick={() => setEditingSupplier({ ...sup })}
                              />
                              <IconActionButton
                                icon={FolderOutput}
                                label="نقل للمشاريع المستقبلية"
                                tone="purple"
                                onClick={() =>
                                  setMoveModal({ kind: 'supplier', item: sup, group: 'future_ideas' })
                                }
                              />
                              <IconActionButton
                                icon={Trash2}
                                label="حذف"
                                tone="red"
                                onClick={() => handleDeleteSupplierItem(sup.id)}
                              />
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredSuppliers.map((sup, idx) => (
                <div key={sup.id} className="royal-task-card overflow-hidden flex flex-col justify-between">
                  <div>
                    <div className="royal-card-header-emerald px-4 py-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded-full font-mono text-[11px] font-extrabold royal-dept-num-badge shrink-0">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <h4 className="text-xs font-bold truncate">{sup.name}</h4>
                      </div>
                      <span className="text-[10px] font-bold text-amber-100 shrink-0">
                        مورد متعاقد
                      </span>
                    </div>
                    <div className="p-4 space-y-1.5 text-xs">
                      <p className="font-bold text-[var(--app-accent)]">{sup.category}</p>
                      <p className="text-[11px] text-[var(--app-muted)]">
                        مسؤول التواصل: <strong className="text-[var(--app-text)]">{sup.contact_name || '—'}</strong>
                        {sup.phone ? ` · ${sup.phone}` : ''}
                      </p>
                      <p className="text-[11px] text-[var(--app-muted)] leading-relaxed">
                        {sup.notes || sup.contract_ref || 'مورد مسجل في السجل التشغيلي والمالي.'}
                      </p>
                    </div>
                  </div>
                  <div className="px-4 py-2.5 border-t border-[var(--app-border)] flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1">
                      <IconActionButton
                        icon={Send}
                        label="إنشاء مهمة متابعة"
                        tone="blue"
                        onClick={() => handleCreateSupplierTask(sup)}
                      />
                      {canManageRoster && (
                        <>
                          <IconActionButton
                            icon={Edit3}
                            label="تعديل البيانات"
                            tone="amber"
                            onClick={() => setEditingSupplier({ ...sup })}
                          />
                          <IconActionButton
                            icon={FolderOutput}
                            label="نقل للمشاريع المستقبلية"
                            tone="purple"
                            onClick={() =>
                              setMoveModal({ kind: 'supplier', item: sup, group: 'future_ideas' })
                            }
                          />
                          <IconActionButton
                            icon={Trash2}
                            label="حذف"
                            tone="red"
                            onClick={() => handleDeleteSupplierItem(sup.id)}
                          />
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {externalPartnerUsers.map((partner) => (
                <div
                  key={partner.id}
                  className="royal-task-card overflow-hidden flex flex-col justify-between"
                >
                  <div className="royal-card-header-blue px-4 py-2.5 flex items-center justify-between gap-2">
                    <h4 className="text-xs font-bold truncate">
                      {stripJobTitleSuffix(partner.displayLabel)}
                    </h4>
                    <span className="text-[10px] font-bold text-amber-100 shrink-0">
                      حساب شريك
                    </span>
                  </div>
                  <div className="p-4 space-y-1.5 text-xs">
                    <p className="font-semibold text-[var(--app-accent)]">
                      {partner.department || 'شريك خارجي'}
                    </p>
                    <p className="text-[11px] text-[var(--app-muted)] leading-relaxed">
                      {partner.adminNote || 'حساب شريك خارجي مرتبط ببوابة الشركاء.'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Transfer Employee Between Departments Modal */}
      {transferringUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTransferringUser(null)}
        >
          <form
            onSubmit={handleConfirmTransferUser}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold">
                نقل الموظف: {stripJobTitleSuffix(transferringUser.user.displayLabel)}
              </h3>
              <button
                type="button"
                onClick={() => setTransferringUser(null)}
                className="p-1 rounded hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  الإدارة المستهدفة الجديدة
                </label>
                <select
                  value={transferringUser.targetDept}
                  onChange={(e) =>
                    setTransferringUser({ ...transferringUser, targetDept: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {dynamicDepartments.map((d) => (
                    <option key={d.id} value={d.title}>
                      {d.number} — {d.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  المسمى الوظيفي داخل الإدارة
                </label>
                <input
                  type="text"
                  value={transferringUser.targetJobTitle}
                  onChange={(e) =>
                    setTransferringUser({ ...transferringUser, targetJobTitle: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    تحويلة Wave
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={transferringUser.targetVoipExt}
                    onChange={(e) =>
                      setTransferringUser({ ...transferringUser, targetVoipExt: e.target.value })
                    }
                    placeholder="400"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                    رقم الهاتف / الموبايل
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={transferringUser.targetPhone}
                    onChange={(e) =>
                      setTransferringUser({ ...transferringUser, targetPhone: e.target.value })
                    }
                    placeholder="01xxxxxxxxx"
                    className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  البريد الإلكتروني الرسمي
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={transferringUser.targetEmail}
                  onChange={(e) =>
                    setTransferringUser({ ...transferringUser, targetEmail: e.target.value })
                  }
                  placeholder="name@mashawer.com.eg"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-mono text-left"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  العهدة والأجهزة المسلمة
                </label>
                <input
                  type="text"
                  value={transferringUser.targetDevice}
                  onChange={(e) =>
                    setTransferringUser({ ...transferringUser, targetDevice: e.target.value })
                  }
                  placeholder="لابتوب Dell 3550"
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferringUser(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingDeptAction}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>حفظ وتحديث البيانات</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit SOP Stage Modal */}
      {editingSop && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditingSop(null)}
        >
          <form
            onSubmit={handleSaveSopEdit}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-lg p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold">تعديل مرحلة دورة التشغيل</h3>
              <button
                type="button"
                onClick={() => setEditingSop(null)}
                className="p-1 rounded hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                required
                value={editingSop.title}
                onChange={(e) => setEditingSop({ ...editingSop, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={editingSop.owner}
                  onChange={(e) => setEditingSop({ ...editingSop, owner: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
                <select
                  value={editingSop.status}
                  onChange={(e) =>
                    setEditingSop({
                      ...editingSop,
                      status: e.target.value as SopStageItem['status'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  <option value="لم يبدأ">لم يبدأ</option>
                  <option value="جاري">جاري</option>
                  <option value="مكتمل">مكتمل</option>
                </select>
              </div>
              <textarea
                rows={3}
                value={editingSop.detail}
                onChange={(e) => setEditingSop({ ...editingSop, detail: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSop(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ التعديلات</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Supplier Modal */}
      {editingSupplier && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditingSupplier(null)}
        >
          <form
            onSubmit={handleSaveEditSupplier}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-lg p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold">تعديل بيانات الجهة المتعاقدة</h3>
              <button
                type="button"
                onClick={() => setEditingSupplier(null)}
                className="p-1 rounded hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={editingSupplier.name}
                onChange={(e) => setEditingSupplier({ ...editingSupplier, name: e.target.value })}
                placeholder="الاسم"
                className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] font-bold"
              />
              <select
                value={editingSupplier.category}
                onChange={(e) =>
                  setEditingSupplier({ ...editingSupplier, category: e.target.value })
                }
                className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              >
                {SUPPLIER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={editingSupplier.contact_name || ''}
                onChange={(e) =>
                  setEditingSupplier({ ...editingSupplier, contact_name: e.target.value })
                }
                placeholder="مسؤول التواصل"
                className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              />
              <input
                type="text"
                value={editingSupplier.phone || ''}
                onChange={(e) => setEditingSupplier({ ...editingSupplier, phone: e.target.value })}
                placeholder="الهاتف"
                dir="ltr"
                className="px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              />
              <input
                type="text"
                value={editingSupplier.contract_ref || ''}
                onChange={(e) =>
                  setEditingSupplier({ ...editingSupplier, contract_ref: e.target.value })
                }
                placeholder="مرجع العقد"
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              />
              <textarea
                rows={2}
                value={editingSupplier.notes || ''}
                onChange={(e) => setEditingSupplier({ ...editingSupplier, notes: e.target.value })}
                placeholder="ملاحظات التعاقد"
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSupplier(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ التعديلات</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move to Future Projects Modal */}
      {moveModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMoveModal(null)}
        >
          <div
            className="card-2027 w-full max-w-md p-5 space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold">نقل البند إلى «المشاريع المستقبلية والأفكار»</h3>
            <p className="text-[var(--app-muted)]">
              سيتم نقل «{moveModal.item.title || moveModal.item.name}» وإزالته من القائمة الحالية.
            </p>
            <select
              value={moveModal.group}
              onChange={(e) =>
                setMoveModal({ ...moveModal, group: e.target.value as FutureProjectGroup })
              }
              className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
            >
              {FUTURE_GROUP_OPTIONS.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMoveModal(null)}
                className="px-3.5 py-1.5 rounded-lg border border-[var(--app-border)] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmMoveToFuture}
                className="px-4 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
              >
                نقل الآن
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--app-muted)]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
          <span>
            تُحفظ تعديلات ترتيب الإدارات ونقل الموظفين ودورة التشغيل والجهات الخارجية مباشرة في قاعدة البيانات.
          </span>
        </div>
      </div>
    </div>
  );
};
