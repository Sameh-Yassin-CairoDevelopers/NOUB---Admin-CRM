import React, { useState, useEffect } from 'react';
import { Send, Smartphone, ExternalLink, CheckCircle2, AlertTriangle, RefreshCw, Copy, Check, History, BarChart3, Settings as SettingsIcon } from 'lucide-react';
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

const CONFIG = {
  systemId: 'Mashaw1n',
  apiKey: 'fHu2J7mMPXMUEWv',
  defaultSender: '4B',
  gatewayUrl: 'https://gwe2s.broadnet.me:8443/websmpp/websms'
};

export const BroadNetSmsView: React.FC<BroadNetSmsViewProps> = ({ currentUser, canEdit = true }) => {
  const [activeTab, setActiveTab] = useState<'send' | 'logs' | 'stats' | 'settings'>('send');
  const [sender, setSender] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      try {
        return window.localStorage.getItem('mashaw1n_sender_4b') || CONFIG.defaultSender;
      } catch {
        return CONFIG.defaultSender;
      }
    }
    return CONFIG.defaultSender;
  });
  
  const [recipient, setRecipient] = useState('01000041266');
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
    remainingCredit: 20000,
    totalSent: 0,
    successCount: 0,
    failCount: 0,
    gatewayStatus: 'connected'
  });
  const [loadingData, setLoadingData] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('mashaw1n_sender_4b', sender);
      } catch {
        // ignore storage quota/privacy errors
      }
    }
  }, [sender]);

  const fetchSmsData = async () => {
    try {
      setLoadingData(true);
      const [logsRes, statsRes] = await Promise.all([
        fetch('/api/sms/logs').catch(() => null),
        fetch('/api/sms/stats').catch(() => null)
      ]);
      if (logsRes && logsRes.ok) {
        const data = await logsRes.json();
        if (Array.isArray(data.logs)) setLogs(data.logs);
      }
      if (statsRes && statsRes.ok) {
        const data = await statsRes.json();
        setStats({
          remainingCredit: data.remainingCredit ?? 20000,
          totalSent: data.totalSent ?? 0,
          successCount: data.successCount ?? 0,
          failCount: data.failCount ?? 0,
          gatewayStatus: data.gatewayStatus ?? 'connected'
        });
      }
    } catch {
      // fallback
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    fetchSmsData();
  }, []);

  function formatEgyptNumber(raw: string) {
    let digits = (raw || '').replace(/[^0-9]/g, '');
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

    const targetPhone = formatEgyptNumber(trimmedRecipient);
    const activeSender = sender.trim() || CONFIG.defaultSender;
    const hasUnicode = /[^\u0000-\u007F]/.test(trimmedMessage);
    const type = hasUnicode ? '2' : '1';
    const payloadText = hasUnicode ? toUcs2Hex(trimmedMessage) : trimmedMessage;

    try {
      const res = await fetch('/api/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient: targetPhone,
          message: trimmedMessage,
          sender: activeSender,
          systemId: CONFIG.systemId,
          apiKey: CONFIG.apiKey,
          type,
          text: payloadText
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'فشل إرسال الرسالة عبر الخادم');
      }

      setResponseResult({
        success: Boolean(data.success),
        rawText: data.rawText || (data.success ? 'تم الإرسال بنجاح' : 'خطأ غير معروف'),
        latency: data.latency || 150,
        msgId: data.msgId
      });

      setMessage('');
      fetchSmsData();
    } catch (err: any) {
      setResponseResult({
        success: false,
        rawText: err?.message || 'خطأ في الاتصال بالخادم أو البوابة',
        latency: 0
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
      {/* Header Banner */}
      <div className="card-2027 p-5 flex flex-wrap items-center justify-between gap-4 border-sky-500/30">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-sky-500" />
            <h2 className="text-base font-bold text-[var(--app-text)]">بوابة إرسال الرسائل القصيرة (BroadNet SMS Gateway)</h2>
          </div>
          <p className="text-xs text-[var(--app-muted)]">
            حساب BroadNet المعتمد لـ 4B (الرصيد المتاح: {stats.remainingCredit.toLocaleString('en-US')} رسالة · Client #219197)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchSmsData}
            className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs font-semibold text-[var(--app-text)] inline-flex items-center gap-1.5 cursor-pointer hover:opacity-80"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            <span>تحديث البيانات</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs Bar */}
      <div className="flex items-center gap-2 border-b border-[var(--app-border)] pb-2 overflow-x-auto">
        <button
          type="button"
          onClick={() => setActiveTab('send')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 cursor-pointer ${activeTab === 'send' ? 'bg-[var(--app-accent)] text-white shadow-sm' : 'bg-[var(--app-surface-2)] text-[var(--app-text)] hover:opacity-80'}`}
        >
          <Send className="w-3.5 h-3.5" />
          <span>إرسال رسالة سريعة</span>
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
          <span>إعدادات البوابة</span>
        </button>
      </div>

      {/* Tab 1: Send Message */}
      {activeTab === 'send' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 card-2027 p-6 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[var(--app-text)]">إرسال رسالة جديدة عبر BroadNet</h3>
              <p className="text-xs text-[var(--app-muted)]">يتم توجيه الرسالة مباشرة عبر سيرفر البوابة مع معالجة كاملة لرموز Unicode والأرقام المصرية</p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1 flex items-center justify-between">
                  <span>رقم المستلم (محلي أو دولي):</span>
                  <span className="font-mono text-[var(--app-accent)]" dir="ltr">
                    ({formatEgyptNumber(recipient)})
                  </span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="01000041266"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono font-semibold text-sm text-left focus:outline-none focus:ring-2 focus:ring-[var(--app-accent)]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--app-muted)] mb-1">نص الرسالة (يدعم العربية والإنجليزية وـ Unicode):</label>
                <textarea
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="اكتب رسالة التحقق (OTP) أو الإشعار التسويقي هنا..."
                  className="w-full p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] text-sm outline-none resize-none leading-relaxed focus:ring-2 focus:ring-[var(--app-accent)]"
                />
                <div className="flex items-center justify-between text-[11px] text-[var(--app-muted)] mt-1">
                  <span>الطول: {message.length} حرفاً</span>
                  <span>نوع الترميز: {/[^\u0000-\u007F]/.test(message) ? 'Unicode (UCS2)' : 'GSM 7-bit'}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setMessage('رمز التحقق الخاص بك هو: 8492 — صالح لمدة 5 دقائق.')}
                  className="px-2.5 py-1 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[11px] font-semibold text-[var(--app-text)] cursor-pointer hover:opacity-80"
                >
                  + نموذج OTP سريعة
                </button>
                <button
                  type="button"
                  onClick={() => setMessage('تم إرسال إشعار صيانة الراك بنجاح عبر منظومة NOUB CRM.')}
                  className="px-2.5 py-1 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-[11px] font-semibold text-[var(--app-text)] cursor-pointer hover:opacity-80"
                >
                  + نموذج إشعار صيانة
                </button>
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
                    <span>جاري الإرسال عبر BroadNet...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>إرسال الرسالة الآن (Sender: {sender})</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Response & Delivery Status Card */}
          <div className="lg:col-span-5 space-y-4">
            <div className="card-2027 p-5 space-y-3">
              <h3 className="text-sm font-bold text-[var(--app-text)]">حالة البوابة والاتصال</h3>
              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] flex items-center justify-between">
                  <span className="text-[var(--app-muted)]">حالة السيرفر:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">متصل (BroadNet SMPP/HTTP)</span>
                </div>
                <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] flex items-center justify-between">
                  <span className="text-[var(--app-muted)]">الرصيد المتاح:</span>
                  <span className="font-mono font-bold text-[var(--app-text)]">{stats.remainingCredit.toLocaleString('en-US')} رسالة</span>
                </div>
                <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] flex items-center justify-between">
                  <span className="text-[var(--app-muted)]">المُرسل المعتمد:</span>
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
                      {responseResult.success ? 'تم إرسال الرسالة بنجاح' : 'تعذر إرسال الرسالة'}
                    </h4>
                  </div>
                  <span className="font-mono text-[11px] text-[var(--app-muted)]">⏱ {responseResult.latency} ms</span>
                </div>

                {responseResult.msgId && (
                  <div className="p-2.5 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[var(--app-muted)] text-[11px] block">معرّف الرسالة (Msg ID):</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400" dir="ltr">{responseResult.msgId}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyMsgId}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[var(--app-surface-2)] hover:opacity-80 text-xs font-semibold cursor-pointer"
                    >
                      {copiedId ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId ? 'تم النسخ' : 'نسخ المعرّف'}</span>
                    </button>
                  </div>
                )}

                <div>
                  <span className="text-[11px] font-semibold text-[var(--app-muted)] block mb-1">الرد الخام من البوابة (Raw Response):</span>
                  <div className="p-2.5 rounded-lg bg-[var(--app-surface)] border border-[var(--app-border)] font-mono text-[11px] text-[var(--app-text)] break-all" dir="ltr">
                    {responseResult.rawText}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Logs */}
      {activeTab === 'logs' && (
        <div className="card-2027 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--app-text)]">سجل عمليات إرسال الرسائل عبر البوابة</h3>
            <span className="text-xs font-semibold text-[var(--app-muted)]">إجمالي السجلات: {logs.length}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="ui-table-compact">
              <thead>
                <tr>
                  <th>الوقت</th>
                  <th>المستلم</th>
                  <th>المُرسل</th>
                  <th>نص الرسالة</th>
                  <th>الحالة</th>
                  <th>معرّف الرسالة / الرد</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center py-8 text-[var(--app-muted)]">
                      لا توجد سجلات رسائل مسجلة في الجلسة الحالية. جرب إرسال رسالة اختبار.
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
                      <td>
                        {item.success ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold text-[11px]">
                            <CheckCircle2 className="w-3 h-3" /> تم الإرسال
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/10 text-red-700 dark:text-red-400 font-bold text-[11px]">
                            <AlertTriangle className="w-3 h-3" /> فشل
                          </span>
                        )}
                      </td>
                      <td className="font-mono text-[11px] text-[var(--app-muted)]">
                        {item.msgId ? <span className="text-emerald-600 dark:text-emerald-400 font-semibold" dir="ltr">{item.msgId}</span> : <span className="truncate block max-w-[150px]" title={item.rawResponse}>{item.rawResponse}</span>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Stats */}
      {activeTab === 'stats' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="card-2027 p-5 space-y-2 border-t-4 border-t-sky-500">
            <span className="text-xs font-semibold text-[var(--app-muted)]">الرصيد المتاح في الحساب</span>
            <div className="text-2xl font-black font-mono text-[var(--app-text)]">
              {stats.remainingCredit.toLocaleString('en-US')} <span className="text-xs font-normal text-[var(--app-muted)]">رسالة</span>
            </div>
            <p className="text-[11px] text-[var(--app-muted)]">حساب BroadNet Enterprise #219197</p>
          </div>

          <div className="card-2027 p-5 space-y-2 border-t-4 border-t-emerald-500">
            <span className="text-xs font-semibold text-[var(--app-muted)]">الرسائل المرسلة بنجاح</span>
            <div className="text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400">
              {stats.successCount} <span className="text-xs font-normal text-[var(--app-muted)]">رسالة</span>
            </div>
            <p className="text-[11px] text-[var(--app-muted)]">معدل التسليم: {stats.totalSent > 0 ? Math.round((stats.successCount / stats.totalSent) * 100) : 100}%</p>
          </div>

          <div className="card-2027 p-5 space-y-2 border-t-4 border-t-amber-500">
            <span className="text-xs font-semibold text-[var(--app-muted)]">إجمالي محاولات الاستهلاك</span>
            <div className="text-2xl font-black font-mono text-[var(--app-text)]">
              {stats.totalSent} <span className="text-xs font-normal text-[var(--app-muted)]">محاولة</span>
            </div>
            <p className="text-[11px] text-[var(--app-muted)]">أخطاء الفشل: {stats.failCount}</p>
          </div>
        </div>
      )}

      {/* Tab 4: Settings */}
      {activeTab === 'settings' && (
        <div className="card-2027 p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
            <h3 className="text-sm font-bold text-[var(--app-text)]">إعدادات بوابة BroadNet</h3>
            <span className="text-xs font-mono text-emerald-600 dark:text-emerald-400 font-semibold">متصل وممول</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">اسم المُرسل الافتراضي (Sender ID)</label>
              <input
                type="text"
                disabled={!canEdit}
                value={sender}
                onChange={(e) => setSender(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)] font-mono font-bold"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">معرّف النظام (System ID)</label>
              <input
                type="text"
                disabled
                value={CONFIG.systemId}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-muted)] font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">رابط البوابة (SMPP/HTTP)</label>
              <a
                href={CONFIG.gatewayUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-[var(--app-accent)] hover:underline pt-2 font-mono"
              >
                <span>فتح لوحة BroadNet الأصلية</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
