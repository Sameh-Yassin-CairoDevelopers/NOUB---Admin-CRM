import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Palette,
  Settings2,
  ShieldCheck,
  User,
} from 'lucide-react';
import loginShowcaseImg from '../assets/images/login_hq_showcase_1795891876660.jpg';
import {
  authenticateUser,
  getAppUsers,
  loadAppUsersFromSupabase,
  normalizeDepartmentName,
  stripJobTitleSuffix,
} from '../lib/authPermissions';
import {
  resetSupabaseSchemaCache,
  testDirectSupabaseConnection,
} from '../lib/dataService';
import {
  getSupabaseConfig,
  resetSupabaseConfig,
  saveSupabaseConfig,
} from '../lib/supabase';
import { THEME_OPTIONS, type ThemeId } from '../lib/theme';
import type { AppUserAccount } from '../types/crm';
import { NoubBrandLogo } from './NoubBrandLogo';

interface LoginViewProps {
  onSuccess: (user: AppUserAccount) => void;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onSuccess,
  theme,
  onChangeTheme,
}) => {
  const initialCfg = getSupabaseConfig();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const [showRoleKeys, setShowRoleKeys] = useState(false);
  const [roleUsers, setRoleUsers] = useState<AppUserAccount[]>(() => getAppUsers());
  const [sbUrl, setSbUrl] = useState(initialCfg.url);
  const [sbKey, setSbKey] = useState(initialCfg.anonKey);
  const [cfgSaved, setCfgSaved] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [sbState, setSbState] = useState<{
    checked: boolean;
    connected: boolean;
    meshawirReady: boolean;
  }>({ checked: false, connected: false, meshawirReady: false });

  useEffect(() => {
    let mounted = true;
    Promise.all([testDirectSupabaseConnection(), loadAppUsersFromSupabase()]).then(
      ([res, loadedUsers]) => {
        if (mounted) {
          setSbState({
            checked: true,
            connected: res.connected,
            meshawirReady: res.meshawirReady,
          });
          setRoleUsers(loadedUsers);
        }
      }
    );
    return () => {
      mounted = false;
    };
  }, [cfgSaved]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const result = authenticateUser(username, password);
    if (result.ok) {
      onSuccess(result.user);
    } else {
      setError(result.error);
    }
  };

  const handleQuickFill = (acc: AppUserAccount) => {
    setUsername(acc.username);
    setPassword(acc.password);
    setError(null);
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveSupabaseConfig(sbUrl, sbKey);
    resetSupabaseSchemaCache();
    setCfgSaved(true);
    setTimeout(() => setCfgSaved(false), 2500);
  };

  const handleResetConfig = () => {
    resetSupabaseConfig();
    resetSupabaseSchemaCache();
    const def = getSupabaseConfig();
    setSbUrl(def.url);
    setSbKey(def.anonKey);
    setCfgSaved(true);
    setTimeout(() => setCfgSaved(false), 2500);
  };

  return (
    <div className="min-h-screen bg-[var(--app-bg)] text-[var(--app-text)] grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Right Column (RTL first visual column): Architectural HQ Showcase */}
      <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-screen overflow-hidden bg-slate-900">
        {!imgFailed ? (
          <img
            src={loginShowcaseImg}
            alt="مقر شركة مشاوير للمنصات الرقمية"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center lg:absolute lg:inset-0"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 lg:absolute lg:inset-0" />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/45 to-slate-950/20" />

        <div className="relative lg:absolute inset-0 flex flex-col justify-end p-6 sm:p-10 lg:p-12 text-white">
          <p className="text-xs font-mono tracking-wider uppercase text-slate-300 mb-2">
            MESHAWIR DIGITAL PLATFORMS · MAADI HQ
          </p>
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold leading-snug max-w-xl">
            شركة مشاوير للمنصات الرقمية — منظومة التشغيل الموحدة
          </h2>
          <p className="mt-2.5 text-xs sm:text-sm text-slate-200 max-w-lg leading-relaxed">
            إدارة مستقلة ومترابطة للوحدات الثلاث مع فصل الصلاحيات المالية والتسويقية والفنية واعتماد الطلبات بين الإدارات.
          </p>
          <div className="mt-5 pt-4 border-t border-white/20 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-semibold text-slate-100">
            <span>4B الموحد (العملاء + الكابتن)</span>
            <span className="text-white/40">·</span>
            <span>سوق WIKALA</span>
            <span className="text-white/40">·</span>
            <span>سوبر آب DARO</span>
            <span className="text-white/40">·</span>
            <span>مقر المعادي</span>
          </div>
        </div>
      </div>

      {/* Left Column (RTL second column): Executive Login Form */}
      <div className="lg:col-span-6 flex items-center justify-center p-5 sm:p-8 lg:p-12">
        <div className="w-full max-w-md card-2027 p-6 sm:p-8 space-y-5">
          <div className="pb-4 border-b border-[var(--app-border)]">
            <NoubBrandLogo
              inverted={theme === 'dark'}
              subtitle="بوابة دخول الإدارات والشركاء الميدانيين"
            />
            <p className="mt-2.5 text-xs text-[var(--app-muted)] leading-relaxed">
              أدخل اسم المستخدم وكلمة المرور لفتح لوحة إدارتك أو بوابة الشريك الميداني (4B) المخصصة لك فقط.
            </p>
          </div>

          {/* Theme quick selector */}
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[var(--app-muted)] font-medium">
              <Palette className="w-3.5 h-3.5" />
              <span>مظهر الواجهة</span>
            </span>
            <div className="flex items-center gap-1">
              {THEME_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.label}
                  onClick={() => onChangeTheme(opt.id)}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md border transition-colors cursor-pointer ${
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

          {/* Direct Supabase Status */}
          <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Database className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
              <div className="min-w-0">
                <p className="font-semibold">اتصال Supabase المباشر</p>
                <p className="text-[11px] text-[var(--app-muted)] font-mono truncate" dir="ltr">
                  {sbUrl.replace('https://', '')}
                </p>
              </div>
            </div>
            <span
              className={`text-[11px] font-bold shrink-0 ${
                !sbState.checked
                  ? 'text-[var(--app-muted)]'
                  : sbState.connected
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {!sbState.checked
                ? 'جاري الفحص...'
                : sbState.meshawirReady
                  ? 'متصل ومفعّل'
                  : sbState.connected
                    ? 'متصل'
                    : 'وضع هجين فوري'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold text-[var(--app-muted)] mb-1.5"
              >
                اسم المستخدم (اختياري عند استخدام المفتاح الفريد)
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  dir="ltr"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="superadmin / sameh / fahd / emad / hany / obeid..."
                  className="w-full pr-9 pl-3 py-2 text-sm font-mono border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)] text-left"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-semibold mb-1.5">
                كلمة المرور (الافتراضية لأول دخول: 12345678)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[var(--app-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="12345678 أو كلمة مرورك الخاصة"
                  className="w-full pr-9 pl-9 py-2.5 text-sm font-mono border border-[var(--app-border)] rounded-lg bg-[var(--app-surface)] text-[var(--app-text)] focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)] text-left"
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
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[var(--app-sidebar)] hover:opacity-95 text-[var(--app-sidebar-text)] border border-[var(--app-gold)] text-sm font-semibold rounded-lg transition-opacity cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-[var(--app-gold)]" />
              <span>دخول إلى لوحة التحكم</span>
            </button>
          </form>

          {/* Collapsible Role Keys Directory + Supabase Config */}
          <div className="pt-3 border-t border-[var(--app-border)] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowRoleKeys((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-accent)] hover:underline cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>دليل مفاتيح الدخول السريعة ({roleUsers.length})</span>
                {showRoleKeys ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowConfig((v) => !v)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--app-muted)] hover:text-[var(--app-text)] cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>إعدادات Supabase</span>
              </button>
            </div>

            {showRoleKeys && (
              <div className="p-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)]/60 max-h-56 overflow-y-auto divide-y divide-[var(--app-border)]">
                {roleUsers.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => handleQuickFill(acc)}
                    className="w-full py-2 px-2 flex items-center justify-between gap-2 text-right hover:bg-[var(--app-surface)] rounded transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[var(--app-text)] truncate">
                        {stripJobTitleSuffix(acc.displayLabel)}
                      </p>
                      <p className="text-[10px] text-[var(--app-muted)] truncate">
                        {acc.rolePreset === 'field_partner'
                          ? `بوابة الشريك 4B${acc.linkedPartnerCode ? ` · ${acc.linkedPartnerCode}` : ''}`
                          : normalizeDepartmentName(acc.department) || 'الإدارة العامة'}
                      </p>
                    </div>
                    <span
                      className="text-[11px] font-mono tabular-nums text-[var(--app-accent)] shrink-0"
                      dir="ltr"
                    >
                      {acc.username} / {acc.password}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {showConfig && (
              <form
                onSubmit={handleSaveConfig}
                className="space-y-3 pt-3 border-t border-[var(--app-border)]"
              >
                <div>
                  <label
                    htmlFor="login-sb-url"
                    className="block text-xs font-semibold text-[var(--app-muted)] mb-1"
                  >
                    SUPABASE_URL
                  </label>
                  <input
                    id="login-sb-url"
                    type="url"
                    required
                    dir="ltr"
                    value={sbUrl}
                    onChange={(e) => setSbUrl(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] rounded-md text-left"
                  />
                </div>
                <div>
                  <label
                    htmlFor="login-sb-key"
                    className="block text-xs font-semibold text-[var(--app-muted)] mb-1"
                  >
                    SUPABASE_PUBLISHABLE_KEY
                  </label>
                  <input
                    id="login-sb-key"
                    type="text"
                    required
                    dir="ltr"
                    value={sbKey}
                    onChange={(e) => setSbKey(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] rounded-md text-left"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-[var(--app-accent)] hover:opacity-90 text-white text-xs font-semibold rounded-md cursor-pointer"
                  >
                    حفظ الاتصال
                  </button>
                  <button
                    type="button"
                    onClick={handleResetConfig}
                    className="px-3 py-1.5 bg-[var(--app-surface-2)] hover:opacity-80 text-[var(--app-text)] text-xs font-medium rounded-md cursor-pointer"
                  >
                    استعادة الافتراضي
                  </button>
                </div>
                {cfgSaved && (
                  <p className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تم تحديث إعدادات الاتصال بنجاح</span>
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
