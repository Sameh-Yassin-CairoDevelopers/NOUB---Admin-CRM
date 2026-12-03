/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  X,
  Phone,
  Globe,
  Bookmark,
  Server,
  KeyRound,
  Monitor,
  Receipt,
  AppWindow,
  CheckSquare,
  Users,
  ShieldCheck,
  Archive,
  Network,
  PanelRightClose,
  PanelRightOpen,
  Megaphone,
  UserCog,
  Map as MapIcon,
  Bell,
  BarChart3,
  Send,
  Settings,
  Ticket,
  CheckCircle2,
  Clock,
  HardDrive,
  BadgeCheck,
  Building2,
  FolderOpen,
  Scale,
  Truck,
  Headphones,
  Smartphone,
} from 'lucide-react';
import { TABLES } from './data/tables';
import {
  canUserAccessView,
  canUserExportView,
  changeOwnPassword,
  clearActiveSession,
  getActiveUser,
  getDefaultViewForUser,
  getUserViewAccess,
  loadAppUsersFromSupabase,
} from './lib/authPermissions';
import {
  getApprovalRequestsLocal,
  getTaskAssignmentsLocal,
  loadApprovalRequests,
  loadQuestions100,
  loadTaskAssignments,
  subscribeToSupabaseRealtime,
  updateTaskAssignmentStatus,
} from './lib/dataService';
import { normalizeUnifiedTaskStatus } from './data/qbitOperationalSeeds';
import {
  applyTheme,
  getSavedSidebarCollapsed,
  getSavedTheme,
  saveSidebarCollapsed,
  saveTheme,
  type ThemeId,
} from './lib/theme';
import type {
  AppUserAccount,
  ApprovalRequestRecord,
  TaskAssignmentRecord,
  ViewId,
} from './types/crm';
import { LoginView } from './components/LoginView';
import { NoubBrandLogo } from './components/NoubBrandLogo';
import { ExecutiveDashboard } from './components/ExecutiveDashboard';
import { AppWorkspaceView } from './components/AppWorkspaceView';
import { DataGridView } from './components/DataGridView';
import { HandoverView } from './components/HandoverView';
import { MasterRegistryView } from './components/MasterRegistryView';
import { InteractiveRackView } from './components/InteractiveRackView';
import { MaadiFloorPlanView } from './components/MaadiFloorPlanView';
import { MeshawirEcosystemView } from './components/MeshawirEcosystemView';
import { MarketingWorkspaceView } from './components/MarketingWorkspaceView';
import { SettingsView } from './components/SettingsView';
import { TaskRoutingView } from './components/TaskRoutingView';
import { ApprovalsWorkspaceView } from './components/ApprovalsWorkspaceView';
import { OrgGovernanceView } from './components/OrgGovernanceView';
import { DocumentsWorkspaceView } from './components/DocumentsWorkspaceView';
import { LegalWorkspaceView } from './components/LegalWorkspaceView';
import { OperationsWorkspaceView } from './components/OperationsWorkspaceView';
import { BroadNetSmsView } from './components/BroadNetSmsView';
import { PartnersManagementView } from './components/PartnersManagementView';
import { TourismManagementView } from './components/TourismManagementView';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'خطأ غير متوقع في واجهة النظام' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)] flex items-center justify-center p-6">
          <div className="max-w-md w-full card-2027 border-red-500/40 p-6 space-y-3 text-center">
            <h2 className="text-base font-bold text-red-600 dark:text-red-400">تعذر عرض الصفحة مؤقتاً</h2>
            <p className="text-xs text-[var(--app-muted)] font-mono">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-[var(--app-accent)] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const VIEW_ICONS: Partial<Record<ViewId, React.ReactNode>> = {
  dash: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  approvals: <BadgeCheck className="w-4 h-4 shrink-0" />,
  'org-hub': <Building2 className="w-4 h-4 shrink-0" />,
  'dash-alerts': <Bell className="w-4 h-4 shrink-0" />,
  'dash-charts': <BarChart3 className="w-4 h-4 shrink-0" />,
  'task-routing': <Send className="w-4 h-4 shrink-0" />,
  documents: <FolderOpen className="w-4 h-4 shrink-0" />,
  'legal-workspace': <Scale className="w-4 h-4 shrink-0" />,
  'ops-workspace': <Truck className="w-4 h-4 shrink-0" />,
  'cs-workspace': <Headphones className="w-4 h-4 shrink-0" />,
  floorplan: <MapIcon className="w-4 h-4 shrink-0" />,
  rack: <Server className="w-4 h-4 shrink-0" />,
  'broadnet-sms': <Smartphone className="w-4 h-4 shrink-0" />,
  hardware_assets: <HardDrive className="w-4 h-4 shrink-0" />,
  handover: <ShieldCheck className="w-4 h-4 shrink-0" />,
  'eco-overview': <Network className="w-4 h-4 shrink-0" />,
  'eco-4b': <AppWindow className="w-4 h-4 shrink-0" />,
  'eco-wikala-daro': <Ticket className="w-4 h-4 shrink-0" />,
  'eco-infra': <Server className="w-4 h-4 shrink-0" />,
  'eco-finance': <Receipt className="w-4 h-4 shrink-0" />,
  'app-workspace': <Layers className="w-4 h-4 shrink-0" />,
  marketing: <Megaphone className="w-4 h-4 shrink-0" />,
  'marketing-budget': <Receipt className="w-4 h-4 shrink-0" />,
  telecom_lines: <Phone className="w-4 h-4 shrink-0" />,
  domains: <Globe className="w-4 h-4 shrink-0" />,
  wanted_domains: <Bookmark className="w-4 h-4 shrink-0" />,
  providers: <Server className="w-4 h-4 shrink-0" />,
  api_keys: <KeyRound className="w-4 h-4 shrink-0" />,
  sites: <Monitor className="w-4 h-4 shrink-0" />,
  payments: <Receipt className="w-4 h-4 shrink-0" />,
  apps: <AppWindow className="w-4 h-4 shrink-0" />,
  deliverables: <CheckSquare className="w-4 h-4 shrink-0" />,
  team: <Users className="w-4 h-4 shrink-0" />,
  'master-registry': <Archive className="w-4 h-4 shrink-0" />,
  permissions: <UserCog className="w-4 h-4 shrink-0" />,
  settings: <Settings className="w-4 h-4 shrink-0" />,
  partners: <Users className="w-4 h-4 shrink-0" />,
  tourism: <Ticket className="w-4 h-4 shrink-0" />,
};

