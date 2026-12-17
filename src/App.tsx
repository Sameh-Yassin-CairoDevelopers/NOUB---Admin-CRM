/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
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
  PanelRightClose,
  PanelRightOpen,
  Megaphone,
  UserCog,
  Map as MapIcon,
  Bell,
  BarChart3,
  Send,
  Settings,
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
  ChevronDown,
  Sparkles,
  ClipboardCheck,
  Handshake,
  BookOpen,
  Database,
  BellRing,
  History,
  Workflow,
  HelpCircle,
  ArrowUp,
  Presentation,
} from 'lucide-react';
import { TABLES } from './data/tables';
import {
  canUserAccessView,
  canUserExportView,
  changeOwnPassword,
  clearActiveSession,
  getDefaultViewForUser,
  getUserViewAccess,
  isSuperAdminAccount,
  loadAppUsersFromSupabase,
  restoreServerSession,
} from './lib/authPermissions';
import {
  fetchApprovedCompanyRecords,
  fetchCompanySettings,
  getApprovalRequestsLocal,
  getTaskAssignmentsLocal,
  loadApprovalRequests,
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
  CompanySettings,
  TaskAssignmentRecord,
  ViewId,
} from './types/crm';
import { LoginView } from './components/LoginView';
import { NoubBrandLogo } from './components/NoubBrandLogo';
import { ExecutiveDashboard } from './components/ExecutiveDashboard';

const DataGridView = lazy(() =>
  import('./components/DataGridView').then((m) => ({ default: m.DataGridView }))
);
const HandoverView = lazy(() =>
  import('./components/HandoverView').then((m) => ({ default: m.HandoverView }))
);
const InteractiveRackView = lazy(() =>
  import('./components/InteractiveRackView').then((m) => ({ default: m.InteractiveRackView }))
);
const OfficeFloorPlanView = lazy(() =>
  import('./components/OfficeFloorPlanView').then((m) => ({ default: m.OfficeFloorPlanView }))
);
const EcosystemWorkspaceView = lazy(() =>
  import('./components/EcosystemWorkspaceView').then((m) => ({ default: m.EcosystemWorkspaceView }))
);
const MarketingWorkspaceView = lazy(() =>
  import('./components/MarketingWorkspaceView').then((m) => ({ default: m.MarketingWorkspaceView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const TaskRoutingView = lazy(() =>
  import('./components/TaskRoutingView').then((m) => ({ default: m.TaskRoutingView }))
);
const ApprovalsWorkspaceView = lazy(() =>
  import('./components/ApprovalsWorkspaceView').then((m) => ({ default: m.ApprovalsWorkspaceView }))
);
const OrgGovernanceView = lazy(() =>
  import('./components/OrgGovernanceView').then((m) => ({ default: m.OrgGovernanceView }))
);
const DocumentsWorkspaceView = lazy(() =>
  import('./components/DocumentsWorkspaceView').then((m) => ({ default: m.DocumentsWorkspaceView }))
);
const LegalWorkspaceView = lazy(() =>
  import('./components/LegalWorkspaceView').then((m) => ({ default: m.LegalWorkspaceView }))
);
const OperationsWorkspaceView = lazy(() =>
  import('./components/OperationsWorkspaceView').then((m) => ({ default: m.OperationsWorkspaceView }))
);
const BroadNetSmsView = lazy(() =>
  import('./components/BroadNetSmsView').then((m) => ({ default: m.BroadNetSmsView }))
);
const PartnersManagementView = lazy(() =>
  import('./components/PartnersManagementView').then((m) => ({ default: m.PartnersManagementView }))
);
const PartnerPortalView = lazy(() =>
  import('./components/PartnerPortalView').then((m) => ({ default: m.PartnerPortalView }))
);
const PermissionsView = lazy(() =>
  import('./components/PermissionsView').then((m) => ({ default: m.PermissionsView }))
);
const ArchiveOriginalDataView = lazy(() =>
  import('./components/ArchiveOriginalDataView').then((m) => ({
    default: m.ArchiveOriginalDataView,
  }))
);
const SuperAdminQuestionBankView = lazy(() =>
  import('./components/SuperAdminQuestionBankView').then((m) => ({
    default: m.SuperAdminQuestionBankView,
  }))
);
const CompanySetupView = lazy(() =>
  import('./components/CompanySetupView').then((m) => ({ default: m.CompanySetupView }))
);
const FutureProjectsView = lazy(() =>
  import('./components/FutureProjectsView').then((m) => ({ default: m.FutureProjectsView }))
);
const B2BPackagesWorkspace = lazy(() =>
  import('./components/B2BPackagesWorkspace').then((m) => ({ default: m.B2BPackagesWorkspace }))
);
const TechSubscriptionsWorkspace = lazy(() =>
  import('./components/TechSubscriptionsWorkspace').then((m) => ({
    default: m.TechSubscriptionsWorkspace,
  }))
);
const ExecutivePresentationView = lazy(() =>
  import('./components/ExecutivePresentationView').then((m) => ({
    default: m.ExecutivePresentationView,
  }))
);

const ViewLoadingFallback: React.FC = () => (
  <div className="min-h-[38vh] flex items-center justify-center p-6">
    <div className="card-2027 px-5 py-4 flex items-center gap-3 text-xs font-semibold text-[var(--app-muted)]">
      <span className="w-4 h-4 rounded-full border-2 border-[var(--app-accent)] border-t-transparent animate-spin" />
      <span>جاري الفتح...</span>
    </div>
  </div>
);

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode; onResetHome?: () => void },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode; onResetHome?: () => void }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'خطأ غير متوقع في واجهة النظام' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] bg-[var(--app-bg)] text-[var(--app-text)] flex items-center justify-center p-6">
          <div className="max-w-md w-full card-2027 border-red-500/40 p-6 space-y-3 text-center">
            <h2 className="text-base font-bold text-red-600 dark:text-red-400">تعذر عرض الصفحة مؤقتاً</h2>
            <p className="text-xs text-[var(--app-muted)] font-mono">{this.state.message}</p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  this.setState({ hasError: false, message: '' }, () => {
                    this.props.onResetHome?.();
                  })
                }
                className="px-4 py-2 border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold rounded-lg cursor-pointer"
              >
                العودة للوحة الرئيسية
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-4 py-2 bg-[var(--app-accent)] text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                إعادة تحميل الصفحة
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const VIEW_ICONS: Partial<Record<ViewId, React.ReactNode>> = {
  'archive-c': <Archive className="w-4 h-4 shrink-0" />,
  'archive-questions': <HelpCircle className="w-4 h-4 shrink-0" />,
  'company-setup': <Building2 className="w-4 h-4 shrink-0" />,
  dash: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  approvals: <BadgeCheck className="w-4 h-4 shrink-0" />,
  'org-hub': <Building2 className="w-4 h-4 shrink-0" />,
  'org-sop': <Workflow className="w-4 h-4 shrink-0" />,
  'org-external': <Handshake className="w-4 h-4 shrink-0" />,
  'dash-alerts': <Bell className="w-4 h-4 shrink-0" />,
  'dash-charts': <BarChart3 className="w-4 h-4 shrink-0" />,
  'owner-briefing': <Presentation className="w-4 h-4 shrink-0" />,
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
  'eco-4b': <AppWindow className="w-4 h-4 shrink-0" />,
  'eco-4b-b2b': <Building2 className="w-4 h-4 shrink-0" />,
  'future-projects': <Sparkles className="w-4 h-4 shrink-0" />,
  'eco-infra': <Server className="w-4 h-4 shrink-0" />,
  'eco-finance': <Receipt className="w-4 h-4 shrink-0" />,
  'eco-ledger': <BookOpen className="w-4 h-4 shrink-0" />,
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
  permissions: <UserCog className="w-4 h-4 shrink-0" />,
  settings: <Settings className="w-4 h-4 shrink-0" />,
  'settings-alerts': <BellRing className="w-4 h-4 shrink-0" />,
  'settings-sync': <Database className="w-4 h-4 shrink-0" />,
  'settings-audit': <History className="w-4 h-4 shrink-0" />,
  partners: <Handshake className="w-4 h-4 shrink-0" />,
  'partner-inspections': <ClipboardCheck className="w-4 h-4 shrink-0" />,
  'partner-accounts': <KeyRound className="w-4 h-4 shrink-0" />,
};

