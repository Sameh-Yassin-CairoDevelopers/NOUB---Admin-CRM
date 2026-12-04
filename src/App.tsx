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
  ChevronDown,
  Car,
  Compass,
  Plane,
  Hotel,
  Bus,
  Sparkles,
  ClipboardCheck,
  Handshake,
  BookOpen,
  Database,
  BellRing,
  History,
  Workflow,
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
import { PartnerPortalView } from './components/PartnerPortalView';
import { TourismManagementView } from './components/TourismManagementView';
import { PermissionsView } from './components/PermissionsView';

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
  'org-sop': <Workflow className="w-4 h-4 shrink-0" />,
  'org-external': <Handshake className="w-4 h-4 shrink-0" />,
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
  'eco-4b-b2b': <Building2 className="w-4 h-4 shrink-0" />,
  'eco-4b-stages': <ClipboardCheck className="w-4 h-4 shrink-0" />,
  'eco-wikala-daro': <Ticket className="w-4 h-4 shrink-0" />,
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
  'master-registry': <Archive className="w-4 h-4 shrink-0" />,
  permissions: <UserCog className="w-4 h-4 shrink-0" />,
  settings: <Settings className="w-4 h-4 shrink-0" />,
  'settings-alerts': <BellRing className="w-4 h-4 shrink-0" />,
  'settings-sync': <Database className="w-4 h-4 shrink-0" />,
  'settings-audit': <History className="w-4 h-4 shrink-0" />,
  partners: <Handshake className="w-4 h-4 shrink-0" />,
  'partner-inspections': <ClipboardCheck className="w-4 h-4 shrink-0" />,
  'partner-accounts': <KeyRound className="w-4 h-4 shrink-0" />,
  tourism: <Compass className="w-4 h-4 shrink-0" />,
  'tourism-car-rental': <Car className="w-4 h-4 shrink-0" />,
  'tourism-agencies': <Compass className="w-4 h-4 shrink-0" />,
  'tourism-airlines': <Plane className="w-4 h-4 shrink-0" />,
  'tourism-hotels': <Hotel className="w-4 h-4 shrink-0" />,
  'tourism-transport': <Bus className="w-4 h-4 shrink-0" />,
  'tourism-concierge': <Sparkles className="w-4 h-4 shrink-0" />,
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
      { id: 'org-sop', label: 'دورة التشغيل (5 مراحل)' },
      { id: 'org-external', label: 'الجهات الخارجية المتعاقدة' },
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
      { id: 'eco-4b-b2b', label: 'باقات الشركات (4B B2B)' },
      { id: 'eco-4b-stages', label: 'مراحل التسليم M1–M5' },
      { id: 'app-workspace', label: 'التسليمات والفرق' },
      { id: 'eco-overview', label: 'ملخص المنظومة والأصول' },
      { id: 'eco-wikala-daro', label: 'WIKALA و DARO' },
    ],
  },
  {
    id: 'hub-4b-partners',
    label: 'شركاء 4B الميدانيون',
    icon: <Handshake className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'partners', label: 'دليل الشركاء والعقود والفروع' },
      { id: 'partner-inspections', label: 'كشوفات وفحص المركبات' },
      { id: 'partner-accounts', label: 'حسابات بوابة الشركاء' },
    ],
  },
  {
    id: 'hub-tourism',
    label: 'السياحة والفنادق (دارو)',
    icon: <Compass className="w-4 h-4 shrink-0" />,
    tabs: [
      { id: 'tourism', label: 'كل شركاء دارو' },
      { id: 'tourism-car-rental', label: 'شركات تأجير السيارات' },
      { id: 'tourism-agencies', label: 'شركات السياحة والبرامج' },
      { id: 'tourism-airlines', label: 'الطيران و IATA / GDS' },
      { id: 'tourism-hotels', label: 'الفنادق والمنتجعات' },
      { id: 'tourism-transport', label: 'النقل السياحي والأفواج' },
      { id: 'tourism-concierge', label: 'الكونسيرج والخدمات' },
    ],
  },
  {
    id: 'hub-sms',
    label: 'رسائل BroadNet SMS',
    icon: <Smartphone className="w-4 h-4 shrink-0" />,
    tabs: [{ id: 'broadnet-sms', label: 'إرسال الرسائل (SMS)' }],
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
      { id: 'eco-finance', label: 'الفواتير وعقود WE' },
      { id: 'eco-ledger', label: 'الدفتر العام والتسويات' },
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
      { id: 'permissions', label: 'الصلاحيات والموظفون' },
      { id: 'settings', label: 'المظهر وكلمة المرور' },
      { id: 'settings-alerts', label: 'تنبيهات المهام والبريد' },
      { id: 'settings-sync', label: 'المزامنة وتصدير SQL/Excel' },
      { id: 'settings-audit', label: 'سجل المراجعة والتدقيق' },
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
    title: 'الأقسام العشرة وهيكل الإدارات',
    subtitle: 'توزيع القيادات والموظفين على إدارات الشركة وروابط مساحات العمل',
  },
  'org-sop': {
    title: 'دورة التشغيل والتنسيق المشترك (5 مراحل)',
    subtitle: 'تسلسل العمليات القياسية بين التطبيق والأسطول والشركاء وخدمة العملاء',
  },
  'org-external': {
    title: 'الجهات الخارجية المتعاقدة',
    subtitle: 'مكاتب المحاماة والدعاية والاتصالات والجهات الاستشارية المعتمدة',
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
    title: 'دليل شركاء 4B والعقود والفروع',
    subtitle: 'سجل الشركاء الميدانيين، مسؤولي التعاقد والتواصل، والفروع المفعلة',
  },
  'partner-inspections': {
    title: 'كشوفات وفحص المركبات الواردة (4B)',
    subtitle: 'مراجعة تقارير الفحص الميداني واعتماد جاهزية مركبات الكباتن',
  },
  'partner-accounts': {
    title: 'حسابات الشركاء الميدانيين (بوابة الفحص المعزولة)',
    subtitle: 'إدارة صلاحية الشاشة الواحدة المعزولة لشركاء 4B وإعادة تعيين كلمات المرور',
  },
  tourism: {
    title: 'كل شركاء السياحة والفنادق (دارو)',
    subtitle: 'الدليل الشامل لجميع مزودي السياحة وتأجير السيارات والطيران والفنادق',
  },
  'tourism-car-rental': {
    title: 'شركات تأجير السيارات (دارو)',
    subtitle: 'تعاقدات تأجير السيارات والأساطيل السياحية ومعدلات العمولات',
  },
  'tourism-agencies': {
    title: 'شركات السياحة والبرامج (دارو)',
    subtitle: 'الوكالات السياحية ومنظمو الرحلات والبرامج المتكاملة',
  },
  'tourism-airlines': {
    title: 'الطيران و GDS / IATA (دارو)',
    subtitle: 'شركات الطيران ومزودو التذاكر والربط البرمجي لدارو',
  },
  'tourism-hotels': {
    title: 'الفنادق والمنتجعات (دارو)',
    subtitle: 'التعاقدات الفندقية المباشرة وإدارات الحجز والإقامات',
  },
  'tourism-transport': {
    title: 'النقل السياحي والأفواج (دارو)',
    subtitle: 'شركات الليموزين والحافلات السياحية وتنقلات الأفواج',
  },
  'tourism-concierge': {
    title: 'الكونسيرج والخدمات المساندة (دارو)',
    subtitle: 'خدمات الضيافة والاستقبال والأنشطة السياحية المساندة',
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
  'eco-4b-b2b': {
    title: 'باقات الشركات والنقل المسبق الدفع (4B Prepaid B2B)',
    subtitle: 'باقات الرحلات المؤسسية وعقود الشركات وأنظمة الشحن المسبق',
  },
  'eco-4b-stages': {
    title: 'مراحل تسليم 4B التقنية (M1–M5)',
    subtitle: 'اعتماد المراحل والتطبيقات والبنية البرمجية والتكاملات',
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
    title: 'الفواتير الضريبية وعقود WE',
    subtitle: 'سجل الفواتير والموردين وعقود الاتصالات والخدمات المؤسسية',
  },
  'eco-ledger': {
    title: 'الدفتر العام والتسويات المالية',
    subtitle: 'قيود الإيرادات والمصروفات وتسويات المزودين والالتزامات',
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
  permissions: {
    title: 'إدارة الصلاحيات وحسابات المستخدمين',
    subtitle: 'تحديد الشاشات المسموحة للموظفين وعزل الشركاء الميدانيين',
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
    title: 'المزامنة والنسخ الاحتياطي SQL / Excel',
    subtitle: 'مزامنة السحابة واستيراد وتصدير قواعد البيانات والملفات',
  },
  'settings-audit': {
    title: 'سجل المراجعة والتدقيق (Audit Log)',
    subtitle: 'سجل الحركات الإدارية والتعديلات عبر كافة أقسام المنظومة',
  },
};

function MainApp() {
  const [currentUser, setCurrentUser] = useState<AppUserAccount | null>(() => getActiveUser());
  const [activeView, setActiveView] = useState<ViewId>(() => {
    const u = getActiveUser();
    return u ? getDefaultViewForUser(u) : 'dash';
  });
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
    if (currentUser.rolePreset !== 'field_partner') {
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

  const activeHub = useMemo(() => {
    return (
      NAV_HUBS.find((hub) => hub.tabs.some((t) => t.id === activeView)) ||
      NAV_HUBS[0]
    );
  }, [activeView]);

  const [expandedHubs, setExpandedHubs] = useState<Record<string, boolean>>(() => ({
    [activeHub.id]: true,
  }));

  useEffect(() => {
    setExpandedHubs((prev) => (prev[activeHub.id] ? prev : { ...prev, [activeHub.id]: true }));
  }, [activeHub.id]);

  const navigate = (view: ViewId) => {
    const normalizedView: ViewId =
      view === 'questions-100'
        ? 'dash-alerts'
        : view === 'eco-verification'
          ? 'dash'
          : view === 'joint-tasks'
            ? 'task-routing'
            : view;
    if (!canUserAccessView(currentUser, normalizedView)) return;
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

  if (currentUser.rolePreset === 'field_partner') {
    return (
      <PartnerPortalView
        currentUser={currentUser}
        onSignOut={handleLockOut}
        onUserUpdated={setCurrentUser}
      />
    );
  }

  const canViewAdminDetails = Boolean(currentUser.canViewAdminDetails);
  const canViewCosts = Boolean(currentUser.canViewCosts);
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
          const isOpen = Boolean(expandedHubs[hub.id]);
          const showPendingBadge =
            hub.id === 'hub-tasks' &&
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
                    const isTabActive = activeView === tab.id;
                    const showSubBadge = tab.id === 'approvals' && pendingApprovalsCount > 0;
                    const tabLabel =
                      tab.id === 'dash-alerts' && currentUser.id !== 'acc-admin'
                        ? 'التنبيهات والمواعيد'
                        : tab.label;

                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => navigate(tab.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[12px] transition-colors cursor-pointer text-right ${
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
      <main className="flex-1 min-w-0 p-3 sm:p-4 lg:px-6 lg:py-4 max-w-[1540px]">
        <header className="pb-3.5 mb-4 border-b border-[var(--app-border)] flex flex-wrap items-center justify-between gap-4">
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

          {(activeView === 'partners' ||
            activeView === 'partner-inspections' ||
            activeView === 'partner-accounts') &&
            canUserAccessView(currentUser, activeView) && (
              <PartnersManagementView
                currentUser={currentUser}
                canEdit={access.edit}
                sectionMode={
                  activeView === 'partner-inspections'
                    ? 'inspections'
                    : activeView === 'partner-accounts'
                      ? 'accounts'
                      : 'partners'
                }
              />
            )}

          {(activeView === 'tourism' ||
            activeView === 'tourism-car-rental' ||
            activeView === 'tourism-agencies' ||
            activeView === 'tourism-airlines' ||
            activeView === 'tourism-hotels' ||
            activeView === 'tourism-transport' ||
            activeView === 'tourism-concierge') &&
            canUserAccessView(currentUser, activeView) && (
              <TourismManagementView
                currentUser={currentUser}
                canEdit={access.edit}
                sectorMode={
                  activeView === 'tourism-car-rental'
                    ? 'car_rental'
                    : activeView === 'tourism-agencies'
                      ? 'tourism_agency'
                      : activeView === 'tourism-airlines'
                        ? 'airline'
                        : activeView === 'tourism-hotels'
                          ? 'hotel'
                          : activeView === 'tourism-transport'
                            ? 'tourist_transport'
                            : activeView === 'tourism-concierge'
                              ? 'concierge_other'
                              : 'all'
                }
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

          {(activeView === 'eco-4b' ||
            activeView === 'eco-4b-b2b' ||
            activeView === 'eco-4b-stages') &&
            canUserAccessView(currentUser, activeView) && (
              <MeshawirEcosystemView
                sectionMode={
                  activeView === 'eco-4b-b2b'
                    ? '4b-b2b'
                    : activeView === 'eco-4b-stages'
                      ? '4b-stages'
                      : '4b'
                }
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

          {(activeView === 'eco-finance' || activeView === 'eco-ledger') &&
            canUserAccessView(currentUser, activeView) && (
              <MeshawirEcosystemView
                sectionMode={activeView === 'eco-ledger' ? 'ledger' : 'finance'}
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
              currentUser={currentUser}
              onAssignmentsChanged={setTaskAssignments}
              refreshTick={refreshTick}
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