interface NavHubDef {
  id: string;
  label: string;
  icon: React.ReactNode;
  tabs: Array<{ id: ViewId; label: string }>;
}

const NAV_HUBS: NavHubDef[] = [
  {
    id: 'hub-dashboard',
    label: 'لوحة القيادة',
    icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'dash', label: 'نظرة عامة KPIs' },
      { id: 'dash-alerts', label: 'التنبيهات والقرارات' },
      { id: 'dash-charts', label: 'الرسوم البيانية' },
    ],
  },
  {
    id: 'hub-tasks',
    label: 'المهام والاعتمادات',
    icon: <BadgeCheck className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'task-routing', label: 'توزيع المهام المشتركة' },
      { id: 'approvals', label: 'الطلبات والاعتماد المالي' },
    ],
  },
  {
    id: 'hub-org',
    label: 'الإدارات والتشغيل',
    icon: <Building2 className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'org-hub', label: 'الأقسام العشرة' },
      { id: 'documents', label: 'الوثائق و Google Drive' },
      { id: 'ops-workspace', label: 'العمليات والأسطول' },
      { id: 'cs-workspace', label: 'خدمة العملاء SLA' },
      { id: 'legal-workspace', label: 'الشؤون القانونية' },
      { id: 'marketing', label: 'التسويق والدعاية' },
      { id: 'marketing-budget', label: 'ميزانية الدعاية' },
    ],
  },
  {
    id: 'hub-apps',
    label: 'التطبيقات والمشاريع',
    icon: <AppWindow className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'eco-4b', label: 'برنامج 4B الموحد' },
      { id: 'app-workspace', label: 'التسليمات والفرق' },
      { id: 'eco-overview', label: 'ملخص المنظومة والأصول' },
      { id: 'eco-wikala-daro', label: 'WIKALA و DARO' },
    ],
  },
  {
    id: 'hub-sms',
    label: 'رسائل BroadNet SMS',
    icon: <Smartphone className="w-4 h-4 shrink-0" />,
    tabs: [{ id: 'broadnet-sms', label: 'إرسال الرسائل (SMS)' }],
  },
  {
    id: 'hub-partners',
    label: 'شبكة الشركاء والسياحة',
    icon: <Users className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'partners', label: 'شبكة الشركاء (4B)' },
      { id: 'tourism', label: 'السياحة والفنادق (دارو)' },
    ],
  },
  {
    id: 'hub-infra',
    label: 'المقر والبنية التحتية',
    icon: <Server className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'rack', label: 'الراك التفاعلي 27U' },
      { id: 'floorplan', label: 'مخطط مقر المعادي' },
      { id: 'eco-infra', label: 'الشبكات والـ 20 بوابة' },
      { id: 'hardware_assets', label: 'حصر الأجهزة والعُهد' },
      { id: 'handover', label: 'حزمة تسليم المفاتيح' },
    ],
  },
  {
    id: 'hub-finance',
    label: 'المالية والاشتراكات',
    icon: <Receipt className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'eco-finance', label: 'الفواتير والدفتر العام' },
      { id: 'payments', label: 'سجل السداد والعقود' },
      { id: 'domains', label: 'الدومينات والاستضافة' },
      { id: 'wanted_domains', label: 'دومينات مطلوبة' },
      { id: 'telecom_lines', label: 'خطوط الاتصالات' },
      { id: 'providers', label: 'المزودون والاشتراكات' },
      { id: 'sites', label: 'المواقع والروابط' },
      { id: 'api_keys', label: 'مفاتيح API' },
    ],
  },
  {
    id: 'hub-registry',
    label: 'السجل المرجعي',
    icon: <Archive className="w-4 h-4 shrink-0" />,
    tabs: [{ id: 'master-registry', label: 'السجل المرجعي الشامل' }],
  },
  {
    id: 'hub-system',
    label: 'النظام والإعدادات',
    icon: <Settings className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'settings', label: 'الإعدادات والموظفون' },
    ],
  },
];