interface NavHubDef {
  id: string;
  label: string;
  icon: React.ReactNode;
  superAdminOnly?: boolean;
  tabs: Array<{ id: ViewId; label: string }>;
}

const NAV_HUBS: NavHubDef[] = [
  {
    id: 'hub-dashboard',
    label: 'لوحة القيادة والمهام',
    icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'dash', label: 'نظرة عامة KPIs والتحليلات' },
      { id: 'dash-alerts', label: 'التنبيهات والاستحقاقات' },
      { id: 'task-routing', label: 'مهامي وتوزيع المهام' },
      { id: 'approvals', label: 'الطلبات والاعتماد المالي' },
      { id: 'owner-briefing', label: 'العرض التنفيذي (PDF)' },
    ],
  },
  {
    id: 'hub-org',
    label: 'الإدارات والتشغيل',
    icon: <Building2 className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'org-hub', label: 'الهيكل التنظيمي والأقسام' },
      { id: 'org-sop', label: 'دورة التشغيل الموحدة' },
      { id: 'org-external', label: 'الجهات الخارجية المتعاقدة' },
      { id: 'documents', label: 'مركز الوثائق والأرشفة' },
      { id: 'ops-workspace', label: 'العمليات والتشغيل' },
      { id: 'cs-workspace', label: 'خدمة العملاء SLA' },
      { id: 'legal-workspace', label: 'الشؤون القانونية' },
      { id: 'marketing', label: 'التسويق والحملات' },
      { id: 'marketing-budget', label: 'ميزانية التسويق' },
      { id: 'eco-finance', label: 'المالية: الفواتير والموردون' },
      { id: 'eco-ledger', label: 'المالية: الدفتر العام والتسويات' },
      { id: 'payments', label: 'المالية: سجل السداد والعقود' },
      { id: 'eco-infra', label: 'التكنولوجيا: السحابة والشبكات' },
      { id: 'domains', label: 'التكنولوجيا: الدومينات والاشتراكات' },
    ],
  },
  {
    id: 'hub-apps',
    label: 'منظومة 4B',
    icon: <AppWindow className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'eco-4b', label: 'إدارة تطبيق 4B والاستلام' },
      { id: 'partners', label: 'الشركاء الميدانيون والعقود' },
      { id: 'partner-inspections', label: 'كشوفات وفحص المركبات' },
      { id: 'partner-accounts', label: 'حسابات بوابة الشركاء' },
      { id: 'eco-4b-b2b', label: 'باقات الشركات B2B' },
    ],
  },
  {
    id: 'hub-infra',
    label: 'المقر والتجهيزات',
    icon: <Server className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'floorplan', label: 'مخطط المقر التفاعلي (2D)' },
      { id: 'rack', label: 'الراك التفاعلي والشبكة' },
      { id: 'hardware_assets', label: 'حصر الأجهزة والعُهد' },
    ],
  },
  {
    id: 'hub-system',
    label: 'الإعدادات وإدارة النظام (سامح)',
    icon: <Settings className="w-4 h-4 shrink-0" />,
    superAdminOnly: true,
    tabs: [
      { id: 'company-setup', label: 'هوية الشركة والسجلات' },
      { id: 'permissions', label: 'الصلاحيات والمستخدمون' },
      { id: 'handover', label: 'ملف تسليم البنية التحتية' },
      { id: 'broadnet-sms', label: 'بوابة الرسائل (SMS)' },
      { id: 'archive-c', label: 'الأرشيف المركزي (C)' },
      { id: 'archive-questions', label: 'بنك القرارات المرجعي' },
      { id: 'settings', label: 'المظهر وكلمة المرور' },
      { id: 'settings-alerts', label: 'تنبيهات المهام والبريد' },
      { id: 'settings-sync', label: 'المزامنة والنسخ الاحتياطي' },
      { id: 'settings-audit', label: 'سجل المراجعة والتدقيق' },
    ],
  },
];

