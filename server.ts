import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);

interface DigestItemInput {
  sourceLabel: string;
  title: string;
  category: string;
  owner: string;
  statusLabel: string;
  dueDate: string;
  daysLeft: number;
  urgency: 'overdue' | 'near' | 'scheduled';
}

interface DigestScheduleState {
  enabled: boolean;
  recipientEmail: string;
  sendTime: string;
  leadDays: number;
  includeNearDue: boolean;
  includeFinancialDues: boolean;
  minimumSeverity: 'overdue_only' | 'overdue_and_high' | 'all_urgent';
  items: DigestItemInput[];
  lastSentDate: string | null;
  lastSentAt: string | null;
  updatedAt: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeLine(value: unknown, maxLen = 200): string {
  return String(value ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeItems(rawItems: unknown): DigestItemInput[] {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.slice(0, 100).map((item) => {
    const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const urgencyRaw = String(obj.urgency || 'overdue');
    const urgency: DigestItemInput['urgency'] =
      urgencyRaw === 'near' ? 'near' : urgencyRaw === 'scheduled' ? 'scheduled' : 'overdue';
    const days = Number(obj.daysLeft);
    return {
      sourceLabel: sanitizeLine(obj.sourceLabel, 80) || 'مهمة',
      title: sanitizeLine(obj.title, 220) || 'بند بدون عنوان',
      category: sanitizeLine(obj.category, 80) || 'عام',
      owner: sanitizeLine(obj.owner, 120) || 'غير محدد',
      statusLabel: sanitizeLine(obj.statusLabel, 80) || 'معلقة',
      dueDate: sanitizeLine(obj.dueDate, 32) || '-',
      daysLeft: Number.isFinite(days) ? Math.round(days) : 0,
      urgency,
    };
  });
}

function getEmailProviderInfo(): { configured: boolean; provider: 'resend' | 'smtp' | 'none' } {
  if (process.env.RESEND_API_KEY && process.env.RESEND_API_KEY.trim()) {
    return { configured: true, provider: 'resend' };
  }
  if (
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.SMTP_HOST.trim() &&
    process.env.SMTP_USER.trim() &&
    process.env.SMTP_PASS.trim()
  ) {
    return { configured: true, provider: 'smtp' };
  }
  return { configured: false, provider: 'none' };
}

function formatTodayDateIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatCurrentHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function buildDigestText(items: DigestItemInput[], leadDays: number): { subject: string; text: string } {
  const overdue = items.filter((i) => i.daysLeft < 0);
  const near = items.filter((i) => i.daysLeft >= 0);
  const todayStr = formatTodayDateIso();
  const subject = `[NOUB CRM] الملخص اليومي للمهام الحرجة (${overdue.length} متأخرة · ${near.length} قريبة) - ${todayStr}`;

  const lines: string[] = [
    'منظومة NOUB CRM — الملخص اليومي للمهام الحرجة والمتأخرة',
    `التاريخ: ${todayStr}`,
    `نطاق التنبيه المسبق: ${leadDays} أيام`,
    `إجمالي البنود المتأخرة: ${overdue.length} | البنود القريبة الحرجة: ${near.length}`,
    '------------------------------------------------------------',
  ];

  if (items.length === 0) {
    lines.push('لا توجد مهام متأخرة أو حرجة تستحق التنبيه اليوم.');
  } else {
    items.forEach((item, idx) => {
      const countdown =
        item.daysLeft < 0
          ? `متأخرة بـ ${Math.abs(item.daysLeft)} يوم`
          : item.daysLeft === 0
            ? 'تستحق اليوم'
            : `متبقي ${item.daysLeft} يوم`;
      lines.push(
        `${idx + 1}. [${item.urgency === 'overdue' ? 'متأخرة' : 'حرجة'}] ${item.title}`,
        `   المصدر: ${item.sourceLabel} | التصنيف: ${item.category} | المسؤول: ${item.owner}`,
        `   الاستحقاق: ${item.dueDate} (${countdown}) | الحالة: ${item.statusLabel}`
      );
    });
  }

  return { subject, text: lines.join('\n') };
}

function buildDigestHtml(items: DigestItemInput[], leadDays: number): string {
  const overdue = items.filter((i) => i.daysLeft < 0);
  const near = items.filter((i) => i.daysLeft >= 0);
  const todayStr = formatTodayDateIso();

  const rowsHtml =
    items.length === 0
      ? `<tr><td colspan="5" style="padding:16px;text-align:center;color:#047857;">لا توجد مهام متأخرة أو حرجة اليوم.</td></tr>`
      : items
          .map((item) => {
            const isOverdue = item.daysLeft < 0;
            const badgeBg = isOverdue ? '#fee2e2' : '#fef3c7';
            const badgeColor = isOverdue ? '#b91c1c' : '#92400e';
            const countdown =
              item.daysLeft < 0
                ? `متأخرة بـ ${Math.abs(item.daysLeft)} يوم`
                : item.daysLeft === 0
                  ? 'تستحق اليوم'
                  : `متبقي ${item.daysLeft} يوم`;
            return `<tr style="border-bottom:1px solid #e2e8f0;background:${isOverdue ? '#fff5f5' : '#ffffff'};">
              <td style="padding:10px 12px;font-weight:700;color:${isOverdue ? '#991b1b' : '#0f172a'};">${escapeHtml(item.title)}</td>
              <td style="padding:10px 12px;color:#475569;font-size:12px;">${escapeHtml(item.sourceLabel)} · ${escapeHtml(item.category)}</td>
              <td style="padding:10px 12px;color:#334155;font-size:12px;">${escapeHtml(item.owner)}</td>
              <td style="padding:10px 12px;font-family:monospace;direction:ltr;text-align:left;color:#334155;font-size:12px;">${escapeHtml(item.dueDate)}</td>
              <td style="padding:10px 12px;"><span style="display:inline-block;padding:3px 8px;border-radius:6px;background:${badgeBg};color:${badgeColor};font-size:12px;font-weight:700;">${escapeHtml(countdown)}</span></td>
            </tr>`;
          })
          .join('');

  return `<!doctype html>
<html lang="ar" dir="rtl">
<body style="margin:0;padding:24px;background:#f8fafc;font-family:Tahoma,Arial,sans-serif;color:#0f172a;direction:rtl;">
  <div style="max-width:740px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;">
    <div style="background:#1e3a5f;color:#ffffff;padding:20px 24px;">
      <h1 style="margin:0;font-size:18px;">NOUB CRM — الملخص اليومي للمهام الحرجة والمتأخرة</h1>
      <p style="margin:6px 0 0;font-size:12px;color:#cbd5e1;">التاريخ: ${escapeHtml(todayStr)} · نافذة التنبيه: ${escapeHtml(leadDays)} أيام</p>
    </div>
    <div style="padding:18px 24px;display:flex;gap:12px;border-bottom:1px solid #e2e8f0;background:#f8fafc;">
      <div style="padding:10px 14px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#991b1b;font-size:13px;font-weight:700;">
        مهام متأخرة: ${overdue.length}
      </div>
      <div style="padding:10px 14px;border-radius:8px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;font-size:13px;font-weight:700;">
        حرجة / قريبة الاستحقاق: ${near.length}
      </div>
    </div>
    <div style="padding:18px 24px;">
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:#f1f5f9;border-bottom:2px solid #cbd5e1;text-align:right;">
            <th style="padding:10px 12px;">البند / المهمة</th>
            <th style="padding:10px 12px;">المصدر والفئة</th>
            <th style="padding:10px 12px;">المسؤول</th>
            <th style="padding:10px 12px;">تاريخ الاستحقاق</th>
            <th style="padding:10px 12px;">الحالة</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  </div>
</body>
</html>`;
}

async function dispatchDigestEmail(
  recipientEmail: string,
  items: DigestItemInput[],
  leadDays: number
): Promise<{
  delivered: boolean;
  needsConfig: boolean;
  provider: 'resend' | 'smtp' | 'none';
  subject: string;
  textPreview: string;
  messageId?: string;
  message: string;
}> {
  const { subject, text } = buildDigestText(items, leadDays);
  const html = buildDigestHtml(items, leadDays);
  const providerInfo = getEmailProviderInfo();

  if (!providerInfo.configured) {
    return {
      delivered: false,
      needsConfig: true,
      provider: 'none',
      subject,
      textPreview: text,
      message: 'تم تجهيز الملخص اليومي بنجاح. لتفعيل الإرسال التلقائي عبر الخادم أضف بيانات SMTP أو RESEND_API_KEY في إعدادات البيئة، أو استخدم النسخ / تطبيق البريد الآن.',
    };
  }

  const fromAddress = sanitizeLine(process.env.EMAIL_FROM || process.env.SMTP_USER || 'alerts@mashweer.com.eg', 160);

  if (providerInfo.provider === 'resend') {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [recipientEmail],
        subject,
        html,
        text,
      }),
    });

