export type DigestSeverityMode = 'overdue_only' | 'overdue_and_high' | 'all_urgent';

export interface CriticalDigestItem {
  id: string;
  sourceLabel: string;
  title: string;
  category: string;
  owner: string;
  statusLabel: string;
  dueDate: string;
  daysLeft: number;
  urgency: 'overdue' | 'near' | 'scheduled';
  isHighPriority?: boolean;
}

export interface EmailDigestLogEntry {
  id: string;
  sentAt: string;
  recipientEmail: string;
  itemCount: number;
  overdueCount: number;
  mode: 'smtp' | 'resend' | 'mailto' | 'clipboard' | 'preview';
  statusText: string;
}

export interface EmailDigestSettings {
  enabled: boolean;
  recipientEmail: string;
  sendTime: string;
  minimumSeverity: DigestSeverityMode;
  includeNearDue: boolean;
  includeFinancialDues: boolean;
  lastSentDate: string | null;
  lastSentAt: string | null;
  history: EmailDigestLogEntry[];
}

export interface EmailServiceStatus {
  backendAvailable: boolean;
  configured: boolean;
  provider: 'resend' | 'smtp' | 'none';
}

export interface SendDigestResponse {
  ok: boolean;
  delivered: boolean;
  needsConfig: boolean;
  provider: 'resend' | 'smtp' | 'none' | 'offline';
  subject: string;
  textPreview: string;
  messageId?: string;
  message: string;
  sentAt: string;
}

const EMAIL_DIGEST_SETTINGS_KEY = 'noub_crm_email_digest_settings_v1';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const DEFAULT_EMAIL_DIGEST_SETTINGS: EmailDigestSettings = {
  enabled: false,
  recipientEmail: '',
  sendTime: '09:00',
  minimumSeverity: 'overdue_and_high',
  includeNearDue: true,
  includeFinancialDues: true,
  lastSentDate: null,
  lastSentAt: null,
  history: [],
};

export function isValidEmailAddress(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function getEmailDigestSettings(): EmailDigestSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_EMAIL_DIGEST_SETTINGS };
  try {
    const raw = window.localStorage.getItem(EMAIL_DIGEST_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_EMAIL_DIGEST_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<EmailDigestSettings>;
    return {
      enabled: Boolean(parsed.enabled),
      recipientEmail: typeof parsed.recipientEmail === 'string' ? parsed.recipientEmail : '',
      sendTime: typeof parsed.sendTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(parsed.sendTime)
        ? parsed.sendTime
        : '09:00',
      minimumSeverity:
        parsed.minimumSeverity === 'overdue_only' ||
        parsed.minimumSeverity === 'all_urgent' ||
        parsed.minimumSeverity === 'overdue_and_high'
          ? parsed.minimumSeverity
          : 'overdue_and_high',
      includeNearDue: parsed.includeNearDue !== false,
      includeFinancialDues: parsed.includeFinancialDues !== false,
      lastSentDate: typeof parsed.lastSentDate === 'string' ? parsed.lastSentDate : null,
      lastSentAt: typeof parsed.lastSentAt === 'string' ? parsed.lastSentAt : null,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 12) : [],
    };
  } catch {
    return { ...DEFAULT_EMAIL_DIGEST_SETTINGS };
  }
}

export function saveEmailDigestSettings(settings: EmailDigestSettings): EmailDigestSettings {
  const normalized: EmailDigestSettings = {
    ...settings,
    recipientEmail: settings.recipientEmail.trim().toLowerCase(),
    history: (settings.history || []).slice(0, 12),
  };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(EMAIL_DIGEST_SETTINGS_KEY, JSON.stringify(normalized));
  }
  return normalized;
}

export function resetEmailDigestSettings(): EmailDigestSettings {
  const fresh = { ...DEFAULT_EMAIL_DIGEST_SETTINGS };
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(EMAIL_DIGEST_SETTINGS_KEY, JSON.stringify(fresh));
  }
  return fresh;
}

export function appendEmailDigestLog(
  current: EmailDigestSettings,
  entry: Omit<EmailDigestLogEntry, 'id'>
): EmailDigestSettings {
  const nextHistory: EmailDigestLogEntry[] = [
    { id: `log-${Date.now()}`, ...entry },
    ...(current.history || []),
  ].slice(0, 12);

  const isActualSend = entry.mode === 'smtp' || entry.mode === 'resend' || entry.mode === 'mailto';
  return saveEmailDigestSettings({
    ...current,
    lastSentAt: isActualSend ? entry.sentAt : current.lastSentAt,
    lastSentDate: isActualSend ? getTodayIsoDate() : current.lastSentDate,
    history: nextHistory,
  });
}

export function filterDigestItemsBySettings(
  items: CriticalDigestItem[],
  settings: Pick<EmailDigestSettings, 'minimumSeverity' | 'includeNearDue' | 'includeFinancialDues'>
): CriticalDigestItem[] {
  return items
    .filter((item) => {
      if (!settings.includeFinancialDues && item.category.startsWith('التزام مالي')) {
        return false;
      }
      if (item.daysLeft < 0) return true; // Overdue is always critical
      if (!settings.includeNearDue) return false;
      if (settings.minimumSeverity === 'overdue_only') return false;
      if (settings.minimumSeverity === 'overdue_and_high') {
        return Boolean(item.isHighPriority) || item.daysLeft <= 2;
      }
      return item.urgency === 'near';
    })
    .sort((a, b) => a.daysLeft - b.daysLeft);
}