const VIEW_HEADERS: Partial<Record<ViewId, { title: string; subtitle: string }>> = {
  dash: {
    title: 'مؤشرات الأداء (KPIs)',
    subtitle: 'حالة الدومينات والمهام وجاهزية 4B وWIKALA وDARO',
  },
  approvals: {
    title: 'دورة الطلبات والاعتماد المالي',
    subtitle: 'رفع واعتماد طلبات الميزانية والتشغيل والمشتريات بين الإدارات',
  },
  'org-hub': {
    title: 'الهيكل التنظيمي والإدارات',
    subtitle: 'الإدارات المعتمدة والجهات المتعاقدة ودورة التشغيل',
  },
  'dash-alerts': {
    title: 'التنبيهات والمواعيد',
    subtitle: 'المهام القريبة والمتأخرة وتجديدات الاشتراكات والدومينات',
  },
  'dash-charts': {
    title: 'الرسوم البيانية والتحليلات',
    subtitle: 'توزيع الالتزامات وإنجاز مراحل 4B وتقدم الأعمال',
  },
  'task-routing': {
    title: 'مهامي المشتركة وتوزيع المهام',
    subtitle: 'المهام المسندة والمشتركة وإشعارات التنفيذ الفورية',
  },
  documents: {
    title: 'مركز الوثائق وأرشيف Google Drive (DMS)',
    subtitle: 'هيكل مجلدات Google Drive الرسمي والعقود والفواتير وسجل الحصر والمشاركة',
  },
  'legal-workspace': {
    title: 'الشؤون القانونية والتراخيص',
    subtitle: 'العقود وتراخيص LTRA والمذكرات والخطابات الرسمية',
  },
  'ops-workspace': {
    title: 'إدارة العمليات ومتابعة الأسطول',
    subtitle: 'تشغيل الكباتن والأسطول الميداني ومؤشرات الرحلات',
  },
  'cs-workspace': {
    title: 'خدمة العملاء والشكاوى (SLA)',
    subtitle: 'تذاكر العملاء والكباتن والتصعيدات ومستوى الاستجابة',
  },
  floorplan: {
    title: 'مخطط مقر المعادي (25.91م × 20.94م)',
    subtitle: 'التوأم الرقمي للغرف والكاميرات ونقاط الشبكة وراك 27U',
  },
  rack: {
    title: 'الراك التفاعلي وغرفة السيرفرات (27U)',
    subtitle: 'تجهيزات الشبكة والسيرفر والسنترال تحت إشراف إدارة التكنولوجيا',
  },
  'broadnet-sms': {
    title: 'بوابة إرسال الرسائل القصيرة (BroadNet SMS)',
    subtitle: 'إرسال رسائل التحقق OTP والحملات عبر حساب Mashaw1n الممول',
  },
  partners: {
    title: 'شبكة الشركاء الميدانيين والمحطات (4B Partner Platform)',
    subtitle: 'توثيق وفحص مركبات الكباتن، وإدارة الشركاء والمغاسل والورش',
  },
  tourism: {
    title: 'إدارة السياحة والفنادق والطيران (Tourism & Hospitality Division)',
    subtitle: 'إدارة مزودي الطيران، الفنادق والإقامات، والرحلات السياحية لتطبيق دارو',
  },
  handover: {
    title: 'حزمة تسليم مفاتيح البنية التحتية',
    subtitle: 'البوابات وZoho والسنترال والراوتر والراك وسحابة WE',
  },
  'eco-overview': {
    title: 'نبذة عن المشاريع والأرشيف المؤسسي',
    subtitle: 'ملخص 4B الموحد وWIKALA وDARO والفريق والأصول',
  },
  'eco-4b': {
    title: 'برنامج 4B الموحد (العملاء + الكابتن)',
    subtitle: 'منصة النقل الذكي واللوجستيات وباقة 4B Prepaid B2B',
  },
  'eco-wikala-daro': {
    title: 'تطبيقا WIKALA و DARO',
    subtitle: 'المواصفات المرجعية وتدقيق الواجهات لحين تشغيل 4B',
  },
  'eco-infra': {
    title: 'السحابة والشبكات والعتاد والمزودون',
    subtitle: 'الشبكات وStatic IP والتحويلات واتفاقيات SLA والنسخ الاحتياطي',
  },
  'eco-finance': {
    title: 'الفواتير والدفتر العام وعقود WE',
    subtitle: 'الفواتير الضريبية والدفتر العام والموردون والتقارير المالية',
  },
  'app-workspace': {
    title: 'مسار استلام التطبيقات والإدارات',
    subtitle: 'متابعة تسليمات وفرق 4B وWIKALA وDARO',
  },
  marketing: {
    title: 'فريق الدعاية والمواضيع المعلقة',
    subtitle: 'خطة النشر والاستدامة التسويقية على مدار 12 شهراً',
  },
  'marketing-budget': {
    title: 'ميزانية وتكاليف الدعاية',
    subtitle: 'عقد الدعاية السنوي والتوزيع الربع سنوي والشهري',
  },
  'master-registry': {
    title: 'السجل المرجعي الشامل للمشروع',
    subtitle: 'الأرشيف الكامل للبنود الموثقة والمهام والأصول والقرارات',
  },
  settings: {
    title: 'إعدادات النظام والموظفين والمظهر',
    subtitle: 'إدارة الموظفين والمظهر والتنبيهات وتصدير SQL وExcel',
  },
};

