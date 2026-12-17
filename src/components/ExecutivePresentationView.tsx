import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  FileDown,
  Handshake,
  Laptop,
  Layers,
  Mail,
  Maximize2,
  Megaphone,
  Minimize2,
  Pencil,
  PhoneCall,
  Printer,
  QrCode,
  RotateCcw,
  Server,
  ShieldCheck,
  Smartphone,
  Store,
  Ticket,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { toJpeg } from 'html-to-image';
import { jsPDF } from 'jspdf';
import waveCallsImg from '../assets/images/grandstream_wave_calls_1797380182853.jpg';
import {
  fetchCompanySettings,
  fetchOwnerBriefingOverrides,
  listTableRows,
  loadInfraHandoverTimeline,
  loadPartnersRegistry,
  saveOwnerBriefingOverrides,
} from '../lib/dataService';
import type {
  AppRecord,
  AppUserAccount,
  CompanySettings,
  InfraHandoverStep,
  PartnerRecord,
  TeamRecord,
} from '../types/crm';

interface ExecutivePresentationViewProps {
  currentUser: AppUserAccount;
  onExit: () => void;
}

interface BriefingEditContextValue {
  editMode: boolean;
  overrides: Record<string, string>;
  resetEpoch: number;
  updateDraft: (id: string, val: string) => void;
  commitText: (id: string, val: string, defaultValue: string) => void;
}

const BriefingEditContext = createContext<BriefingEditContextValue>({
  editMode: false,
  overrides: {},
  resetEpoch: 0,
  updateDraft: () => {},
  commitText: () => {},
});

interface EditableTextProps {
  id: string;
  defaultValue: string;
  className?: string;
  dir?: 'rtl' | 'ltr';
  multiline?: boolean;
  darkBg?: boolean;
}