const VIEW_HEADERS: Partial<Record<ViewId, { title: string; subtitle: string }>> = {
  'archive-c': {
    title: 'الأرشيف المركزي للبيانات (C)',
    subtitle: 'السجل المرجعي التاريخي الخاص بالمشرف العام',
  },
  'archive-questions': {
    title: 'بنك القرارات المرجعي',
    subtitle: 'سجل القرارات المعتمدة الخاص بالمشرف العام',
  },
  'company-setup': {
    title: 'هوية الشركة والسجلات المعتمدة',
    subtitle: 'إدارة بيانات شركة مشاوير والأقسام والسجلات المعتمدة والنسخ الاحتياطي',
  },
  dash: {
    title: 'لوحة القيادة ومؤشرات الأداء (KPIs)',
    subtitle: 'ملخص الحالة التشغيلية والمالية وجاهزية تطبيق 4B وتوزيع الالتزامات',
  },
  approvals: {
    title: 'دورة الطلبات والاعتماد المالي',
    subtitle: 'رفع واعتماد طلبات الميزانية والتشغيل والمشتريات بين الإدارات',
  },
  'org-hub': {
    title: 'الهيكل التنظيمي والأقسام',
    subtitle: 'توزيع الإدارات والفرق والمسؤوليات وفق تعريف الشركة المعتمد',
  },
  'org-sop': {
    title: 'دورة التشغيل والتنسيق المشترك',
    subtitle: 'تسلسل العمليات القياسية بين الإدارات والتشغيل والشركاء وخدمة العملاء',
  },
  'org-external': {
    title: 'الجهات الخارجية المتعاقدة',
    subtitle: 'مكاتب الاستشارات والمحاماة والخدمات المتعاقدة مع الشركة',
  },
  'dash-alerts': {
    title: 'التنبيهات والمواعيد',
    subtitle: 'المهام القريبة والمتأخرة وتجديدات الاشتراكات والدومينات',
  },
  'dash-charts': {
    title: 'الرسوم البيانية والتحليلات',
    subtitle: 'توزيع الالتزامات ومؤشرات الإنجاز وتقدم الأعمال',
  },
  'owner-briefing': {
    title: 'العرض التنفيذي لصاحب الشركة (PDF)',
    subtitle: 'عرض شرائح مستقل ومختصر لجاهزية تطبيق 4B والمقر وفريق العمل والشركاء',
  },
  'task-routing': {
    title: 'مهامي وتوزيع المهام',
    subtitle: 'المهام المسندة والمشتركة وإشعارات التنفيذ الفورية',
  },
  documents: {
    title: 'مركز الوثائق والأرشفة (DMS)',
    subtitle: 'تنظيم مجلدات العمل والوثائق الرسمية والعقود والفواتير',
  },
  'legal-workspace': {
    title: 'الشؤون القانونية والتراخيص',
    subtitle: 'العقود والتراخيص والمذكرات والخطابات الرسمية للشركة',
  },
  'ops-workspace': {
    title: 'إدارة العمليات والتشغيل',
    subtitle: 'متابعة التشغيل الميداني والأداء اليومي للعمليات',
  },
  'cs-workspace': {
    title: 'خدمة العملاء والشكاوى (SLA)',
    subtitle: 'تذاكر العملاء والتصعيدات ومستوى جودة الاستجابة',
  },
  floorplan: {
    title: 'مخطط المقر التفاعلي (2D)',
    subtitle: 'توزيع الغرف والكاميرات ونقاط الشبكة والبنية الداخلية للمقر',
  },
  rack: {
    title: 'الراك التفاعلي وغرفة الخوادم',
    subtitle: 'تجهيزات الشبكة والخوادم والاتصالات تحت إشراف الإدارة التقنية',
  },
  'broadnet-sms': {
    title: 'بوابة إرسال الرسائل القصيرة (SMS)',
    subtitle: 'إرسال رسائل التحقق والتنبيهات عبر إعدادات البوابة المعتمدة في الخادم',
  },
  partners: {
    title: 'دليل الشركاء والعقود والفروع',
    subtitle: 'سجل الشركاء الميدانيين، مسؤولي التعاقد والتواصل، والفروع المفعلة',
  },
  'partner-inspections': {
    title: 'كشوفات وفحص المركبات الواردة',
    subtitle: 'مراجعة تقارير الفحص الميداني واعتماد الجاهزية',
  },
  'partner-accounts': {
    title: 'حسابات الشركاء الميدانيين (بوابة معزولة)',
    subtitle: 'إدارة صلاحية الشاشة الواحدة المعزولة للشركاء وتحديث كلمات المرور',
  },
  handover: {
    title: 'حزمة تسليم البنية التحتية',
    subtitle: 'توثيق تسليم الأجهزة والشبكات والخدمات التقنية للشركة',
  },
  'eco-4b': {
    title: 'إدارة تطبيق 4B ومسار الاستلام',
    subtitle: 'مكونات المنظومة، مسار استلام البنود، المتطلبات الفنية، والقرارات المعتمدة',
  },
  'eco-4b-b2b': {
    title: 'باقات الشركات والعقود (B2B)',
    subtitle: 'باقات الكوبونات مسبقة الدفع وعقود الشركات والمؤسسات',
  },
  'future-projects': {
    title: 'المشاريع المؤجلة (مرجع)',
    subtitle: 'سجل مرجعي معزول خارج التشغيل النشط لتطبيق 4B',
  },
  'eco-infra': {
    title: 'السحابة والشبكات والعتاد والمزودون',
    subtitle: 'الشبكات واتفاقيات مستوى الخدمة والنسخ الاحتياطي',
  },
  'eco-finance': {
    title: 'الفواتير الضريبية والموردون',
    subtitle: 'سجل الفواتير والموردين وعقود الاتصالات والخدمات المؤسسية',
  },
  'eco-ledger': {
    title: 'الدفتر العام والتسويات المالية',
    subtitle: 'قيود الإيرادات والمصروفات وتسويات المزودين والالتزامات',
  },
  'app-workspace': {
    title: 'مسار استلام تطبيق 4B',
    subtitle: 'متابعة مراحل الاستلام ونسب الإنجاز واعتماد التسليم النهائي',
  },
  marketing: {
    title: 'إدارة التسويق والحملات',
    subtitle: 'خطط الإطلاق والمبادرات التسويقية لتطبيق 4B',
  },
  'marketing-budget': {
    title: 'ميزانية وتكاليف الدعاية',
    subtitle: 'توزيع الميزانيات التسويقية ومتابعة المصروفات المعتمدة',
  },
  permissions: {
    title: 'إدارة الصلاحيات وحسابات المستخدمين',
    subtitle: 'تحديد الأدوار الوظيفية وصلاحيات الشاشات لكل حساب',
  },
  settings: {
    title: 'إعدادات المظهر وكلمة المرور',
    subtitle: 'سمة العرض وتخصيص الواجهة وأمان الحساب الشخصي',
  },
  'settings-alerts': {
    title: 'تنبيهات المهام والبريد الإلكتروني',
    subtitle: 'إعداد نافذة التنبيهات والتقارير الدورية التلقائية',
  },
  'settings-sync': {
    title: 'المزامنة والنسخ الاحتياطي',
    subtitle: 'مزامنة البيانات وحفظ النسخ الاحتياطية (JSON / Excel)',
  },
  'settings-audit': {
    title: 'سجل المراجعة والتدقيق (Audit Log)',
    subtitle: 'سجل الحركات الإدارية والتعديلات عبر أقسام المنظومة',
  },
};