    const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!response.ok) {
      throw new Error(data.message || `فشل الإرسال عبر Resend (${response.status})`);
    }

    return {
      delivered: true,
      needsConfig: false,
      provider: 'resend',
      subject,
      textPreview: text,
      messageId: data.id,
      message: `تم إرسال الملخص اليومي بنجاح إلى ${recipientEmail}`,
    };
  }

  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const info = await transporter.sendMail({
    from: fromAddress,
    to: recipientEmail,
    subject,
    text,
    html,
  });

  return {
    delivered: true,
    needsConfig: false,
    provider: 'smtp',
    subject,
    textPreview: text,
    messageId: info.messageId,
    message: `تم إرسال الملخص اليومي بنجاح إلى ${recipientEmail}`,
  };
}

// Simple per-IP in-memory rate limiter for notification endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(req: Request, maxRequests: number, windowMs: number): boolean {
  const key = req.ip || 'local';
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= maxRequests) return false;
  bucket.count += 1;
  return true;
}

function hasValidClientHeader(req: Request): boolean {
  return req.get('x-requested-with') === 'NOUB-CRM';
}

let activeSchedule: DigestScheduleState | null = null;

interface SmsLogEntry {
  id: string;
  timestamp: string;
  recipient: string;
  sender: string;
  message: string;
  success: boolean;
  rawResponse: string;
  latencyMs: number;
  msgId?: string;
}