export function formatLocalDigestText(
  items: CriticalDigestItem[],
  leadDays: number
): { subject: string; body: string } {
  const overdue = items.filter((i) => i.daysLeft < 0);
  const near = items.filter((i) => i.daysLeft >= 0);
  const todayStr = getTodayIsoDate();
  const subject = `[NOUB CRM] الملخص اليومي للمهام الحرجة (${overdue.length} متأخرة · ${near.length} قريبة) - ${todayStr}`;

  const lines: string[] = [
    'منظومة NOUB CRM — الملخص اليومي للمهام الحرجة والمتأخرة',
    `التاريخ: ${todayStr} | نافذة التنبيه المسبق: ${leadDays} أيام`,
    `المتأخرة: ${overdue.length} | القريبة الحرجة: ${near.length}`,
    '--------------------------------------------------',
  ];

  if (items.length === 0) {
    lines.push('لا توجد مهام متأخرة أو حرجة تستدعي التنبيه اليوم.');
  } else {
    items.forEach((item, index) => {
      const countdown =
        item.daysLeft < 0
          ? `متأخرة بـ ${Math.abs(item.daysLeft)} يوم`
          : item.daysLeft === 0
            ? 'تستحق اليوم'
            : `متبقي ${item.daysLeft} يوم`;
      lines.push(
        `${index + 1}. ${item.title} (${countdown})`,
        `   المصدر: ${item.sourceLabel} | المسؤول: ${item.owner} | الاستحقاق: ${item.dueDate}`
      );
    });
  }

  return { subject, body: lines.join('\n') };
}

export function buildMailtoDigestHref(recipientEmail: string, subject: string, body: string): string {
  const safeEmail = recipientEmail.replace(/[\r\n\s]+/g, '');
  if (!isValidEmailAddress(safeEmail)) return '#';
  const params = new URLSearchParams({
    subject,
    body: body.slice(0, 1800),
  });
  return `mailto:${encodeURIComponent(safeEmail)}?${params.toString()}`;
}

export async function fetchEmailServiceStatus(): Promise<EmailServiceStatus> {
  try {
    const res = await fetch('/api/notifications/status', {
      headers: { 'X-Requested-With': 'NOUB-CRM' },
    });
    if (!res.ok) {
      return { backendAvailable: false, configured: false, provider: 'none' };
    }
    const data = (await res.json()) as Partial<EmailServiceStatus>;
    return {
      backendAvailable: Boolean(data.backendAvailable),
      configured: Boolean(data.configured),
      provider:
        data.provider === 'resend' || data.provider === 'smtp' ? data.provider : 'none',
    };
  } catch {
    return { backendAvailable: false, configured: false, provider: 'none' };
  }
}

export async function syncEmailScheduleWithBackend(
  settings: EmailDigestSettings,
  leadDays: number,
  items: CriticalDigestItem[]
): Promise<EmailServiceStatus> {
  try {
    const res = await fetch('/api/notifications/schedule', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'NOUB-CRM',
      },
      body: JSON.stringify({
        enabled: settings.enabled,
        recipientEmail: settings.recipientEmail,
        sendTime: settings.sendTime,
        leadDays,
        includeNearDue: settings.includeNearDue,
        includeFinancialDues: settings.includeFinancialDues,
        minimumSeverity: settings.minimumSeverity,
        items: items.slice(0, 100),
      }),
    });
    if (!res.ok) {
      return { backendAvailable: false, configured: false, provider: 'none' };
    }
    const data = (await res.json()) as { configured?: boolean; provider?: 'resend' | 'smtp' | 'none' };
    return {
      backendAvailable: true,
      configured: Boolean(data.configured),
      provider: data.provider === 'resend' || data.provider === 'smtp' ? data.provider : 'none',
    };
  } catch {
    return { backendAvailable: false, configured: false, provider: 'none' };
  }
}

export async function sendDailyEmailDigest(
  recipientEmail: string,
  items: CriticalDigestItem[],
  leadDays: number
): Promise<SendDigestResponse> {
  const localPreview = formatLocalDigestText(items, leadDays);
  try {
    const res = await fetch('/api/notifications/send-digest', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'NOUB-CRM',
      },
      body: JSON.stringify({
        recipientEmail: recipientEmail.trim().toLowerCase(),
        leadDays,
        items: items.slice(0, 100),
      }),
    });

    const data = (await res.json().catch(() => ({}))) as Partial<SendDigestResponse> & {
      error?: string;
    };

    if (!res.ok) {
      return {
        ok: false,
        delivered: false,
        needsConfig: false,
        provider: 'none',
        subject: localPreview.subject,
        textPreview: localPreview.body,
        message: data.error || `تعذر الإرسال (${res.status})`,
        sentAt: new Date().toISOString(),
      };
    }

    return {
      ok: Boolean(data.ok),
      delivered: Boolean(data.delivered),
      needsConfig: Boolean(data.needsConfig),
      provider: data.provider || 'none',
      subject: data.subject || localPreview.subject,
      textPreview: data.textPreview || localPreview.body,
      messageId: data.messageId,
      message: data.message || 'تم تجهيز الملخص البريدي.',
      sentAt: data.sentAt || new Date().toISOString(),
    };
  } catch {
    return {
      ok: true,
      delivered: false,
      needsConfig: true,
      provider: 'offline',
      subject: localPreview.subject,
      textPreview: localPreview.body,
      message: 'الاستضافة الحالية ثابتة (بدون خادم بريد). يمكنك إرسال الملخص مباشرة عبر تطبيق البريد أو نسخه.',
      sentAt: new Date().toISOString(),
    };
  }
}
