/**
 * Semantic Color Mapping & Legend for Royal Egyptian & Standard Themes
 * Ensures colors convey consistent operational meaning instead of arbitrary rotation.
 */

export type SemanticTone =
  | 'crimson'
  | 'fuchsia'
  | 'amber'
  | 'blue'
  | 'emerald'
  | 'onyx';

export interface SemanticToneMeta {
  tone: SemanticTone;
  headerClass: string;
  strokeHex: string;
  badgeBgClass: string;
  borderClass: string;
  label: string;
  shortLabel: string;
}

export const SEMANTIC_TONE_MAP: Record<SemanticTone, SemanticToneMeta> = {
  crimson: {
    tone: 'crimson',
    headerClass: 'royal-card-header-crimson',
    strokeHex: '#B71919',
    badgeBgClass: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/35',
    borderClass: 'border-rose-500/45',
    label: 'خطر / حرج / متأخر / مرفوض',
    shortLabel: 'حرج / متأخر',
  },
  fuchsia: {
    tone: 'fuchsia',
    headerClass: 'royal-card-header-fuchsia',
    strokeHex: '#9D174D',
    badgeBgClass: 'bg-pink-500/12 text-pink-800 dark:text-pink-300 border-pink-500/35',
    borderClass: 'border-pink-500/45',
    label: 'قرار عاجل / أولوية عالية / بانتظار التوقيع',
    shortLabel: 'عاجل / أولوية عالية',
  },
  amber: {
    tone: 'amber',
    headerClass: 'royal-card-header-amber',
    strokeHex: '#B45309',
    badgeBgClass: 'bg-amber-500/14 text-amber-800 dark:text-amber-300 border-amber-500/35',
    borderClass: 'border-amber-500/45',
    label: 'جاري التنفيذ / قيد المراجعة / يحتاج متابعة',
    shortLabel: 'جاري / قيد المراجعة',
  },
  blue: {
    tone: 'blue',
    headerClass: 'royal-card-header-blue',
    strokeHex: '#07558B',
    badgeBgClass: 'bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/35',
    borderClass: 'border-sky-500/45',
    label: 'مخطط / جديد / لم يبدأ بعد',
    shortLabel: 'جديد / مخطط',
  },
  emerald: {
    tone: 'emerald',
    headerClass: 'royal-card-header-emerald',
    strokeHex: '#08734A',
    badgeBgClass: 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/35',
    borderClass: 'border-emerald-500/45',
    label: 'مكتمل / معتمد / ساري / تم الحل',
    shortLabel: 'مكتمل / معتمد',
  },
  onyx: {
    tone: 'onyx',
    headerClass: 'royal-card-header-onyx',
    strokeHex: '#334155',
    badgeBgClass: 'bg-slate-500/12 text-slate-700 dark:text-slate-300 border-slate-500/35',
    borderClass: 'border-slate-500/40',
    label: 'ملغي / مغلق / متوقف / مؤرشف',
    shortLabel: 'ملغي / مغلق',
  },
};

export const SEMANTIC_COLOR_LEGEND: SemanticToneMeta[] = [
  SEMANTIC_TONE_MAP.crimson,
  SEMANTIC_TONE_MAP.fuchsia,
  SEMANTIC_TONE_MAP.amber,
  SEMANTIC_TONE_MAP.blue,
  SEMANTIC_TONE_MAP.emerald,
  SEMANTIC_TONE_MAP.onyx,
];

export function getCairoTodayIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getSemanticToneForTask(params: {
  status?: string | null;
  priority?: string | null;
  dueDate?: string | null;
  todayIso?: string;
}): SemanticToneMeta {
  const st = String(params.status || '').trim();
  const pr = String(params.priority || '').trim();
  const due = String(params.dueDate || '').trim();
  const today = params.todayIso || getCairoTodayIso();

  if (st === 'ملغي' || st === 'مغلق' || st === 'مؤرشف') {
    return SEMANTIC_TONE_MAP.onyx;
  }
  if (st === 'مكتمل' || st === 'تم الحل' || st === 'تم النشر' || st === 'معتمد نهائياً') {
    return SEMANTIC_TONE_MAP.emerald;
  }
  const isOverdue = /^\d{4}-\d{2}-\d{2}$/.test(due) && due < today;
  if (isOverdue || pr === 'حرجة' || st === 'متوقف' || st === 'مصعّد' || st === 'مرفوض') {
    return SEMANTIC_TONE_MAP.crimson;
  }
  if (pr === 'عالية' || st === 'يحتاج متابعة' || st === 'بانتظار التوقيع') {
    return SEMANTIC_TONE_MAP.fuchsia;
  }
  if (st === 'جاري' || st === 'قيد المتابعة' || st === 'قيد المراجعة' || st === 'جاري التجهيز' || st === 'مُعاد للمراجعة') {
    return SEMANTIC_TONE_MAP.amber;
  }
  return SEMANTIC_TONE_MAP.blue;
}

export function getSemanticToneForStatus(params: {
  status?: string | null;
  priority?: string | null;
  expiryDate?: string | null;
  todayIso?: string;
}): SemanticToneMeta {
  const st = String(params.status || '').trim();
  const pr = String(params.priority || '').trim();
  const exp = String(params.expiryDate || '').trim();
  const today = params.todayIso || getCairoTodayIso();

  if (st === 'ملغي' || st === 'مغلق' || st === 'مؤرشف') {
    return SEMANTIC_TONE_MAP.onyx;
  }
  if (
    st === 'مكتمل' ||
    st === 'معتمد نهائياً' ||
    st === 'ساري' ||
    st === 'تم الحل' ||
    st === 'تم النشر' ||
    st === 'مدفوع' ||
    st === 'معتمد'
  ) {
    return SEMANTIC_TONE_MAP.emerald;
  }
  if (
    st === 'مصعّد' ||
    st === 'مرفوض' ||
    st === 'قريب الانتهاء' ||
    st === 'متوقف' ||
    pr === 'حرجة'
  ) {
    return SEMANTIC_TONE_MAP.crimson;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(exp) && exp <= today) {
    return SEMANTIC_TONE_MAP.crimson;
  }
  if (
    st === 'بانتظار التوقيع' ||
    st === 'معتمد للنشر' ||
    st === 'معتمد مالياً' ||
    pr === 'عالية'
  ) {
    return SEMANTIC_TONE_MAP.fuchsia;
  }
  if (
    st === 'قيد المراجعة' ||
    st === 'قيد المتابعة' ||
    st === 'في انتظار الموافقة' ||
    st === 'مُعاد للمراجعة' ||
    st === 'جاري التجهيز' ||
    st === 'جاري' ||
    st === 'معلق'
  ) {
    return SEMANTIC_TONE_MAP.amber;
  }
  return SEMANTIC_TONE_MAP.blue;
}
