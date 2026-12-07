import React, { useState, useEffect } from 'react';
import {
  Send,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Copy,
  Check,
  History,
  BarChart3,
  Settings as SettingsIcon,
} from 'lucide-react';
import { getAuthToken } from '../lib/authPermissions';
import type { AppUserAccount } from '../types/crm';

interface BroadNetSmsViewProps {
  currentUser: AppUserAccount;
  canEdit?: boolean;
}

interface SmsLogItem {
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

interface SmsStats {
  remainingCredit: number;
  totalSent: number;
  successCount: number;
  failCount: number;
  gatewayStatus: string;
}

export const BroadNetSmsView: React.FC<BroadNetSmsViewProps> = ({ canEdit = true }) => {
  const [activeTab, setActiveTab] = useState<'send' | 'logs' | 'stats' | 'settings'>('send');
  const [sender, setSender] = useState<string>('NOUB-CRM');
  const [recipient, setRecipient] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [responseResult, setResponseResult] = useState<{
    success: boolean;
    rawText: string;
    latency: number;
    msgId?: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const [logs, setLogs] = useState<SmsLogItem[]>([]);
  const [stats, setStats] = useState<SmsStats>({
    remainingCredit: 0,
    totalSent: 0,
    successCount: 0,
    failCount: 0,
    gatewayStatus: 'ready',
  });
  const [loadingData, setLoadingData] = useState(false);

  const authHeaders = (): HeadersInit => {
    const token = getAuthToken();
    return {
      'Content-Type': 'application/json',
      'X-Requested-With': 'NOUB-CRM',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const fetchSmsData = async () => {
    try {
      setLoadingData(true);
      const [logsRes, statsRes] = await Promise.all([
        fetch('/api/sms/logs', { credentials: 'include', headers: authHeaders() }).catch(() => null),
        fetch('/api/sms/stats', { credentials: 'include', headers: authHeaders() }).catch(() => null),
      ]);
      if (logsRes && logsRes.ok) {
        const data = await logsRes.json();
        if (Array.isArray(data.logs)) setLogs(data.logs);
      }
      if (statsRes && statsRes.ok) {
        const data = await statsRes.json();
        setStats({
          remainingCredit: data.remainingCredit ?? 0,
          totalSent: data.totalSent ?? 0,
          successCount: data.successCount ?? 0,
          failCount: data.failCount ?? 0,
          gatewayStatus: data.gatewayStatus ?? 'ready',
        });
      }
    } catch {
      // ignore network error
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    fetchSmsData();
  }, []);

  function formatPhoneNumber(raw: string) {
    const digits = (raw || '').replace(/[^0-9]/g, '');
    if (digits.startsWith('01') && digits.length >= 10) return '2' + digits;
    if (digits.startsWith('1') && digits.length === 10) return '20' + digits;
    return digits;
  }

  function toUcs2Hex(str: string) {
    let hex = '';
    for (let i = 0; i < str.length; i++) {
      hex += str.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
    }
    return hex;
  }

  const handleSend = async () => {
    const trimmedRecipient = recipient.trim();
    const trimmedMessage = message.trim();
    if (!trimmedRecipient || !trimmedMessage) {
      setResponseResult({
        success: false,
        rawText: 'يرجى إدخال رقم المستلم ونص الرسالة قبل الإرسال.',
        latency: 0,
      });
      return;
    }

    setSending(true);
    setResponseResult(null);

    const targetPhone = formatPhoneNumber(trimmedRecipient);
    const activeSender = sender.trim() || 'NOUB-CRM';
    const hasUnicode = /[^\u0000-\u007F]/.test(trimmedMessage);
    const type = hasUnicode ? '2' : '1';
    const payloadText = hasUnicode ? toUcs2Hex(trimmedMessage) : trimmedMessage;

    try {
      const res = await fetch('/api/sms/send', {
        method: 'POST',
        credentials: 'include',
        headers: authHeaders(),
        body: JSON.stringify({
          recipient: targetPhone,
          message: trimmedMessage,
          sender: activeSender,
          type,
          text: payloadText,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'تعذر إرسال الرسالة عبر الخادم.');
      }

      setResponseResult({
        success: Boolean(data.success),
        rawText: data.rawText || (data.success ? 'تم الإرسال بنجاح' : 'استجابة غير متوقعة'),
        latency: data.latency || 150,
        msgId: data.msgId,
      });

      setMessage('');
      fetchSmsData();
    } catch (err: any) {
      setResponseResult({
        success: false,
        rawText: err?.message || 'تعذر الاتصال بخادم الإرسال.',
        latency: 0,
      });
    } finally {
      setSending(false);
    }
  };

  const handleCopyMsgId = () => {
    if (responseResult?.msgId) {
      navigator.clipboard.writeText(responseResult.msgId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-4 border-sky-500/30">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-sky-500" />
            <h2 className="text-base font-bold text-[var(--app-text)]">بوابة إرسال الرسائل القصيرة (SMS Gateway)</h2>
          </div>
          <p className="text-xs text-[var(--app-muted)]">
            يتم ضبط بيانات الاعتماد من متغيرات البيئة على الخادم (BROADNET_SYSTEM_ID / BROADNET_API_KEY) دون تخزين مفاتيح في الواجهة.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchSmsData}
          className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold text-[var(--app-text)] inline-flex items-center gap-1.5 cursor-pointer hover:opacity-80"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
          <span>تحديث البيانات</span>
        </button>
      </div>

      <div className="flex items-center gap-2 border-b border-[var(--app-border)] pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('send')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${activeTab === 'send' ? 'bg-[var(--app-accent)] text-white shadow-sm' : 'bg-[var(--app-surface-2)] text-[var(--app-text)] hover:opacity-80'}`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>إرسال رسالة</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('logs')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${activeTab === 'logs' ? 'bg-[var(--app-accent)] text-white shadow-sm' : 'bg-[var(--app-surface-2)] text-[var(--app-text)] hover:opacity-80'}`}
        >
          <History className="w-3.5 h-3.5" />
          <span>سجل الرسائل ({logs.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('stats')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${activeTab === 'stats' ? 'bg-[var(--app-accent)] text-white shadow-sm' : 'bg-[var(--app-surface-2)] text-[var(--app-text)] hover:opacity-80'}`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>إحصائيات الاستهلاك</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${activeTab === 'settings' ? 'bg-[var(--app-accent)] text-white shadow-sm' : 'bg-[var(--app-surface-2)] text-[var(--app-text)] hover:opacity-80'}`}
        >
          <SettingsIcon className="w-3.5 h-3.5" />
          <span>إعدادات المرسل</span>
        </button>
      </div>

      {activeTab === 'send' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 card-2027 p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[var(--app-text)]">إرسال رسالة جديدة</h3>
              <p className="text-xs text-[var(--app-muted)]">تدعم البوابة الرسائل العربية والإنجليزية وترميز Unicode</p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1 flex items-center justify-between">
                  <span>رقم المستلم:</span>
                  {recipient && (
                    <span className="font-mono text-[var(--app-accent)]" dir="ltr">
                      ({formatPhoneNumber(recipient)})
                    </span>
                  )}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="2010XXXXXXXX"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono font-semibold text-sm text-left focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">نص الرسالة:</label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="اكتب نص الرسالة أو رمز التحقق هنا..."
                  className="w-full p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-sm outline-none resize-none leading-relaxed focus:ring-2 focus:ring-[var(--app-accent)]"
                />
                <div className="flex items-center justify-between text-[11px] text-[var(--app-muted)] mt-1">
                  <span>الطول: {message.length} حرفاً</span>
                  <span>نوع الترميز: {/[^\u0000-\u007F]/.test(message) ? 'Unicode (UCS2)' : 'GSM 7-bit'}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={sending}
                onClick={handleSend}
                className="w-full py-3 rounded-xl bg-[var(--app-accent)] hover:opacity-90 text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {sending ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>جاري الإرسال...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>إرسال الرسالة الآن ({sender})</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="card-2027 p-5 space-y-3">
              <h3 className="text-sm font-bold text-[var(--app-text)]">حالة البوابة</h3>
              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] flex items-center justify-between">
                  <span className="text-[var(--app-muted)]">الرصيد المسجل:</span>
                  <span className="font-mono font-bold text-[var(--app-text)]">{stats.remainingCredit.toLocaleString('en-US')}</span>
                </div>
                <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] flex items-center justify-between">
                  <span className="text-[var(--app-muted)]">اسم المرسل (Sender ID):</span>
                  <span className="font-mono font-bold text-[var(--app-accent)]">{sender}</span>
                </div>
              </div>
            </div>

            {responseResult && (
              <div className={`card-2027 p-5 space-y-3 ${responseResult.success ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-red-500/40 bg-red-500/5'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {responseResult.success ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400" />
                    )}
                    <h4 className="text-sm font-bold text-[var(--app-text)]">
                      {responseResult.success ? 'تم الإرسال بنجاح' : 'تعذر الإرسال'}
                    </h4>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--app-muted)]">{responseResult.latency} ms</span>
                </div>

                {responseResult.msgId && (
                  <div className="p-2.5 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">{responseResult.msgId}</span>
                    <button
                      type="button"
                      onClick={handleCopyMsgId}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--app-surface-2)] text-xs font-semibold cursor-pointer"
                    >
                      {copiedId ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId ? 'تم النسخ' : 'نسخ'}</span>
                    </button>
                  </div>
                )}

                <div className="p-2.5 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] font-mono text-[11px] text-[var(--app-text)] break-all" dir="ltr">
                  {responseResult.rawText}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'logs' && (
        <div className="card-2027 p-5 space-y-4">
          <h3 className="text-sm font-bold text-[var(--app-text)]">سجل عمليات إرسال الرسائل</h3>
          <div className="overflow-x-auto">
            <table className="ui-table-compact">
              <thead>
                <tr>
                  <th>الوقت</th>
                  <th>المستلم</th>
                  <th>المُرسل</th>
                  <th>نص الرسالة</th>
                  <th>الحالة</th>
                  <th>الرد</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-[var(--app-muted)]">
                      لا توجد سجلات رسائل حتى الآن.
                    </td>
                  </tr>
                ) : (
                  logs.map((item) => (
                    <tr key={item.id}>
                      <td className="font-mono text-[11px]" dir="ltr">
                        {new Date(item.timestamp).toLocaleTimeString('en-US', { hour12: false })}
                      </td>
                      <td className="font-mono font-semibold" dir="ltr">{item.recipient}</td>
                      <td><span className="font-mono px-2 py-0.5 rounded bg-[var(--app-surface-2)] text-[11px]">{item.sender}</span></td>
                      <td className="max-w-xs truncate" title={item.message}>{item.message}</td>
                      <td>{item.success ? 'ناجح' : 'فشل'}</td>
                      <td className="font-mono text-[11px] text-[var(--app-muted)]">{item.msgId || item.rawResponse}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'stats' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="card-2027 p-5 space-y-2 border-t-4 border-t-sky-500">
            <span className="text-xs font-semibold text-[var(--app-muted)]">الرصيد المتاح</span>
            <div className="text-2xl font-black font-mono text-[var(--app-text)]">{stats.remainingCredit.toLocaleString('en-US')}</div>
          </div>
          <div className="card-2027 p-5 space-y-2 border-t-4 border-t-emerald-500">
            <span className="text-xs font-semibold text-[var(--app-muted)]">الرسائل الناجحة</span>
            <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">{stats.successCount}</div>
          </div>
          <div className="card-2027 p-5 space-y-2 border-t-4 border-t-amber-500">
            <span className="text-xs font-semibold text-[var(--app-muted)]">إجمالي المحاولات</span>
            <div className="text-2xl font-black font-mono text-[var(--app-text)]">{stats.totalSent}</div>
          </div>
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="card-2027 p-6 space-y-4">
          <h3 className="text-sm font-bold text-[var(--app-text)]">إعدادات اسم المرسل</h3>
          <div className="max-w-sm">
            <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">اسم المُرسل (Sender ID)</label>
            <input
              type="text"
              disabled={!canEdit}
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono font-bold text-xs"
            />
          </div>
        </div>
      )}
    </div>
  );
};
