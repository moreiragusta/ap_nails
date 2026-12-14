import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import './theme.css';
import Landing from './landing/Landing';

// O app instalável (PWA) é só o painel.
if (location.pathname.startsWith('/admin')) {
  const link = document.createElement('link');
  link.rel = 'manifest';
  link.href = '/manifest.webmanifest';
  document.head.appendChild(link);
}

// O painel é carregado à parte: a landing fica leve para as clientes.
const AdminApp = lazy(() => import('./admin/AdminApp'));

// Depois de uma publicação, uma aba aberta pode pedir um pedaço da versão anterior que
// não existe mais. Em vez de travar, recarrega uma vez para pegar a versão nova.
const RELOAD_KEY = 'apn_reloaded_for_update';
window.addEventListener('vite:preloadError', (e) => {
  try {
    if (sessionStorage.getItem(RELOAD_KEY)) return; // já tentou: não entra em ciclo
    sessionStorage.setItem(RELOAD_KEY, '1');
  } catch { /* sem armazenamento: recarrega mesmo assim */ }
  e.preventDefault();
  location.reload();
});
window.addEventListener('load', () => {
  // Carregou certo: libera uma nova recarga automática numa próxima publicação.
  setTimeout(() => { try { sessionStorage.removeItem(RELOAD_KEY); } catch { /* ok */ } }, 10_000);
});

// Ambiente de teste (ap-nails-staging…): faixa fixa para não confundir com o site real.
const isStaging = location.hostname.includes('staging');
if (isStaging) {
  document.title = `[TESTE] ${document.title}`;
  const robots = document.createElement('meta');
  robots.name = 'robots';
  robots.content = 'noindex, nofollow';
  document.head.appendChild(robots);
}

// Mostruário de vendas da NUKKI: monta as próprias rotas (/unhas, /barbearia…).
// No site da cliente __MODELO__ é false e o mostruário nem entra no build.
if (__MODELO__) import('./modelo/boot').then((m) => m.boot());
else createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isStaging && (
      <div className="staging-banner" role="status">
        Ambiente de TESTE — dados fictícios. Agendamentos aqui não valem.
      </div>
    )}
    <BrowserRouter>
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
