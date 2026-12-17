import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import {
  clearSessionCookie,
  extractRequestToken,
  setSessionCookie,
} from './src/server/cryptoAuth';
import {
  answerArchiveQuestion,
  approveOwnerFinancialRecord,
  authenticateUser,
  buildPopulatedCleanSql,
  changeOwnAccountPassword,
  convertDeliverableToTask,
  convertTaskToDeliverables,
  createOrUpdateUserAccount,
  emitRealtimeEvent,
  executeArchiveAction,
  exportFullRuntimeBackup,
  exportQuestionBankAnswers,
  getCairoTodayIso,
  getOwnerBriefingOverrides,
  getStore,
  getTasksForUser,
  importQuestionBankAnswers,
  isQuickLoginEnabled,
  isSuperAdminUser,
  issueQuickSandboxLogin,
  listQuickLoginAccounts,
  moveCompanyApprovedRecordsToFuture,
  needsInitialAdminSetup,
  renumberCompanyApprovedRecords,
  reorderCompanyApprovedRecords,
  resolveInvoiceCategory,
  resolveSessionUser,
  restoreFromRuntimeBackup,
  revokeSession,
  sanitizeUser,
  saveOwnerBriefingOverrides,
  saveStore,
  setupInitialSuperAdmin,
  splitTaskAssignment,
  subscribeRealtime,
  syncScheduledTaskTransitions,
  triggerAutomatedDistribution,
  triggerFutureProjectsIsolationScan,
  upsertCompanyApprovedRecord,
  zeroAllNonAdminWorkspaces,
  type StoredUser,
} from './src/server/dbStore';
import { extractAllHistoricalArchive } from './src/server/archiveExtractor';
import type { ArchiveActionType, FutureProjectGroup, TaskAssignmentRecord, UnifiedTaskStatus } from './src/types/crm';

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

interface AuthenticatedRequest extends Request {
  authUser?: StoredUser;
  authToken?: string;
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
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function formatCurrentHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function buildDigestText(items: DigestItemInput[], leadDays: number, brandName: string): { subject: string; text: string } {
  const overdue = items.filter((i) => i.daysLeft < 0);
  const near = items.filter((i) => i.daysLeft >= 0);
  const todayStr = formatTodayDateIso();
  const subject = `[${brandName}] الملخص اليومي للمهام الحرجة (${overdue.length} متأخرة · ${near.length} قريبة) - ${todayStr}`;

  const lines: string[] = [
    `منظومة ${brandName} — الملخص اليومي للمهام الحرجة والمتأخرة`,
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

function buildDigestHtml(items: DigestItemInput[], leadDays: number, brandName: string): string {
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
      <h1 style="margin:0;font-size:18px;">${escapeHtml(brandName)} — الملخص اليومي للمهام الحرجة والمتأخرة</h1>
      <p style="margin:6px 0 0;font-size:12px;color:#cbd5e1;">التاريخ: ${escapeHtml(todayStr)} · نافذة التنبيه: ${escapeHtml(leadDays)} أيام</p>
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

async function dispatchDigestEmail(recipientEmail: string, items: DigestItemInput[], leadDays: number) {
  const brandName = getStore().companySettings.companyName || 'NOUB-CRM';
  const { subject, text } = buildDigestText(items, leadDays, brandName);
  const html = buildDigestHtml(items, leadDays, brandName);
  const providerInfo = getEmailProviderInfo();

  if (!providerInfo.configured) {
    return {
      delivered: false,
      needsConfig: true,
      provider: 'none' as const,
      subject,
      textPreview: text,
      message: 'تم تجهيز الملخص اليومي. لتفعيل الإرسال التلقائي عبر الخادم أضف بيانات SMTP أو RESEND_API_KEY في متغيرات البيئة.',
    };
  }

  const fromAddress = sanitizeLine(process.env.EMAIL_FROM || process.env.SMTP_USER || 'noreply@noub-crm.local', 160);

  if (providerInfo.provider === 'resend') {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: fromAddress, to: [recipientEmail], subject, html, text }),
    });
    const data = (await response.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!response.ok) throw new Error(data.message || `فشل الإرسال عبر Resend (${response.status})`);
    return {
      delivered: true,
      needsConfig: false,
      provider: 'resend' as const,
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
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  const info = await transporter.sendMail({ from: fromAddress, to: recipientEmail, subject, text, html });
  return {
    delivered: true,
    needsConfig: false,
    provider: 'smtp' as const,
    subject,
    textPreview: text,
    messageId: info.messageId,
    message: `تم إرسال الملخص اليومي بنجاح إلى ${recipientEmail}`,
  };
}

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

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = extractRequestToken(req);
  const user = resolveSessionUser(token);
  if (!user) {
    res.status(401).json({ error: 'جلسة الدخول غير صالحة أو منتهية. يرجى تسجيل الدخول.' });
    return;
  }
  req.authUser = user;
  req.authToken = token || undefined;
  next();
}

function requireSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!req.authUser || !isSuperAdminUser(req.authUser)) {
    res.status(403).json({ error: 'هذا القسم مقصور على المشرف العام للنظام فقط.' });
    return;
  }
  next();
}

function requireAdminOrSuperAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (
    !req.authUser ||
    (!isSuperAdminUser(req.authUser) && req.authUser.roleCategory !== 'admin')
  ) {
    res.status(403).json({ error: 'يتطلب صلاحيات مدير النظام أو المشرف العام.' });
    return;
  }
  next();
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
  // Initialize authoritative server runtime database on boot
  getStore();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '50mb' }));
  app.use(express.static(path.resolve(__dirname, 'public')));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'noub-crm', port: PORT });
  });

  app.get('/api/download/offline-tool', (_req: Request, res: Response) => {
    const filePath = path.resolve(__dirname, 'public', 'offline_question_bank_master.html');
    res.download(filePath, 'offline_question_bank_master_753.html');
  });

  // =========================================================================
  // AUTHENTICATION & BOOTSTRAP (ZERO HARDCODED CREDENTIALS / COMPANY DATA)
  // =========================================================================
  app.get('/api/auth/bootstrap-status', (_req: Request, res: Response) => {
    const db = getStore();
    res.json({
      needsInitialSetup: needsInitialAdminSetup(),
      quickLoginEnabled: isQuickLoginEnabled(),
      companySettings: {
        companyId: db.companySettings.companyId,
        companyName: db.companySettings.companyName,
        companyTagline: db.companySettings.companyTagline,
        logoUrl: db.companySettings.logoUrl,
        initialized: db.companySettings.initialized,
      },
    });
  });

  app.get('/api/auth/quick-accounts', (req: Request, res: Response) => {
    if (!checkRateLimit(req, 60, 60_000)) {
      res.status(429).json({ error: 'تم تجاوز حد الطلبات المؤقت.' });
      return;
    }
    const enabled = isQuickLoginEnabled();
    res.json({
      enabled,
      accounts: enabled ? listQuickLoginAccounts() : [],
    });
  });

  app.post('/api/auth/quick-login', (req: Request, res: Response) => {
    if (!checkRateLimit(req, 40, 60_000)) {
      res.status(429).json({ error: 'تم تجاوز حد محاولات الدخول المؤقت.' });
      return;
    }
    if (!hasValidClientHeader(req)) {
      res.status(403).json({ error: 'طلب غير مصرح به.' });
      return;
    }
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const target = String(body.userId || body.username || '').trim();
      if (!target) {
        res.status(400).json({ error: 'يرجى اختيار الحساب المطلوب للدخول السريع.' });
        return;
      }
      const result = issueQuickSandboxLogin(target);
      setSessionCookie(res, result.token);
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(403).json({ error: err instanceof Error ? err.message : 'تعذر الدخول السريع لهذا الحساب.' });
    }
  });

  app.post('/api/auth/setup-admin', (req: Request, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const result = setupInitialSuperAdmin({
        username: String(body.username || ''),
        password: String(body.password || ''),
        displayLabel: body.displayLabel ? String(body.displayLabel) : undefined,
        companyName: body.companyName ? String(body.companyName) : undefined,
      });
      setSessionCookie(res, result.token);
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر تأسيس المشرف العام.' });
    }
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    if (!checkRateLimit(req, 30, 60_000)) {
      res.status(429).json({ error: 'تم تجاوز عدد محاولات الدخول، يرجى الانتظار قليلاً.' });
      return;
    }
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const result = authenticateUser(String(body.username || ''), String(body.password || ''));
      setSessionCookie(res, result.token);
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'فشل تسجيل الدخول.' });
    }
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (!hasValidClientHeader(req)) {
      res.status(403).json({ error: 'طلب غير مصرح به.' });
      return;
    }
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
      const user = changeOwnAccountPassword(req.authUser!, String(body.password || ''));
      res.json({ ok: true, user });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر تحديث كلمة المرور.' });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractRequestToken(req);
    revokeSession(token);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    res.json({
      user: sanitizeUser(req.authUser!),
      companySettings: db.companySettings,
      approvedRecordsCount: db.companyApprovedRecords.length,
    });
  });

  // =========================================================================
  // SERVER-SENT EVENTS (REALTIME AUTO-SYNC ACROSS VIEWS & CLIENTS)
  // =========================================================================
  app.get('/api/events', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const userCompany = req.authUser!.companyId || 'default-company';
    res.write(`data: ${JSON.stringify({ type: 'connected', companyId: userCompany, at: new Date().toISOString() })}\n\n`);

    const unsubscribe = subscribeRealtime((ev) => {
      if (ev.companyId === userCompany) {
        res.write(`data: ${JSON.stringify(ev)}\n\n`);
      }
    });

    const keepAlive = setInterval(() => {
      res.write(`: ping\n\n`);
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      unsubscribe();
    });
  });

  // =========================================================================
  // COMPANY SETTINGS & APPROVED COMPANY RECORDS
  // =========================================================================
  app.get('/api/company/settings', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ companySettings: getStore().companySettings });
  });

  app.put('/api/company/settings', requireAuth, requireAdminOrSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const now = new Date().toISOString();
    db.companySettings = {
      ...db.companySettings,
      companyName: sanitizeLine(body.companyName ?? db.companySettings.companyName, 120) || 'NOUB-CRM',
      companyTagline: sanitizeLine(body.companyTagline ?? db.companySettings.companyTagline, 200),
      legalName: sanitizeLine(body.legalName ?? db.companySettings.legalName, 180),
      taxId: sanitizeLine(body.taxId ?? db.companySettings.taxId, 60),
      commercialRegister: sanitizeLine(body.commercialRegister ?? db.companySettings.commercialRegister, 60),
      primaryDomain: sanitizeLine(body.primaryDomain ?? db.companySettings.primaryDomain, 120),
      hqLabel: sanitizeLine(body.hqLabel ?? db.companySettings.hqLabel, 140),
      currencyCode: sanitizeLine(body.currencyCode ?? db.companySettings.currencyCode, 12) || 'EGP',
      timezone: sanitizeLine(body.timezone ?? db.companySettings.timezone, 60) || 'Africa/Cairo',
      logoUrl: String(body.logoUrl ?? db.companySettings.logoUrl ?? '').slice(0, 200000),
      departments: Array.isArray(body.departments) ? body.departments : db.companySettings.departments,
      branches: Array.isArray(body.branches) ? body.branches : db.companySettings.branches,
      projects: Array.isArray(body.projects) ? body.projects : db.companySettings.projects,
      initialized: true,
      updatedBy: req.authUser!.displayLabel,
      updatedAt: now,
    };
    saveStore();
    emitRealtimeEvent('update', 'company_settings', db.companySettings.companyId);
    res.json({ ok: true, companySettings: db.companySettings });
  });

  app.get('/api/company/approved-records', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const companyId = req.authUser!.companyId || 'default-company';
    const items = db.companyApprovedRecords
      .filter((r) => r.companyId === companyId)
      .sort((a, b) => (a.recordNumber || 9999) - (b.recordNumber || 9999));
    res.json({ records: items });
  });

  app.post('/api/company/approved-records', requireAuth, requireAdminOrSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const record = upsertCompanyApprovedRecord(req.authUser!, {
      id: typeof body.id === 'string' && body.id ? body.id : undefined,
      recordNumber: typeof body.recordNumber === 'number' ? body.recordNumber : undefined,
      section: body.section,
      title: typeof body.title === 'string' ? sanitizeLine(body.title, 320) : undefined,
      valueSummary: typeof body.valueSummary === 'string' ? String(body.valueSummary).trim().slice(0, 2000) : undefined,
      structuredData: body.structuredData && typeof body.structuredData === 'object' ? body.structuredData : undefined,
    });
    res.json({ ok: true, record });
  });

  app.patch('/api/company/approved-records/:id', requireAuth, requireAdminOrSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const record = upsertCompanyApprovedRecord(req.authUser!, {
      id: req.params.id,
      recordNumber: typeof body.recordNumber === 'number' ? body.recordNumber : undefined,
      section: body.section,
      title: typeof body.title === 'string' ? sanitizeLine(body.title, 320) : undefined,
      valueSummary: typeof body.valueSummary === 'string' ? String(body.valueSummary).trim().slice(0, 2000) : undefined,
      structuredData: body.structuredData && typeof body.structuredData === 'object' ? body.structuredData : undefined,
    });
    res.json({ ok: true, record });
  });

  app.post('/api/company/approved-records/renumber', requireAuth, requireAdminOrSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const records = renumberCompanyApprovedRecords(req.authUser!);
    res.json({ ok: true, records });
  });

  app.post('/api/company/approved-records/reorder', requireAuth, requireAdminOrSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const records = reorderCompanyApprovedRecords(req.authUser!, {
        recordId: typeof body.recordId === 'string' ? body.recordId : undefined,
        direction: body.direction === 'up' || body.direction === 'down' ? body.direction : undefined,
        targetNumber: typeof body.targetNumber === 'number' ? body.targetNumber : Number(body.targetNumber || 0) || undefined,
        orderedIds: Array.isArray(body.orderedIds) ? body.orderedIds : undefined,
      });
      res.json({ ok: true, records });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر إعادة ترتيب البنود.' });
    }
  });

  app.post('/api/company/approved-records/move-to-future', requireAuth, requireAdminOrSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const recordIds = Array.isArray(body.recordIds)
        ? body.recordIds.map((x) => sanitizeLine(x, 120)).filter(Boolean)
        : typeof body.recordId === 'string' && body.recordId
          ? [sanitizeLine(body.recordId, 120)]
          : [];
      const projectGroup = sanitizeLine(body.projectGroup, 40) as FutureProjectGroup;
      const result = moveCompanyApprovedRecordsToFuture(req.authUser!, {
        recordIds,
        projectGroup,
      });
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر نقل البنود للمشاريع المستقبلية.' });
    }
  });

  app.delete('/api/company/approved-records/:id', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    db.companyApprovedRecords = db.companyApprovedRecords.filter((r) => r.id !== req.params.id);
    saveStore();
    emitRealtimeEvent('delete', 'company_approved_records', db.companySettings.companyId);
    res.json({ ok: true });
  });

  // =========================================================================
  // USERS & PERMISSIONS MANAGEMENT
  // =========================================================================
  app.get('/api/users', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const actor = req.authUser!;
    const companyId = actor.companyId || 'default-company';
    const scoped = db.users.filter((u) => (u.companyId || 'default-company') === companyId);
    if (isSuperAdminUser(actor) || actor.roleCategory === 'admin') {
      res.json({ users: scoped.map(sanitizeUser) });
      return;
    }
    res.json({ users: [sanitizeUser(actor)] });
  });

  app.post('/api/users', requireAuth, requireAdminOrSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const user = createOrUpdateUserAccount(req.authUser!, body as any);
      res.json({ ok: true, user });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر حفظ بيانات المستخدم.' });
    }
  });

  // =========================================================================
  // UNIFIED TASKS ENGINE (STRICT USER ISOLATION AFTER RESET)
  // =========================================================================
  app.get('/api/tasks', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const tasks = getTasksForUser(req.authUser!);
    res.json({ tasks });
  });

  app.post('/api/tasks', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const actor = req.authUser!;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const now = new Date().toISOString();
    const companyId = actor.companyId || 'default-company';

    const assigneeUserIds = Array.isArray(body.assigneeUserIds)
      ? (body.assigneeUserIds as string[])
      : body.assigneeUserId
        ? [String(body.assigneeUserId)]
        : [actor.id];

    const startDateVal = body.startDate ? sanitizeLine(body.startDate, 32) : null;
    const deferredUntilVal = body.deferredUntil ? sanitizeLine(body.deferredUntil, 32) : null;
    const todayCairo = getCairoTodayIso();
    const effectiveStart = (deferredUntilVal || startDateVal || '').trim();
    const isScheduledFuture = Boolean(/^\d{4}-\d{2}-\d{2}$/.test(effectiveStart) && effectiveStart > todayCairo);
    const autoStartsToday = Boolean(/^\d{4}-\d{2}-\d{2}$/.test(effectiveStart) && effectiveStart <= todayCairo);

    const task: TaskAssignmentRecord = {
      id: `tsk-${crypto.randomUUID().slice(0, 8)}`,
      companyId,
      sourceRegistryId: body.sourceRegistryId ? Number(body.sourceRegistryId) : undefined,
      sourceArchiveId: body.sourceArchiveId || null,
      sourceQuestionId: body.sourceQuestionId || null,
      redefinedFromTaskId: body.redefinedFromTaskId || null,
      assignedToSuperadmin: Boolean(body.assignedToSuperadmin),
      assigneeUserIds,
      assigneeUserId: assigneeUserIds[0] || actor.id,
      assigneeName: sanitizeLine(body.assigneeName || actor.displayLabel, 200),
      assignedBy: actor.displayLabel,
      taskTitle: sanitizeLine(body.taskTitle, 320) || 'مهمة جديدة',
      category: sanitizeLine(body.category || 'عام', 120),
      priority: body.priority === 'حرجة' || body.priority === 'متوسطة' ? body.priority : 'عالية',
      status: isScheduledFuture && body.status !== 'ملغي' ? 'لم يبدأ' : autoStartsToday ? 'جاري' : ((body.status as UnifiedTaskStatus) || 'لم يبدأ'),
      progressPct: typeof body.progressPct === 'number' ? Math.max(0, Math.min(100, Math.round(body.progressPct))) : 0,
      notificationNote: sanitizeLine(body.notificationNote || '', 500),
      checklistItems: Array.isArray(body.checklistItems)
        ? body.checklistItems
            .filter((c: any) => c && typeof c.text === 'string')
            .map((c: any, idx: number) => ({
              id: typeof c.id === 'string' && c.id ? c.id : `chk-${Date.now()}-${idx}`,
              text: sanitizeLine(c.text, 300),
              done: Boolean(c.done),
              ...(typeof c.refId === 'string' ? { refId: sanitizeLine(c.refId, 60) } : {}),
              ...(typeof c.completedBy === 'string' && c.completedBy ? { completedBy: sanitizeLine(c.completedBy, 120) } : {}),
              ...(typeof c.completedAt === 'string' && c.completedAt ? { completedAt: sanitizeLine(c.completedAt, 48) } : {}),
              ...(typeof c.resultNote === 'string' && c.resultNote ? { resultNote: sanitizeLine(c.resultNote, 500) } : {}),
            }))
        : undefined,
      startDate: startDateVal,
      deferredUntil: deferredUntilVal,
      autoStartedAt: autoStartsToday ? now : null,
      dueDate: body.dueDate ? sanitizeLine(body.dueDate, 32) : null,
      executionUpdates: [],
      createdAt: now,
      updatedAt: now,
    };

    db.taskAssignments.unshift(task);
    saveStore();
    emitRealtimeEvent('insert', 'task_assignments', companyId);
    res.json({ ok: true, task });
  });

  app.patch('/api/tasks/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const actor = req.authUser!;
    const task = db.taskAssignments.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'المهمة غير موجودة.' });
      return;
    }
    const isAdminActor = isSuperAdminUser(actor) || actor.roleCategory === 'admin';
    const isOwnerOrAssignee =
      isAdminActor ||
      task.assigneeUserId === actor.id ||
      (Array.isArray(task.assigneeUserIds) && task.assigneeUserIds.includes(actor.id));
    if (!isOwnerOrAssignee) {
      res.status(403).json({ error: 'غير مصرح بتعديل هذه المهمة.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const now = new Date().toISOString();
    const todayCairo = getCairoTodayIso();

    // Non-admin assignees cannot modify admin-managed structural/scheduling fields nor manually start scheduled tasks early
    const currentEffectiveStart = (task.deferredUntil || task.startDate || '').trim();
    const isScheduledForFuture = Boolean(
      task.status !== 'ملغي' &&
      task.status !== 'مكتمل' &&
      /^\d{4}-\d{2}-\d{2}$/.test(currentEffectiveStart) &&
      currentEffectiveStart > todayCairo
    );

    if (!isAdminActor) {
      const adminOnlyKeys = ['taskTitle', 'category', 'notificationNote', 'priority', 'startDate', 'deferredUntil', 'dueDate', 'assigneeUserIds', 'assignedToSuperadmin'];
      if (adminOnlyKeys.some((k) => body[k] !== undefined)) {
        res.status(403).json({
          error: 'تعديل عنوان المهمة أو تواريخ البدء والتأجيل أو إعادة التوجيه متاح للإدارة فقط.',
        });
        return;
      }
      if (isScheduledForFuture && body.status && (body.status === 'جاري' || body.status === 'مكتمل')) {
        res.status(403).json({
          error: `هذه المهمة مجدولة وتبدأ تلقائياً بتاريخ ${currentEffectiveStart} ولا يمكن تفعيلها قبل موعدها.`,
        });
        return;
      }
      if (isScheduledForFuture && (typeof body.progressPct === 'number' && body.progressPct > 0)) {
        res.status(403).json({
          error: `هذه المهمة مجدولة وتبدأ تلقائياً بتاريخ ${currentEffectiveStart}.`,
        });
        return;
      }
    }

    // Admin-only structural, subject, scheduling & reassignment edits
    let forcedFutureHold = false;
    if (isAdminActor) {
      if (body.taskTitle !== undefined) task.taskTitle = sanitizeLine(body.taskTitle, 320);
      if (body.category !== undefined) task.category = sanitizeLine(body.category, 120);
      if (body.notificationNote !== undefined) task.notificationNote = sanitizeLine(body.notificationNote, 500);
      if (body.priority) task.priority = body.priority;
      if (body.startDate !== undefined) task.startDate = body.startDate ? sanitizeLine(body.startDate, 32) : null;
      if (body.deferredUntil !== undefined) task.deferredUntil = body.deferredUntil ? sanitizeLine(body.deferredUntil, 32) : null;
      if (body.dueDate !== undefined) task.dueDate = body.dueDate ? sanitizeLine(body.dueDate, 32) : null;
      if (body.assignedToSuperadmin !== undefined) task.assignedToSuperadmin = Boolean(body.assignedToSuperadmin);
      if (Array.isArray(body.assigneeUserIds)) {
        task.assigneeUserIds = body.assigneeUserIds;
        task.assigneeUserId = body.assigneeUserIds[0] || task.assigneeUserId;
      }
      if (body.assigneeName) {
        task.assigneeName = sanitizeLine(body.assigneeName, 200);
      }

      // If rescheduled/postponed into the future, revert/hold in 'لم يبدأ' until that start date arrives (unless cancelled)
      const nextEffectiveStart = (task.deferredUntil || task.startDate || '').trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(nextEffectiveStart) && nextEffectiveStart > todayCairo && body.status !== 'ملغي') {
        task.status = 'لم يبدأ';
        task.autoStartedAt = null;
        forcedFutureHold = true;
      }
    }

    if (body.status && !forcedFutureHold) {
      if (!isAdminActor && body.status === 'جاري' && task.status === 'لم يبدأ') {
        res.status(403).json({
          error: 'بداية المهمة تُفتح تلقائياً وفق تاريخ البداية المحدد من الإدارة.',
        });
        return;
      }
      if (task.status === 'ملغي' && body.status !== 'ملغي') {
        task.reactivatedCount = (task.reactivatedCount || 0) + 1;
        task.reactivatedAt = now;
      }
      task.status = body.status as UnifiedTaskStatus;
      if (body.status === 'مكتمل' && body.progressPct === undefined) {
        task.progressPct = 100;
      }
    }

    if (typeof body.progressPct === 'number' && Number.isFinite(body.progressPct)) {
      task.progressPct = Math.max(0, Math.min(100, Math.round(body.progressPct)));
      if (task.progressPct === 100 && body.status === undefined && task.status !== 'ملغي' && !forcedFutureHold) {
        task.status = 'مكتمل';
      }
    }

    if (body.cancellationReason !== undefined) task.cancellationReason = sanitizeLine(body.cancellationReason, 240);
    if (body.assigneeResponseNote !== undefined) {
      task.assigneeResponseNote = sanitizeLine(body.assigneeResponseNote, 800);
    }

    if (body.newExecutionUpdate && typeof body.newExecutionUpdate === 'object') {
      const msgText = sanitizeLine(body.newExecutionUpdate.message ?? body.newExecutionUpdate.note, 800);
      if (msgText) {
        const list = Array.isArray(task.executionUpdates) ? task.executionUpdates : [];
        list.unshift({
          id: `upd-${crypto.randomUUID().slice(0, 8)}`,
          actorId: actor.id,
          actorName: actor.displayLabel,
          message: msgText,
          progressPct: typeof task.progressPct === 'number' ? task.progressPct : undefined,
          statusAtTime: task.status,
          createdAt: now,
        });
        task.executionUpdates = list.slice(0, 50);
      }
    }

    if (Array.isArray(body.checklistItems)) {
      const prevMap = new Map((task.checklistItems || []).map((c) => [c.id, c]));
      task.checklistItems = body.checklistItems
        .filter((c: any) => c && typeof c.text === 'string')
        .map((c: any, idx: number) => {
          const itemId = typeof c.id === 'string' && c.id ? c.id : `chk-${Date.now()}-${idx}`;
          const prev = prevMap.get(itemId);
          const isDone = Boolean(c.done);
          const completedBy = isDone
            ? sanitizeLine(c.completedBy || prev?.completedBy || actor.displayLabel, 120)
            : '';
          const completedAt = isDone
            ? sanitizeLine(c.completedAt || prev?.completedAt || now, 48)
            : null;
          const resultNote = typeof c.resultNote === 'string'
            ? sanitizeLine(c.resultNote, 500)
            : prev?.resultNote || '';
          const nextText = isAdminActor ? sanitizeLine(c.text, 300) : (prev?.text || sanitizeLine(c.text, 300));
          return {
            id: itemId,
            text: nextText,
            done: isDone,
            ...(typeof c.refId === 'string' ? { refId: sanitizeLine(c.refId, 60) } : {}),
            ...(completedBy ? { completedBy } : {}),
            ...(completedAt ? { completedAt } : {}),
            ...(resultNote ? { resultNote } : {}),
          };
        });
      if (task.checklistItems.length > 0 && typeof body.progressPct !== 'number') {
        const doneCount = task.checklistItems.filter((c) => c.done).length;
        task.progressPct = Math.round((doneCount / task.checklistItems.length) * 100);
      }
    }

    syncScheduledTaskTransitions(db);
    task.updatedAt = now;
    saveStore();
    emitRealtimeEvent('update', 'task_assignments', task.companyId || 'default-company');
    res.json({ ok: true, task });
  });

  app.post('/api/tasks/bulk-assign', requireAuth, requireAdminOrSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const actor = req.authUser!;
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const taskIds = Array.isArray(body.taskIds) ? body.taskIds.map(String) : [];
    const assigneeUserIds = Array.isArray(body.assigneeUserIds) ? body.assigneeUserIds.map(String) : [];
    if (taskIds.length === 0) {
      res.status(400).json({ error: 'يرجى تحديد مهمة واحدة على الأقل.' });
      return;
    }
    const now = new Date().toISOString();
    const companyId = actor.companyId || 'default-company';
    const idSet = new Set(taskIds);
    const resolvedUsers = assigneeUserIds
      .map((uid) => db.users.find((u) => u.id === uid))
      .filter((u): u is StoredUser => Boolean(u));
    const resolvedNames =
      typeof body.assigneeName === 'string' && body.assigneeName.trim()
        ? sanitizeLine(body.assigneeName, 200)
        : resolvedUsers.map((u) => u.displayLabel).join('، ');

    let updatedCount = 0;
    for (const task of db.taskAssignments) {
      if (!idSet.has(task.id)) continue;
      if (assigneeUserIds.length > 0) {
        task.assigneeUserIds = assigneeUserIds;
        task.assigneeUserId = assigneeUserIds[0] || task.assigneeUserId;
        if (resolvedNames) task.assigneeName = resolvedNames;
        task.assignedToSuperadmin = resolvedUsers.every((u) => isSuperAdminUser(u));
      }
      if (body.priority === 'حرجة' || body.priority === 'عالية' || body.priority === 'متوسطة') {
        task.priority = body.priority;
      }
      if (body.dueDate !== undefined) {
        task.dueDate = body.dueDate ? sanitizeLine(body.dueDate, 32) : null;
      }
      if (body.startDate !== undefined) {
        task.startDate = body.startDate ? sanitizeLine(body.startDate, 32) : null;
      }
      task.updatedAt = now;
      updatedCount += 1;
    }
    syncScheduledTaskTransitions(db);
    saveStore();
    emitRealtimeEvent('update', 'task_assignments', companyId);
    res.json({ ok: true, updatedCount, tasks: getTasksForUser(actor) });
  });

  app.post('/api/tasks/:id/split', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const result = splitTaskAssignment(req.authUser!, req.params.id, {
        itemIds: Array.isArray(body.itemIds) ? body.itemIds : [],
        mode: body.mode === 'existing_task' ? 'existing_task' : 'new_task',
        targetTaskId: typeof body.targetTaskId === 'string' ? body.targetTaskId : undefined,
        newTaskTitle: typeof body.newTaskTitle === 'string' ? sanitizeLine(body.newTaskTitle, 320) : undefined,
        newCategory: typeof body.newCategory === 'string' ? sanitizeLine(body.newCategory, 120) : undefined,
        newPriority: body.newPriority === 'حرجة' || body.newPriority === 'متوسطة' ? body.newPriority : 'عالية',
        assigneeUserIds: Array.isArray(body.assigneeUserIds) ? body.assigneeUserIds : undefined,
        startDate: body.startDate ? sanitizeLine(body.startDate, 32) : null,
        dueDate: body.dueDate ? sanitizeLine(body.dueDate, 32) : null,
        notificationNote: typeof body.notificationNote === 'string' ? sanitizeLine(body.notificationNote, 500) : undefined,
        keepInSource: Boolean(body.keepInSource),
      });
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر تقسيم المهمة.' });
    }
  });

  app.delete('/api/tasks/:id', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const task = db.taskAssignments.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'المهمة غير موجودة.' });
      return;
    }
    if (req.query.hard === 'true') {
      db.taskAssignments = db.taskAssignments.filter((t) => t.id !== req.params.id);
      saveStore();
      emitRealtimeEvent('delete', 'task_assignments', task.companyId || 'default-company');
      res.json({ ok: true, deletedId: req.params.id });
      return;
    }
    // Soft cancel default preserving history
    task.status = 'ملغي';
    task.cancellationReason = 'تم الإلغاء والتجميد بواسطة المشرف العام';
    task.updatedAt = new Date().toISOString();
    saveStore();
    emitRealtimeEvent('update', 'task_assignments', task.companyId || 'default-company');
    res.json({ ok: true, task });
  });

  // =========================================================================
  // GENERIC OPERATIONAL TABLES CRUD (CLEAN EMPTY WORKSPACE BY DEFAULT)
  // =========================================================================
  app.get('/api/records/:table', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const actor = req.authUser!;
    const table = String(req.params.table || '').trim();
    if (!/^[a-z0-9_]+$/.test(table)) {
      res.status(400).json({ error: 'اسم جدول غير صالح.' });
      return;
    }
    if (['historical_archive_items', 'archive_question_bank', 'archive_decision_logs', 'app_users'].includes(table)) {
      res.status(403).json({ error: 'الوصول المباشر لهذا الجدول غير مسموح.' });
      return;
    }
    if (table === 'api_keys' && !isSuperAdminUser(actor) && actor.rolePreset !== 'it') {
      res.status(403).json({ error: 'مفاتيح الربط التقني محصورة على المشرف العام وإدارة التكنولوجيا فقط.' });
      return;
    }
    if (table === 'future_projects' && !isSuperAdminUser(actor)) {
      res.status(403).json({ error: 'سجل المشاريع المستقبلية والأفكار محصور داخل منطقة المشرف العام فقط.' });
      return;
    }
    const companyId = actor.companyId || 'default-company';
    let rows = (db.tables[table] || []).filter((r) => (r.company_id || r.companyId || 'default-company') === companyId);

    // Strict isolation for field_partner external portal accounts
    if (actor.rolePreset === 'field_partner') {
      if (table === 'partners_4b') {
        rows = rows.filter(
          (r) =>
            (actor.linkedPartnerId && String(r.id) === actor.linkedPartnerId) ||
            (actor.linkedPartnerCode && String(r.partnerCode) === actor.linkedPartnerCode) ||
            String(r.linkedUserId || '') === actor.id ||
            String(r.linkedUsername || '').toLowerCase() === actor.username.toLowerCase()
        );
      } else if (table === 'partner_vehicle_inspections') {
        rows = rows.filter(
          (r) =>
            (actor.linkedPartnerId && String(r.partnerId) === actor.linkedPartnerId) ||
            (actor.linkedPartnerCode && String(r.partnerCode) === actor.linkedPartnerCode) ||
            String(r.submittedByUserId || '') === actor.id
        );
      } else {
        res.status(403).json({ error: 'بوابة الشريك الميداني محصورة في سجل الشريك وكشوفات المركبات فقط.' });
        return;
      }
    }

    res.json({ rows });
  });

  app.post('/api/records/:table', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const actor = req.authUser!;
    if (!actor.canAdd && !isSuperAdminUser(actor)) {
      res.status(403).json({ error: 'ليست لديك صلاحية الإضافة.' });
      return;
    }
    const table = String(req.params.table || '').trim();
    if (!/^[a-z0-9_]+$/.test(table)) {
      res.status(400).json({ error: 'اسم جدول غير صالح.' });
      return;
    }
    if (['historical_archive_items', 'archive_question_bank', 'archive_decision_logs', 'app_users', 'tourism_suppliers'].includes(table)) {
      res.status(403).json({ error: 'التعديل المباشر لهذا الجدول غير مسموح.' });
      return;
    }
    if (table === 'future_projects' && !isSuperAdminUser(actor) && actor.roleCategory !== 'admin') {
      res.status(403).json({ error: 'سجل المشاريع المستقبلية للقراءة فقط.' });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const companyId = actor.companyId || 'default-company';
    const now = new Date().toISOString();
    let payload: Record<string, any> = { ...body };

    // Strict scoping and anti-escalation for field_partner accounts
    if (actor.rolePreset === 'field_partner') {
      if (table === 'partners_4b') {
        const partnerRow = (db.tables.partners_4b || []).find(
          (p) =>
            (actor.linkedPartnerId && String(p.id) === actor.linkedPartnerId) ||
            (actor.linkedPartnerCode && String(p.partnerCode) === actor.linkedPartnerCode) ||
            String(p.linkedUserId || '') === actor.id
        );
        if (!partnerRow) {
          res.status(403).json({ error: 'لا يوجد ملف شريك مرتبط بهذا الحساب.' });
          return;
        }
        payload = {
          ...partnerRow,
          nameAr: payload.nameAr ?? partnerRow.nameAr,
          nameEn: payload.nameEn ?? partnerRow.nameEn,
          categoryId: payload.categoryId ?? partnerRow.categoryId,
          contactPerson: payload.contactPerson ?? partnerRow.contactPerson,
          phone: payload.phone ?? partnerRow.phone,
          email: payload.email ?? partnerRow.email,
          ownerName: payload.ownerName ?? partnerRow.ownerName,
          ownerPhone: payload.ownerPhone ?? partnerRow.ownerPhone,
          operationsContactName: payload.operationsContactName ?? partnerRow.operationsContactName,
          operationsContactPhone: payload.operationsContactPhone ?? partnerRow.operationsContactPhone,
          financeContactName: payload.financeContactName ?? partnerRow.financeContactName,
          financeContactPhone: payload.financeContactPhone ?? partnerRow.financeContactPhone,
          governorate: payload.governorate ?? partnerRow.governorate,
          address: payload.address ?? partnerRow.address,
          hasMultipleBranches: payload.hasMultipleBranches ?? partnerRow.hasMultipleBranches,
          branches: Array.isArray(payload.branches) ? payload.branches : partnerRow.branches,
          workingHours: payload.workingHours ?? partnerRow.workingHours,
          servicesOffered: payload.servicesOffered ?? partnerRow.servicesOffered,
          commercialRegister: payload.commercialRegister ?? partnerRow.commercialRegister,
          taxCard: payload.taxCard ?? partnerRow.taxCard,
          id: partnerRow.id,
          partnerCode: partnerRow.partnerCode,
          tierId: partnerRow.tierId,
          status: partnerRow.status,
          linkedUserId: partnerRow.linkedUserId,
          linkedUsername: partnerRow.linkedUsername,
        };
      } else if (table === 'partner_vehicle_inspections') {
        const partnerRow = (db.tables.partners_4b || []).find(
          (p) =>
            (actor.linkedPartnerId && String(p.id) === actor.linkedPartnerId) ||
            (actor.linkedPartnerCode && String(p.partnerCode) === actor.linkedPartnerCode)
        );
        payload = {
          ...payload,
          partnerId: partnerRow?.id || actor.linkedPartnerId || payload.partnerId,
          partnerCode: partnerRow?.partnerCode || actor.linkedPartnerCode || payload.partnerCode,
          partnerName: partnerRow?.nameAr || actor.displayLabel,
          submittedByUserId: actor.id,
          submittedByName: actor.displayLabel,
          adminReviewStatus: 'pending_review',
          adminReviewNote: undefined,
          reviewedBy: undefined,
          reviewedAt: undefined,
        };
      } else {
        res.status(403).json({ error: 'بوابة الشريك لا تملك صلاحية تعديل هذا الجدول.' });
        return;
      }
    }

    if (table === 'deliverables' && payload.progress_pct !== undefined) {
      const pctNum = Number(payload.progress_pct);
      payload.progress_pct = Number.isFinite(pctNum) ? Math.max(0, Math.min(100, Math.round(pctNum))) : 0;
    }

    const isOwnerFinancialTable = table === 'invoices' || table === 'ledger_entries' || table === 'payments';
    if (isOwnerFinancialTable) {
      delete payload.ownerApprovalStatus;
      delete payload.ownerApprovedBy;
      delete payload.ownerApprovedAt;
      delete payload.ownerApprovalNote;
      if (table === 'invoices' && !payload.invoiceCategory) {
        payload.invoiceCategory = resolveInvoiceCategory(payload);
      }
    }

    const targetId = payload.id || `${table}-${crypto.randomUUID().slice(0, 8)}`;
    if (!db.tables[table]) db.tables[table] = [];
    const existingIdx = db.tables[table].findIndex((r) => String(r.id) === String(targetId));
    if (existingIdx >= 0) {
      if (table === 'future_projects') {
        res.status(403).json({ error: 'سجل المشاريع المستقبلية مرجعي للقراءة فقط ولا يسمح بتعديل بنوده.' });
        return;
      }
      db.tables[table][existingIdx] = {
        ...db.tables[table][existingIdx],
        ...payload,
        id: targetId,
        company_id: companyId,
        updated_at: now,
      };
      saveStore();
      emitRealtimeEvent('update', table, companyId);
      res.json({ ok: true, row: db.tables[table][existingIdx] });
      return;
    }
    const record: Record<string, any> = {
      ...payload,
      ...(isOwnerFinancialTable
        ? {
            ownerApprovalStatus: 'pending_owner_approval',
            ownerApprovedBy: null,
            ownerApprovedAt: null,
            ownerApprovalNote: null,
          }
        : {}),
      id: targetId,
      company_id: companyId,
      created_at: payload.created_at || now,
      updated_at: now,
    };
    db.tables[table].unshift(record);

    // Sync partner inspection counter when a new inspection is recorded
    if (table === 'partner_vehicle_inspections' && Array.isArray(db.tables.partners_4b)) {
      const pIdx = db.tables.partners_4b.findIndex(
        (p) =>
          String(p.id) === String(record.partnerId) ||
          String(p.partnerCode) === String(record.partnerCode)
      );
      if (pIdx >= 0) {
        const countForPartner = db.tables.partner_vehicle_inspections.filter(
          (i) => String(i.partnerId) === String(db.tables.partners_4b[pIdx].id)
        ).length;
        db.tables.partners_4b[pIdx].inspectionsCount = countForPartner;
        db.tables.partners_4b[pIdx].updated_at = now;
      }
    }

    saveStore();
    emitRealtimeEvent('insert', table, companyId);
    res.json({ ok: true, row: record });
  });

  app.patch('/api/records/:table/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const actor = req.authUser!;
    if (!actor.canEdit && !isSuperAdminUser(actor)) {
      res.status(403).json({ error: 'ليست لديك صلاحية التعديل.' });
      return;
    }
    const table = String(req.params.table || '').trim();
    if (table === 'future_projects' || table === 'tourism_suppliers') {
      res.status(403).json({ error: 'هذا السجل مرجعي للقراءة فقط ولا يدعم التعديل التشغيلي في المرحلة الحالية.' });
      return;
    }
    if (actor.rolePreset === 'field_partner') {
      res.status(403).json({ error: 'التعديل متاح فقط عبر تحديث ملف الشريك المعتمد.' });
      return;
    }
    const rows = db.tables[table] || [];
    const idx = rows.findIndex((r) => String(r.id) === req.params.id);
    if (idx < 0) {
      res.status(404).json({ error: 'السجل غير موجود.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const sanitizedBody = { ...body };
    if (table === 'invoices' || table === 'ledger_entries' || table === 'payments') {
      delete sanitizedBody.ownerApprovalStatus;
      delete sanitizedBody.ownerApprovedBy;
      delete sanitizedBody.ownerApprovedAt;
      delete sanitizedBody.ownerApprovalNote;
    }
    if (table === 'deliverables' && sanitizedBody.progress_pct !== undefined) {
      const pctNum = Number(sanitizedBody.progress_pct);
      sanitizedBody.progress_pct = Number.isFinite(pctNum) ? Math.max(0, Math.min(100, Math.round(pctNum))) : 0;
    }
    rows[idx] = { ...rows[idx], ...sanitizedBody, id: rows[idx].id, updated_at: new Date().toISOString() };
    saveStore();
    emitRealtimeEvent('update', table, actor.companyId || 'default-company');
    res.json({ ok: true, row: rows[idx] });
  });

  app.post('/api/finance/owner-approve', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const result = approveOwnerFinancialRecord(req.authUser!, {
        table: body.table,
        id: body.id,
        decision: body.decision,
        note: body.note,
      });
      res.json({ ok: true, ...result });
    } catch (err: any) {
      const code = Number(err?.statusCode) || 400;
      res.status(code).json({ error: err?.message || 'تعذر تنفيذ الاعتماد المالي للمالك.' });
    }
  });

  app.delete('/api/records/:table/:id', requireAuth, requireAdminOrSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const table = String(req.params.table || '').trim();
    if (table === 'future_projects' || table === 'tourism_suppliers') {
      res.status(403).json({ error: 'هذا السجل مرجعي للقراءة فقط ولا يدعم الحذف التشغيلي.' });
      return;
    }
    const rows = db.tables[table] || [];
    db.tables[table] = rows.filter((r) => String(r.id) !== req.params.id);
    saveStore();
    emitRealtimeEvent('delete', table, req.authUser!.companyId || 'default-company');
    res.json({ ok: true });
  });

  app.post('/api/future-projects/isolate-scan', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const result = triggerFutureProjectsIsolationScan(req.authUser!);
      res.json({ ok: true, ...result });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'تعذر تنفيذ فحص وعزل المشاريع المستقبلية.' });
    }
  });

  app.post('/api/future-projects/:id/restore-to-approved', requireAuth, requireSuperAdmin, (_req: AuthenticatedRequest, res: Response) => {
    res.status(403).json({
      error: 'المشاريع المستقبلية سجل معلوماتي للقراءة فقط في المرحلة الحالية، ولا يُسمح باستعادتها إلى مسارات العمل النشطة.',
    });
  });

  app.post('/api/deliverables/from-task', requireAuth, requireAdminOrSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const taskId = sanitizeLine(body.taskId, 120);
      const appId = sanitizeLine(body.appId, 80) || 'app-4b-unified';
      const stage = sanitizeLine(body.stage, 120) || 'التطوير';
      if (!taskId) {
        res.status(400).json({ error: 'معرف المهمة مطلوب للتحويل.' });
        return;
      }
      const checklistItemIds = Array.isArray(body.checklistItemIds)
        ? body.checklistItemIds.map((id) => sanitizeLine(id, 120)).filter(Boolean)
        : undefined;
      const owner = body.owner !== undefined ? sanitizeLine(body.owner, 140) : undefined;
      const status = body.status !== undefined ? sanitizeLine(body.status, 40) : undefined;
      const rawPct = body.progressPct !== undefined ? Number(body.progressPct) : undefined;
      const progressPct =
        typeof rawPct === 'number' && Number.isFinite(rawPct)
          ? Math.max(0, Math.min(100, Math.round(rawPct)))
          : undefined;
      const result = convertTaskToDeliverables(req.authUser!, {
        taskId,
        appId,
        stage,
        checklistItemIds,
        owner,
        status,
        progressPct,
        removeFromTask: body.removeFromTask !== false,
      });
      res.json({ ok: true, ...result });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'تعذر تحويل المهمة إلى مسار الاستلام.' });
    }
  });

  app.post('/api/deliverables/:id/to-task', requireAuth, requireAdminOrSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const deliverableId = sanitizeLine(req.params.id, 120);
      if (!deliverableId) {
        res.status(400).json({ error: 'معرف بند الاستلام مطلوب.' });
        return;
      }
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const assigneeUserIds = Array.isArray(body.assigneeUserIds)
        ? body.assigneeUserIds.map((id) => sanitizeLine(id, 120)).filter(Boolean)
        : undefined;
      const priority =
        body.priority === 'حرجة' || body.priority === 'متوسطة' || body.priority === 'عالية'
          ? body.priority
          : undefined;
      const result = convertDeliverableToTask(req.authUser!, deliverableId, {
        taskTitle: body.taskTitle !== undefined ? sanitizeLine(body.taskTitle, 320) : undefined,
        category: body.category !== undefined ? sanitizeLine(body.category, 120) : undefined,
        priority,
        assigneeUserIds,
        dueDate: body.dueDate !== undefined ? (body.dueDate ? sanitizeLine(body.dueDate, 32) : null) : undefined,
        notificationNote: body.notificationNote !== undefined ? sanitizeLine(body.notificationNote, 500) : undefined,
        removeDeliverable: body.removeDeliverable !== false,
      });
      res.json({ ok: true, ...result });
    } catch (err: any) {
      res.status(400).json({ error: err?.message || 'تعذر تحويل بند الاستلام إلى مهمة.' });
    }
  });

  // =========================================================================
  // SUPER ADMIN ONLY: CENTRAL HISTORICAL ARCHIVE (CLASS C) & QUESTION BANK
  // =========================================================================
  app.get('/api/archive/summary', requireAuth, requireSuperAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const items = db.historicalArchiveItems;
    const bySourceType: Record<string, number> = {};
    const byReviewState: Record<string, number> = {};
    const byKind: Record<string, number> = {};
    for (const it of items) {
      bySourceType[it.sourceType] = (bySourceType[it.sourceType] || 0) + 1;
      byReviewState[it.reviewState] = (byReviewState[it.reviewState] || 0) + 1;
      byKind[it.itemKind] = (byKind[it.itemKind] || 0) + 1;
    }
    const coreItems = items.filter((i) => i.sourceType !== 'audit_diff');
    res.json({
      totalItems: items.length,
      coreItemsCount: coreItems.length,
      auditLogsCount: bySourceType.audit_diff || 0,
      conflictItemsCount: coreItems.filter((i) => Boolean(i.conflictGroupId)).length,
      duplicateCandidatesCount: coreItems.filter((i) => Boolean(i.duplicateGroupId)).length,
      cancelledCount: coreItems.filter((i) => i.itemKind === 'cancelled').length,
      ideasCount: coreItems.filter((i) => i.itemKind === 'idea').length,
      unavailableSourcesCount: items.filter((i) => i.availabilityStatus === 'source_unavailable').length,
      pendingReviewCount: coreItems.filter((i) => i.reviewState === 'pending_review').length,
      questionsTotal: db.archiveQuestions.length,
      questionsAnswered: db.archiveQuestions.filter((q) => q.answered).length,
      approvedCompanyRecordsCount: db.companyApprovedRecords.length,
      decisionsLogCount: db.archiveDecisionLogs.length,
      bySourceType,
      byReviewState,
      byKind,
      extractedAt: db.archiveExtractedAt,
    });
  });

  app.get('/api/archive/items', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    let list = db.historicalArchiveItems;
    const search = String(req.query.search || '').trim().toLowerCase();
    const sourceType = String(req.query.sourceType || '').trim();
    const itemKind = String(req.query.itemKind || '').trim();
    const reviewState = String(req.query.reviewState || '').trim();
    const conflictOnly = req.query.conflictOnly === 'true';
    const duplicatesOnly = req.query.duplicatesOnly === 'true';
    const excludeAudit = req.query.excludeAudit === 'true';
    const hideExcelDuplicates = req.query.hideExcelDuplicates === 'true';
    const conflictGroupId = String(req.query.conflictGroupId || '').trim();
    const limitRaw = Number(req.query.limit || 200);
    const offsetRaw = Number(req.query.offset || 0);
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(2000, limitRaw)) : 200;
    const offset = Number.isFinite(offsetRaw) ? Math.max(0, offsetRaw) : 0;

    if (excludeAudit && sourceType !== 'audit_diff') {
      list = list.filter((i) => i.sourceType !== 'audit_diff');
    }
    if (hideExcelDuplicates && sourceType !== 'excel_sheet' && !duplicatesOnly) {
      list = list.filter((i) => !(i.sourceType === 'excel_sheet' && Boolean(i.duplicateGroupId)));
    }
    if (sourceType) list = list.filter((i) => i.sourceType === sourceType);
    if (itemKind) list = list.filter((i) => i.itemKind === itemKind);
    if (reviewState) list = list.filter((i) => i.reviewState === reviewState);
    if (conflictOnly) list = list.filter((i) => Boolean(i.conflictGroupId));
    if (duplicatesOnly) list = list.filter((i) => Boolean(i.duplicateGroupId));
    if (conflictGroupId) list = list.filter((i) => i.conflictGroupId === conflictGroupId);
    if (search) {
      list = list.filter((i) =>
        `${i.title} ${i.description} ${i.category} ${i.sourceName} ${i.sourceReference} ${i.previousOwner}`
          .toLowerCase()
          .includes(search)
      );
    }

    const total = list.length;
    const items = list.slice(offset, offset + limit);
    res.json({ total, offset, limit, items });
  });

  app.get('/api/admin/clean-sql', requireAuth, requireSuperAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const sqlPath = path.resolve(process.cwd(), 'database/clean_noub_crm_supabase.sql');
    if (!fs.existsSync(sqlPath)) {
      res.status(404).json({ error: 'ملف SQL غير موجود.' });
      return;
    }
    const sql = fs.readFileSync(sqlPath, 'utf8');
    res.json({ filename: 'clean_noub_crm_supabase.sql', sql });
  });

  app.post('/api/archive/items/:id/action', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const result = executeArchiveAction(req.authUser!, req.params.id, {
        actionType: body.actionType as ArchiveActionType,
        decisionNote: body.decisionNote,
        taskTitle: body.taskTitle,
        taskCategory: body.taskCategory,
        priority: body.priority,
        assigneeUserIds: body.assigneeUserIds,
        newStatus: body.newStatus,
        targetTaskId: body.targetTaskId,
        companySection: body.companySection,
        duplicateIds: body.duplicateIds,
        questionId: body.questionId,
      });
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر تنفيذ إجراء الأرشيف.' });
    }
  });

  app.post('/api/archive/reextract', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    const extracted = extractAllHistoricalArchive(db.companySettings.companyId);
    const existingByRef = new Map(db.historicalArchiveItems.map((i) => [i.sourceReference, i]));
    let addedCount = 0;
    for (const fresh of extracted.items) {
      if (!existingByRef.has(fresh.sourceReference)) {
        db.historicalArchiveItems.push(fresh);
        addedCount += 1;
      }
    }
    db.archiveExtractedAt = new Date().toISOString();
    saveStore();
    emitRealtimeEvent('reextract', 'historical_archive_items', db.companySettings.companyId);
    res.json({ ok: true, addedCount, totalItems: db.historicalArchiveItems.length });
  });

  app.get('/api/archive/questions', requireAuth, requireSuperAdmin, (_req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    res.json({ questions: db.archiveQuestions });
  });

  app.get('/api/archive/questions/export-answers', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const payload = exportQuestionBankAnswers(req.authUser!);
      res.json(payload);
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر تصدير إجابات بنك الأسئلة.' });
    }
  });

  app.post('/api/archive/questions/import-answers', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const result = importQuestionBankAnswers(req.authUser!, body);
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر استيراد ملف الإجابات.' });
    }
  });

  app.get('/api/archive/questions/export-sql', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const result = buildPopulatedCleanSql(req.authUser!);
      res.json(result);
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر توليد ملف SQL.' });
    }
  });

  app.post('/api/archive/questions/:id/answer', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const result = answerArchiveQuestion(req.authUser!, req.params.id, {
        selectedOptions: Array.isArray(body.selectedOptions) ? body.selectedOptions : [],
        answerText: body.answerText,
        chosenAction: body.chosenAction,
        assigneeUserIds: Array.isArray(body.assigneeUserIds) ? body.assigneeUserIds : [],
        taskTitle: body.taskTitle,
        companySection: body.companySection,
      });
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر حفظ القرار.' });
    }
  });

  app.get('/api/archive/decisions', requireAuth, requireSuperAdmin, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ decisions: getStore().archiveDecisionLogs });
  });

  app.get('/api/admin/resets', requireAuth, requireSuperAdmin, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ resets: getStore().userWorkspaceResets });
  });

  app.post('/api/admin/zero-workspaces', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    const result = zeroAllNonAdminWorkspaces(req.authUser!);
    res.json({ ok: true, ...result });
  });

  app.post('/api/admin/auto-distribute', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const summary = triggerAutomatedDistribution(req.authUser!);
      res.json({ ok: true, ...summary });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'تعذر تنفيذ التوزيع الآلي.' });
    }
  });

  app.get('/api/admin/backup-export', requireAuth, requireSuperAdmin, (_req: AuthenticatedRequest, res: Response) => {
    res.json({ backup: exportFullRuntimeBackup() });
  });

  app.post('/api/admin/restore-backup', requireAuth, requireSuperAdmin, (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
      const snapshot = (body.backup && typeof body.backup === 'object' ? body.backup : body) as Record<string, any>;
      const result = restoreFromRuntimeBackup(req.authUser!, snapshot);
      res.json({ ok: true, ...result });
    } catch (err: unknown) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'فشل استعادة النسخة الاحتياطية.' });
    }
  });

  app.get('/api/audit-logs', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getStore();
    if (isSuperAdminUser(req.authUser) || req.authUser?.roleCategory === 'admin') {
      res.json({ logs: db.auditLogs.slice(0, 300) });
      return;
    }
    res.json({ logs: [] });
  });

  app.get('/api/briefing/overrides', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const allowed =
      isSuperAdminUser(actor) ||
      actor.roleCategory === 'admin' ||
      actor.id === 'eng-sameh' ||
      actor.username.toLowerCase() === 'sameh' ||
      (Array.isArray(actor.allowedViews) && actor.allowedViews.includes('owner-briefing'));
    if (!allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية استعراض العرض التنفيذي.' });
      return;
    }
    res.json({ overrides: getOwnerBriefingOverrides() });
  });

  app.put('/api/briefing/overrides', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    const allowed =
      isSuperAdminUser(actor) ||
      actor.roleCategory === 'admin' ||
      actor.id === 'eng-sameh' ||
      actor.username.toLowerCase() === 'sameh' ||
      (Array.isArray(actor.allowedViews) && actor.allowedViews.includes('owner-briefing'));
    if (!allowed) {
      res.status(403).json({ error: 'ليست لديك صلاحية تعديل نصوص العرض التنفيذي.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, any>;
    const rawOverrides =
      body.overrides && typeof body.overrides === 'object' ? (body.overrides as Record<string, unknown>) : {};
    const saved = saveOwnerBriefingOverrides(rawOverrides, actor.displayLabel);
    res.json({ ok: true, overrides: saved });
  });

  // =========================================================================
  // BROADNET SMS GATEWAY PROXY (ENV VARS ONLY — ZERO HARDCODED SECRETS)
  // =========================================================================
  app.post('/api/sms/send', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!isSuperAdminUser(actor)) {
      res.status(403).json({ error: 'بوابة إرسال الرسائل محصورة داخل منطقة المشرف العام فقط.' });
      return;
    }
    if (!checkRateLimit(req, 30, 60_000)) {
      res.status(429).json({ error: 'تم تجاوز الحد المسموح للإرسال مؤقتاً.' });
      return;
    }
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const recipient = sanitizeLine(body.recipient, 40);
    const message = sanitizeLine(body.message, 1000);
    const sender = sanitizeLine(body.sender || getStore().companySettings.companyName || 'NOUB', 30);
    const systemId = sanitizeLine(body.systemId || process.env.BROADNET_SYSTEM_ID || '', 50);
    const apiKey = sanitizeLine(body.apiKey || process.env.BROADNET_API_KEY || '', 100);
    const type = body.type ? String(body.type) : '1';
    const textParam = body.text ? String(body.text) : message;

    if (!recipient || !message) {
      res.status(400).json({ error: 'يرجى إدخال رقم المستلم ونص الرسالة' });
      return;
    }
    if (!systemId || !apiKey) {
      res.status(400).json({
        error: 'بيانات بوابة BroadNet غير مكونة. يرجى ضبط BROADNET_SYSTEM_ID و BROADNET_API_KEY في متغيرات البيئة.',
      });
      return;
    }

    const startTime = Date.now();
    try {
      const gatewayUrl = `https://gwe2s.broadnet.me:8443/websmpp/websms?user=${encodeURIComponent(systemId)}&accesskey=${encodeURIComponent(apiKey)}&sid=${encodeURIComponent(sender)}&mno=${encodeURIComponent(recipient)}&type=${type}&text=${encodeURIComponent(textParam)}`;
      const gatewayRes = await fetch(gatewayUrl);
      const rawText = await gatewayRes.text();
      const latencyMs = Date.now() - startTime;
      const isSuccess = gatewayRes.ok && !rawText.toLowerCase().includes('error');
      const numMatch = rawText.match(/\b\d{15,22}\b/);
      const msgId = numMatch && isSuccess ? numMatch[0] : undefined;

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

      res.json({ success: isSuccess, rawText, latency: latencyMs, msgId });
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
      res.json({ success: false, rawText: errorMsg, latency: latencyMs });
    }
  });

  app.get('/api/sms/logs', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!isSuperAdminUser(actor)) {
      res.status(403).json({ error: 'سجل الرسائل متاح داخل منطقة المشرف العام فقط.' });
      return;
    }
    res.json({ logs: smsLogsStore, totalCount: totalSmsSentCount });
  });

  app.get('/api/sms/stats', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser!;
    if (!isSuperAdminUser(actor)) {
      res.status(403).json({ error: 'إحصائيات الرسائل متاحة داخل منطقة المشرف العام فقط.' });
      return;
    }
    const successCount = smsLogsStore.filter((l) => l.success).length;
    const failCount = smsLogsStore.filter((l) => !l.success).length;
    res.json({
      remainingCredit: Math.max(0, 20000 - totalSmsSentCount),
      totalSent: totalSmsSentCount,
      successCount,
      failCount,
      gatewayStatus: process.env.BROADNET_API_KEY ? 'configured' : 'needs_env_config',
    });
  });

  // =========================================================================
  // NOTIFICATIONS / DAILY DIGEST
  // =========================================================================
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

  app.post('/api/notifications/schedule', requireAuth, (req: AuthenticatedRequest, res: Response) => {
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
      res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح.' });
      return;
    }
    if (!TIME_REGEX.test(sendTime)) {
      res.status(400).json({ error: 'صيغة وقت الإرسال غير صحيحة.' });
      return;
    }
    const items = sanitizeItems(body.items);
    const minSevRaw = String(body.minimumSeverity || 'overdue_and_high');
    const minimumSeverity: DigestScheduleState['minimumSeverity'] =
      minSevRaw === 'overdue_only' ? 'overdue_only' : minSevRaw === 'all_urgent' ? 'all_urgent' : 'overdue_and_high';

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

  app.post('/api/notifications/send-digest', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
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
      res.json({ ok: true, ...result, sentAt: new Date().toISOString() });
    } catch (err: unknown) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'تعذر إرسال الملخص البريدي.' });
    }
  });

  const schedulerInterval = setInterval(async () => {
    if (!activeSchedule || !activeSchedule.enabled) return;
    if (!EMAIL_REGEX.test(activeSchedule.recipientEmail)) return;
    if (!getEmailProviderInfo().configured) return;
    const today = formatTodayDateIso();
    if (activeSchedule.lastSentDate === today) return;
    if (formatCurrentHHMM() < activeSchedule.sendTime) return;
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
      // retry next cycle
    }
  }, 60_000);
  schedulerInterval.unref?.();

  const taskAutoStartInterval = setInterval(() => {
    try {
      const db = getStore();
      if (syncScheduledTaskTransitions(db)) {
        saveStore();
        emitRealtimeEvent('auto_start', 'task_assignments', db.companySettings.companyId || 'default-company');
      }
    } catch {
      // ignore cycle error
    }
  }, 60_000);
  taskAutoStartInterval.unref?.();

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
