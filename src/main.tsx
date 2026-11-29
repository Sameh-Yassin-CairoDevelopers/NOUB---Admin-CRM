import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function renderBootFallback(reason: string) {
  const rootEl = document.getElementById('root');
  if (!rootEl) return;
  rootEl.innerHTML = `
    <div dir="rtl" style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f8fafc;color:#0f172a;font-family:system-ui,sans-serif;">
      <div style="max-width:460px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:24px;text-align:center;">
        <h2 style="margin:0 0 8px;font-size:16px;font-weight:700;color:#b91c1c;">تعذر تحميل واجهة NOUB CRM</h2>
        <p style="margin:0 0 14px;font-size:12px;color:#475569;word-break:break-word;">${reason}</p>
        <button type="button" onclick="try{localStorage.removeItem('noub_crm_active_user_id_v1');}catch(e){} location.reload();" style="padding:8px 16px;border-radius:8px;border:none;background:#1d4ed8;color:#fff;font-size:12px;font-weight:600;cursor:pointer;">
          إعادة التحميل ومسح الجلسة المؤقتة
        </button>
      </div>
    </div>
  `;
}

if (typeof window !== 'undefined') {
  window.addEventListener('error', (ev) => {
    const rootEl = document.getElementById('root');
    if (rootEl && rootEl.childElementCount === 0) {
      renderBootFallback(ev?.message || 'خطأ برمجي أثناء بدء التشغيل');
    }
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const rootEl = document.getElementById('root');
    if (rootEl && rootEl.childElementCount === 0) {
      const msg = ev?.reason instanceof Error ? ev.reason.message : String(ev?.reason || '');
      renderBootFallback(msg || 'خطأ غير معالج أثناء التحميل');
    }
  });
}

try {
  const rootEl = document.getElementById('root');
  if (rootEl) {
    createRoot(rootEl).render(<App />);
  }
} catch (err) {
  renderBootFallback(err instanceof Error ? err.message : 'فشل تهيئة التطبيق');
}