const EditableText: React.FC<EditableTextProps> = ({
  id,
  defaultValue,
  className = '',
  dir,
  multiline = false,
  darkBg = false,
}) => {
  const { editMode, overrides, resetEpoch, updateDraft, commitText } = useContext(BriefingEditContext);
  const currentValue = overrides[id] !== undefined ? overrides[id] : defaultValue;

  if (!editMode) {
    return (
      <span className={`${multiline ? 'whitespace-pre-line ' : ''}${className}`} dir={dir}>
        {currentValue}
      </span>
    );
  }

  return (
    <span
      key={`${id}:${resetEpoch}`}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={id}
      dir={dir}
      title="انقر لتعديل النص مباشرة"
      onInput={(e) => {
        const raw = (e.currentTarget.innerText || '').replace(/\r/g, '');
        updateDraft(id, multiline ? raw : raw.replace(/\n/g, ' '));
      }}
      onBlur={(e) => {
        const raw = (e.currentTarget.innerText || '').replace(/\r/g, '');
        const cleaned = multiline ? raw.trimEnd() : raw.replace(/\n+/g, ' ').trim();
        commitText(id, cleaned, defaultValue);
      }}
      onKeyDown={(e) => {
        if (!multiline && e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      className={`inline-block min-w-[24px] rounded px-1 -mx-1 cursor-text transition-colors outline-dashed outline-1 ${
        darkBg
          ? 'outline-[#D9A441]/75 hover:bg-white/10 focus:outline-solid focus:outline-2 focus:outline-[#D9A441] focus:bg-[#0A3D62] focus:text-white'
          : 'outline-[#D9A441] hover:bg-[#FFF9EB] focus:outline-solid focus:outline-2 focus:outline-[#07558B] focus:bg-white focus:text-[#062F4A]'
      } ${multiline ? 'whitespace-pre-line ' : ''}${className}`}
    >
      {currentValue}
    </span>
  );
};

const DEPT_ORDER: Record<string, number> = {
  'الإدارة التنفيذية': 1,
  'الإدارة المالية': 2,
  'الشؤون القانونية': 3,
  'المحاسبة القانونية': 4,
  'إدارة العمليات': 5,
  'التسويق والدعاية': 6,
  'إدارة التكنولوجيا': 7,
  'خدمة العملاء': 8,
};

const SLIDE_TITLES = [
  'الغلاف والملخص التنفيذي',
  'موقف تطبيق 4B الموحد',
  'جاهزية المقر والبنية التحتية',
  'فريق العمل المعيّن والمكاتب الاستشارية',
  'قائمة التعيينات والمرشحون',
  'توزيع العتاد والإيميلات وغرفة السيرفرات',
  'منظومة الاتصالات وتحويلات Wave',
  'ترخيص LTRA وخطوات انطلاق 21 يناير',
  'شركاء الفحص والورش وبوابة الـ CRM (جاهز الآن)',
  'شركاء الترويج والرحلات مسبقة الدفع (لمبادا وكازيون)',
  'المصاريف القادمة والتزامات أول يناير',
];

const APP_STAGES_SUMMARY = [
  {
    name: 'التخطيط والمتطلبات',
    pct: 95,
    statusLabel: 'مكتمل تقريباً',
    tone: 'bg-[#08734A]',
    textTone: 'text-[#08734A]',
  },
  {
    name: 'التصميم وتجربة الاستخدام',
    pct: 90,
    statusLabel: 'معتمد وجاري اللمسات الأخيرة',
    tone: 'bg-[#07558B]',
    textTone: 'text-[#07558B]',
  },
  {
    name: 'التطوير والبناء البرمجي',
    pct: 85,
    statusLabel: 'متقدم — قيد الإغلاق',
    tone: 'bg-[#07558B]',
    textTone: 'text-[#07558B]',
  },
  {
    name: 'الاختبار والجودة',
    pct: 65,
    statusLabel: 'بدأ فعلياً (تجارب حية)',
    tone: 'bg-[#D9A441]',
    textTone: 'text-[#92400E]',
  },
  {
    name: 'الإطلاق والتشغيل العام (مستهدف 21 يناير)',
    pct: 0,
    statusLabel: 'لم يبدأ بعد',
    tone: 'bg-slate-400',
    textTone: 'text-[#53677A]',
  },
];

const HQ_COMPLETED_TEN_ITEMS = [
  'غرفة السيرفرات المستقلة وكابينة الراك Perla 27U وتمديد 48 نقطة شبكة Cat6',
  'تشغيل السويتش الرئيسي Cisco 3850 وسيرفر Dell R640 داخل غرفة السيرفرات',
  'تشغيل محطتي HP Z440 #1 و#2 ولابتوب ZBook وأجهزة الإدارة بمكتب التكنولوجيا والمكاتب',
  'ربط راوتر وفايروول TP-Link ER8411 (8411) مع خطّي أرضي و2× ADSL ومغذيات السنترال',
  'تشغيل راوتر Vodafone 5G (الشريحة الأولى) كخط طوارئ وتوزيع أحمال',
  'توفير 3 خطوط محمول فودافون مشتراة ومخصصة لحسابات WhatsApp Business وMeta Business للتطبيقات',
  'تشغيل سنترال Grandstream 604A وتطبيق Wave للتحويلات والمكالمات الداخلية والخارجية',
  'تفعيل سحابة WE Cloud وحماية F5 WAF و7 رخص SSL VPN للتطبيق والربط الآمن',
  'تفعيل بوابة BroadNet SMS بحزمة 20,000 رسالة OTP وبث',
  'تفعيل النطاق الرسمي mashawer.com.eg والاستضافة Host1 والبريد المؤسسي',
];

const ASSET_EMAIL_MATRIX = [
  {
    person: 'هاني',
    dept: 'الإدارة المالية',
    ext: '200',
    devices: 'لابتوب Dell 3550',
    emails: ['finance@mashawer.com.eg'],
    notes: 'المدير المالي واعتماد الفواتير والضرائب والتسويات + Wave 200',
  },
  {
    person: 'موفق',
    dept: 'إدارة العمليات',
    ext: '701',
    devices: 'لابتوب Dell 3550',
    emails: ['support@mashawer.com.eg'],
    notes: 'قائد التشغيل الميداني واستقطاب الكباتن والدعم + Wave 701',
  },
  {
    person: 'عمرو',
    dept: 'إدارة العمليات',
    ext: '700',
    devices: 'لابتوب Dell 3550',
    emails: ['operations@mashawer.com.eg'],
    notes: 'قائد أسطول 4B وتشغيل التطبيق والشركاء + Wave 700',
  },
  {
    person: 'سامح',
    dept: 'إدارة التكنولوجيا',
    ext: '400',
    devices: 'لابتوب HP ZBook + محطة عمل HP Z440 #2 (بمكتب التكنولوجيا)',
    emails: ['admin@mashawer.com.eg', 'info@mashawer.com.eg'],
    notes: 'إدارة التكنولوجيا والأنظمة وبريد الإدارة الرسمي + Wave 400',
  },
  {
    person: 'عماد',
    dept: 'إدارة التكنولوجيا',
    ext: '401',
    devices: 'محطة عمل HP Z440 #1 (بمكتب التكنولوجيا — Proxmox VE)',
    emails: [],
    notes: 'إدارة الراك 27U والشبكة والفايروول ER8411 والسنترال 604A + Wave 401',
  },
  {
    person: 'أحمد عبيد',
    dept: 'إدارة التكنولوجيا',
    ext: '402',
    devices: 'جهاز مكتبي Dell OptiPlex',
    emails: [],
    notes: 'الدعم التقني وفحص النسخ والتجارب الميدانية + Wave 402',
  },
];

const VOIP_SECTOR_DIRECTORY = [
  {
    sector: 'الإدارة التنفيذية والمالية والقانونية',
    range: '100 · 200+ · 300',
    members: [
      { ext: '100', name: 'فهد', role: 'الإدارة التنفيذية', active: true },
      { ext: '200', name: 'هاني (ونطاق 201–202+)', role: 'الإدارة المالية', active: true },
      { ext: '300', name: 'مكتب أ/ محمد مصطفى', role: 'الشؤون القانونية', active: true },
    ],
  },
  {
    sector: 'إدارة التكنولوجيا (أربعميات)',
    range: '400 – 403',
    members: [
      { ext: '400', name: 'سامح', role: 'إدارة التكنولوجيا', active: true },
      { ext: '401', name: 'عماد', role: 'النظم والشبكات والسنترال', active: true },
      { ext: '402', name: 'أحمد عبيد', role: 'الدعم التقني', active: true },
      { ext: '403', name: 'مهند هشام رشاد', role: 'قائمة التعيينات (React/Next)', active: false },
    ],
  },
  {
    sector: 'إدارة العمليات (سبعميات)',
    range: '700 – 703',
    members: [
      { ext: '700', name: 'عمرو', role: 'قائد أسطول 4B', active: true },
      { ext: '701', name: 'موفق', role: 'قائد التشغيل الميداني', active: true },
      { ext: '702', name: 'عمر', role: 'تحليل البيانات (تحت إدارة موفق · قيد التعيين)', active: false },
      { ext: '703', name: 'علي', role: 'سوبر كابتن ميداني (ضمن العمليات)', active: false },
    ],
  },
  {
    sector: 'خدمة العملاء والكول سنتر (خمسميات)',
    range: '500 – 503',
    members: [
      { ext: '500', name: 'مصطفى', role: 'مدير الكول سنتر (قيد التعيين)', active: false },
      { ext: '501', name: 'صفاء', role: 'خدمة العملاء (قائمة التعيينات)', active: false },
      { ext: '502', name: 'عهد', role: 'خدمة العملاء (قائمة التعيينات)', active: false },
      { ext: '503', name: 'خالد', role: 'خدمة العملاء (قيد التعيين)', active: false },
    ],
  },
];

function parsePctNumber(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const m = String(raw).match(/\d+/);
  if (!m) return fallback;
  const n = Number(m[0]);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, n));
}

export const ExecutivePresentationView: React.FC<ExecutivePresentationViewProps> = ({
  onExit,
}) => {
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'slide' | 'all'>('slide');
  const [activeSlide, setActiveSlide] = useState(0);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [exportError, setExportError] = useState<string | null>(null);
  const pdfCaptureRef = useRef<HTMLDivElement | null>(null);

  // Direct inline editing state + server persistence
  const [editMode, setEditMode] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [savingStatus, setSavingStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetEpoch, setResetEpoch] = useState(0);
  const liveDraftsRef = useRef<Record<string, string>>({});
  const saveTimerRef = useRef<number | null>(null);

  const [company, setCompany] = useState<CompanySettings | null>(null);
  const [app4B, setApp4B] = useState<AppRecord | null>(null);
  const [teamRows, setTeamRows] = useState<TeamRecord[]>([]);
  const [infraSteps, setInfraSteps] = useState<InfraHandoverStep[]>([]);
  const [partners, setPartners] = useState<PartnerRecord[]>([]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      fetchCompanySettings().catch(() => null),
      listTableRows('apps').catch(() => []),
      listTableRows('team').catch(() => []),
      loadInfraHandoverTimeline().catch(() => []),
      loadPartnersRegistry().catch(() => []),
      fetchOwnerBriefingOverrides().catch(() => ({})),
    ]).then(([cfg, apps, team, infra, prts, savedOverrides]) => {
      if (!mounted) return;
      setCompany(cfg);
      const found4B =
        (apps as AppRecord[]).find((a) => a.id === 'app-4b-unified') ||
        (apps as AppRecord[])[0] ||
        null;
      setApp4B(found4B);
      setTeamRows(team as TeamRecord[]);
      setInfraSteps(
        [...(infra as InfraHandoverStep[])].sort((a, b) => (a.orderNum || 0) - (b.orderNum || 0))
      );
      setPartners(prts as PartnerRecord[]);
      const rawSaved = (savedOverrides || {}) as Record<string, unknown>;
      const migratedOverrides: Record<string, string> = {};
      let dateMigrated = false;
      for (const [k, v] of Object.entries(rawSaved)) {
        if (typeof v !== 'string') continue;
        if (v.includes('15 يناير')) {
          migratedOverrides[k] = v.replace(/15 يناير/g, '21 يناير');
          dateMigrated = true;
        } else {
          migratedOverrides[k] = v;
        }
      }
      setOverrides(migratedOverrides);
      if (dateMigrated) {
        void saveOwnerBriefingOverrides(migratedOverrides);
      }
      setLoading(false);
    });
    return () => {
      mounted = false;
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const persistOverridesNow = useCallback(async (nextMap: Record<string, string>) => {
    setSavingStatus('saving');
    await saveOwnerBriefingOverrides(nextMap);
    setSavingStatus('saved');
    window.setTimeout(() => {
      setSavingStatus((prev) => (prev === 'saved' ? 'idle' : prev));
    }, 2200);
  }, []);

  const updateDraft = useCallback((id: string, val: string) => {
    liveDraftsRef.current[id] = val;
  }, []);

  const commitText = useCallback(
    (id: string, val: string, defaultValue: string) => {
      delete liveDraftsRef.current[id];
      setOverrides((prev) => {
        const next = { ...prev };
        if (val === defaultValue) {
          delete next[id];
        } else {
          next[id] = val;
        }
        if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = window.setTimeout(() => {
          void persistOverridesNow(next);
        }, 250);
        return next;
      });
    },
    [persistOverridesNow]
  );

  const flushActiveEdits = useCallback(async () => {
    if (document.activeElement instanceof HTMLElement && document.activeElement.isContentEditable) {
      document.activeElement.blur();
    }
    const drafts = { ...liveDraftsRef.current };
    liveDraftsRef.current = {};
    let merged = overrides;
    if (Object.keys(drafts).length > 0) {
      merged = { ...overrides, ...drafts };
      setOverrides(merged);
    }
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    await persistOverridesNow(merged);
    return merged;
  }, [overrides, persistOverridesNow]);

  const handleToggleEditMode = async () => {
    if (editMode) {
      await flushActiveEdits();
      setEditMode(false);
      setConfirmReset(false);
    } else {
      setEditMode(true);
    }
  };

  const handleResetAllOverrides = async () => {
    liveDraftsRef.current = {};
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    setOverrides({});
    setResetEpoch((n) => n + 1);
    setConfirmReset(false);
    await persistOverridesNow({});
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (editMode || target?.isContentEditable) return;
      if (viewMode !== 'slide') return;
      if (e.key === 'ArrowLeft') {
        setActiveSlide((prev) => Math.min(SLIDE_TITLES.length - 1, prev + 1));
      } else if (e.key === 'ArrowRight') {
        setActiveSlide((prev) => Math.max(0, prev - 1));
      } else if (e.key === 'Escape') {
        onExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, onExit, editMode]);

  const designPct = 90;
  const buildPct = 85;
  const appStatusLabel = app4B?.status || 'في الفترة التجريبية';

  const effectiveDesignPctBar = parsePctNumber(overrides['s2.left.designPct'], designPct);
  const effectiveBuildPctBar = parsePctNumber(overrides['s2.left.buildPct'], buildPct);

  const infraStats = useMemo(() => {
    const completed = infraSteps.filter((s) => s.status === 'مكتمل');
    return {
      totalSteps: infraSteps.length || 10,
      completed,
    };
  }, [infraSteps]);

  const rosterData = useMemo(() => {
    const itOrder = (person: string) => {
      if (person.includes('سامح')) return 1;
      if (person.includes('عماد')) return 2;
      if (person.includes('عبيد')) return 3;
      if (person.includes('مهند')) return 4;
      return 10;
    };

    const opsOrder = (person: string) => {
      if (person.includes('عمرو')) return 1;
      if (person.includes('موفق')) return 2;
      if (person.includes('عمر')) return 3;
      if (person.includes('علي')) return 4;
      return 10;
    };

    const sortFn = (a: TeamRecord, b: TeamRecord) => {
      const ao = DEPT_ORDER[String(a.level || '').trim()] ?? 50;
      const bo = DEPT_ORDER[String(b.level || '').trim()] ?? 50;
      if (ao !== bo) return ao - bo;
      const dept = String(a.level || '').trim();
      if (dept === 'إدارة العمليات') {
        return opsOrder(String(a.person || '')) - opsOrder(String(b.person || ''));
      }
      return itOrder(String(a.person || '')) - itOrder(String(b.person || ''));
    };

    const appointedAll = teamRows
      .filter((r) => !r.job_status || r.job_status === 'معيّن فعلياً')
      .sort(sortFn);

    const internalAppointed = appointedAll.filter(
      (r) =>
        r.level !== 'الشؤون القانونية' &&
        r.level !== 'المحاسبة القانونية' &&
        !String(r.person || '').includes('مكتب')
    );

    const pending = teamRows
      .filter((r) => r.job_status && r.job_status !== 'معيّن فعلياً')
      .sort(sortFn);

    const appointedByDept = new Map<string, TeamRecord[]>();
    for (const row of internalAppointed) {
      const dept = String(row.level || 'الإدارة').trim();
      const list = appointedByDept.get(dept) || [];
      list.push(row);
      appointedByDept.set(dept, list);
    }

    const pendingByDept = new Map<string, TeamRecord[]>();
    for (const row of pending) {
      const dept = String(row.level || 'الإدارة').trim();
      const list = pendingByDept.get(dept) || [];
      list.push(row);
      pendingByDept.set(dept, list);
    }

    return {
      internalCount: internalAppointed.length || 10,
      pending,
      appointedDepts: Array.from(appointedByDept.entries()),
      pendingDepts: Array.from(pendingByDept.entries()),
    };
  }, [teamRows]);

  const activeFieldPartners = useMemo(() => {
    const allowed = new Set(['prt-mokattam-001', 'prt-perfect-002']);
    const matched = partners.filter((p) => allowed.has(p.id) && (!p.status || p.status === 'active'));
    if (matched.length > 0) return matched;
    return [
      {
        id: 'prt-mokattam-001',
        nameAr: 'ورشة ومركز المقطم لصيانة السيارات',
        governorate: 'القاهرة — المقطم والمعادي',
        categoryId: 'automotive',
      } as PartnerRecord,
      {
        id: 'prt-perfect-002',
        nameAr: 'مغسلة بيرفكت لغسيل السيارات',
        governorate: 'القاهرة — مدينة نصر / محور المشير',
        categoryId: 'community',
      } as PartnerRecord,
    ];
  }, [partners]);

  const reportDate = useMemo(() => {
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date());
    } catch {
      return new Date().toISOString().slice(0, 10);
    }
  }, []);

  const companyDisplayName =
    company?.companyName || company?.legalName || 'مشاوير للمنصات الرقمية';

  const handleDownloadPdf = async () => {
    if (exportingPdf) return;
    setExportError(null);
    await flushActiveEdits();
    setExportingPdf(true);
    setExportProgress('جاري تجهيز الشرائح...');

    try {
      await new Promise((r) => setTimeout(r, 150));
      if (document.fonts?.ready) {
        await document.fonts.ready.catch(() => undefined);
      }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      const container = pdfCaptureRef.current;
      if (!container) {
        throw new Error('تعذر تهيئة حاوية تصدير العرض.');
      }

      const imgs = Array.from(container.querySelectorAll('img'));
      await Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                img.onload = () => resolve();
                img.onerror = () => resolve();
              })
        )
      );

      const slideNodes = Array.from(
        container.querySelectorAll('.exec-pdf-capture-slide')
      ) as HTMLElement[];

      if (slideNodes.length === 0) {
        throw new Error('لم يتم العثور على شرائح جاهزة للتصدير.');
      }

      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 5;
      const drawW = pageW - margin * 2;
      const drawH = pageH - margin * 2;

      for (let i = 0; i < slideNodes.length; i += 1) {
        setExportProgress(`جاري تصدير الشريحة ${i + 1} من ${slideNodes.length}...`);
        const el = slideNodes[i];
        let dataUrl: string;
        try {
          dataUrl = await toJpeg(el, {
            pixelRatio: 2,
            quality: 0.94,
            backgroundColor: '#FBF9F5',
            cacheBust: true,
            width: 1122,
            height: 793,
          });
        } catch {
          dataUrl = await toJpeg(el, {
            pixelRatio: 2,
            quality: 0.94,
            backgroundColor: '#FBF9F5',
            skipFonts: true,
            width: 1122,
            height: 793,
          });
        }

        if (i > 0) {
          pdf.addPage('a4', 'landscape');
        }
        pdf.addImage(dataUrl, 'JPEG', margin, margin, drawW, drawH, undefined, 'FAST');
      }

      setExportProgress('جاري حفظ ملف PDF...');
      pdf.save('4B-Executive-Briefing.pdf');
    } catch (err: any) {
      setExportError(
        err?.message || 'تعذر تنزيل ملف PDF مباشرة؛ يمكنك استخدام زر الطباعة كبديل.'
      );
    } finally {
      setExportingPdf(false);
      setExportProgress('');
    }
  };

  const handleBrowserPrint = async () => {
    await flushActiveEdits();
    setEditMode(false);
    setTimeout(() => window.print(), 100);
  };

  const totalSlidesCount = SLIDE_TITLES.length;

  const renderSlideHeader = (slideNum: number, kicker: string, title: string, dark = false) => (
    <div
      className={`flex items-center justify-between gap-4 pb-2 border-b ${
        dark ? 'border-white/15' : 'border-[#D6CEBE]'
      }`}
    >
      <div className="min-w-0">
        <p
          className={`text-[11px] font-semibold tracking-wide ${
            dark ? 'text-[#D9A441]' : 'text-[#07558B]'
          }`}
        >
          <EditableText id={`s${slideNum}.kicker`} defaultValue={kicker} darkBg={dark} />
        </p>
        <h2
          className={`text-lg sm:text-xl font-bold mt-0.5 leading-snug ${
            dark ? 'text-white' : 'text-[#062F4A]'
          }`}
        >
          <EditableText id={`s${slideNum}.title`} defaultValue={title} darkBg={dark} />
        </h2>
      </div>
      <div className="shrink-0 flex items-center gap-2.5">
        <div className="text-left">
          <p
            className={`text-xs font-mono font-bold tabular-nums ${
              dark ? 'text-[#D9A441]' : 'text-[#062F4A]'
            }`}
            dir="ltr"
          >
            {String(slideNum).padStart(2, '0')} / {String(totalSlidesCount).padStart(2, '0')}
          </p>
          <p className={`text-[10px] mt-0.5 ${dark ? 'text-slate-300' : 'text-[#53677A]'}`}>
            تقرير تنفيذي · 4B
          </p>
        </div>
        <div className="w-11 h-11 rounded-xl bg-white border-2 border-[#D9A441]/80 shadow-sm flex items-center justify-center overflow-hidden shrink-0">
          <img
            src="/assets/aistudio/4B_2b153a4a.png"
            alt="شعار 4B"
            className="w-[200%] h-[200%] max-w-none shrink-0 object-contain"
          />
        </div>
      </div>
    </div>
  );

  const renderSlideFooter = (slideNum: number, dark = false) => (
    <div
      className={`pt-2 mt-auto border-t flex items-center justify-between gap-4 text-[10px] ${
        dark ? 'border-white/15 text-slate-300' : 'border-[#D6CEBE] text-[#53677A]'
      }`}
    >
      <EditableText id={`s${slideNum}.footerLeft`} defaultValue={companyDisplayName} darkBg={dark} />
      <EditableText
        id={`s${slideNum}.footerRight`}
        defaultValue={`الاستعداد للانطلاق الفعلي في 21 يناير · ${reportDate}`}
        darkBg={dark}
      />
    </div>
  );

  const getDeptMemberDisplayTitle = (m: TeamRecord): string => {
    const p = String(m.person || '');
    if (p.includes('عمرو')) return 'قائد أسطول 4B';
    if (p.includes('موفق')) return 'قائد التشغيل الميداني';
    return String(m.title || '');
  };

  const slides: React.ReactNode[] = [
    /* SLIDE 1: LIGHT COVER & EXECUTIVE SUMMARY */
    <div
      key="slide-1"
      className="exec-slide-page bg-gradient-to-br from-[#FFFDF9] via-[#FBF9F5] to-[#F3ECE0] text-[#062F4A] p-6 sm:p-8 flex flex-col justify-between rounded-2xl border-2 border-[#D9A441]/60 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#D6CEBE]">
        <div className="flex items-center gap-3">
          <div className="w-14 h-14 rounded-xl bg-white border-2 border-[#D9A441] shadow-sm flex items-center justify-center overflow-hidden shrink-0">
            <img
              src="/assets/aistudio/4B_2b153a4a.png"
              alt="شعار مشاوير للمنصات الرقمية"
              className="w-[200%] h-[200%] max-w-none shrink-0 object-contain"
            />
          </div>
          <div>
            <p className="text-sm font-extrabold text-[#062F4A]">
              <EditableText id="s1.companyName" defaultValue={companyDisplayName} />
            </p>
            <p className="text-xs text-[#53677A]">
              <EditableText id="s1.hqSubtitle" defaultValue="المقر الرئيسي · المعادي، القاهرة" />
            </p>
          </div>
        </div>
        <div className="text-left">
          <p className="text-xs font-mono text-[#07558B] font-bold tabular-nums" dir="ltr">
            01 / {String(totalSlidesCount).padStart(2, '0')}
          </p>
          <p className="text-[11px] text-[#53677A]">{reportDate}</p>
        </div>
      </div>

      <div className="my-auto py-3 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#D9A441]/50 rounded-xl px-4 py-2.5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#062F4A]">
            <CalendarClock className="w-4 h-4 text-[#B45309]" />
            <EditableText
              id="s1.bannerLabel"
              defaultValue="خطة الانطلاق الفعلي الشامل لتطبيق 4B:"
            />
            <span className="text-[#07558B] underline decoration-[#D9A441] decoration-2 underline-offset-4">
              <EditableText
                id="s1.bannerDate"
                defaultValue="21 يناير (البدء الحقيقي للتشغيل)"
              />
            </span>
          </div>
          <span className="text-[11px] font-bold text-[#08734A]">
            <EditableText
              id="s1.bannerNote"
              defaultValue="جميع التجهيزات الحالية تسير وفق خطة الإغلاق قبل 21 يناير"
            />
          </span>
        </div>

        <div className="max-w-4xl space-y-2">
          <p className="text-xs font-bold text-[#07558B]">
            <EditableText
              id="s1.kicker"
              defaultValue="العرض التنفيذي لموقف المشروع والجاهزية التشغيلية"
            />
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight text-[#062F4A]">
            <EditableText
              id="s1.headline"
              multiline
              defaultValue={'تطبيق 4B في الفترة التجريبية\nاستعداداً للانطلاق الفعلي في 21 يناير'}
            />
          </h1>
          <p className="text-sm text-[#3F5366] leading-relaxed max-w-3xl">
            <EditableText
              id="s1.lead"
              multiline
              defaultValue="ملخص تنفيذي يوضح نسب إنجاز التطبيق الفعلية، جاهزية مقر المعادي (10 بنود مكتملة وبندين قيد التوريد قبل الإطلاق)، الفريق المعيّن والمرشح، توزيع العتاد والتحويلات، المصاريف القريبة، واستكمال متطلبات ترخيص LTRA بنسبة 100%."
            />
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-xl bg-white border border-[#D6CEBE] shadow-sm space-y-1">
            <p className="text-[11px] font-semibold text-[#53677A]">
              <EditableText id="s1.c1.label" defaultValue="تطبيق 4B الموحد" />
            </p>
            <p className="text-lg font-extrabold text-[#07558B]">
              <EditableText id="s1.c1.value" defaultValue={appStatusLabel} />
            </p>
            <p className="text-xs text-[#062F4A] font-mono font-bold tabular-nums">
              <EditableText
                id="s1.c1.sub"
                defaultValue={`تصميم ${designPct}% · بناء ${buildPct}%`}
              />
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-[#D6CEBE] shadow-sm space-y-1">
            <p className="text-[11px] font-semibold text-[#53677A]">
              <EditableText id="s1.c2.label" defaultValue="المقر والبنية التحتية" />
            </p>
            <p className="text-lg font-extrabold text-[#08734A] font-mono tabular-nums">
              <EditableText id="s1.c2.value" defaultValue="10 بنود مكتملة ✓" />
            </p>
            <p className="text-xs text-[#3F5366]">
              <EditableText
                id="s1.c2.sub"
                defaultValue="يتبقى بندان للتوريد + استلام ومراجعة الأكواد"
              />
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-[#D6CEBE] shadow-sm space-y-1">
            <p className="text-[11px] font-semibold text-[#53677A]">
              <EditableText id="s1.c3.label" defaultValue="الفريق والمكاتب المعيّنة" />
            </p>
            <p className="text-lg font-extrabold text-[#062F4A] font-mono tabular-nums">
              <EditableText
                id="s1.c3.value"
                defaultValue={`${rosterData.internalCount} كوادر + مكتبين`}
              />
            </p>
            <p className="text-xs text-[#3F5366] font-mono tabular-nums">
              <EditableText
                id="s1.c3.sub"
                defaultValue={`${rosterData.pending.length} أدوار مرشحة لاستكمال التشغيل`}
              />
            </p>
          </div>

          <div className="p-4 rounded-xl bg-[#EEF8F3] border border-[#08734A]/35 shadow-sm space-y-1">
            <p className="text-[11px] font-semibold text-[#08734A]">
              <EditableText id="s1.c4.label" defaultValue="ترخيص وزارة النقل (LTRA)" />
            </p>
            <p className="text-lg font-extrabold text-[#062F4A] font-mono tabular-nums">
              <EditableText id="s1.c4.value" defaultValue="استكمال 100%" />
            </p>
            <p className="text-xs text-[#08734A] font-semibold">
              <EditableText
                id="s1.c4.sub"
                defaultValue="تم إرسال الخطابات وتسليم مفاتيح السيرفرات"
              />
            </p>
          </div>
        </div>
      </div>

      {renderSlideFooter(1, false)}
    </div>,

    /* SLIDE 2: 4B APP PROGRESS */
    <div
      key="slide-2"
      className="exec-slide-page bg-[#FBF9F5] text-[#062F4A] p-6 sm:p-7 flex flex-col justify-between rounded-2xl border border-[#D6CEBE] shadow-xl"
    >
      {renderSlideHeader(2, 'أولاً · المنتج والمنصة الرقمية', 'تطبيق 4B الموحد — المرحلة الحالية ونسب الإنجاز')}

      <div className="my-auto py-2.5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 p-5 rounded-xl bg-[#062F4A] text-white flex flex-col justify-between space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#D9A441] font-semibold">
                <EditableText id="s2.left.kicker" defaultValue="الحالة التشغيلية الراهنة" darkBg />
              </span>
              <Smartphone className="w-4 h-4 text-[#D9A441]" />
            </div>
            <h3 className="text-2xl font-extrabold text-white">
              <EditableText id="s2.left.status" defaultValue={appStatusLabel} darkBg />
            </h3>
            <p className="text-xs text-slate-200 leading-relaxed">
              <EditableText
                id="s2.left.desc"
                multiline
                darkBg
                defaultValue="تطبيق واحد موحد يجمع واجهات الركاب والكباتن وفئات المركبات وإدارة الرحلات على بنية خوادم سحابية مؤمّنة، ويمر حالياً بالتجارب الحية لضبط الأداء استعداداً للتشغيل الفعلي في 21 يناير."
              />
            </p>
          </div>

          <div className="space-y-3.5 pt-2 border-t border-white/15">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-200">
                  <EditableText
                    id="s2.left.designLabel"
                    defaultValue="التصميم وتجربة الاستخدام (UI/UX)"
                    darkBg
                  />
                </span>
                <span className="font-mono font-bold text-[#D9A441] tabular-nums">
                  <EditableText id="s2.left.designPct" defaultValue={`${designPct}%`} darkBg />
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#D9A441]"
                  style={{ width: `${effectiveDesignPctBar}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-200">
                  <EditableText
                    id="s2.left.buildLabel"
                    defaultValue="البناء البرمجي والأنظمة الخلفية"
                    darkBg
                  />
                </span>
                <span className="font-mono font-bold text-emerald-300 tabular-nums">
                  <EditableText id="s2.left.buildPct" defaultValue={`${buildPct}%`} darkBg />
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-400"
                  style={{ width: `${effectiveBuildPctBar}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-5 rounded-xl bg-white border border-[#EBE6DF] flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2 border-b border-[#F1EDE5] pb-2">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#07558B]" />
              <h3 className="text-sm font-bold text-[#062F4A]">
                <EditableText id="s2.right.title" defaultValue="مسار استلام التطبيق (5 مراحل تنفيذية)" />
              </h3>
            </div>
            <span className="text-[11px] font-semibold text-[#07558B]">
              <EditableText id="s2.right.badge" defaultValue="موقف الإنجاز الفعلي" />
            </span>
          </div>

          <div className="space-y-3">
            {APP_STAGES_SUMMARY.map((st, idx) => {
              const effStagePct = parsePctNumber(overrides[`s2.stage.${idx}.pct`], st.pct);
              return (
                <div key={st.name} className="space-y-1">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-bold text-[#062F4A]">
                      0{idx + 1}.{' '}
                      <EditableText id={`s2.stage.${idx}.name`} defaultValue={st.name} />
                    </span>
                    <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums">
                      <span className={`font-sans font-semibold ${st.textTone}`}>
                        <EditableText id={`s2.stage.${idx}.status`} defaultValue={st.statusLabel} />
                      </span>
                      <span>·</span>
                      <span className="font-bold text-[#062F4A]">
                        <EditableText id={`s2.stage.${idx}.pct`} defaultValue={`${st.pct}%`} />
                      </span>
                    </div>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#EFEAE1] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${st.tone}`}
                      style={{ width: `${effStagePct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-[11px] text-[#53677A] pt-2 border-t border-[#F1EDE5]">
            <EditableText
              id="s2.right.footnote"
              multiline
              defaultValue="تم إكمال 95% من المتطلبات و90% من التصميم و85% من البناء، وبدأت مرحلة الاختبار والجودة (65%) بتجارب ميدانية فعلية، بينما لم تبدأ مرحلة الإطلاق العام بعد (مستهدفة في 21 يناير)."
            />
          </p>
        </div>
      </div>

      {renderSlideFooter(2, false)}
    </div>,

    /* SLIDE 3: MAADI HQ & INFRASTRUCTURE */
    <div
      key="slide-3"
      className="exec-slide-page bg-[#FBF9F5] text-[#062F4A] p-6 sm:p-7 flex flex-col justify-between rounded-2xl border border-[#D6CEBE] shadow-xl"
    >
      {renderSlideHeader(
        3,
        'ثانياً · المقر الرئيسي بالمعادي',
        'جاهزية المقر والبنية التحتية — 10 بنود مكتملة وبندان مطلوبان قبل الإطلاق'
      )}

      <div className="my-auto py-2 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 p-4 rounded-xl bg-white border border-[#EBE6DF] space-y-2">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#F1EDE5]">
            <h3 className="text-sm font-bold text-[#08734A]">
              <EditableText
                id="s3.left.title"
                defaultValue="ما تم تجهيزه وتشغيله فعلياً بالمقر (10 بنود مكتملة)"
              />
            </h3>
            <span className="text-[11px] font-mono font-bold text-[#08734A]">
              <EditableText id="s3.left.badge" defaultValue="10 / 10 ✓" />
            </span>
          </div>

          <ul className="space-y-1 text-[11.5px] text-[#062F4A] leading-snug">
            {HQ_COMPLETED_TEN_ITEMS.map((txt, idx) => (
              <li key={txt} className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#08734A] shrink-0 mt-0.5" />
                <span>
                  <span className="font-mono font-bold text-[#08734A] ml-1">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <EditableText id={`s3.hqItem.${idx}`} defaultValue={txt} />
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-5 p-4 rounded-xl bg-[#F4EFE6] border border-[#D6CEBE] flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#D6CEBE]">
            <h3 className="text-sm font-bold text-[#062F4A]">
              <EditableText
                id="s3.right.title"
                defaultValue="ما زال تحت التوريد والمراجعة قبل الإطلاق"
              />
            </h3>
            <Clock className="w-4 h-4 text-[#B45309]" />
          </div>

          <div className="space-y-2 text-xs">
            <div className="p-2.5 rounded-lg bg-white border border-[#EBE6DF] space-y-1">
              <p className="font-bold text-[#062F4A]">
                <EditableText
                  id="s3.pending.1.title"
                  defaultValue="1. استكمال أجهزة الموظفين وسماعات الكول سنتر"
                />
              </p>
              <p className="text-[11px] text-[#53677A] leading-snug">
                <EditableText
                  id="s3.pending.1.desc"
                  multiline
                  defaultValue="شراء باقي أجهزة الكمبيوتر للموظفين، توريد سماعات الرأس لفريق خدمة العملاء، وتوسعة تحويلات السنترال واستلام خط الفايبر النهائي."
                />
              </p>
            </div>

            <div className="p-2.5 rounded-lg bg-white border border-[#EBE6DF] space-y-1">
              <p className="font-bold text-[#062F4A]">
                <EditableText
                  id="s3.pending.2.title"
                  defaultValue="2. منظومة الطاقة والأمان وتغطية المقر (لم تصل بعد)"
                />
              </p>
              <p className="text-[11px] text-[#53677A] leading-snug">
                <EditableText
                  id="s3.pending.2.desc"
                  multiline
                  defaultValue="توريد وتركيب الـ UPS والـ Generator، طفايات الحريق، أجهزة الإنذار، الكاميرات الأمنية، جهاز البصمة، ونقاط الـ Access Point لتغطية الواي فاي."
                />
              </p>
            </div>

            <div className="p-2.5 rounded-lg bg-[#FFF8EB] border border-[#D9A441]/60 space-y-1">
              <p className="font-bold text-[#92400E]">
                <EditableText
                  id="s3.pending.3.title"
                  defaultValue="3. استلام ومراجعة الأكواد وقاعدة البيانات"
                />
              </p>
              <p className="text-[11px] text-[#78350F] leading-snug font-semibold">
                <EditableText
                  id="s3.pending.3.desc"
                  multiline
                  defaultValue="لم يتم استلام الأكواد المصدرية للتطبيق بعد، ولم تتم مراجعة الأكواد ولا هيكل قاعدة البيانات (Schema) حتى الآن."
                />
              </p>
            </div>

            <div className="p-2 rounded-lg bg-white border border-[#EBE6DF]">
              <p className="font-bold text-[#062F4A] text-[11.5px]">
                <EditableText
                  id="s3.pending.4.title"
                  defaultValue={`4. اختبار الاستقرار 48 ساعة ومحضر التسليم النهائي (${infraStats.completed.length}/${infraStats.totalSteps} محطة)`}
                />
              </p>
            </div>
          </div>
        </div>
      </div>

      {renderSlideFooter(3, false)}
    </div>,

    /* SLIDE 4: APPOINTED TEAM & ADVISORY OFFICES */
    <div
      key="slide-4"
      className="exec-slide-page bg-[#FBF9F5] text-[#062F4A] p-6 sm:p-7 flex flex-col justify-between rounded-2xl border border-[#D6CEBE] shadow-xl"
    >
      {renderSlideHeader(
        4,
        'ثالثاً · الهيكل البشري القائم والمكاتب الاستشارية',
        `فريق العمل المعيّن فعلياً (${rosterData.internalCount} كوادر + المكتب القانوني والمحاسب القانوني)`
      )}

      <div className="my-auto py-2 space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {rosterData.appointedDepts.map(([deptName, members], idx) => (
            <div
              key={deptName}
              className="p-3 rounded-xl bg-white border border-[#EBE6DF] flex flex-col justify-between space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#F1EDE5]">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xs font-mono font-bold text-[#07558B] tabular-nums">
                    0{idx + 1}
                  </span>
                  <h3 className="text-xs sm:text-sm font-bold text-[#062F4A] truncate">
                    <EditableText id={`s4.dept.${idx}.name`} defaultValue={deptName} />
                  </h3>
                </div>
                <span className="text-[10px] font-mono text-[#08734A] font-bold tabular-nums">
                  <EditableText id={`s4.dept.${idx}.count`} defaultValue={`${members.length} معيّن`} />
                </span>
              </div>

              <div className="space-y-1.5">
                {members.map((m) => (
                  <div key={m.id} className="flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-[#062F4A]">
                        <EditableText id={`s4.member.${m.id}.name`} defaultValue={String(m.person || '')} />
                      </p>
                      <p className="text-[11px] text-[#53677A] leading-snug">
                        <EditableText
                          id={`s4.member.${m.id}.title`}
                          defaultValue={getDeptMemberDisplayTitle(m)}
                        />
                      </p>
                    </div>
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#08734A] shrink-0 mt-0.5" />
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* External Advisory Offices */}
          <div className="p-3 rounded-xl bg-[#062F4A] text-white flex flex-col justify-between space-y-1.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/15">
              <div className="flex items-center gap-1.5 min-w-0">
                <Briefcase className="w-3.5 h-3.5 text-[#D9A441] shrink-0" />
                <h3 className="text-xs sm:text-sm font-bold text-[#D9A441] truncate">
                  <EditableText
                    id="s4.advisory.title"
                    defaultValue="المكاتب الاستشارية المعيّنة بأجر"
                    darkBg
                  />
                </h3>
              </div>
              <span className="text-[10px] font-mono text-emerald-300 font-bold">
                <EditableText id="s4.advisory.count" defaultValue="2 مكاتب" darkBg />
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-2 rounded-lg bg-white/8 border border-white/15">
                <p className="font-bold text-white">
                  <EditableText id="s4.advisory.1.name" defaultValue="مكتب أ/ محمد مصطفى" darkBg />
                </p>
                <p className="text-[11px] text-slate-200 mt-0.5">
                  <EditableText
                    id="s4.advisory.1.desc"
                    multiline
                    darkBg
                    defaultValue="المستشار القانوني للشركة — العقود، التراخيص (LTRA)، والشؤون القانونية."
                  />
                </p>
              </div>
              <div className="p-2 rounded-lg bg-white/8 border border-white/15">
                <p className="font-bold text-white">
                  <EditableText id="s4.advisory.2.name" defaultValue="مكتب أ/ محمد زيدان" darkBg />
                </p>
                <p className="text-[11px] text-slate-200 mt-0.5">
                  <EditableText
                    id="s4.advisory.2.desc"
                    multiline
                    darkBg
                    defaultValue="المحاسب القانوني للشركة — المراجعة القانونية، الضرائب، واعتماد الميزانيات بأجر ثابت."
                  />
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-[11px] text-[#53677A]">
          <EditableText
            id="s4.footnote"
            multiline
            defaultValue="ملاحظة تنظيمية: في إدارة العمليات «عمرو» هو قائد أسطول 4B و«موفق» هو قائد التشغيل الميداني، وفي إدارة التكنولوجيا يظهر «سامح» أولاً يليه «عماد» ثم «أحمد عبيد». وتُستكمل قائمة المرشحين مباشرة في الشريحة التالية قبل توزيع العتاد والتحويلات."
          />
        </p>
      </div>

      {renderSlideFooter(4, false)}
    </div>,

    /* SLIDE 5: CANDIDATES & HIRING LIST ROSTER */
    <div
      key="slide-5"
      className="exec-slide-page bg-[#FBF9F5] text-[#062F4A] p-6 sm:p-7 flex flex-col justify-between rounded-2xl border border-[#D6CEBE] shadow-xl"
    >
      {renderSlideHeader(
        5,
        'رابعاً · استكمال التعيينات والأدوار المرشحة',
        'المرشحون والأدوار المحتمل انضمامها للفريق (قبل تحديد التحويلات)'
      )}

      <div className="my-auto py-2.5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 p-4 rounded-xl bg-white border border-[#EBE6DF] space-y-2.5">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F1EDE5]">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#07558B]" />
              <h3 className="text-sm font-bold text-[#062F4A]">
                <EditableText id="s5.cs.title" defaultValue="مرشحو خدمة العملاء والكول سنتر" />
              </h3>
            </div>
            <span className="text-[11px] text-[#B45309] font-bold">
              <EditableText id="s5.cs.badge" defaultValue="غير معيّن رسمياً بعد" />
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {(rosterData.pendingDepts.find(([d]) => d === 'خدمة العملاء')?.[1] || []).map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-lg bg-[#FBF9F5] border border-[#EBE6DF] space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-[#062F4A]">
                    <EditableText id={`s5.cs.${m.id}.name`} defaultValue={String(m.person || '')} />
                  </p>
                  <span className="text-[10px] font-semibold text-[#B45309]">
                    <EditableText
                      id={`s5.cs.${m.id}.status`}
                      defaultValue={String(m.job_status || 'قيد التعيين')}
                    />
                  </span>
                </div>
                <p className="text-xs text-[#53677A]">
                  <EditableText id={`s5.cs.${m.id}.title`} defaultValue={String(m.title || '')} />
                </p>
              </div>
            ))}
          </div>

          <p className="text-[11px] text-[#53677A] pt-1">
            <EditableText
              id="s5.cs.footnote"
              multiline
              defaultValue="مصطفى مرشح لإدارة الكول سنتر، وصفاء وعهد وخالد كفريق خدمة العملاء وتلقي المكالمات."
            />
          </p>
        </div>

        <div className="lg:col-span-6 flex flex-col gap-3 justify-between">
          <div className="p-4 rounded-xl bg-white border border-[#EBE6DF] space-y-2">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#F1EDE5]">
              <h3 className="text-sm font-bold text-[#062F4A]">
                <EditableText id="s5.ops.title" defaultValue="مرشحو إدارة العمليات" />
              </h3>
              <span className="text-[10px] font-bold text-[#07558B]">
                <EditableText id="s5.ops.badge" defaultValue="تحت إدارة العمليات" />
              </span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[#FBF9F5] border border-[#EBE6DF] flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-[#062F4A]">
                    <EditableText id="s5.ops.omar.name" defaultValue="عمر · إدارة العمليات" />
                  </p>
                  <p className="text-[11px] text-[#53677A] mt-0.5">
                    <EditableText
                      id="s5.ops.omar.desc"
                      multiline
                      defaultValue="محلل بيانات (Data Analysis) خاص بإدارة العمليات وسيعمل تحت إدارة موفق."
                    />
                  </p>
                </div>
                <span className="text-[10px] font-semibold text-[#B45309] shrink-0">
                  <EditableText id="s5.ops.omar.status" defaultValue="غير معيّن بعد" />
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-[#FBF9F5] border border-[#EBE6DF] flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-[#062F4A]">
                    <EditableText id="s5.ops.ali.name" defaultValue="علي · إدارة العمليات" />
                  </p>
                  <p className="text-[11px] text-[#53677A] mt-0.5">
                    <EditableText
                      id="s5.ops.ali.desc"
                      multiline
                      defaultValue="سوبر كابتن ميداني خارجي (Super Captain) ضمن إدارة العمليات وليس في التكنولوجيا."
                    />
                  </p>
                </div>
                <span className="text-[10px] font-semibold text-[#B45309] shrink-0">
                  <EditableText id="s5.ops.ali.status" defaultValue="دور مساند" />
                </span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white border border-[#EBE6DF] space-y-2">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#F1EDE5]">
              <h3 className="text-sm font-bold text-[#062F4A]">
                <EditableText id="s5.it.title" defaultValue="مرشحو إدارة التكنولوجيا" />
              </h3>
              <span className="text-[10px] font-bold text-[#08734A]">
                <EditableText id="s5.it.badge" defaultValue="قائمة التعيينات" />
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-[#FBF9F5] border border-[#EBE6DF] flex items-start justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-[#062F4A]">
                  <EditableText
                    id="s5.it.mohanad.name"
                    defaultValue="مهند هشام رشاد · إدارة التكنولوجيا"
                  />
                </p>
                <p className="text-[11px] text-[#53677A] mt-0.5">
                  <EditableText
                    id="s5.it.mohanad.desc"
                    multiline
                    defaultValue="مهندس برمجيات React.js / Next.js وتكنولوجيا المعلومات (ضمن فريق سامح)."
                  />
                </p>
              </div>
              <span className="text-[10px] font-semibold text-[#B45309] shrink-0">
                <EditableText id="s5.it.mohanad.status" defaultValue="على قائمة التعيينات" />
              </span>
            </div>
          </div>
        </div>
      </div>

      {renderSlideFooter(5, false)}
    </div>,

    /* SLIDE 6: HARDWARE, WORKSTATIONS & SERVER ROOM + 4 VODAFONE LINES */
    <div
      key="slide-6"
      className="exec-slide-page bg-[#FBF9F5] text-[#062F4A] p-6 sm:p-7 flex flex-col justify-between rounded-2xl border border-[#D6CEBE] shadow-xl"
    >
      {renderSlideHeader(
        6,
        'خامساً · العتاد وعهدة الموظفين والإيميلات وغرفة السيرفرات',
        'توزيع الأجهزة المسلمة، الإيميلات الرسمية، وتجهيزات غرفة السيرفرات وخطوط فودافون'
      )}

      <div className="my-auto py-2 space-y-2.5">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {ASSET_EMAIL_MATRIX.map((item, idx) => (
            <div
              key={item.person}
              className="p-3 rounded-xl bg-white border border-[#EBE6DF] flex flex-col justify-between space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#F1EDE5]">
                <div>
                  <p className="text-sm font-extrabold text-[#062F4A]">
                    <EditableText id={`s6.asset.${idx}.name`} defaultValue={item.person} />
                  </p>
                  <p className="text-[10px] font-semibold text-[#07558B]">
                    <EditableText id={`s6.asset.${idx}.dept`} defaultValue={item.dept} />
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#062F4A] text-[#D9A441] text-[10px] font-mono font-bold">
                  <EditableText
                    id={`s6.asset.${idx}.ext`}
                    defaultValue={`Wave ${item.ext}`}
                    darkBg
                  />
                </span>
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex items-start gap-1.5">
                  <Laptop className="w-3.5 h-3.5 text-[#08734A] shrink-0 mt-0.5" />
                  <p className="font-bold text-[#062F4A] text-[11.5px] leading-snug">
                    <EditableText id={`s6.asset.${idx}.devices`} defaultValue={item.devices} />
                  </p>
                </div>

                {item.emails.length > 0 && (
                  <div className="flex items-start gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#07558B] shrink-0 mt-0.5" />
                    <div className="flex flex-col text-[10.5px] font-mono text-[#07558B]" dir="ltr">
                      <EditableText
                        id={`s6.asset.${idx}.emails`}
                        dir="ltr"
                        multiline
                        defaultValue={item.emails.join('\n')}
                      />
                    </div>
                  </div>
                )}

                <p className="text-[10px] text-[#53677A] leading-snug">
                  <EditableText id={`s6.asset.${idx}.notes`} defaultValue={item.notes} />
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="p-3 rounded-xl bg-[#062F4A] text-white space-y-1 text-xs">
          <div className="flex items-start gap-2.5">
            <Server className="w-4 h-4 text-[#D9A441] shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold text-[#D9A441]">
                <EditableText
                  id="s6.rack.title"
                  darkBg
                  defaultValue="محتويات غرفة السيرفرات والراك (27U) — بدون محطات Z440 (الموجودة بمكتب التكنولوجيا مع سامح وعماد):"
                />
              </p>
              <p className="text-[11px] text-slate-200 leading-snug">
                <EditableText
                  id="s6.rack.body"
                  multiline
                  darkBg
                  defaultValue="سيرفر Dell R640 + سويتش Cisco 3850 + راوتر وفايروول TP-Link ER8411 (8411) + سنترال Grandstream 604A + الترابط بين الخطّين الأرضيين (0227549801 و 0225177224) وخطّي الـ ADSL + راوتر Vodafone 5G."
                />
              </p>
              <p className="text-[11px] text-emerald-300 font-semibold leading-snug">
                <EditableText
                  id="s6.rack.vodafone"
                  multiline
                  darkBg
                  defaultValue="خطوط فودافون (4 خطوط مشتراة): خط (1) داخل جهاز Vodafone 5G، و3 خطوط مخصصة للتطبيقات لحسابات WhatsApp Business وMeta Business الخاصة بالتطبيقات."
                />
              </p>
            </div>
          </div>
        </div>
      </div>

      {renderSlideFooter(6, false)}
    </div>,

    /* SLIDE 7: VOIP EXTENSIONS PLAN & WAVE PREVIEW */
    <div
      key="slide-7"
      className="exec-slide-page bg-[#FBF9F5] text-[#062F4A] p-6 sm:p-7 flex flex-col justify-between rounded-2xl border border-[#D6CEBE] shadow-xl"
    >
      {renderSlideHeader(
        7,
        'سادساً · منظومة الاتصالات الداخلية والكول سنتر',
        'تخصيص تحويلات السنترال لكل قطاع ولكل مرشح على تطبيق Grandstream Wave'
      )}

      <div className="my-auto py-2 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {VOIP_SECTOR_DIRECTORY.map((grp, si) => (
            <div
              key={grp.sector}
              className="p-2.5 rounded-xl bg-white border border-[#EBE6DF] flex flex-col justify-between space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#F1EDE5]">
                <p className="text-[11.5px] font-bold text-[#062F4A] leading-snug">
                  <EditableText id={`s7.sector.${si}.name`} defaultValue={grp.sector} />
                </p>
                <span className="text-[10px] font-mono font-bold text-[#07558B] shrink-0" dir="ltr">
                  <EditableText id={`s7.sector.${si}.range`} dir="ltr" defaultValue={grp.range} />
                </span>
              </div>
              <div className="space-y-1">
                {grp.members.map((m, mi) => (
                  <div
                    key={m.ext}
                    className="flex items-center justify-between gap-2 text-[11px]"
                  >
                    <div className="min-w-0">
                      <span className="font-bold text-[#062F4A] block">
                        <EditableText
                          id={`s7.sector.${si}.m.${mi}.name`}
                          defaultValue={m.name}
                        />
                      </span>
                      <span className="text-[10px] text-[#53677A] block truncate">
                        <EditableText
                          id={`s7.sector.${si}.m.${mi}.role`}
                          defaultValue={m.role}
                        />
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-mono font-bold text-[10.5px] shrink-0 ${
                        m.active
                          ? 'bg-[#08734A]/10 text-[#08734A] border border-[#08734A]/30'
                          : 'bg-amber-500/10 text-[#B45309] border border-amber-500/30'
                      }`}
                    >
                      <EditableText
                        id={`s7.sector.${si}.m.${mi}.ext`}
                        dir="ltr"
                        defaultValue={m.ext}
                      />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-6 p-3.5 rounded-xl bg-[#062F4A] text-white flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-[#D9A441]" />
              <h3 className="text-xs sm:text-sm font-bold text-white">
                <EditableText
                  id="s7.wave.title"
                  darkBg
                  defaultValue="تطبيق Grandstream Wave Desktop — سجل المكالمات والفائتة"
                />
              </h3>
            </div>
            <span className="text-[10px] font-semibold text-emerald-300">
              <EditableText id="s7.wave.badge" darkBg defaultValue="نطاقات 1xx–7xx" />
            </span>
          </div>

          <div className="rounded-lg overflow-hidden border border-white/20 bg-white">
            <img
              src={waveCallsImg}
              alt="واجهة برنامج Grandstream Wave للمكالمات والمكالمات الفائتة"
              className="w-full h-48 object-cover object-top"
            />
          </div>

          <p className="text-[11px] text-slate-200 leading-relaxed">
            <EditableText
              id="s7.wave.caption"
              multiline
              darkBg
              defaultValue="تم تخصيص نطاق 200، 201، 202+ للإدارة المالية (هاني 200 حالياً)، ونطاق 400–403 للتكنولوجيا، و700–703 للعمليات (بما يشمل عمر وعلي)، و500–503 لفريق خدمة العملاء فور مباشرته."
            />
          </p>
        </div>
      </div>

      {renderSlideFooter(7, false)}
    </div>,

    /* SLIDE 8: STANDALONE LTRA LICENSE (100%) + JAN 15 LAUNCH STEPS */
    <div
      key="slide-8"
      className="exec-slide-page bg-[#FBF9F5] text-[#062F4A] p-6 sm:p-7 flex flex-col justify-between rounded-2xl border border-[#D6CEBE] shadow-xl"
    >
      {renderSlideHeader(
        8,
        'سابعاً · التراخيص القانونية وخطة التدشين',
        'استكمال ترخيص وزارة النقل وجهاز تنظيم النقل (LTRA بنسبة 100%) وخطوات 21 يناير'
      )}

      <div className="my-auto py-2.5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 p-5 rounded-xl bg-[#EEF8F3] border border-[#08734A]/45 flex flex-col justify-between space-y-3">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#08734A]/20">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#08734A]" />
                <h3 className="text-sm sm:text-base font-extrabold text-[#062F4A]">
                  <EditableText
                    id="s8.ltra.title"
                    defaultValue="الترخيص الوحيد للشركة — ترخيص وزارة النقل (LTRA)"
                  />
                </h3>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-[#08734A] text-white text-xs font-mono font-extrabold">
                <EditableText id="s8.ltra.badge" darkBg defaultValue="استكمال 100%" />
              </span>
            </div>

            <p className="text-xs sm:text-[13px] text-[#062F4A] leading-relaxed">
              <EditableText
                id="s8.ltra.desc"
                multiline
                defaultValue="تم بحمد الله استيفاء 100% من جميع متطلبات واشتراطات وزارة النقل وجهاز تنظيم النقل البري الداخلي والدولي (LTRA) دون أي إجراء متبقٍ من جانبنا."
              />
            </p>
          </div>

          <div className="space-y-2 text-xs">
            <div className="p-2.5 rounded-lg bg-white border border-[#08734A]/25 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#08734A] shrink-0 mt-0.5" />
              <EditableText
                id="s8.ltra.pt1"
                defaultValue="إرسال كافة الجوابات والخطابات الرسمية للجهات المعنية بشكل كامل ومعتمد."
              />
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-[#08734A]/25 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#08734A] shrink-0 mt-0.5" />
              <EditableText
                id="s8.ltra.pt2"
                defaultValue="تسليم مفاتيح الوصول الفنية للسيرفر الرسمي في المصرية للاتصالات (WE Cloud)."
              />
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-[#08734A]/25 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#08734A] shrink-0 mt-0.5" />
              <EditableText
                id="s8.ltra.pt3"
                defaultValue="تسليم مفاتيح الوصول للبيئة التجريبية الحالية للتحقق والمراجعة الفنية."
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 p-5 rounded-xl bg-[#062F4A] text-white flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/15">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#D9A441]" />
              <h3 className="text-sm sm:text-base font-bold text-[#D9A441]">
                <EditableText
                  id="s8.steps.title"
                  darkBg
                  defaultValue="الخطوات الختامية للانطلاق الفعلي في 21 يناير"
                />
              </h3>
            </div>
            <span className="text-[11px] font-bold text-emerald-300">
              <EditableText id="s8.steps.badge" darkBg defaultValue="خارطة الإطلاق" />
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-lg bg-white/10 border border-white/15 space-y-1">
              <p className="font-bold text-white">
                <EditableText
                  id="s8.step.1.title"
                  darkBg
                  defaultValue="1. إغلاق البندين المتبقيين بالمقر + استلام ومراجعة الأكواد"
                />
              </p>
              <p className="text-[11px] text-slate-200">
                <EditableText
                  id="s8.step.1.desc"
                  multiline
                  darkBg
                  defaultValue="توريد باقي أجهزة الموظفين والسماعات وUPS/الأمان وتغطية الشبكة، واستلام الأكواد المصدرية وقاعدة البيانات (Schema)."
                />
              </p>
            </div>

            <div className="p-3 rounded-lg bg-white/10 border border-white/15 space-y-1">
              <p className="font-bold text-white">
                <EditableText
                  id="s8.step.2.title"
                  darkBg
                  defaultValue="2. استكمال قائمة التعيينات وتفعيل الشراكات"
                />
              </p>
              <p className="text-[11px] text-slate-200">
                <EditableText
                  id="s8.step.2.desc"
                  multiline
                  darkBg
                  defaultValue="مباشرة طاقم الكول سنتر (500–503) ومهند وعمر، وإطلاق حملات الرحلات مسبقة الدفع وQR كازيون."
                />
              </p>
            </div>

            <div className="p-3 rounded-lg bg-white/10 border border-white/15 space-y-1">
              <p className="font-bold text-white">
                <EditableText
                  id="s8.step.3.title"
                  darkBg
                  defaultValue="3. اختبار الاستقرار 48 ساعة والتدشين الرسمي في 21 يناير"
                />
              </p>
              <p className="text-[11px] text-slate-200">
                <EditableText
                  id="s8.step.3.desc"
                  multiline
                  darkBg
                  defaultValue="سداد التزامات أول يناير والسيرفر، وتوقيع محضر التسليم النهائي، وبدء التشغيل الفعلي الشامل."
                />
              </p>
            </div>
          </div>
        </div>
      </div>

      {renderSlideFooter(8, false)}
    </div>,

    /* SLIDE 9: FIELD INSPECTION PARTNERS & READY-NOW CRM WORKSHOP PORTAL */
    <div
      key="slide-9"
      className="exec-slide-page bg-[#FBF9F5] text-[#062F4A] p-6 sm:p-7 flex flex-col justify-between rounded-2xl border border-[#D6CEBE] shadow-xl"
    >
      {renderSlideHeader(
        9,
        'ثامناً · شركاء الفحص والورش وبوابة الـ CRM (جاهز الآن)',
        'نظام الـ CRM وبوابات الورش جاهزان للعمل فوراً لإرسال صور المركبات واعتمادها'
      )}

      <div className="my-auto py-2 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Right/Start: CRM Readiness from tomorrow morning + Workshop & Car Wash Partners */}
        <div className="lg:col-span-6 flex flex-col gap-2.5 justify-between">
          <div className="p-3.5 rounded-xl bg-[#EEF8F3] border border-[#08734A]/45 space-y-2">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#08734A]/20">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#08734A]" />
                <h3 className="text-xs sm:text-sm font-extrabold text-[#062F4A]">
                  <EditableText
                    id="s9.crmReady.title"
                    defaultValue="1. نظام الـ CRM جاهز للعمل من الغد صباحاً"
                  />
                </h3>
              </div>
              <span className="text-[10px] font-bold text-[#08734A] shrink-0">
                <EditableText id="s9.crmReady.badge" defaultValue="مكتمل 100% ✓" />
              </span>
            </div>

            <p className="text-[11.5px] text-[#062F4A] font-semibold leading-snug">
              <EditableText
                id="s9.crmReady.lead"
                multiline
                defaultValue="تم الانتهاء بالكامل من تصميم وبناء نظام الـ CRM وصفحات دخول الشركاء؛ بحيث لو تقرر البدء من الغد صباحاً يستطيع الكباتن التوجه للشركاء وإجراء فحص السيارات فوراً."
              />
            </p>

            <div className="space-y-1 text-[11px] text-[#284256] leading-snug">
              <p>
                <EditableText
                  id="s9.crmReady.b1"
                  defaultValue="• يدخل الشريك (الورشة / المغسلة) بحسابه المستقل ويفحص المركبة فنياً عبر 5 محاور."
                />
              </p>
              <p>
                <EditableText
                  id="s9.crmReady.b2"
                  defaultValue="• يرسل الشريك شكل السيارة وصورها الـ 4 (واجهة، جانب، خلفية، صالون) مباشرة على الـ CRM."
                />
              </p>
              <p>
                <EditableText
                  id="s9.crmReady.b3"
                  defaultValue="• تصل ملفات الفحص فوراً لإدارة العمليات لمراجعة حالة المركبة واعتمادها قبل التشغيل."
                />
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-white border border-[#EBE6DF] space-y-2 flex-1 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#F1EDE5]">
              <div className="flex items-center gap-1.5">
                <Handshake className="w-4 h-4 text-[#08734A]" />
                <h3 className="text-xs sm:text-sm font-bold text-[#062F4A]">
                  <EditableText
                    id="s9.field.title"
                    defaultValue="2. شركاء الفحص والتجهيز الميداني (الورش والمغاسل)"
                  />
                </h3>
              </div>
              <span className="text-[10px] font-mono font-bold text-[#08734A]">
                <EditableText id="s9.field.badge" defaultValue="2 شركاء مفعّلين" />
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {activeFieldPartners.map((p, i) => (
                <div
                  key={p.id}
                  className="p-2.5 rounded-lg bg-[#FBF9F5] border border-[#EBE6DF] space-y-0.5"
                >
                  <p className="font-bold text-[#062F4A] text-[11.5px]">
                    <EditableText
                      id={`s9.field.${i}.name`}
                      defaultValue={`0${i + 1}. ${p.nameAr}`}
                    />
                  </p>
                  <p className="text-[10px] text-[#53677A]">
                    <EditableText
                      id={`s9.field.${i}.gov`}
                      defaultValue={p.governorate || 'القاهرة'}
                    />
                  </p>
                </div>
              ))}
            </div>

            <div className="p-2 rounded-lg bg-[#FBF9F5] border border-[#D6CEBE] text-[10.5px] text-[#3F5366] leading-snug">
              <EditableText
                id="s9.portalNote"
                multiline
                defaultValue="هؤلاء الشركاء مخصصون حصرياً لفحص وتجهيز واعتماد سيارات الكباتن (مستقلين تماماً عن شركاء الترويج التجاري والرحلات مسبقة الدفع في الشريحة التالية)."
              />
            </div>
          </div>
        </div>

        {/* Left/End: Authentic Live-Style Miniature Preview of Our Actual Workshop Portal Page (PartnerPortalView) */}
        <div className="lg:col-span-6 p-3.5 rounded-xl bg-[#062F4A] text-white flex flex-col justify-between space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Store className="w-4 h-4 text-[#D9A441]" />
              <h3 className="text-xs sm:text-sm font-bold text-white">
                <EditableText
                  id="s9.preview.title"
                  darkBg
                  defaultValue="نموذج فعلي من صفحة دخول الورشة المصممة في الـ CRM"
                />
              </h3>
            </div>
            <span className="text-[10px] font-semibold text-emerald-300">
              <EditableText id="s9.preview.badge" darkBg defaultValue="بوابة ورشة المقطم" />
            </span>
          </div>

          {/* Framed Mini UI of PartnerPortalView.tsx */}
          <div className="rounded-xl overflow-hidden border border-white/20 bg-[#F7F5F0] text-[#062F4A] shadow-lg">
            {/* Mini Header */}
            <div className="bg-[#062F4A] text-white px-3 py-2 border-b border-[#D9A441]/40 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-md bg-white border border-[#D9A441]/80 flex items-center justify-center overflow-hidden shrink-0">
                  <img
                    src="/assets/aistudio/4B_2b153a4a.png"
                    alt="4B"
                    className="w-[200%] h-[200%] max-w-none shrink-0 object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold truncate">ورشة المقطم لصيانة السيارات</p>
                  <p className="text-[9px] text-slate-300 font-mono" dir="ltr">
                    PRT-MKT-001 · شريك معتمد
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 text-[9px]">
                <span className="px-2 py-0.5 rounded bg-[#D9A441] text-[#03263B] font-bold">
                  كشف مركبة جديد
                </span>
                <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">سجل فحوصاتي</span>
              </div>
            </div>

            {/* Mini Body */}
            <div className="p-2.5 space-y-2">
              {/* 3 KPIs */}
              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="p-1.5 rounded-lg bg-white border border-[#E5DEC9]">
                  <p className="text-[9px] text-[#53677A]">فحوصات مرسلة</p>
                  <p className="text-xs font-extrabold font-mono text-[#062F4A]">12</p>
                </div>
                <div className="p-1.5 rounded-lg bg-white border border-[#E5DEC9]">
                  <p className="text-[9px] text-[#53677A]">معتمدة للتشغيل</p>
                  <p className="text-xs font-extrabold font-mono text-[#08734A]">9</p>
                </div>
                <div className="p-1.5 rounded-lg bg-white border border-[#E5DEC9]">
                  <p className="text-[9px] text-[#53677A]">بانتظار الإدارة</p>
                  <p className="text-xs font-extrabold font-mono text-[#B45309]">3</p>
                </div>
              </div>

              {/* Split Mini Form + 5-Point Inspection Checklist */}
              <div className="grid grid-cols-2 gap-2 text-[9.5px]">
                <div className="p-2 rounded-lg bg-white border border-[#E5DEC9] space-y-1">
                  <p className="font-bold text-[#07558B] border-b border-[#F1EDE5] pb-0.5">
                    1. بيانات الكابتن والمركبة
                  </p>
                  <div className="space-y-1 text-[#53677A]">
                    <div className="px-1.5 py-0.5 rounded bg-[#FBF9F5] border border-[#EBE6DF]">
                      الفرع: المقطم الرئيسي / المعادي
                    </div>
                    <div className="px-1.5 py-0.5 rounded bg-[#FBF9F5] border border-[#EBE6DF]">
                      الكابتن + اللوحة + الموديل 2024
                    </div>
                    <div className="grid grid-cols-4 gap-1 pt-0.5 text-[8px] text-center">
                      <span className="py-1 rounded bg-[#EEF8F3] text-[#08734A] border border-[#08734A]/30">
                        واجهة ✓
                      </span>
                      <span className="py-1 rounded bg-[#EEF8F3] text-[#08734A] border border-[#08734A]/30">
                        جانب ✓
                      </span>
                      <span className="py-1 rounded bg-[#EEF8F3] text-[#08734A] border border-[#08734A]/30">
                        خلفية ✓
                      </span>
                      <span className="py-1 rounded bg-[#EEF8F3] text-[#08734A] border border-[#08734A]/30">
                        صالون ✓
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-2 rounded-lg bg-white border border-[#E5DEC9] space-y-1">
                  <p className="font-bold text-[#07558B] border-b border-[#F1EDE5] pb-0.5 flex items-center gap-1">
                    <ClipboardCheck className="w-3 h-3 text-[#08734A]" />
                    <span>2. الكشف الفني (5 محاور)</span>
                  </p>
                  <div className="space-y-0.5 text-[#062F4A]">
                    <p>• المحرك ودورة التبريد ✓</p>
                    <p>• المكابح والإطارات والعفشة ✓</p>
                    <p>• التكييف والكهرباء والإضاءة ✓</p>
                    <p>• الهيكل والنظافة والطوارئ ✓</p>
                  </div>
                  <div className="pt-0.5">
                    <span className="block text-center py-1 rounded bg-[#08734A] text-white font-bold text-[9px]">
                      إرسال الكشف لاعتماد 4B
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-200 leading-relaxed">
            <EditableText
              id="s9.preview.caption"
              multiline
              darkBg
              defaultValue="واجهة عملية مخصصة للورشة والمغسلة عبر الـ CRM (بحساب مستقل لكل شريك)، تمنع الولوج لبيانات الشركة الداخلية وتربط صور وتقارير فحص السيارات مباشرة بغرفة العمليات."
            />
          </p>
        </div>
      </div>

      {renderSlideFooter(9, false)}
    </div>,

    /* SLIDE 10: DEDICATED COMMERCIAL / PROMOTIONAL PARTNERS (POST-TRIP-LAUNCH PHASE: LAMBADA PREPAID TRIPS & KAZYON QR) */
    <div
      key="slide-10"
      className="exec-slide-page bg-[#FBF9F5] text-[#062F4A] p-6 sm:p-7 flex flex-col justify-between rounded-2xl border border-[#D6CEBE] shadow-xl"
    >
      {renderSlideHeader(
        10,
        'تاسعاً · شركاء الترويج والانتشار التجاري (بعد بدء الرحلات)',
        'الرحلات مسبقة الدفع (أوشن فودز «لمبادا») ورمز QR فروع «كازيون»'
      )}

      <div className="my-auto py-2 space-y-3">
        <div className="p-3 rounded-xl bg-[#FFF8EB] border border-[#D9A441]/70 flex items-start gap-2.5 text-xs">
          <Megaphone className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
          <p className="text-[#78350F] font-semibold leading-relaxed">
            <EditableText
              id="s10.promo.stageNote"
              multiline
              defaultValue="مرحلة تالية بعد إطلاق الرحلات الفعلية: تم فصل شركاء الترويج والانتشار عن شركاء الفحص بالـ CRM؛ لأننا لم نبدأ تشغيل الرحلات بعد لنبيع رحلات مسبقة، وستنطلق هذه الأفكار بالتوازي مع بدء الحركة الفعلية بعد اعتماد سيارات الكباتن عبر بوابة الورش."
            />
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
          <div className="p-4 sm:p-5 rounded-xl bg-white border border-[#EBE6DF] flex flex-col justify-between space-y-3">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F1EDE5]">
                <div className="flex items-center gap-2">
                  <Ticket className="w-5 h-5 text-[#07558B]" />
                  <h3 className="text-sm sm:text-base font-extrabold text-[#062F4A]">
                    <EditableText
                      id="s10.lambada.title"
                      defaultValue="أوشن فودز «لمبادا» — بيع رحلات مسبقة الدفع"
                    />
                  </h3>
                </div>
                <span className="text-[10px] font-bold text-[#B45309] shrink-0">
                  <EditableText id="s10.lambada.badge" defaultValue="بعد تشغيل الرحلات" />
                </span>
              </div>

              <p className="text-xs text-[#3F5366] leading-relaxed">
                <EditableText
                  id="s10.lambada.desc"
                  multiline
                  defaultValue="فكرة تجارية لبيع رحلات مسبقة الدفع من تطبيق 4B ضمن عروض وحملات منتج «لمبادا» من أوشن فودز، بما يمول رحلات مسبقة ويجذب شريحة واسعة من المستهلكين للتطبيق."
                />
              </p>

              <div className="space-y-1.5 text-xs text-[#062F4A]">
                <div className="p-2.5 rounded-lg bg-[#FBF9F5] border border-[#EBE6DF]">
                  <EditableText
                    id="s10.lambada.p1"
                    multiline
                    defaultValue="• التوقيت العملي: تبدأ عند تشغيل الرحلات الفعلية وتوفر كباتن وسيارات معتمدة في الشارع."
                  />
                </div>
                <div className="p-2.5 rounded-lg bg-[#FBF9F5] border border-[#EBE6DF]">
                  <EditableText
                    id="s10.lambada.p2"
                    multiline
                    defaultValue="• جاهزية الإدارة: منظومة الباقات والكوبونات مسبقة الدفع (B2B) مجهزة فعلياً في الـ CRM لحين التفعيل."
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-5 rounded-xl bg-[#062F4A] text-white flex flex-col justify-between space-y-3">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/15">
                <div className="flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-[#D9A441]" />
                  <h3 className="text-sm sm:text-base font-extrabold text-white">
                    <EditableText
                      id="s10.kazyon.title"
                      defaultValue="مجموعة سوبر ماركت كازيون — رمز QR Code"
                    />
                  </h3>
                </div>
                <span className="text-[10px] font-mono font-bold text-[#D9A441] shrink-0">
                  <EditableText id="s10.kazyon.badge" darkBg defaultValue="+400 فرع بالقاهرة الكبرى" />
                </span>
              </div>

              <p className="text-xs text-slate-200 leading-relaxed">
                <EditableText
                  id="s10.kazyon.desc"
                  multiline
                  darkBg
                  defaultValue="نشر وتثبيت رمز QR Code لتطبيق 4B على أبواب الفروع وبجوار نقاط الدفع (الكاشير) في أكثر من 400 فرع لتحويل حركة المتسوقين إلى تحميلات وطلبات رحلات مباشرة."
                />
              </p>

              <div className="space-y-1.5 text-xs text-slate-100">
                <div className="p-2.5 rounded-lg bg-white/10 border border-white/15">
                  <EditableText
                    id="s10.kazyon.p1"
                    multiline
                    darkBg
                    defaultValue="• نقطة التماس المباشر: استهداف العملاء لحظة خروجهم بالمشتريات لطلب رحلة 4B فوراً."
                  />
                </div>
                <div className="p-2.5 rounded-lg bg-white/10 border border-white/15">
                  <EditableText
                    id="s10.kazyon.p2"
                    multiline
                    darkBg
                    defaultValue="• قياس العائد: متابعة مسح رموز QR وتحويلها إلى رحلات فعلية من لوحة التسويق بالـ CRM فور الإطلاق."
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {renderSlideFooter(10, false)}
    </div>,

    /* SLIDE 11: UPCOMING EXPENSES & JAN 1 COMMITMENTS (~600-650K BREAKDOWN IN LANDSCAPE) */
    <div
      key="slide-11"
      className="exec-slide-page bg-[#FBF9F5] text-[#062F4A] p-6 sm:p-7 flex flex-col justify-between rounded-2xl border border-[#D6CEBE] shadow-xl"
    >
      {renderSlideHeader(
        11,
        'عاشراً · الرؤية المالية والاحتياجات المفصلة',
        'تفصيل الاحتياجات القادمة (فواتير، إيجارات ورواتب، ومشتريات وتجهيزات) حتى 21 يناير'
      )}

      <div className="my-auto py-2.5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-5 p-5 rounded-xl bg-[#062F4A] text-white flex flex-col justify-between space-y-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#D9A441]">
                <EditableText
                  id="s10.left.kicker"
                  darkBg
                  defaultValue="موقف السداد والاحتياجات المالية"
                />
              </span>
              <Wallet className="w-4 h-4 text-[#D9A441]" />
            </div>
            <h3 className="text-lg font-extrabold text-white leading-snug">
              <EditableText
                id="s10.left.heading"
                multiline
                darkBg
                defaultValue="إجمالي الاحتياجات التقديرية المفصلة حتى الانطلاق في 21 يناير"
              />
            </h3>
            <p className="text-[11.5px] text-slate-200 leading-relaxed">
              <EditableText
                id="s10.left.desc"
                multiline
                darkBg
                defaultValue="تم تسديد أجزاء من الفواتير التأسيسية، وتنقسم الاحتياجات القادمة إلى فواتير السيرفر والاتصالات، وإيجارات ومرتبات أول يناير (نحو 350 ألف)، ومشتريات التجهيزات الناقصة والالتزامات التكميلية."
              />
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white/10 border border-[#D9A441]/50 space-y-1.5">
            <p className="text-[11px] text-slate-300">
              <EditableText
                id="s10.left.boxLabel"
                darkBg
                defaultValue="الإجمالي التقديري المجمّع (مفصل بالبنود)"
              />
            </p>
            <p className="text-2xl font-extrabold text-[#D9A441] font-mono tabular-nums">
              <EditableText id="s10.left.boxAmount" darkBg defaultValue="~ 600,000 – 650,000 ج.م" />
            </p>
            <p className="text-[10.5px] text-slate-200 leading-snug">
              <EditableText
                id="s10.left.boxSub"
                darkBg
                defaultValue="350 ألف (فواتير + إيجارات + رواتب) + 250–300 ألف (مشتريات وتجهيزات)"
              />
            </p>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col gap-3 justify-between">
          <div className="p-4 rounded-xl bg-white border border-[#EBE6DF] space-y-2 flex-1">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#F1EDE5]">
              <h3 className="text-sm font-bold text-[#062F4A]">
                <EditableText
                  id="s10.urgent.title"
                  defaultValue="1. احتياجات الفواتير والإيجارات والرواتب والتشغيل العادي"
                />
              </h3>
              <span className="text-xs font-mono font-extrabold text-[#B45309] tabular-nums">
                <EditableText id="s10.urgent.badge" defaultValue="≈ 350,000 ج.م" />
              </span>
            </div>
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[#FFFDF8] border border-[#D9A441]/60 flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-[#062F4A]">
                    <EditableText
                      id="s10.urgent.1.title"
                      defaultValue="أ) احتياجات الفواتير: السيرفر (WE Cloud) + فواتير الاتصالات أول الشهر"
                    />
                  </p>
                  <p className="text-[11px] text-[#53677A] mt-0.5 leading-snug">
                    <EditableText
                      id="s10.urgent.1.desc"
                      multiline
                      defaultValue="فاتورة السيرفرات السحابية خلال 10–15 يوماً + فواتير الاتصالات والإنترنت والتليفونات وخطوط فودافون بداية الشهر الجديد."
                    />
                  </p>
                </div>
                <span className="font-mono font-extrabold text-[#92400E] whitespace-nowrap tabular-nums">
                  <EditableText id="s10.urgent.1.amount" defaultValue="~ 150,000 ج.م" />
                </span>
              </div>

              <div className="p-2.5 rounded-lg bg-[#FBF9F5] border border-[#EBE6DF] flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-[#062F4A]">
                    <EditableText
                      id="s10.urgent.2.title"
                      defaultValue="ب) الإيجارات (50 ألف) والمرتبات (+150 ألف) والمصاريف العادية"
                    />
                  </p>
                  <p className="text-[11px] text-[#53677A] mt-0.5 leading-snug">
                    <EditableText
                      id="s10.urgent.2.desc"
                      multiline
                      defaultValue="إيجارات في حدود 50 ألف + مرتبات قد تتجاوز 150 ألف + مصاريف تشغيلية عادية (ليبلغ مجموع الفواتير والإيجارات والرواتب ~ 350 ألف)."
                    />
                  </p>
                </div>
                <span className="font-mono font-extrabold text-[#062F4A] whitespace-nowrap tabular-nums">
                  <EditableText id="s10.urgent.2.amount" defaultValue="~ 200,000 ج.م" />
                </span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white border border-[#EBE6DF] space-y-1.5">
            <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#F1EDE5]">
              <h3 className="text-sm font-bold text-[#062F4A]">
                <EditableText
                  id="s10.jan1.title"
                  defaultValue="2. احتياجات المشتريات والتجهيزات الناقصة والتزامات المرحلة"
                />
              </h3>
              <span className="text-xs font-mono font-extrabold text-[#08734A] tabular-nums">
                <EditableText id="s10.jan1.badge" defaultValue="250 – 300 ألف ج.م" />
              </span>
            </div>
            <p className="text-[11.5px] text-[#3F5366] leading-relaxed">
              <EditableText
                id="s10.jan1.desc"
                multiline
                defaultValue="توريد الـ UPS والـ Generator ونقاط الـ Access Point وباقي أجهزة الموظفين وسماعات الكول سنتر والكاميرات والبصمة والإنذار وطفايات الحريق، بالإضافة لالتزامات الفترة التكميلية ليصل الإجمالي العام نحو 600–650 ألف ج.م."
              />
            </p>
          </div>
        </div>
      </div>

      {renderSlideFooter(11, false)}
    </div>,
  ];

  const editedCount = Object.keys(overrides).length;

  return (
    <BriefingEditContext.Provider
      value={{ editMode, overrides, resetEpoch, updateDraft, commitText }}
    >
      <div className="exec-deck-root fixed inset-0 z-50 bg-[#0A1623] text-white flex flex-col overflow-hidden">
        {/* Top Presentation Controls Bar */}
        <header className="no-print px-4 sm:px-6 py-3 bg-[#062F4A] border-b border-white/15 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                if (editMode) await flushActiveEdits();
                onExit();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>العودة للنظام</span>
            </button>
            <div className="hidden sm:flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-lg bg-white border border-[#D9A441]/80 flex items-center justify-center overflow-hidden shrink-0">
                <img
                  src="/assets/aistudio/4B_2b153a4a.png"
                  alt="4B"
                  className="w-[200%] h-[200%] max-w-none shrink-0 object-contain"
                />
              </div>
              <div>
                <p className="text-xs font-bold text-white">العرض التنفيذي — {companyDisplayName}</p>
                <p className="text-[10px] text-slate-300">{SLIDE_TITLES[activeSlide]}</p>
              </div>
            </div>
          </div>

          {/* Slide Index Switcher */}
          <div className="flex items-center gap-1 bg-[#03263B] p-1 rounded-xl border border-white/10 overflow-x-auto max-w-full">
            {SLIDE_TITLES.map((title, idx) => (
              <button
                key={title}
                type="button"
                onClick={() => {
                  setViewMode('slide');
                  setActiveSlide(idx);
                }}
                title={title}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  viewMode === 'slide' && activeSlide === idx
                    ? 'bg-[#D9A441] text-[#03263B]'
                    : 'text-slate-300 hover:text-white hover:bg-white/10'
                }`}
              >
                {String(idx + 1).padStart(2, '0')}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={loading}
              onClick={handleToggleEditMode}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                editMode
                  ? 'bg-emerald-400 hover:bg-emerald-300 text-[#03263B]'
                  : 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
              }`}
            >
              {editMode ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>إنهاء التعديل وحفظ</span>
                </>
              ) : (
                <>
                  <Pencil className="w-3.5 h-3.5 text-[#D9A441]" />
                  <span>تعديل النصوص مباشرة</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'slide' ? 'all' : 'slide'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              {viewMode === 'slide' ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-[#D9A441]" />
                  <span>عرض كل الشرائح</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-[#D9A441]" />
                  <span>شريحة بشريحة</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={loading || exportingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#D9A441] hover:bg-[#c89332] disabled:opacity-60 text-[#03263B] text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              <span>{exportingPdf ? exportProgress || 'جاري تجهيز PDF...' : 'تحميل PDF مباشر'}</span>
            </button>

            <button
              type="button"
              onClick={handleBrowserPrint}
              title="طباعة عبر المتصفح"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden md:inline">طباعة</span>
            </button>
          </div>
        </header>

        {/* Inline Edit Help Strip */}
        {(editMode || savingStatus !== 'idle') && (
          <div className="no-print px-4 sm:px-6 py-2 bg-[#041F31] border-b border-[#D9A441]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-slate-200">
              <Pencil className="w-3.5 h-3.5 text-[#D9A441] shrink-0" />
              <span>
                {editMode
                  ? 'وضع تعديل النصوص مفعّل — انقر فوق أي عنوان أو فقرة أو رقم للتعديل، ويُحفظ تلقائياً في المنظومة وينعكس في PDF.'
                  : 'تم حفظ تعديلاتك في العرض بنجاح.'}
              </span>
              {savingStatus === 'saving' && (
                <span className="text-[#D9A441] font-bold">جاري الحفظ...</span>
              )}
              {savingStatus === 'saved' && (
                <span className="text-emerald-400 font-bold">تم الحفظ ✓</span>
              )}
            </div>

            {editedCount > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-300">
                  عدد النصوص المعدّلة: <strong className="text-[#D9A441]">{editedCount}</strong>
                </span>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>استعادة النص الافتراضي</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleResetAllOverrides}
                      className="px-2.5 py-1 rounded bg-red-600 hover:bg-red-500 text-[11px] font-bold text-white cursor-pointer"
                    >
                      تأكيد استعادة الكل؟
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-2 py-1 rounded bg-white/10 text-[11px] text-slate-300 cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {exportError && (
          <div className="no-print px-6 py-2 bg-red-900/90 border-b border-red-500/40 text-xs text-white flex items-center justify-between">
            <span>{exportError}</span>
            <button
              type="button"
              onClick={() => setExportError(null)}
              className="text-xs underline cursor-pointer"
            >
              إغلاق
            </button>
          </div>
        )}

        {/* Main Presentation Stage */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 flex flex-col items-center">
          {loading ? (
            <div className="my-auto text-center space-y-2">
              <p className="text-sm font-bold text-[#D9A441]">جاري تجهيز شرائح العرض التنفيذي...</p>
              <p className="text-xs text-slate-300">يتم سحب الأرقام الفعلية المباشرة من المنظومة</p>
            </div>
          ) : (
            <>
              {viewMode === 'slide' && (
                <div className="no-print w-full max-w-[1160px] my-auto space-y-4">
                  <div className="min-h-[560px] flex flex-col [&>.exec-slide-page]:min-h-[560px]">
                    {slides[activeSlide]}
                  </div>

                  <div className="flex items-center justify-between gap-4 pt-1">
                    <button
                      type="button"
                      disabled={activeSlide === 0}
                      onClick={() => setActiveSlide((s) => Math.max(0, s - 1))}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-bold text-white cursor-pointer"
                    >
                      <ArrowRight className="w-4 h-4" />
                      <span>الشريحة السابقة</span>
                    </button>

                    <p className="text-xs text-slate-300 font-semibold">
                      {SLIDE_TITLES[activeSlide]}
                    </p>

                    <button
                      type="button"
                      disabled={activeSlide === slides.length - 1}
                      onClick={() => setActiveSlide((s) => Math.min(slides.length - 1, s + 1))}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D9A441] hover:bg-[#c89332] disabled:opacity-40 text-xs font-extrabold text-[#03263B] cursor-pointer"
                    >
                      <span>الشريحة التالية</span>
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              <div
                className={`exec-print-all-slides w-full max-w-[1160px] space-y-6 ${
                  viewMode === 'all' ? 'block' : 'hidden print:block'
                }`}
              >
                {slides.map((slide, idx) => (
                  <div
                    key={`print-wrap-${idx}`}
                    className="exec-print-page-wrapper [&>.exec-slide-page]:min-h-[560px]"
                  >
                    {slide}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Dedicated Off-screen Fixed-Size A4 Landscape Capture Container (Always clean non-edit mode) */}
        {exportingPdf && !loading && (
          <BriefingEditContext.Provider
            value={{ editMode: false, overrides, resetEpoch, updateDraft, commitText }}
          >
            <div
              ref={pdfCaptureRef}
              aria-hidden="true"
              className="fixed top-0 -left-[99999px] pointer-events-none z-[-1] w-[1122px] bg-[#FBF9F5]"
              dir="rtl"
            >
              {slides.map((slide, idx) => (
                <div
                  key={`pdf-capture-${idx}`}
                  className="exec-pdf-capture-slide w-[1122px] h-[793px] p-3 bg-[#FBF9F5] flex flex-col [&>.exec-slide-page]:flex-1 [&>.exec-slide-page]:h-full [&>.exec-slide-page]:shadow-none"
                >
                  {slide}
                </div>
              ))}
            </div>
          </BriefingEditContext.Provider>
        )}

        {/* Subtle Bottom Footer */}
        <footer className="no-print px-6 py-2 bg-[#03263B] border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400 shrink-0">
          <span>
            {editMode
              ? 'وضع التعديل: اضغط على أي نص لتعديله مباشرة'
              : 'اضغط الأسهم للتنقل بين الشرائح أو ESC للعودة'}
          </span>
          <button
            type="button"
            disabled={loading || exportingPdf}
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1 text-[#D9A441] hover:underline cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>تنزيل ملف PDF أفقي جاهز للمشاركة ({totalSlidesCount} شريحة)</span>
          </button>
        </footer>
      </div>
    </BriefingEditContext.Provider>
  );
};
