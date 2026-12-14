/**
 * Início do MOSTRUÁRIO. Sem ramo no endereço, mostra a escolha dos ramos;
 * com ramo (/barbearia…), monta o site e o painel de sempre com os dados fictícios dele.
 */
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import Landing from '../landing/Landing';
import { activeSlug, profile } from './active';
import Frame from './Frame';
import Home from './Home';
import { startVocab } from './vocab';
import './modelo.css';

const AdminApp = lazy(() => import('../admin/AdminApp'));

const decl = (vars: Record<string, string>) => Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';');

function applyTheme() {
  const p = profile;
  const style = document.createElement('style');
  style.id = 'modelo-theme';
  style.textContent = `html:root{${decl(p.theme.site)};--initial:"${p.business.name[0]}"}`
    + `html .admin,html .sheet,html .dialog,html .toasts,html .cropper{${decl(p.theme.panel)}}`;
  document.head.appendChild(style);
  document.title = `${p.business.name} · Modelo NUKKI`;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.theme.site['--rose-700']);
}

/** Links que, no sistema real, abririam o WhatsApp ou o Instagram: no modelo viram uma prévia. */
function interceptLinks() {
  const wa = (url: string) => {
    const u = new URL(url);
    window.dispatchEvent(new CustomEvent('modelo:wa', { detail: { phone: u.pathname.replace(/\D/g, ''), text: u.searchParams.get('text') ?? '' } }));
  };
  const open = window.open.bind(window);
  window.open = ((url?: string | URL, ...rest: unknown[]) => {
    if (url && String(url).includes('wa.me/')) { wa(String(url)); return null; }
    return open(url, ...(rest as [string?, string?]));
  }) as typeof window.open;
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.('a[href]');
    if (!a) return;
    const href = a.getAttribute('href') ?? '';
    if (href.includes('wa.me/')) { e.preventDefault(); wa(href); return; }
    if (href.includes('instagram.com/')) {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent('modelo:info', { detail: 'No sistema real, este botão abre o Instagram do negócio.' }));
      return;
    }
    // "Abrir" a página de agendamento, no painel.
    if (href === '/') { e.preventDefault(); window.open(`/${activeSlug}`, '_blank', 'noopener'); }
  }, true);
}

export function boot() {
  const root = createRoot(document.getElementById('root')!);
  if (!activeSlug) {
    root.render(<StrictMode><Home /></StrictMode>);
    return;
  }
  applyTheme();
  interceptLinks();
  startVocab(profile);
  root.render(
    <StrictMode>
      <BrowserRouter basename={`/${activeSlug}`}>
        <Frame />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route
            path="/admin/*"
            element={(
              <Suspense fallback={<div className="boot-loading">Carregando…</div>}>
                <AdminApp />
              </Suspense>
            )}
          />
          <Route path="*" element={<Landing />} />
        </Routes>
      </BrowserRouter>
    </StrictMode>,
  );
}