function MainApp() {
  const [authChecking, setAuthChecking] = useState(true);
  const [needsInitialSetup, setNeedsInitialSetup] = useState(false);
  const [companySettings, setCompanySettings] = useState<CompanySettings | null>(null);
  const [currentUser, setCurrentUser] = useState<AppUserAccount | null>(null);
  const [activeView, setActiveView] = useState<ViewId>('dash');
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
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
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 320);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  // Restore server session on boot
  useEffect(() => {
    let mounted = true;
    restoreServerSession().then((res) => {
      if (!mounted) return;
      setNeedsInitialSetup(res.needsInitialSetup);
      if (res.companySettings) {
        setCompanySettings(res.companySettings as CompanySettings);
      }
      if (res.user) {
        setCurrentUser(res.user);
        setActiveView(getDefaultViewForUser(res.user));
      }
      setAuthChecking(false);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Load company settings & active operational data from DB once signed in
  useEffect(() => {
    if (!currentUser) return;
    let mounted = true;

    fetchCompanySettings()
      .then((cfg) => {
        if (mounted) setCompanySettings(cfg);
      })
      .catch(() => {});

    if (currentUser.rolePreset !== 'field_partner') {
      fetchApprovedCompanyRecords().catch(() => {});

      if (
        isSuperAdminAccount(currentUser) ||
        currentUser.roleCategory === 'admin' ||
        currentUser.canViewAdminDetails
      ) {
        loadAppUsersFromSupabase().catch(() => {});
      }

      loadTaskAssignments().then((rows) => {
        if (mounted) setTaskAssignments(rows);
      });
      loadApprovalRequests().then((rows) => {
        if (mounted) setApprovalRequests(rows);
      });
    }

    return () => {
      mounted = false;
    };
  }, [currentUser?.id]);

  // Subscribe to SSE live database mutations
  useEffect(() => {
    if (!currentUser) return;
    const unsubscribe = subscribeToSupabaseRealtime((changedEntity) => {
      if (!changedEntity || changedEntity === 'company_settings') {
        fetchCompanySettings()
          .then((cfg) => setCompanySettings(cfg))
          .catch(() => {});
      }
      if (currentUser.rolePreset !== 'field_partner') {
        if (!changedEntity || changedEntity === 'approval_requests') {
          loadApprovalRequests()
            .then((rows) => setApprovalRequests(rows))
            .catch(() => {});
        }
        if (!changedEntity || changedEntity === 'task_assignments' || changedEntity === 'workspaces') {
          loadTaskAssignments()
            .then((rows) => setTaskAssignments(rows))
            .catch(() => {});
        }
        if (!changedEntity || changedEntity === 'app_users') {
          loadAppUsersFromSupabase().then((users) => {
            const synced = users.find((u) => u.id === currentUser.id);
            if (synced) setCurrentUser(synced);
          });
        }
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
    setNeedsInitialSetup(false);
    setCurrentUser(user);
    setActiveView(getDefaultViewForUser(user));
    fetchCompanySettings()
      .then((cfg) => setCompanySettings(cfg))
      .catch(() => {});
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

  const mobileBottomTabs = useMemo(() => {
    if (!currentUser) return [];
    const candidates: Array<{
      id: ViewId;
      label: string;
      icon: React.ReactNode;
      badge?: number;
    }> = [
      { id: 'dash', label: 'الرئيسية', icon: <LayoutDashboard className="w-5 h-5" /> },
      {
        id: 'task-routing',
        label: 'مهامي',
        icon: <CheckSquare className="w-5 h-5" />,
        badge: myUnreadCount > 0 ? myUnreadCount : undefined,
      },
      { id: 'eco-4b', label: 'تطبيق 4B', icon: <AppWindow className="w-5 h-5" /> },
      {
        id: 'approvals',
        label: 'الاعتمادات',
        icon: <BadgeCheck className="w-5 h-5" />,
        badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
      },
      { id: 'partners', label: 'الشركاء', icon: <Handshake className="w-5 h-5" /> },
      { id: 'ops-workspace', label: 'التشغيل', icon: <Truck className="w-5 h-5" /> },
      { id: 'org-hub', label: 'الإدارات', icon: <Building2 className="w-5 h-5" /> },
      { id: 'documents', label: 'الوثائق', icon: <FolderOpen className="w-5 h-5" /> },
    ];
    return candidates.filter((c) => canUserAccessView(currentUser, c.id)).slice(0, 4);
  }, [currentUser, myUnreadCount, pendingApprovalsCount]);

  const handleNotificationStatus = async (
    id: string,
    status: TaskAssignmentRecord['status']
  ) => {
    const next = await updateTaskAssignmentStatus(id, status);
    setTaskAssignments(next);
  };

  const headerInfo = useMemo(() => {
    if (
      activeView === 'domains' ||
      activeView === 'wanted_domains' ||
      activeView === 'telecom_lines' ||
      activeView === 'providers' ||
      activeView === 'sites' ||
      activeView === 'api_keys'
    ) {
      return {
        title: 'إدارة التكنولوجيا: الدومينات والاشتراكات الرقمية',
        subtitle:
          'الدومينات النشطة والمطلوبة، الاستضافة وشهادات SSL، خطوط الاتصالات، المزودون، المواقع ومفاتيح API في شاشة واحدة',
      };
    }
    const preset = VIEW_HEADERS[activeView];
    if (preset) return preset;
    return {
      title: activeTable?.name || '',
      subtitle: activeTable?.description || '',
    };
  }, [activeView, activeTable]);

  const activeHub = useMemo(() => {
    if (activeView === 'settings' && !isSuperAdminAccount(currentUser)) {
      return {
        id: 'personal-settings',
        label: 'إعدادات الحساب الشخصي',
        icon: <Settings className="w-4 h-4 shrink-0" />,
        tabs: [{ id: 'settings' as ViewId, label: 'المظهر وكلمة المرور' }],
      };
    }
    if (
      activeView === 'wanted_domains' ||
      activeView === 'telecom_lines' ||
      activeView === 'providers' ||
      activeView === 'sites' ||
      activeView === 'api_keys'
    ) {
      return NAV_HUBS.find((h) => h.id === 'hub-org') || NAV_HUBS[0];
    }
    return (
      NAV_HUBS.find((hub) => hub.tabs.some((t) => t.id === activeView)) ||
      NAV_HUBS[0]
    );
  }, [activeView, currentUser]);

  const [expandedHubs, setExpandedHubs] = useState<Record<string, boolean>>(() => ({
    [activeHub.id]: true,
  }));

  useEffect(() => {
    setExpandedHubs((prev) => (prev[activeHub.id] ? prev : { ...prev, [activeHub.id]: true }));
  }, [activeHub.id]);

  const navigate = (view: ViewId) => {
    if (!canUserAccessView(currentUser, view)) return;
    setActiveView(view);
    setMobileNavOpen(false);
    setNotifOpen(false);
  };

  const handleSelectAppFromDashboard = (appId: string) => {
    if (!canUserAccessView(currentUser, 'app-workspace')) return;
    setSelectedAppId(appId);
    setActiveView('app-workspace');
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)] flex items-center justify-center p-6">
        <div className="card-2027 p-6 text-center space-y-2 max-w-sm w-full">
          <p className="text-sm font-bold text-[var(--app-text)]">جاري التحقق من الجلسة وإعدادات النظام...</p>
          <p className="text-xs text-[var(--app-muted)]">يتم الاتصال بقاعدة البيانات المركزية</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <LoginView
        onSuccess={handleUnlockSuccess}
        theme={theme}
        onChangeTheme={handleThemeChange}
        needsInitialSetup={needsInitialSetup}
        companySettings={companySettings}
      />
    );
  }

  const isSuperAdmin = isSuperAdminAccount(currentUser);

  const handleMandatoryPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFirstLoginErr(null);
    if (firstLoginPwd.trim().length < 8) {
      setFirstLoginErr('يرجى اختيار كلمة مرور قوية لا تقل عن 8 أحرف أو أرقام.');
      return;
    }
    if (firstLoginPwd.trim() !== firstLoginConfirm.trim()) {
      setFirstLoginErr('كلمة المرور غير متطابقة مع التأكيد.');
      return;
    }
    setFirstLoginSaving(true);
    try {
      const users = await changeOwnPassword(currentUser.id, firstLoginPwd.trim());
      const updated = users.find((u) => u.id === currentUser.id) || {
        ...currentUser,
        mustChangePassword: false,
      };
      setCurrentUser(updated);
      setFirstLoginPwd('');
      setFirstLoginConfirm('');
    } catch (err: any) {
      setFirstLoginErr(err?.message || 'تعذر تحديث كلمة المرور.');
    } finally {
      setFirstLoginSaving(false);
    }
  };

  if (currentUser.mustChangePassword) {
    return (
      <div className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)] flex items-center justify-center p-5">
        <div className="w-full max-w-md card-2027 p-6 sm:p-8 space-y-5">
          <NoubBrandLogo
            inverted={theme === 'dark'}
            companyName={companySettings?.companyName}
            subtitle={`مرحباً ${currentUser.displayLabel}`}
            logoUrl={companySettings?.logoUrl}
          />
          <div className="space-y-1">
            <h2 className="text-lg font-bold">تعيين كلمة المرور الخاصة بك</h2>
            <p className="text-xs text-[var(--app-muted)] leading-relaxed">
              يرجى تعيين كلمة مرور خاصة بك لا تقل عن 8 أحرف للمتابعة إلى مساحة عملك.
            </p>
          </div>
          <form onSubmit={handleMandatoryPasswordSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[var(--app-muted)] mb-1">
                كلمة المرور الجديدة (8 أحرف على الأقل)
              </label>
              <input
                type="password"
                dir="ltr"
                required
                minLength={8}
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
                minLength={8}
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

  if (currentUser.rolePreset === 'field_partner') {
    return (
      <Suspense fallback={<ViewLoadingFallback />}>
        <PartnerPortalView
          currentUser={currentUser}
          onSignOut={handleLockOut}
          onUserUpdated={setCurrentUser}
          refreshTick={refreshTick}
        />
      </Suspense>
    );
  }

  const canViewAdminDetails = Boolean(currentUser.canViewAdminDetails || isSuperAdmin);
  const canViewCosts = Boolean(currentUser.canViewCosts || isSuperAdmin);
  const canExport = canUserExportView(currentUser, activeView);
  const access = getUserViewAccess(currentUser, activeView);

  const handleHubClick = (hub: NavHubDef, permittedTabs: Array<{ id: ViewId; label: string }>) => {
    const isHubActive = permittedTabs.some((t) => t.id === activeView);
    if (permittedTabs.length === 1) {
      navigate(permittedTabs[0].id);
      return;
    }
    if (!isHubActive) {
      setExpandedHubs((prev) => ({ ...prev, [hub.id]: true }));
      navigate(permittedTabs[0].id);
      return;
    }
    setExpandedHubs((prev) => ({ ...prev, [hub.id]: !prev[hub.id] }));
  };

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
          companyName={companySettings?.companyName}
          subtitle={companySettings?.companyTagline || currentUser.displayLabel}
          logoUrl={companySettings?.logoUrl}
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
          if (hub.superAdminOnly && !isSuperAdmin) return null;
          const permittedTabs = hub.tabs.filter((t) => canUserAccessView(currentUser, t.id));
          if (permittedTabs.length === 0) return null;

          const isTechAssetActive =
            hub.id === 'hub-org' &&
            (activeView === 'wanted_domains' ||
              activeView === 'telecom_lines' ||
              activeView === 'providers' ||
              activeView === 'sites' ||
              activeView === 'api_keys');
          const isHubActive = isTechAssetActive || permittedTabs.some((t) => t.id === activeView);
          const isOpen = Boolean(expandedHubs[hub.id]);
          const showPendingBadge =
            hub.id === 'hub-dashboard' &&
            canUserAccessView(currentUser, 'approvals') &&
            pendingApprovalsCount > 0;

          return (
            <div key={hub.id} className="space-y-1">
              <button
                type="button"
                onClick={() => handleHubClick(hub, permittedTabs)}
                title={collapsed ? hub.label : undefined}
                aria-label={hub.label}
                aria-expanded={permittedTabs.length > 1 ? isOpen : undefined}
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
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[var(--app-gold)]/90 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    )}
                  </span>
                )}
              </button>

              {!collapsed && permittedTabs.length > 1 && isOpen && (
                <div className="mr-3.5 pr-2.5 border-r border-[var(--app-gold)]/30 space-y-0.5 py-0.5">
                  {permittedTabs.map((tab) => {
                    const isTechGroupTab =
                      tab.id === 'domains' &&
                      (activeView === 'domains' ||
                        activeView === 'wanted_domains' ||
                        activeView === 'telecom_lines' ||
                        activeView === 'providers' ||
                        activeView === 'sites' ||
                        activeView === 'api_keys');
                    const isTabActive = isTechGroupTab || activeView === tab.id;
                    const showSubBadge = tab.id === 'approvals' && pendingApprovalsCount > 0;
                    const tabLabel =
                      tab.id === 'dash-alerts' && !isSuperAdmin
                        ? 'التنبيهات والمواعيد'
                        : tab.label;

                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => navigate(tab.id)}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 lg:px-2.5 lg:py-1.5 rounded-lg text-[13px] lg:text-[12px] transition-colors cursor-pointer text-right ${
                          isTabActive
                            ? 'bg-[var(--app-gold)] text-[#03263B] font-bold shadow-xs'
                            : 'text-[var(--app-sidebar-text)]/80 hover:bg-white/10 hover:text-[var(--app-sidebar-text)]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className={isTabActive ? 'text-[#03263B]' : 'text-[var(--app-gold)]/85'}>
                            {VIEW_ICONS[tab.id]}
                          </span>
                          <span className="truncate">{tabLabel}</span>
                        </span>
                        {showSubBadge && (
                          <span
                            className={`px-1.5 py-0.2 rounded font-mono text-[10px] font-bold tabular-nums shrink-0 ${
                              isTabActive
                                ? 'bg-[#03263B] text-[var(--app-gold)]'
                                : 'bg-[var(--app-danger)] text-white'
                            }`}
                          >
                            {pendingApprovalsCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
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
            collapsed ? 'px-2 py-2.5' : 'px-3 py-2.5 lg:py-2'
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
      {/* Telegram-Style Compact Mobile Top App Bar (56px) */}
      <div className="lg:hidden print:hidden h-14 bg-[var(--app-sidebar)] text-[var(--app-sidebar-text)] border-b border-[var(--app-border)] px-3 flex items-center justify-between gap-2 sticky top-0 z-30">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            aria-label="القائمة الرئيسية"
            className="w-10 h-10 inline-flex items-center justify-center rounded-xl bg-white/10 active:bg-white/20 cursor-pointer shrink-0"
          >
            {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <div className="min-w-0 flex-1 leading-tight">
            <span className="block text-[10px] font-semibold text-[var(--app-gold)] truncate">
              {activeHub.label}
            </span>
            <h1 className="text-sm font-bold text-[var(--app-sidebar-text)] truncate">
              {headerInfo.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setNotifOpen((v) => !v)}
            aria-label="إشعارات المهام"
            className="relative w-10 h-10 inline-flex items-center justify-center rounded-xl bg-white/10 active:bg-white/20 cursor-pointer"
          >
            <Bell className="w-4 h-4 text-[var(--app-gold)]" />
            {myUnreadCount > 0 && (
              <span className="absolute top-1 left-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--app-danger)] text-[10px] font-mono font-bold text-white flex items-center justify-center tabular-nums">
                {myUnreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('settings')}
            aria-label="الإعدادات"
            className="w-10 h-10 inline-flex items-center justify-center rounded-xl bg-white/10 active:bg-white/20 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[var(--app-gold)]" />
          </button>
        </div>
      </div>

      {/* Mobile Hamburger Drawer */}
      {mobileNavOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-[84vw] max-w-xs bg-[var(--app-sidebar)] text-[var(--app-sidebar-text)] border-l border-[var(--app-border)] p-4 pb-8 h-full overflow-y-auto sidebar-scroll shadow-2xl">
            {renderNavContent(false)}
          </div>
          <button
            type="button"
            aria-label="إغلاق القائمة"
            className="flex-1 bg-slate-950/55 backdrop-blur-[2px] cursor-pointer"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Shared Responsive Notifications Dropdown / Sheet */}
      {notifOpen && (
        <>
          <button
            type="button"
            aria-label="إغلاق قائمة الإشعارات"
            className="fixed inset-0 z-40 bg-slate-950/25 lg:bg-transparent cursor-default"
            onClick={() => setNotifOpen(false)}
          />
          <div className="fixed inset-x-3 top-16 lg:inset-x-auto lg:left-6 lg:top-16 lg:w-96 card-2027 shadow-2xl z-50 overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[var(--app-text)]">
                مهامي وإشعاراتي ({myAssignments.length})
              </span>
              <div className="flex items-center gap-3">
                {canUserAccessView(currentUser, 'task-routing') && (
                  <button
                    type="button"
                    onClick={() => navigate('task-routing')}
                    className="text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
                  >
                    فتح جميع المهام
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="إغلاق"
                  className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
                >
                  <X className="w-4 h-4 text-[var(--app-muted)]" />
                </button>
              </div>
            </div>

            <div className="max-h-[65dvh] lg:max-h-80 overflow-y-auto divide-y divide-[var(--app-border)]">
              {myAssignments.length === 0 ? (
                <div className="p-5 text-center text-xs text-[var(--app-muted)]">
                  لا توجد مهام مسندة لحسابك حالياً.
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
                        <div className="flex items-center gap-2 pt-1">
                          {normStatus !== 'جاري' && normStatus !== 'مكتمل' && (
                            <button
                              type="button"
                              onClick={() => handleNotificationStatus(item.id, 'جاري')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                            >
                              <Clock className="w-3.5 h-3.5 text-amber-600" />
                              <span>بدء التنفيذ</span>
                            </button>
                          )}
                          {normStatus !== 'مكتمل' && (
                            <button
                              type="button"
                              onClick={() => handleNotificationStatus(item.id, 'مكتمل')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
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

      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block print:hidden bg-[var(--app-sidebar)] text-[var(--app-sidebar-text)] border-l border-[var(--app-border)] sticky top-0 h-screen shrink-0 transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'w-[76px] p-2.5' : 'w-68 p-4'
        }`}
      >
        {renderNavContent(sidebarCollapsed)}
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-3 pb-24 sm:p-4 sm:pb-24 lg:px-6 lg:py-4 lg:pb-6 max-w-[1540px] print:p-0 print:max-w-none">
        <header className="hidden lg:flex print:hidden pb-3.5 mb-4 border-b border-[var(--app-border)] flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              title={sidebarCollapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
              aria-label={sidebarCollapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
              className="mt-1 p-2 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] text-[var(--app-muted)] hover:text-[var(--app-heading)] hover:bg-[var(--app-surface-2)] transition-colors cursor-pointer shrink-0"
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
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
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

            <button
              type="button"
              onClick={() => navigate('settings')}
              className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl border whitespace-nowrap cursor-pointer ${
                activeView.startsWith('settings')
                  ? 'bg-[var(--app-accent)] text-white border-[var(--app-accent)]'
                  : 'bg-[var(--app-surface)] border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[var(--app-text)]'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>الإعدادات</span>
            </button>
          </div>
        </header>

        <AppErrorBoundary
          key={`${currentUser.id}:${activeView}`}
          onResetHome={() => setActiveView(getDefaultViewForUser(currentUser))}
        >
        <Suspense fallback={<ViewLoadingFallback />}>
        <div key={currentUser.id}>
          {activeView === 'archive-c' && isSuperAdmin && <ArchiveOriginalDataView />}

          {activeView === 'archive-questions' && isSuperAdmin && <SuperAdminQuestionBankView />}

          {activeView === 'company-setup' && canUserAccessView(currentUser, 'company-setup') && (
            <CompanySetupView
              currentUser={currentUser}
              onSettingsUpdated={(cfg) => setCompanySettings(cfg)}
            />
          )}

          {(activeView === 'dash' || activeView === 'dash-charts') && canUserAccessView(currentUser, 'dash') && (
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

          {activeView === 'owner-briefing' && canUserAccessView(currentUser, 'owner-briefing') && (
            <ExecutivePresentationView
              currentUser={currentUser}
              onExit={() => setActiveView('dash')}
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

          {(activeView === 'org-hub' || activeView === 'org-sop' || activeView === 'org-external') &&
            canUserAccessView(currentUser, activeView) && (
              <OrgGovernanceView
                currentUser={currentUser}
                onUsersChanged={handleUsersChanged}
                onNavigateView={navigate}
                sectionMode={
                  activeView === 'org-sop'
                    ? 'sop'
                    : activeView === 'org-external'
                      ? 'partners'
                      : 'depts'
                }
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
              onNavigateView={navigate}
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
            <OfficeFloorPlanView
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
            <HandoverView
              canEdit={access.edit}
              canDelete={isSuperAdmin}
              currentUser={currentUser}
            />
          )}

          {activeView === 'broadnet-sms' && canUserAccessView(currentUser, 'broadnet-sms') && (
            <BroadNetSmsView
              currentUser={currentUser}
              canEdit={access.edit}
            />
          )}

          {(activeView === 'partners' ||
            activeView === 'partner-inspections' ||
            activeView === 'partner-accounts') &&
            canUserAccessView(currentUser, activeView) && (
              <PartnersManagementView
                currentUser={currentUser}
                canEdit={access.edit}
                refreshTick={refreshTick}
                onSwitchAccount={handleUnlockSuccess}
                sectionMode={
                  activeView === 'partner-inspections'
                    ? 'inspections'
                    : activeView === 'partner-accounts'
                      ? 'accounts'
                      : 'partners'
                }
              />
            )}

          {(activeView === 'eco-4b' || activeView === 'app-workspace') &&
            (canUserAccessView(currentUser, 'eco-4b') ||
              canUserAccessView(currentUser, 'app-workspace')) && (
              <EcosystemWorkspaceView
                sectionMode="4b"
                initial4BSubTab={activeView === 'app-workspace' ? 'deliverables' : 'modules'}
                selectedAppId={selectedAppId}
                currentUser={currentUser}
                canViewAdminDetails={canViewAdminDetails}
                canViewCosts={canViewCosts}
                canAdd={access.add}
                canEdit={access.edit}
                isSuperAdmin={isSuperAdmin}
                refreshTick={refreshTick}
                onNavigateView={navigate}
              />
            )}

          {activeView === 'eco-4b-b2b' && canUserAccessView(currentUser, 'eco-4b-b2b') && (
            <B2BPackagesWorkspace
              currentUser={currentUser}
              canEdit={access.edit}
              canViewCosts={canViewCosts}
            />
          )}

          {activeView === 'future-projects' && canUserAccessView(currentUser, 'future-projects') && (
            <FutureProjectsView />
          )}

          {activeView === 'eco-infra' && canUserAccessView(currentUser, 'eco-infra') && (
            <EcosystemWorkspaceView
              sectionMode="infra"
              canViewAdminDetails={canViewAdminDetails}
              canViewCosts={canViewCosts}
              canEdit={access.edit}
              isSuperAdmin={isSuperAdmin}
            />
          )}

          {(activeView === 'eco-finance' || activeView === 'eco-ledger') &&
            canUserAccessView(currentUser, activeView) && (
              <EcosystemWorkspaceView
                sectionMode={activeView === 'eco-ledger' ? 'ledger' : 'finance'}
                canViewAdminDetails={canViewAdminDetails}
                canViewCosts={canViewCosts}
                canEdit={access.edit}
                isSuperAdmin={isSuperAdmin}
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

          {activeView === 'permissions' && canUserAccessView(currentUser, 'permissions') && (
            <PermissionsView
              currentUserId={currentUser.id}
              onUsersChanged={handleUsersChanged}
            />
          )}

          {(activeView === 'settings' ||
            activeView === 'settings-alerts' ||
            activeView === 'settings-sync' ||
            activeView === 'settings-audit') &&
            canUserAccessView(currentUser, activeView) && (
              <SettingsView
                currentTheme={theme}
                onSelectTheme={handleThemeChange}
                canExport={canExport}
                canEdit={access.edit}
                currentUser={currentUser}
                initialTab={
                  activeView === 'settings-alerts'
                    ? 'alerts'
                    : activeView === 'settings-sync'
                      ? 'sync'
                      : activeView === 'settings-audit'
                        ? 'audit'
                        : 'appearance'
                }
                hideTabs
                onUserUpdated={(updated) => setCurrentUser(updated)}
                onUsersChanged={handleUsersChanged}
                onCacheSynced={() => setRefreshTick((n) => n + 1)}
                onAlertDaysChanged={() => setRefreshTick((n) => n + 1)}
              />
            )}

          {(activeView === 'domains' ||
            activeView === 'wanted_domains' ||
            activeView === 'telecom_lines' ||
            activeView === 'providers' ||
            activeView === 'sites' ||
            activeView === 'api_keys') &&
            canUserAccessView(currentUser, activeView) && (
              <TechSubscriptionsWorkspace
                initialTab={activeView}
                currentUser={currentUser}
                canViewCosts={canViewCosts}
                canViewAdminDetails={canViewAdminDetails}
                refreshTick={refreshTick}
              />
            )}

          {activeTable &&
            activeTable.id !== 'domains' &&
            activeTable.id !== 'wanted_domains' &&
            activeTable.id !== 'telecom_lines' &&
            activeTable.id !== 'providers' &&
            activeTable.id !== 'sites' &&
            activeTable.id !== 'api_keys' &&
            canUserAccessView(currentUser, activeTable.id) && (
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
        </Suspense>
        </AppErrorBoundary>
      </main>

      {/* Telegram-Style Fixed Mobile Bottom Navigation Bar */}
      <nav
        aria-label="التنقل السريع"
        className="lg:hidden print:hidden fixed bottom-0 inset-x-0 z-30 h-14 mobile-bottom-nav px-1"
      >
        <div className="h-full grid grid-flow-col auto-cols-fr items-center">
          {mobileBottomTabs.map((item) => {
            const isActive =
              activeView === item.id ||
              (item.id === 'dash' && activeView === 'dash-charts') ||
              (item.id === 'eco-4b' && activeView === 'app-workspace');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 cursor-pointer transition-colors ${
                  isActive ? 'text-[var(--app-accent)] font-bold' : 'text-[var(--app-muted)]'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 w-7 h-0.5 rounded-full bg-[var(--app-accent)]" />
                )}
                <span className="relative">
                  {item.icon}
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="absolute -top-1.5 -left-2 min-w-[16px] h-4 px-1 rounded-full bg-[var(--app-danger)] text-white text-[9px] font-mono font-bold flex items-center justify-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </span>
                <span className="text-[10px] leading-none truncate max-w-full">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className={`relative h-full min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 cursor-pointer transition-colors ${
              mobileNavOpen ? 'text-[var(--app-accent)] font-bold' : 'text-[var(--app-muted)]'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span className="text-[10px] leading-none">القائمة</span>
          </button>
        </div>
      </nav>

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="العودة لأعلى الصفحة"
          title="العودة لأعلى الصفحة"
          className="print:hidden fixed bottom-20 left-4 lg:bottom-6 lg:left-6 z-20 inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[var(--app-sidebar)] text-[var(--app-gold)] border-[1.5px] border-[var(--app-gold)] shadow-lg hover:opacity-95 transition-all text-xs font-bold cursor-pointer"
        >
          <ArrowUp className="w-4 h-4" />
          <span className="hidden sm:inline">العودة للأعلى</span>
        </button>
      )}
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