const smsLogsStore: SmsLogEntry[] = [];
let totalSmsSentCount = 0;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'noub-crm-meshawir', port: PORT });
  });

  app.post('/api/sms/send', async (req: Request, res: Response) => {
    if (!checkRateLimit(req, 30, 60_000)) {
      res.status(429).json({ error: 'تم تجاوز الحد المسموح للإرسال مؤقتاً.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const recipient = sanitizeLine(body.recipient, 40);
    const message = sanitizeLine(body.message, 1000);
    const sender = sanitizeLine(body.sender || '4B', 30);
    const systemId = sanitizeLine(body.systemId || 'Mashaw1n', 50);
    const apiKey = sanitizeLine(body.apiKey || 'fHu2J7mMPXMUEWv', 100);
    const type = body.type ? String(body.type) : '1';
    const textParam = body.text ? String(body.text) : message;

    if (!recipient || !message) {
      res.status(400).json({ error: 'يرجى إدخال رقم المستلم ونص الرسالة' });
      return;
    }

    const startTime = Date.now();
    try {
      const gatewayUrl = `https://gwe2s.broadnet.me:8443/websmpp/websms?user=${encodeURIComponent(systemId)}&accesskey=${encodeURIComponent(apiKey)}&sid=${encodeURIComponent(sender)}&mno=${encodeURIComponent(recipient)}&type=${type}&text=${encodeURIComponent(textParam)}`;
      
      const gatewayRes = await fetch(gatewayUrl);
      const rawText = await gatewayRes.text();
      const latencyMs = Date.now() - startTime;
      const isSuccess = gatewayRes.ok && !rawText.toLowerCase().includes('error');

      let msgId: string | undefined = undefined;
      const numMatch = rawText.match(/\b\d{15,22}\b/);
      if (numMatch && isSuccess) {
        msgId = numMatch[0];
      }

      totalSmsSentCount += 1;
      const logEntry: SmsLogEntry = {
        id: 'sms_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        timestamp: new Date().toISOString(),
        recipient,
        sender,
        message,
        success: isSuccess,
        rawResponse: rawText,
        latencyMs,
        msgId,
      };
      smsLogsStore.unshift(logEntry);
      if (smsLogsStore.length > 200) smsLogsStore.pop();

      res.json({
        success: isSuccess,
        rawText,
        latency: latencyMs,
        msgId,
      });
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'خطأ في الاتصال بسيرفر BroadNet';
      const latencyMs = Date.now() - startTime;
      const logEntry: SmsLogEntry = {
        id: 'sms_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        timestamp: new Date().toISOString(),
        recipient,
        sender,
        message,
        success: false,
        rawResponse: errorMsg,
        latencyMs,
      };
      smsLogsStore.unshift(logEntry);
      if (smsLogsStore.length > 200) smsLogsStore.pop();

      res.json({
        success: false,
        rawText: errorMsg,
        latency: latencyMs,
      });
    }
  });

  app.get('/api/sms/logs', (_req: Request, res: Response) => {
    res.json({ logs: smsLogsStore, totalCount: totalSmsSentCount });
  });

  app.get('/api/sms/stats', (_req: Request, res: Response) => {
    const successCount = smsLogsStore.filter(l => l.success).length;
    const failCount = smsLogsStore.filter(l => !l.success).length;
    res.json({
      remainingCredit: Math.max(0, 20000 - totalSmsSentCount),
      totalSent: totalSmsSentCount,
      successCount,
      failCount,
      gatewayStatus: 'connected',
    });
  });

  app.get('/api/notifications/status', (_req: Request, res: Response) => {
    const info = getEmailProviderInfo();
    res.json({
      backendAvailable: true,
      configured: info.configured,
      provider: info.provider,
      schedule: activeSchedule
        ? {
            enabled: activeSchedule.enabled,
            recipientEmail: activeSchedule.recipientEmail,
            sendTime: activeSchedule.sendTime,
            leadDays: activeSchedule.leadDays,
            lastSentDate: activeSchedule.lastSentDate,
            lastSentAt: activeSchedule.lastSentAt,
            itemsTracked: activeSchedule.items.length,
          }
        : null,
    });
  });

  app.post('/api/notifications/schedule', (req: Request, res: Response) => {
    if (!hasValidClientHeader(req)) {
      res.status(403).json({ error: 'طلب غير مصرح به.' });
      return;
    }
    if (!checkRateLimit(req, 30, 60_000)) {
      res.status(429).json({ error: 'تم تجاوز الحد المسموح لتحديث الإعدادات مؤقتاً.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const enabled = Boolean(body.enabled);
    const recipientEmail = sanitizeLine(body.recipientEmail, 160).toLowerCase();
    const sendTime = sanitizeLine(body.sendTime || '09:00', 10);
    const leadDaysRaw = Number(body.leadDays);
    const leadDays = Number.isFinite(leadDaysRaw) ? Math.max(1, Math.min(60, Math.round(leadDaysRaw))) : 7;

    if (enabled && !EMAIL_REGEX.test(recipientEmail)) {
      res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح لتفعيل التنبيهات اليومية.' });
      return;
    }
    if (!TIME_REGEX.test(sendTime)) {
      res.status(400).json({ error: 'صيغة وقت الإرسال اليومي غير صحيحة.' });
      return;
    }

    const items = sanitizeItems(body.items);
    const minSevRaw = String(body.minimumSeverity || 'overdue_and_high');
    const minimumSeverity: DigestScheduleState['minimumSeverity'] =
      minSevRaw === 'overdue_only'
        ? 'overdue_only'
        : minSevRaw === 'all_urgent'
          ? 'all_urgent'
          : 'overdue_and_high';

    activeSchedule = {
      enabled,
      recipientEmail,
      sendTime,
      leadDays,
      includeNearDue: body.includeNearDue !== false,
      includeFinancialDues: body.includeFinancialDues !== false,
      minimumSeverity,
      items,
      lastSentDate: activeSchedule?.lastSentDate || null,
      lastSentAt: activeSchedule?.lastSentAt || null,
      updatedAt: new Date().toISOString(),
    };

    const info = getEmailProviderInfo();
    res.json({
      ok: true,
      configured: info.configured,
      provider: info.provider,
      schedule: {
        enabled: activeSchedule.enabled,
        recipientEmail: activeSchedule.recipientEmail,
        sendTime: activeSchedule.sendTime,
        leadDays: activeSchedule.leadDays,
        lastSentDate: activeSchedule.lastSentDate,
        lastSentAt: activeSchedule.lastSentAt,
      },
    });
  });

  app.post('/api/notifications/send-digest', async (req: Request, res: Response) => {
    if (!hasValidClientHeader(req)) {
      res.status(403).json({ error: 'طلب غير مصرح به.' });
      return;
    }
    if (!checkRateLimit(req, 10, 10 * 60_000)) {
      res.status(429).json({ error: 'يرجى الانتظار بضع دقائق قبل إرسال ملخص جديد.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const recipientEmail = sanitizeLine(body.recipientEmail, 160).toLowerCase();
    if (!EMAIL_REGEX.test(recipientEmail)) {
      res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح.' });
      return;
    }

    const leadDaysRaw = Number(body.leadDays);
    const leadDays = Number.isFinite(leadDaysRaw) ? Math.max(1, Math.min(60, Math.round(leadDaysRaw))) : 7;
    const items = sanitizeItems(body.items);

    try {
      const result = await dispatchDigestEmail(recipientEmail, items, leadDays);
      if (result.delivered && activeSchedule) {
        activeSchedule.lastSentDate = formatTodayDateIso();
        activeSchedule.lastSentAt = new Date().toISOString();
      }
      res.json({
        ok: true,
        ...result,
        sentAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'تعذر إرسال الملخص البريدي.';
      res.status(502).json({ error: message });
    }
  });

  // Server-side daily digest scheduler (checks every 60 seconds)
  const schedulerInterval = setInterval(async () => {
    if (!activeSchedule || !activeSchedule.enabled) return;
    if (!EMAIL_REGEX.test(activeSchedule.recipientEmail)) return;
    const info = getEmailProviderInfo();
    if (!info.configured) return;

    const today = formatTodayDateIso();
    if (activeSchedule.lastSentDate === today) return;

    const nowHHMM = formatCurrentHHMM();
    if (nowHHMM < activeSchedule.sendTime) return;
    if (activeSchedule.items.length === 0) return;

    try {
      const result = await dispatchDigestEmail(
        activeSchedule.recipientEmail,
        activeSchedule.items,
        activeSchedule.leadDays
      );
      if (result.delivered) {
        activeSchedule.lastSentDate = today;
        activeSchedule.lastSentAt = new Date().toISOString();
      }
    } catch {
      // Keep running for next scheduled window
    }
  }, 60_000);
  schedulerInterval.unref?.();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`NOUB CRM server running on http://0.0.0.0:${PORT}`);
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`Port ${PORT} is already in use; assuming existing dev server instance is active.`);
      process.exit(0);
    }
    console.error('Server listen error:', err);
    process.exit(1);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
