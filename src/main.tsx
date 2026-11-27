import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

function renderStartupError(root: HTMLElement, message: string) {
  root.replaceChildren();
  const wrapper = document.createElement('div');
  wrapper.setAttribute('role', 'alert');
  wrapper.style.cssText =
    'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f1f5f9;font-family:system-ui,-apple-system,sans-serif;color:#0f172a;';

  const card = document.createElement('div');
  card.style.cssText =
    'max-width:520px;width:100%;background:#ffffff;border:1px solid #fecdd3;border-radius:16px;padding:24px;box-shadow:0 4px 12px rgba(15,23,42,0.08);';

  const title = document.createElement('h1');
  title.style.cssText = 'margin:0 0 8px;font-size:18px;font-weight:700;color:#0f172a;';
  title.textContent = 'Unable to start AHS Security Operations';

  const body = document.createElement('p');
  body.style.cssText = 'margin:0 0 12px;font-size:14px;color:#475569;';
  body.textContent =
    'A runtime error prevented the interface from rendering. Details are shown below:';

  const pre = document.createElement('pre');
  pre.style.cssText =
    'margin:0 0 16px;padding:12px;border-radius:10px;background:#fff1f2;border:1px solid #fecdd3;color:#9f1239;font-size:12px;white-space:pre-wrap;word-break:break-word;';
  pre.textContent = message;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.style.cssText =
    'padding:8px 16px;border-radius:8px;border:none;background:#0a1628;color:#ffffff;font-size:12px;font-weight:600;cursor:pointer;';
  btn.textContent = 'Reload Page';
  btn.onclick = () => window.location.reload();

  card.append(title, body, pre, btn);
  wrapper.appendChild(card);
  root.appendChild(wrapper);
}

const rootElement = document.getElementById('root');

if (rootElement) {
  let mounted = false;

  const onStartupError = (event: ErrorEvent) => {
    if (!mounted) {
      renderStartupError(
        rootElement,
        event.error instanceof Error ? event.error.message : event.message || 'Startup error'
      );
    }
  };

  window.addEventListener('error', onStartupError);

  try {
    createRoot(rootElement).render(
      <StrictMode>
        <ErrorBoundary variant="app">
          <App />
        </ErrorBoundary>
      </StrictMode>
    );
    mounted = true;
    window.removeEventListener('error', onStartupError);
  } catch (err) {
    window.removeEventListener('error', onStartupError);
    console.error('Fatal startup error:', err);
    renderStartupError(
      rootElement,
      err instanceof Error ? err.message : String(err)
    );
  }
}