function MainApp() {
  const [currentUser, setCurrentUser] = useState<AppUserAccount | null>(() => getActiveUser());
  const [activeView, setActiveView] = useState<ViewId>(() => {
    const u = getActiveUser();
    return u ? getDefaultViewForUser(u) : 'dash';
  });
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [settingsInitialTab, setSettingsInitialTab] = useState<
    'appearance' | 'employees' | 'sync' | 'alerts' | 'audit'
  >('appearance');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [theme, setTheme] = useState<ThemeId>(() => getSavedTheme());
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => getSavedSidebarCollapsed());
  const [refreshTick, setRefreshTick] = useState(0);
  const [taskAssignments, setTaskAssignments] = useState<TaskAssignmentRecord[]>(() =>
    getTaskAssignmentsLocal()
  );
  const [approvalRequests, setApprovalRequests] = useState<ApprovalRequestRecord[]>(() =>
    getApprovalRequestsLocal()
  );
  const [notifOpen, setNotifOpen] = useState(false);
  const [pendingDriveRef, setPendingDriveRef] = useState<string | null>(null);
  const [firstLoginPwd, setFirstLoginPwd] = useState('');
  const [firstLoginConfirm, setFirstLoginConfirm] = useState('');
  const [firstLoginErr, setFirstLoginErr] = useState<string | null>(null);
  const [firstLoginSaving, setFirstLoginSaving] = useState(false);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (!currentUser) return;
    let mounted = true;
    loadAppUsersFromSupabase().then((users) => {
      if (!mounted) return;
      const synced = users.find((u) => u.id === currentUser.id);
      if (!synced || !synced.active) {
        clearActiveSession();
        setCurrentUser(null);
        return;
      }
      setCurrentUser(synced);
      if (!canUserAccessView(synced, activeView)) {
        setActiveView(getDefaultViewForUser(synced));
      }
    });
    loadTaskAssignments().then((rows) => {
      if (mounted) setTaskAssignments(rows);
    });
    loadApprovalRequests().then((rows) => {
      if (mounted) setApprovalRequests(rows);
    });
    return () => {
      mounted = false;
    };
  }, [currentUser?.id, activeView]);

  useEffect(() => {
    if (!currentUser || currentUser.id !== 'acc-admin') return;
    loadQuestions100().catch(() => {});
  }, [currentUser?.id]);

  useEffect(() => {
    if (!currentUser) return;
    const unsubscribe = subscribeToSupabaseRealtime((changedTable) => {
      if (changedTable === 'approval_requests') {
        setApprovalRequests(getApprovalRequestsLocal());
      } else if (changedTable === 'task_assignments') {
        setTaskAssignments(getTaskAssignmentsLocal());
      } else if (changedTable === 'app_users') {
        loadAppUsersFromSupabase().then((users) => {
          const synced = users.find((u) => u.id === currentUser.id);
          if (synced) setCurrentUser(synced);
        });
      }
      setRefreshTick((n) => n + 1);
    });
    return () => unsubscribe();
  }, [currentUser?.id]);

  useEffect(() => {
    if (currentUser && !canUserAccessView(currentUser, activeView)) {
      setActiveView(getDefaultViewForUser(currentUser));
    }
  }, [currentUser, activeView]);

  const handleThemeChange = (nextTheme: ThemeId) => {
    setTheme(nextTheme);
    saveTheme(nextTheme);
  };

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      saveSidebarCollapsed(next);
      return next;
    });
  };

  const handleUnlockSuccess = (user: AppUserAccount) => {
    setCurrentUser(user);
    setActiveView(getDefaultViewForUser(user));
  };

  const handleLockOut = () => {
    clearActiveSession();
    setCurrentUser(null);
    setNotifOpen(false);
  };

  const handleUsersChanged = (users: AppUserAccount[]) => {
    if (!currentUser) return;
    const updatedSelf = users.find((u) => u.id === currentUser.id);
    if (updatedSelf) {
      setCurrentUser(updatedSelf);
    }
  };

  const activeTable = useMemo(
    () => TABLES.find((t) => t.id === activeView) || null,
    [activeView]
  );

  const myAssignments = useMemo(() => {
    if (!currentUser) return [];
    return taskAssignments.filter((a) => a.assigneeUserId === currentUser.id);
  }, [taskAssignments, currentUser]);

  const myUnreadCount = useMemo(
    () => myAssignments.filter((a) => normalizeUnifiedTaskStatus(a.status) === 'لم يبدأ').length,
    [myAssignments]
  );

  const pendingApprovalsCount = useMemo(
    () => approvalRequests.filter((r) => r.status === 'في انتظار الموافقة').length,
    [approvalRequests]
  );

  const handleNotificationStatus = async (
    id: string,
    status: TaskAssignmentRecord['status']
  ) => {
    const next = await updateTaskAssignmentStatus(id, status);
    setTaskAssignments(next);
  };

  const headerInfo = useMemo(() => {
    const preset = VIEW_HEADERS[activeView];
    if (preset) return preset;
    return {
      title: activeTable?.name || '',
      subtitle: activeTable?.description || '',
    };
  }, [activeView, activeTable]);

  const navigate = (view: ViewId) => {
    if (view === 'permissions') {
      if (!canUserAccessView(currentUser, 'settings') && !canUserAccessView(currentUser, 'permissions')) {
        return;
      }
      setSettingsInitialTab('employees');
      setActiveView('settings');
      setMobileNavOpen(false);
      setNotifOpen(false);
      return;
    }
    const normalizedView: ViewId =
      view === 'questions-100'
        ? 'dash-alerts'
        : view === 'eco-verification'
          ? 'dash'
          : view === 'joint-tasks'
            ? 'task-routing'
            : view;
    if (!canUserAccessView(currentUser, normalizedView)) return;
    if (normalizedView === 'settings') {
      setSettingsInitialTab('appearance');
    }
    setActiveView(normalizedView);
    setMobileNavOpen(false);
    setNotifOpen(false);
  };

  const handleSelectAppFromDashboard = (appId: string) => {
    if (!canUserAccessView(currentUser, 'app-workspace')) return;
    setSelectedAppId(appId);
    setActiveView('app-workspace');
  };

  if (!currentUser) {
    return (
      <LoginView
        onSuccess={handleUnlockSuccess}
        theme={theme}
        onChangeTheme={handleThemeChange}
      />
    );
  }

  const handleMandatoryPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFirstLoginErr(null);
    if (firstLoginPwd.trim().length < 4) {
      setFirstLoginErr('يرجى اختيار كلمة مرور لا تقل عن 4 أحرف أو أرقام.');
      return;
    }
    if (firstLoginPwd.trim() === '12345678') {
      setFirstLoginErr('يرجى اختيار كلمة مرور جديدة مختلفة عن 12345678.');
      return;
    }
    if (firstLoginPwd.trim() !== firstLoginConfirm.trim()) {
      setFirstLoginErr('كلمة المرور غير متطابقة مع التأكيد.');
      return;
    }
    setFirstLoginSaving(true);
    const updated = await changeOwnPassword(currentUser.id, firstLoginPwd.trim());
    setFirstLoginSaving(false);
    if (updated) {
      setCurrentUser(updated);
      setFirstLoginPwd('');
      setFirstLoginConfirm('');
    }
  };

  if (currentUser.mustChangePassword) {
    return (
      <div className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)] flex items-center justify-center p-5">
        <div className="w-full max-w-md card-2027 p-6 sm:p-8 space-y-5">
          <NoubBrandLogo
            inverted={theme === 'dark'}
            subtitle={`مرحباً ${currentUser.displayLabel}`}
          />
          <div className="space-y-1">
            <h2 className="text-lg font-bold">تعيين كلمة المرور الخاصة بك (أول دخول)</h2>
            <p className="text-xs text-[var(--app-muted)] leading-relaxed">
              تم تسجيل دخولك بكلمة المرور الابتدائية (<span className="font-mono">12345678</span>). يرجى تعيين كلمة مرور جديدة خاصة بك للمتابعة إلى لوحة عملك.
            </p>
          </div>
          <form onSubmit={handleMandatoryPasswordSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                كلمة المرور الجديدة
              </label>
              <input
                type="password"
                dir="ltr"
                required
                value={firstLoginPwd}
                onChange={(e) => setFirstLoginPwd(e.target.value)}
                placeholder="أدخل كلمة المرور الخاصة بك"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-left"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                تأكيد كلمة المرور الجديدة
              </label>
              <input
                type="password"
                dir="ltr"
                required
                value={firstLoginConfirm}
                onChange={(e) => setFirstLoginConfirm(e.target.value)}
                placeholder="أعد إدخال كلمة المرور"
                className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-left"
              />
            </div>
            {firstLoginErr && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">{firstLoginErr}</p>
            )}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={firstLoginSaving}
                className="flex-1 py-2.5 px-4 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
              >
                {firstLoginSaving ? 'جاري الحفظ...' : 'حفظ كلمة المرور والدخول'}
              </button>
              <button
                type="button"
                onClick={handleLockOut}
                className="py-2.5 px-3 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                خروج
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const canViewAdminDetails = Boolean(currentUser.canViewAdminDetails);
  const canViewCosts = Boolean(currentUser.canViewCosts);
  const canExport = canUserExportView(currentUser, activeView);
  const access = getUserViewAccess(currentUser, activeView);

  const activeHub = useMemo(() => {
    return (
      NAV_HUBS.find((hub) => hub.tabs.some((t) => t.id === activeView)) ||
      NAV_HUBS[0]
    );
  }, [activeView]);

  const activeHubTabs = useMemo(() => {
    return activeHub.tabs.filter((t) => canUserAccessView(currentUser, t.id));
  }, [activeHub, currentUser]);

  const renderNavContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full">
      <div
        className={`pb-4 mb-3 border-b border-[var(--app-border)] flex items-center ${
          collapsed ? 'flex-col gap-2.5 px-1' : 'justify-between gap-2 px-1'
        }`}
      >
        <NoubBrandLogo
          compact={collapsed}
          inverted
          subtitle={currentUser.displayLabel}
        />

        <button
          type="button"
          onClick={toggleSidebarCollapse}
          title={collapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
          aria-label={collapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
          className="hidden lg:inline-flex p-1.5 rounded-lg text-[var(--app-gold)] hover:text-[var(--app-sidebar-text)] hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          {collapsed ? <PanelRightOpen className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
        </button>
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto sidebar-scroll px-1">
        {NAV_HUBS.map((hub) => {
          const permittedTabs = hub.tabs.filter((t) => canUserAccessView(currentUser, t.id));
          if (permittedTabs.length === 0) return null;

          const isHubActive = permittedTabs.some((t) => t.id === activeView);
          const targetView = isHubActive ? activeView : permittedTabs[0].id;
          const showPendingBadge =
            hub.id === 'hub-tasks' &&
            canUserAccessView(currentUser, 'approvals') &&
            pendingApprovalsCount > 0;

          return (
            <button
              key={hub.id}
              type="button"
              onClick={() => navigate(targetView)}
              title={collapsed ? hub.label : undefined}
              aria-label={hub.label}
              className={`w-full flex items-center ${
                collapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-2 px-3 py-2.5'
              } text-xs sm:text-[13px] rounded-xl border transition-colors whitespace-nowrap cursor-pointer ${
                isHubActive
                  ? 'bg-[var(--app-sidebar-active)] border-[var(--app-gold)] text-[var(--app-sidebar-text)] font-bold shadow-xs'
                  : 'border-transparent text-[var(--app-sidebar-text)]/90 hover:bg-white/10 hover:text-[var(--app-sidebar-text)]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="text-[var(--app-gold)] shrink-0">{hub.icon}</span>
                {!collapsed && <span className="truncate">{hub.label}</span>}
              </span>
              {!collapsed && (
                <span className="flex items-center gap-1.5 shrink-0">
                  {showPendingBadge && (
                    <span className="px-1.5 py-0.5 rounded bg-[var(--app-danger)] text-[var(--app-sidebar-text)] font-mono text-[10px] font-bold tabular-nums">
                      {pendingApprovalsCount}
                    </span>
                  )}
                  {permittedTabs.length > 1 && (
                    <span className="text-[10px] font-mono tabular-nums text-[var(--app-gold)]/90">
                      {permittedTabs.length}
                    </span>
                  )}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="pt-3 mt-3 border-t border-[var(--app-border)] space-y-2 px-1">
        {!collapsed && (
          <div className="px-2.5 py-2 rounded-lg bg-[var(--app-sidebar-surface)] border border-[var(--app-border)] text-[11px] space-y-0.5">
            <p className="text-[var(--app-sidebar-text)] font-semibold truncate">{currentUser.displayLabel}</p>
            {currentUser.department && (
              <p className="text-[10px] text-[var(--app-gold)] truncate">{currentUser.department}</p>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={handleLockOut}
          title={collapsed ? 'تسجيل الخروج' : undefined}
          className={`w-full flex items-center justify-center gap-2 ${
            collapsed ? 'px-2 py-2.5' : 'px-3 py-2'
          } text-xs font-medium text-[var(--app-sidebar-text)] hover:bg-white/10 rounded-xl transition-colors whitespace-nowrap cursor-pointer`}
        >
          <LogOut className="w-4 h-4 shrink-0 text-[var(--app-gold)]" />
          {!collapsed && <span>تسجيل الخروج</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-[var(--app-sidebar)] text-[var(--app-sidebar-text)] border-b border-[var(--app-border)] px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <NoubBrandLogo compact inverted />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="إشعارات المهام"
            className="relative p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <Bell className="w-4 h-4 text-[var(--app-gold)]" />
            {myUnreadCount > 0 && (
              <span className="absolute -top-1 -left-1 px-1.5 py-0.2 rounded-full bg-[var(--app-danger)] text-[10px] font-mono font-bold text-white">
                {myUnreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('settings')}
            aria-label="الإعدادات"
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[var(--app-gold)]" />
          </button>
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label="القائمة"
            className="p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="w-72 bg-[var(--app-sidebar)] text-[var(--app-sidebar-text)] border-l border-[var(--app-border)] p-4 h-full overflow-y-auto sidebar-scroll">
            {renderNavContent(false)}
          </div>
          <button
            type="button"
            aria-label="إغلاق القائمة"
            className="flex-1 bg-slate-950/45 cursor-pointer"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block bg-[var(--app-sidebar)] text-[var(--app-sidebar-text)] border-l border-[var(--app-border)] sticky top-0 h-screen shrink-0 transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'w-[76px] p-2.5' : 'w-68 p-4'
        }`}
      >
        {renderNavContent(sidebarCollapsed)}
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1540px]">
        <header className="pb-5 mb-6 border-b border-[var(--app-border)] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              title={sidebarCollapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
              aria-label={sidebarCollapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
              className="hidden lg:inline-flex mt-1 p-2 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] text-[var(--app-muted)] hover:text-[var(--app-heading)] hover:bg-[var(--app-surface-2)] transition-colors cursor-pointer shrink-0"
            >
              {sidebarCollapsed ? (
                <PanelRightOpen className="w-4 h-4" />
              ) : (
                <PanelRightClose className="w-4 h-4" />
              )}
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--app-accent)] mb-0.5">
                <span>{activeHub.label}</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--app-heading,var(--app-text))]">{headerInfo.title}</h1>
              <p className="text-xs sm:text-sm text-[var(--app-muted)] mt-1">{headerInfo.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {/* Live Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold bg-[var(--app-surface)] border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)] rounded-xl whitespace-nowrap cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[var(--app-accent)]" />
                <span>الإشعارات</span>
                {myUnreadCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-red-600 text-[10px] font-mono font-bold text-white tabular-nums">
                    {myUnreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <button
                    type="button"
                    aria-label="إغلاق قائمة الإشعارات"
                    className="fixed inset-0 z-30 cursor-default"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="absolute left-0 mt-2 w-80 sm:w-96 card-2027 shadow-2xl z-40 overflow-hidden">
                    <div className="px-4 py-3 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[var(--app-text)]">
                        مهامي المشتركة وإشعاراتي ({myAssignments.length})
                      </span>
                      {canUserAccessView(currentUser, 'task-routing') && (
                        <button
                          type="button"
                          onClick={() => navigate('task-routing')}
                          className="text-[11px] font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
                        >
                          فتح جميع المهام
                        </button>
                      )}
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[var(--app-border)]">
                      {myAssignments.length === 0 ? (
                        <div className="p-5 text-center text-xs text-[var(--app-muted)]">
                          لا توجد مهام مشتركة مسندة لحسابك حالياً.
                        </div>
                      ) : (
                        [...myAssignments]
                          .sort((a, b) => {
                            const rank = (s: TaskAssignmentRecord['status']) => {
                              const n = normalizeUnifiedTaskStatus(s);
                              if (n === 'لم يبدأ') return 0;
                              if (n === 'جاري') return 1;
                              if (n === 'متوقف') return 2;
                              if (n === 'مكتمل') return 3;
                              return 4;
                            };
                            return rank(a.status) - rank(b.status);
                          })
                          .slice(0, 40)
                          .map((item) => {
                            const normStatus = normalizeUnifiedTaskStatus(item.status);
                            return (
                              <div key={item.id} className="p-3.5 space-y-2 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[10px] font-bold text-[var(--app-accent)]">
                                    {item.sourceRegistryId ? `#${item.sourceRegistryId} · ` : ''}
                                    {item.priority} · {item.category}
                                  </span>
                                  <span className="text-[10px] font-semibold text-[var(--app-muted)]">
                                    {normStatus}
                                  </span>
                                </div>
                                <p className="font-bold text-[var(--app-text)] leading-snug">{item.taskTitle}</p>
                                {item.notificationNote && (
                                  <p className="text-[11px] text-[var(--app-muted)]">{item.notificationNote}</p>
                                )}
                                <div className="flex items-center gap-1.5 pt-1">
                                  {normStatus !== 'جاري' && normStatus !== 'مكتمل' && (
                                    <button
                                      type="button"
                                      onClick={() => handleNotificationStatus(item.id, 'جاري')}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--app-border)] bg-[var(--app-surface-2)] text-[11px] font-semibold cursor-pointer"
                                    >
                                      <Clock className="w-3 h-3 text-amber-600" />
                                      <span>بدء التنفيذ</span>
                                    </button>
                                  )}
                                  {normStatus !== 'مكتمل' && (
                                    <button
                                      type="button"
                                      onClick={() => handleNotificationStatus(item.id, 'مكتمل')}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--app-accent)] text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      <span>إكمال</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate('settings')}
              className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl border whitespace-nowrap cursor-pointer ${
                activeView === 'settings'
                  ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                  : 'bg-[var(--app-surface)] border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)]'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>الإعدادات</span>
            </button>
          </div>
        </header>

        {activeHubTabs.length > 1 && (
          <nav
            aria-label={`أقسام ${activeHub.label}`}
            className="mb-5 ui-tab-bar"
          >
            {activeHubTabs.map((tab) => {
              const isTabActive = activeView === tab.id;
              const showBadge = tab.id === 'approvals' && pendingApprovalsCount > 0;
              const tabLabel =
                tab.id === 'dash-alerts' && currentUser.id !== 'acc-admin'
                  ? 'التنبيهات والمواعيد'
                  : tab.label;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => navigate(tab.id)}
                  className={`ui-tab-btn ${isTabActive ? 'ui-tab-btn-active' : ''}`}
                >
                  {VIEW_ICONS[tab.id]}
                  <span>{tabLabel}</span>
                  {showBadge && (
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold tabular-nums ${
                        isTabActive
                          ? 'bg-white/20 text-white'
                          : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {pendingApprovalsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        <div key={currentUser.id}>
          {activeView === 'dash' && canUserAccessView(currentUser, 'dash') && (
            <ExecutiveDashboard
              sectionMode="overview"
              currentUser={currentUser}
              onSelectApp={handleSelectAppFromDashboard}
              canAccessView={(v) => canUserAccessView(currentUser, v)}
              canViewAdminDetails={canViewAdminDetails}
              canViewCosts={canViewCosts}
              canEdit={access.edit}
              canExport={canExport}
              refreshTick={refreshTick}
              onOpenSettings={() => navigate('settings')}
              onNavigateView={navigate}
            />
          )}

          {activeView === 'approvals' && canUserAccessView(currentUser, 'approvals') && (
            <ApprovalsWorkspaceView
              currentUser={currentUser}
              canAdd={access.add}
              canEdit={access.edit}
              canExport={canExport}
              onApprovalsChanged={setApprovalRequests}
            />
          )}

          {activeView === 'org-hub' && canUserAccessView(currentUser, 'org-hub') && (
            <OrgGovernanceView
              currentUser={currentUser}
              onUsersChanged={handleUsersChanged}
              onNavigateView={navigate}
            />
          )}

          {activeView === 'dash-alerts' && canUserAccessView(currentUser, 'dash-alerts') && (
            <ExecutiveDashboard
              sectionMode="alerts"
              currentUser={currentUser}
              onSelectApp={handleSelectAppFromDashboard}
              canAccessView={(v) => canUserAccessView(currentUser, v)}
              canViewAdminDetails={canViewAdminDetails}
              canViewCosts={canViewCosts}
              canEdit={access.edit}
              canExport={canExport}
              refreshTick={refreshTick}
              onOpenSettings={() => navigate('settings')}
              onNavigateView={navigate}
            />
          )}

          {activeView === 'dash-charts' && canUserAccessView(currentUser, 'dash-charts') && (
            <ExecutiveDashboard
              sectionMode="charts"
              currentUser={currentUser}
              onSelectApp={handleSelectAppFromDashboard}
              canAccessView={(v) => canUserAccessView(currentUser, v)}
              canViewAdminDetails={canViewAdminDetails}
              canViewCosts={canViewCosts}
              canEdit={access.edit}
              canExport={canExport}
              refreshTick={refreshTick}
              onOpenSettings={() => navigate('settings')}
              onNavigateView={navigate}
            />
          )}

          {activeView === 'task-routing' && canUserAccessView(currentUser, 'task-routing') && (
            <TaskRoutingView
              currentUser={currentUser}
              canAdd={access.add}
              canEdit={access.edit}
              onAssignmentsChanged={setTaskAssignments}
              pendingDriveRef={pendingDriveRef}
              onConsumePendingDriveRef={() => setPendingDriveRef(null)}
            />
          )}

          {activeView === 'documents' && canUserAccessView(currentUser, 'documents') && (
            <DocumentsWorkspaceView
              currentUser={currentUser}
              canAdd={access.add}
              canEdit={access.edit}
              canExport={canExport}
              onNavigateToTaskWithRef={(refText) => {
                setPendingDriveRef(refText);
                navigate('task-routing');
              }}
            />
          )}

          {activeView === 'legal-workspace' && canUserAccessView(currentUser, 'legal-workspace') && (
            <LegalWorkspaceView
              currentUser={currentUser}
              canAdd={access.add}
              canEdit={access.edit}
              canExport={canExport}
            />
          )}

          {activeView === 'ops-workspace' && canUserAccessView(currentUser, 'ops-workspace') && (
            <OperationsWorkspaceView
              mode="operations"
              currentUser={currentUser}
              canAdd={access.add}
              canEdit={access.edit}
            />
          )}

          {activeView === 'cs-workspace' && canUserAccessView(currentUser, 'cs-workspace') && (
            <OperationsWorkspaceView
              mode="customer_service"
              currentUser={currentUser}
              canAdd={access.add}
              canEdit={access.edit}
            />
          )}

          {activeView === 'floorplan' && canUserAccessView(currentUser, 'floorplan') && (
            <MaadiFloorPlanView
              canEdit={access.edit}
              onOpenRackView={() => navigate('rack')}
            />
          )}

          {activeView === 'rack' && canUserAccessView(currentUser, 'rack') && (
            <InteractiveRackView
              canEdit={access.edit}
              onOpenFloorPlan={() => navigate('floorplan')}
            />
          )}

          {activeView === 'handover' && canUserAccessView(currentUser, 'handover') && (
            <HandoverView />
          )}

          {activeView === 'broadnet-sms' && canUserAccessView(currentUser, 'broadnet-sms') && (
            <BroadNetSmsView
              currentUser={currentUser}
              canEdit={access.edit}
            />
          )}

          {activeView === 'partners' && canUserAccessView(currentUser, 'partners') && (
            <PartnersManagementView
              currentUser={currentUser}
              canEdit={access.edit}
            />
          )}

          {activeView === 'tourism' && canUserAccessView(currentUser, 'tourism') && (
            <TourismManagementView
              currentUser={currentUser}
              canEdit={access.edit}
            />
          )}

          {activeView === 'eco-overview' && canUserAccessView(currentUser, 'eco-overview') && (
            <MeshawirEcosystemView
              sectionMode="overview"
              canViewAdminDetails={canViewAdminDetails}
              canViewCosts={canViewCosts}
              canEdit={access.edit}
              isSuperAdmin={currentUser.id === 'acc-admin'}
            />
          )}

          {activeView === 'eco-4b' && canUserAccessView(currentUser, 'eco-4b') && (
            <MeshawirEcosystemView
              sectionMode="4b"
              canViewAdminDetails={canViewAdminDetails}
              canViewCosts={canViewCosts}
              canEdit={access.edit}
              isSuperAdmin={currentUser.id === 'acc-admin'}
            />
          )}

          {activeView === 'eco-wikala-daro' && canUserAccessView(currentUser, 'eco-wikala-daro') && (
            <MeshawirEcosystemView
              sectionMode="wikala-daro"
              canViewAdminDetails={canViewAdminDetails}
              canViewCosts={canViewCosts}
              canEdit={access.edit}
              isSuperAdmin={currentUser.id === 'acc-admin'}
            />
          )}

          {activeView === 'eco-infra' && canUserAccessView(currentUser, 'eco-infra') && (
            <MeshawirEcosystemView
              sectionMode="infra"
              canViewAdminDetails={canViewAdminDetails}
              canViewCosts={canViewCosts}
              canEdit={access.edit}
              isSuperAdmin={currentUser.id === 'acc-admin'}
            />
          )}

          {activeView === 'eco-finance' && canUserAccessView(currentUser, 'eco-finance') && (
            <MeshawirEcosystemView
              sectionMode="finance"
              canViewAdminDetails={canViewAdminDetails}
              canViewCosts={canViewCosts}
              canEdit={access.edit}
              isSuperAdmin={currentUser.id === 'acc-admin'}
            />
          )}

          {activeView === 'app-workspace' && canUserAccessView(currentUser, 'app-workspace') && (
            <AppWorkspaceView
              initialAppId={selectedAppId}
              canAdd={access.add}
              canEdit={access.edit}
              canViewAdminDetails={canViewAdminDetails}
              refreshTick={refreshTick}
            />
          )}

          {activeView === 'marketing' && canUserAccessView(currentUser, 'marketing') && (
            <MarketingWorkspaceView
              sectionMode="team-topics"
              canEdit={access.edit}
              canViewCosts={canViewCosts}
              currentUser={currentUser}
              onNavigateView={navigate}
            />
          )}

          {activeView === 'marketing-budget' && canUserAccessView(currentUser, 'marketing-budget') && (
            <MarketingWorkspaceView
              sectionMode="budget"
              canEdit={access.edit}
              canViewCosts={canViewCosts}
              currentUser={currentUser}
              onNavigateView={navigate}
            />
          )}

          {activeView === 'master-registry' && canUserAccessView(currentUser, 'master-registry') && (
            <MasterRegistryView
              canExport={canExport}
              canEdit={access.edit}
              actorName={currentUser.displayLabel}
            />
          )}

          {activeView === 'settings' && canUserAccessView(currentUser, 'settings') && (
            <SettingsView
              currentTheme={theme}
              onSelectTheme={handleThemeChange}
              canExport={canExport}
              canEdit={access.edit}
              currentUser={currentUser}
              initialTab={settingsInitialTab}
              onUserUpdated={(updated) => setCurrentUser(updated)}
              onUsersChanged={handleUsersChanged}
              onCacheSynced={() => setRefreshTick((n) => n + 1)}
              onAlertDaysChanged={() => setRefreshTick((n) => n + 1)}
            />
          )}

          {activeTable && canUserAccessView(currentUser, activeTable.id) && (
            <DataGridView
              table={activeTable}
              canAdd={access.add}
              canEdit={access.edit}
              canExport={canExport}
              canViewCosts={canViewCosts}
              canViewAdminDetails={canViewAdminDetails}
              refreshTick={refreshTick}
            />
          )}
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <MainApp />
    </AppErrorBoundary>
  );
}
