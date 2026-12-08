import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function renderBootFallback(reason: string) {
  const rootEl = document.getElementById('root');
  if (!rootEl) return;
  rootEl.textContent = '';

  const wrapper = document.createElement('div');
  wrapper.dir = 'rtl';
  wrapper.style.cssText =
    'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f8fafc;color:#0f172a;font-family:system-ui,sans-serif;';

  const card = document.createElement('div');
  card.style.cssText =
    'max-width:460px;width:100%;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:24px;text-align:center;';

  const heading = document.createElement('h2');
  heading.style.cssText = 'margin:0 0 8px;font-size:16px;font-weight:700;color:#b91c1c;';
  heading.textContent = 'تعذر تحميل واجهة NOUB CRM';

  const msg = document.createElement('p');
  msg.style.cssText = 'margin:0 0 14px;font-size:12px;color:#475569;word-break:break-word;';
  msg.textContent = reason;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.style.cssText =
    'padding:8px 16px;border-radius:8px;border:none;background:#1d4ed8;color:#fff;font-size:12px;font-weight:600;cursor:pointer;';
  btn.textContent = 'إعادة التحميل';
  btn.addEventListener('click', () => {
    window.location.reload();
  });

  card.append(heading, msg, btn);
  wrapper.appendChild(card);
  rootEl.appendChild(wrapper);
}

if (typeof window !== 'undefined') {
  window.addEventListener('error', (ev) => {
    const rootEl = document.getElementById('root');
    if (rootEl && rootEl.childElementCount === 0) {
      renderBootFallback(ev?.message || 'خطأ برمجي أثناء بدء التشغيل');
    }
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const msg = ev?.reason instanceof Error ? ev.reason.message : String(ev?.reason || '');
    if (msg.includes('WebSocket') || msg.includes('websocket')) {
      return; // Benign Vite HMR proxy disconnection in Cloud Run
    }
    const rootEl = document.getElementById('root');
    if (rootEl && rootEl.childElementCount === 0) {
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
