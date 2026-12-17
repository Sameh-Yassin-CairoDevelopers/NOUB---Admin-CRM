import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Eye,
  EyeOff,
  Handshake,
  Lock,
  Palette,
  ShieldCheck,
  User,
  UserCheck,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import {
  authenticateUserAsync,
  fetchQuickLoginAccounts,
  quickAuthenticateUserAsync,
  setupSuperAdminAsync,
  type QuickLoginAccountItem,
} from '../lib/authPermissions';
import { THEME_OPTIONS, type ThemeId } from '../lib/theme';
import type { AppUserAccount, CompanySettings } from '../types/crm';
import { NoubBrandLogo } from './NoubBrandLogo';

interface LoginViewProps {
  onSuccess: (user: AppUserAccount) => void;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  needsInitialSetup?: boolean;
  companySettings?: Partial<CompanySettings> | null;
}

const ROLE_PRESET_SHORT_LABELS: Record<string, string> = {
  owner_exec: 'إدارة عليا',
  admin: 'مدير نظام',
  gm: 'إدارة عامة',
  cfo: 'مدير مالي',
  accounting: 'محاسبة',
  finance: 'مالية',
  app_4b_lead: 'قائد 4B',
  app_4b_ops: 'تشغيل 4B',
  marketing_head: 'مدير تسويق',
  it: 'تكنولوجيا ونظم',
  ops: 'عمليات',
  cs: 'خدمة عملاء',
  legal: 'شؤون قانونية',
  field_partner: 'بوابة شريك',
};

