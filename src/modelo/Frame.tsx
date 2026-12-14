/**
 * Moldura do mostruário, por cima do site e do painel de sempre:
 * faixa "Demonstração", botão "Quero esse sistema", troca de ramo,
 * prévia das mensagens de WhatsApp e aviso de notificação simulado.
 */
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { maskPhone } from '../lib/phone';
import { activeSlug, profile } from './active';
import { NUKKI_MESSAGE, NUKKI_WHATSAPP } from './config';
import { ORDER, PROFILES } from './profiles';

interface Wa { phone: string; text: string }
interface Push { id: number; title: string; body: string }

export default function Frame() {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const inPanel = pathname.startsWith('/admin');
  const [menu, setMenu] = useState(false);
  const [wa, setWa] = useState<Wa | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pushes, setPushes] = useState<Push[]>([]);
  const [want, setWant] = useState(false);

  useEffect(() => {
    const onWa = (e: Event) => setWa((e as CustomEvent<Wa>).detail);
    const onInfo = (e: Event) => setInfo((e as CustomEvent<string>).detail);
    const onPush = (e: Event) => {
      const p = { id: Date.now() + Math.random(), ...(e as CustomEvent<{ title: string; body: string }>).detail };
      setPushes((l) => [...l, p]);
      setTimeout(() => setPushes((l) => l.filter((x) => x.id !== p.id)), 7000);
    };
    window.addEventListener('modelo:wa', onWa);
    window.addEventListener('modelo:info', onInfo);
    window.addEventListener('modelo:push', onPush);
    return () => {
      window.removeEventListener('modelo:wa', onWa);
      window.removeEventListener('modelo:info', onInfo);
      window.removeEventListener('modelo:push', onPush);
    };
  }, []);

  useEffect(() => { document.documentElement.classList.toggle('modelo-in-panel', inPanel); }, [inPanel]);

  // Esc fecha só o aviso do modelo, sem fechar a janela que está por baixo.
  const overlay = !!(wa || info || want || menu);
  useEffect(() => {
    if (!overlay) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      setWa(null); setInfo(null); setWant(false); setMenu(false);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [overlay]);

  const wantSystem = () => {
    if (NUKKI_WHATSAPP) window.open(`https://api.whatsapp.com/send?phone=${NUKKI_WHATSAPP}&text=${encodeURIComponent(NUKKI_MESSAGE(profile.ramo))}`, '_blank', 'noopener');
    else setWant(true);
  };

  return (
    <>
      <div className="mdl-bar" role="region" aria-label="Demonstração">
        <button type="button" className="mdl-ramo" onClick={() => setMenu((v) => !v)} aria-expanded={menu}>
          <span className="mdl-tag">Modelo</span>
          <span className="mdl-ramo-name">{profile.ramo}</span>
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        </button>
        <span className="mdl-note">Demonstração: nada aqui é salvo</span>
        <button type="button" className="mdl-switch" onClick={() => nav(inPanel ? '/' : '/admin')}>
          {inPanel ? 'Ver o site' : 'Ver o painel'}
        </button>
        <button type="button" className="mdl-cta" onClick={wantSystem}>Quero esse sistema</button>
      </div>

      {menu && (
        <div className="mdl-menu-backdrop" onClick={() => setMenu(false)}>
          <nav className="mdl-menu" onClick={(e) => e.stopPropagation()} aria-label="Ramos">
            <p className="mdl-menu-title">Escolha um ramo</p>
            {ORDER.map((s) => (
              <a key={s} href={`/${s}${inPanel ? '/admin' : ''}`} className={s === activeSlug ? 'is-current' : undefined}>
                <i style={{ background: PROFILES[s].theme.site['--rose-700'] }} />
                <span><strong>{PROFILES[s].ramo}</strong><small>{PROFILES[s].business.name}</small></span>
              </a>
            ))}
            <a href="/" className="mdl-menu-all">Ver todos os ramos</a>
          </nav>
        </div>
      )}

      {wa && (
        <div className="mdl-modal-backdrop" onClick={() => setWa(null)}>
          <div className="mdl-modal" role="dialog" aria-label="Prévia da mensagem" onClick={(e) => e.stopPropagation()}>
            <div className="mdl-wa-head">
              <span className="mdl-wa-avatar">{wa.phone === '' ? '?' : '👤'}</span>
              <span><strong>WhatsApp</strong><small>{wa.phone ? maskPhone(wa.phone.replace(/^55/, '')) : 'escolher contato'}</small></span>
            </div>
            <div className="mdl-wa-chat">
              {wa.text ? <div className="mdl-wa-bubble">{wa.text}</div> : <p className="mdl-wa-empty">Abre a conversa, sem mensagem pronta.</p>}
            </div>
            <p className="mdl-modal-note">
              No sistema real, o WhatsApp abre com essa mensagem já escrita. É só tocar em enviar.
              No modelo, nada é enviado.
            </p>
            <button type="button" className="mdl-btn" onClick={() => setWa(null)}>Entendi</button>
          </div>
        </div>
      )}

      {(info || want) && (
        <div className="mdl-modal-backdrop" onClick={() => { setInfo(null); setWant(false); }}>
          <div className="mdl-modal" role="dialog" onClick={(e) => e.stopPropagation()}>
            <p className="mdl-modal-text">
              {want ? 'Gostou? Em breve você poderá falar com a NUKKI direto por aqui para ter esse sistema no seu negócio.' : info}
            </p>
            <button type="button" className="mdl-btn" onClick={() => { setInfo(null); setWant(false); }}>Fechar</button>
          </div>
        </div>
      )}

      <div className="mdl-pushes" aria-live="polite">
        {pushes.map((p) => (
          <div key={p.id} className="mdl-push" onClick={() => { setPushes((l) => l.filter((x) => x.id !== p.id)); nav('/admin'); }}>
            <span className="mdl-push-icon">{profile.business.name[0]}</span>
            <span className="mdl-push-text">
              <small>{profile.business.name} · agora</small>
              <strong>{p.title}</strong>
              <span>{p.body}</span>
            </span>
          </div>
        ))}
      </div>
    </>
  );
}