export const LoginView: React.FC<LoginViewProps> = ({
  onSuccess,
  theme,
  onChangeTheme,
  needsInitialSetup = false,
  companySettings,
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayLabel, setDisplayLabel] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Quick-Login Sandbox Switcher State (fetched sanitized metadata from server)
  const [quickEnabled, setQuickEnabled] = useState(false);
  const [quickAccounts, setQuickAccounts] = useState<QuickLoginAccountItem[]>([]);
  const [quickGroup, setQuickGroup] = useState<'employees' | 'partners'>('partners');
  const [quickLoadingId, setQuickLoadingId] = useState<string | null>(null);

  useEffect(() => {
    if (needsInitialSetup) return;
    let mounted = true;
    fetchQuickLoginAccounts().then((res) => {
      if (!mounted) return;
      setQuickEnabled(res.enabled);
      setQuickAccounts(res.accounts);
    });
    return () => {
      mounted = false;
    };
  }, [needsInitialSetup]);

  const employeeAccounts = useMemo(
    () =>
      quickAccounts.filter(
        (a) => a.accountType !== 'external_partner' && a.rolePreset !== 'field_partner'
      ),
    [quickAccounts]
  );

  const partnerAccounts = useMemo(
    () =>
      quickAccounts.filter(
        (a) => a.accountType === 'external_partner' || a.rolePreset === 'field_partner'
      ),
    [quickAccounts]
  );

  const rawCompanyName = companySettings?.companyName?.trim();
  const brandName =
    rawCompanyName && rawCompanyName !== 'NOUB-CRM'
      ? rawCompanyName
      : 'مشاوير للمنصات الرقمية';
  const brandTagline =
    companySettings?.companyTagline ||
    'منصة إدارة 4B الموحدة والعمليات والمالية ومقر المعادي';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const result = needsInitialSetup
        ? await setupSuperAdminAsync({
            username,
            password,
            displayLabel: displayLabel.trim() || undefined,
            companyName: companyName.trim() || undefined,
          })
        : await authenticateUserAsync(username, password);

      if (result.ok) {
        onSuccess(result.user);
      } else {
        setError(result.error);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (acc: QuickLoginAccountItem) => {
    setError(null);
    setQuickLoadingId(acc.id);
    try {
      const result = await quickAuthenticateUserAsync(acc.id);
      if (result.ok) {
        onSuccess(result.user);
      } else {
        setError(result.error);
      }
    } finally {
      setQuickLoadingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Right Column: Brand & Architecture Overview */}
      <div className="lg:col-span-5 relative min-h-[240px] lg:min-h-screen overflow-hidden bg-gradient-to-br from-[#062F4A] via-[#0A3D62] to-[#0E2439] flex flex-col justify-between p-7 sm:p-10 text-white">
        <div className="flex items-center justify-between gap-2">
          <NoubBrandLogo
            inverted
            companyName={brandName}
            subtitle={brandTagline}
            logoUrl={companySettings?.logoUrl || '/assets/aistudio/4B_2b153a4a.png'}
          />
          <span className="px-2.5 py-1 rounded-md text-[11px] font-mono bg-white/10 border border-white/20 text-slate-200 shrink-0">
            4B · CRM
          </span>
        </div>

        <div className="my-auto py-8 max-w-lg space-y-4">
          <p className="text-xs font-mono tracking-wider uppercase text-[var(--app-gold,#D9A441)]">
            ROLE-BASED WORKSPACES · PARTNER FIELD PORTAL
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold leading-snug">
            {brandName}
          </h1>
          <p className="text-sm text-slate-200 leading-relaxed">
            بيئة تشغيل موحدة تربط مهام الإدارات والعمليات والمالية مباشرة ببوابة الشركاء الميدانيين (الورش والمغاسل)، مع عزل كامل لكل حساب وفق صلاحياته الوظيفية.
          </p>
          {!needsInitialSetup && quickEnabled && quickAccounts.length > 0 && (
            <div className="pt-2 grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white/10 border border-white/15">
                <p className="text-slate-300">حسابات فريق العمل</p>
                <p className="text-lg font-bold tabular-nums text-white mt-0.5">
                  {employeeAccounts.length} حساب
                </p>
              </div>
              <div className="p-3 rounded-xl bg-white/10 border border-white/15">
                <p className="text-slate-300">بوابات الشركاء المفعلة</p>
                <p className="text-lg font-bold tabular-nums text-[var(--app-gold,#D9A441)] mt-0.5">
                  {partnerAccounts.length} شريك
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-white/15 flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span>توزيع مهام معزول لكل موظف</span>
          <span className="text-white/30">·</span>
          <span>بوابة شاشة واحدة للشركاء</span>
          <span className="text-white/30">·</span>
          <span>وصول فوري لصور وتقارير المركبات</span>
        </div>
      </div>

      {/* Left Column: Standard Login + Quick-Login Sandbox Switcher */}
      <div className="lg:col-span-7 flex flex-col items-center justify-center p-5 sm:p-8 lg:p-10 gap-5 overflow-y-auto">
        <div className="w-full max-w-2xl space-y-5">
          {/* Primary Login Card */}
          <div className="card-2027 p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[var(--app-border)]">
              <div>
                <div className="flex items-center gap-2 text-[var(--app-accent)] mb-1">
                  {needsInitialSetup ? (
                    <UserPlus className="w-5 h-5" />
                  ) : (
                    <ShieldCheck className="w-5 h-5" />
                  )}
                  <h2 className="text-base font-bold text-[var(--app-text)]">
                    {needsInitialSetup
                      ? 'تأسيس حساب المشرف العام (أول تشغيل)'
                      : 'تسجيل الدخول إلى النظام وبوابة الشركاء'}
                  </h2>
                </div>
                <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                  {needsInitialSetup
                    ? 'لا يوجد حساب مشرف عام مسجل بعد. أنشئ بيانات المشرف العام واسم الشركة للبدء بأمان.'
                    : 'أدخل اسم المستخدم وكلمة المرور، أو اختر من حسابات التجربة السريعة بالأسفل لمعاينة صلاحيات الموظفين والشركاء.'}
                </p>
              </div>

              {/* Theme selector */}
              <div className="flex items-center gap-1.5 text-xs shrink-0">
                <Palette className="w-3.5 h-3.5 text-[var(--app-muted)]" />
                {THEME_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.label}
                    onClick={() => onChangeTheme(opt.id)}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                      theme === opt.id
                        ? 'border-[var(--app-accent)] bg-[var(--app-accent)] text-white'
                        : 'border-[var(--app-border)] bg-[var(--app-surface-2)] text-[var(--app-text)] hover:opacity-80'
                    }`}
                  >
                    {opt.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {needsInitialSetup && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="setup-company-name"
                      className="block text-xs font-semibold text-[var(--app-muted)] mb-1.5"
                    >
                      اسم الشركة (اختياري)
                    </label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="setup-company-name"
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="مشاوير للمنصات الرقمية"
                        className="w-full pr-9 pl-3 py-2 text-sm border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="setup-display-label"
                      className="block text-xs font-semibold text-[var(--app-muted)] mb-1.5"
                    >
                      الاسم الظاهر للمشرف العام
                    </label>
                    <input
                      id="setup-display-label"
                      type="text"
                      value={displayLabel}
                      onChange={(e) => setDisplayLabel(e.target.value)}
                      placeholder="المشرف العام"
                      className="w-full px-3 py-2 text-sm border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-semibold text-[var(--app-muted)] mb-1.5"
                  >
                    اسم المستخدم
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-username"
                      name="username"
                      type="text"
                      required
                      autoComplete="username"
                      dir="ltr"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="username"
                      className="w-full pr-9 pl-3 py-2 text-sm font-mono border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)] text-left"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-[var(--app-muted)] mb-1.5"
                  >
                    {needsInitialSetup ? 'كلمة المرور (8 أحرف على الأقل)' : 'كلمة المرور'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={needsInitialSetup ? 8 : 1}
                      autoComplete={needsInitialSetup ? 'new-password' : 'current-password'}
                      dir="ltr"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pr-9 pl-9 py-2 text-sm font-mono border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)] text-left"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-medium"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--app-sidebar)] hover:opacity-95 disabled:opacity-60 text-[var(--app-sidebar-text)] border border-[var(--app-gold)] text-sm font-semibold rounded-lg transition-opacity cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[var(--app-gold)]" />
                <span>
                  {submitting
                    ? 'جاري التحقق...'
                    : needsInitialSetup
                      ? 'تأسيس المشرف العام والدخول'
                      : 'دخول إلى لوحة التحكم'}
                </span>
              </button>
            </form>
          </div>

          {/* Quick-Login Sandbox Accounts Switcher (Employees + Field Partners) */}
          {!needsInitialSetup && quickEnabled && quickAccounts.length > 0 && (
            <section className="card-2027 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--app-border)] pb-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-[var(--app-accent)]" />
                    <h3 className="text-sm font-bold text-[var(--app-text)]">
                      الدخول السريع — حسابات فريق العمل والشركاء
                    </h3>
                  </div>
                  <p className="text-[11px] text-[var(--app-muted)]">
                    وصول مباشر إلى مساحة عمل الموظفين وبوابات الفحص الميداني للشركاء.
                  </p>
                </div>

                {/* Segmented Switcher */}
                <div className="inline-flex rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setQuickGroup('partners')}
                    className={`px-3 py-1.5 rounded-md font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                      quickGroup === 'partners'
                        ? 'bg-[var(--app-sidebar)] text-white'
                        : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                    }`}
                  >
                    <Handshake className="w-3.5 h-3.5 text-[var(--app-gold)]" />
                    <span>بوابات الشركاء ({partnerAccounts.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuickGroup('employees')}
                    className={`px-3 py-1.5 rounded-md font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                      quickGroup === 'employees'
                        ? 'bg-[var(--app-sidebar)] text-white'
                        : 'text-[var(--app-muted)] hover:text-[var(--app-text)]'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5 text-[var(--app-gold)]" />
                    <span>فريق العمل والموظفون ({employeeAccounts.length})</span>
                  </button>
                </div>
              </div>

              {quickGroup === 'partners' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {partnerAccounts.map((acc) => {
                    const busy = quickLoadingId === acc.id;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        disabled={Boolean(quickLoadingId)}
                        onClick={() => handleQuickLogin(acc)}
                        className="p-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] hover:border-[var(--app-accent)] hover:bg-[var(--app-surface-2)] text-right flex items-center justify-between gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[var(--app-text)] truncate">
                            {acc.displayLabel}
                          </p>
                          <p className="text-[11px] font-mono text-[var(--app-muted)] truncate mt-0.5" dir="ltr">
                            @{acc.username} · {acc.linkedPartnerCode || 'PRT'}
                          </p>
                        </div>
                        <span className="text-[11px] font-bold text-[var(--app-accent)] shrink-0 whitespace-nowrap">
                          {busy ? 'دخول...' : 'فتح البوابة'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {employeeAccounts.map((acc) => {
                    const busy = quickLoadingId === acc.id;
                    const roleLabel = acc.isSuperAdmin
                      ? 'المشرف العام'
                      : ROLE_PRESET_SHORT_LABELS[acc.rolePreset] || acc.department || 'موظف';
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        disabled={Boolean(quickLoadingId)}
                        onClick={() => handleQuickLogin(acc)}
                        className="p-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] hover:border-[var(--app-accent)] hover:bg-[var(--app-surface-2)] text-right flex items-center justify-between gap-2 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-[var(--app-accent)] shrink-0" />
                            <p className="text-xs font-bold text-[var(--app-text)] truncate">
                              {acc.displayLabel}
                            </p>
                          </div>
                          <p className="text-[10px] text-[var(--app-muted)] truncate mt-0.5">
                            {roleLabel} · <span className="font-mono" dir="ltr">@{acc.username}</span>
                          </p>
                        </div>
                        {busy && (
                          <span className="text-[10px] font-bold text-[var(--app-accent)] shrink-0">
                            ...
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
