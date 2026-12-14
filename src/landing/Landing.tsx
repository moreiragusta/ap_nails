import { useEffect, useRef, useState } from 'react';
import { firstName, fmtDuration, fmtMoney, fmtPhone } from '../../shared/format';
import type { Professional, Service, WeeklyHour } from '../../shared/types';
import { api } from '../lib/api';
import { waLink } from '../lib/phone';
import { photoSrc } from '../lib/photo';
import BookingSheet from './BookingSheet';
import { comboSavings } from './combos';
import { content } from './content';
import Gallery from './Gallery';
import { CalendarIcon, ClockIcon, Divider, InstagramIcon, PinIcon, PlusIcon, Sparkle, WaveEdge, WhatsAppIcon } from './Ornaments';
import { useReveal } from './useReveal';
import './landing.css';

interface Catalog {
  business: {
    business_name: string; owner_name: string; address: string; maps_url: string; whatsapp: string; instagram: string;
    /** "Sobre mim" editado no painel (vazio = padrão do site). */
    about_text?: string; about_photo_key?: string;
  };
  services: Service[];
  weekly: WeeklyHour[];
  /** Fotos da galeria cadastradas no painel; null = usar as fotos fixas do site. */
  gallery: { src: string; alt: string }[] | null;
  /** Equipe (só quando há mais de um profissional). */
  professionals?: Professional[];
  turnstile_site_key: string | null;
}

const DAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const hourLabel = (t: string) => (t.endsWith(':00') ? `${Number(t.slice(0, 2))}h` : t.replace(':', 'h'));

/** Agrupa dias seguidos com o mesmo horário: "Seg a Sex · 18h às 22h". */
function groupHours(weekly: WeeklyHour[]) {
  const order = [1, 2, 3, 4, 5, 6, 0];
  const groups: { days: number[]; label: string }[] = [];
  for (const d of order) {
    const h = weekly.find((w) => w.weekday === d);
    if (!h?.open) continue;
    const label = `${hourLabel(h.start_time)} às ${hourLabel(h.end_time)}`;
    const last = groups.at(-1);
    const prevDay = last?.days.at(-1);
    if (last && last.label === label && prevDay !== undefined && order.indexOf(prevDay) === order.indexOf(d) - 1) last.days.push(d);
    else groups.push({ days: [d], label });
  }
  return groups.map((g) => ({
    days: g.days.length > 2 ? `${DAY_SHORT[g.days[0]]} a ${DAY_SHORT[g.days.at(-1)!]}` : g.days.map((d) => DAY_SHORT[d]).join(' e '),
    label: g.label,
  }));
}

/** Cores do fundo de cada seção (as ondas do topo usam a mesma cor). */
const BG = { cream: 'var(--cream)', blush: 'var(--rose-100)', rose: 'var(--rose-600)' };

export default function Landing() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [failed, setFailed] = useState(false);
  /** Agendamento aberto: com um serviço já escolhido ou começando pela escolha (null). */
  const [booking, setBooking] = useState<{ service: Service | null } | null>(null);
  const [pastHero, setPastHero] = useState(false);
  const [footerInView, setFooterInView] = useState(false);
  const footerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    api<Catalog>('/api/public/catalog').then(setCatalog).catch(() => setFailed(true));
    const onScroll = () => setPastHero(window.scrollY > window.innerHeight * 0.7);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // O botão flutuante sai de cena no rodapé (que tem o próprio botão de agendar).
  useEffect(() => {
    const el = footerRef.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setFooterInView(e.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const b = catalog?.business;
  const whatsapp = b?.whatsapp || '5518988095805';
  const ownerFirst = firstName(b?.owner_name || content.ownerFullName);
  const hours = catalog ? groupHours(catalog.weekly) : [];
  // Sobre mim: texto e foto do painel; sem nada lá, os padrões do site.
  const aboutParagraphs = b?.about_text?.trim()
    ? b.about_text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
    : content.about.paragraphs.map((p) => p.replace('{nome}', ownerFirst));
  const aboutPhoto = b?.about_photo_key ? photoSrc(b.about_photo_key) : content.about.photo;
  const mapsQuery = b?.address ? encodeURIComponent(b.address) : '';
  // Galeria do painel; se a API falhar (ou ainda não tiver galeria), as fotos fixas do site.
  const gallery = catalog?.gallery ?? (catalog || failed ? content.gallery : []);
  const services = catalog?.services ?? [];
  const team = catalog?.professionals ?? [];
  const singles = services.filter((s) => !s.is_combo);
  const combos = services.filter((s) => s.is_combo);
  const book = (service: Service | null = null) => setBooking({ service });
  // Individuais ou combos na seção de serviços (sem combos, mostra só os individuais).
  const [svcTab, setSvcTab] = useState<'single' | 'combo'>('single');
  const showing = !singles.length ? 'combo' : !combos.length ? 'single' : svcTab;
  const showFab = pastHero && !footerInView && !booking;

  useReveal([catalog, gallery.length, showing, team.length]);

  return (
    <div className="landing">
      {/* ------------------------------------------------ abertura */}
      <header className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="hero-sparkles" aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((i) => <Sparkle key={i} size={[10, 7, 12, 8, 9, 6][i]} className={`hs hs-${i}`} />)}
        </div>
        {content.logo ? (
          <div className="hero-logo-wrap">
            <img className="hero-logo" src={content.logo} alt={`${b?.business_name ?? 'AP Nails'} — ${content.ownerFullName}`} />
          </div>
        ) : (
          // Sem logo em imagem: o nome do negócio em letras, no estilo da marca.
          <h1 className="hero-wordmark">{b?.business_name ?? ' '}</h1>
        )}
        <p className="hero-headline">{content.headline}</p>
        <Divider icon="heart" />
        <button type="button" className="btn btn-gold btn-shine hero-cta" onClick={() => book()}>
          <CalendarIcon size={18} /> Agendar meu horário
        </button>
        <p className="hero-sub">{content.intro}</p>
      </header>

      {/* ------------------------------------------------ serviços */}
      <section id="servicos" className="section section-cream has-wave">
        <WaveEdge fill={BG.cream} />
        <h2 className="section-title">Serviços</h2>
        <Divider />
        {!catalog && !failed && <p className="muted center">Carregando serviços…</p>}
        {failed && (
          <p className="muted center">
            Não foi possível carregar os serviços agora. <a href={waLink(whatsapp)}>Fale comigo no WhatsApp</a>.
          </p>
        )}
        {catalog && !services.length && (
          <p className="muted center">Em breve os serviços estarão disponíveis aqui. Enquanto isso, <a href={waLink(whatsapp)}>me chame no WhatsApp</a>.</p>
        )}

        {/* Com os dois tipos, um seletor mostra uma lista de cada vez. */}
        {singles.length > 0 && combos.length > 0 && (
          <div className="svc-switch" role="tablist" aria-label="Tipo de serviço" data-reveal>
            <button type="button" role="tab" aria-selected={showing === 'single'} className={showing === 'single' ? 'is-active' : ''} onClick={() => setSvcTab('single')}>
              Individuais
            </button>
            <button type="button" role="tab" aria-selected={showing === 'combo'} className={showing === 'combo' ? 'is-active' : ''} onClick={() => setSvcTab('combo')}>
              <Sparkle size={11} /> Combos
            </button>
          </div>
        )}

        {showing === 'single' && singles.length > 0 && (
          <div className="svc-block" role="tabpanel">
            <div className="svc-list">
              {singles.map((s, i) => (
                <article key={s.id} className="svc-item" data-reveal style={{ '--d': `${Math.min(i, 5) * 70}ms` } as React.CSSProperties}>
                  <button type="button" className="svc-thumb" onClick={() => book(s)} aria-label={`Agendar ${s.name}`}>
                    {s.photo_url && <img src={s.photo_url} alt="" loading="lazy" />}
                  </button>
                  <div className="svc-body">
                    <h4>{s.name}</h4>
                    {s.description && <p className="svc-desc">{s.description}</p>}
                    <div className="svc-meta">
                      <span className="price">{fmtMoney(s.price_cents)}</span>
                      <span className="duration"><ClockIcon size={14} /> {fmtDuration(s.duration_min)}</span>
                    </div>
                  </div>
                  <button type="button" className="svc-go" onClick={() => book(s)} aria-label={`Agendar ${s.name}`}>
                    Agendar
                  </button>
                </article>
              ))}
            </div>
          </div>
        )}

        {showing === 'combo' && combos.length > 0 && (
          <div className="svc-block" role="tabpanel">
            <p className="svc-block-sub" data-reveal>Vai fazer mais de um? Escolha um combo: tudo num horário só.</p>
            <div className="combo-grid">
              {combos.map((s, i) => {
                const sv = comboSavings(s, services);
                return (
                  <article key={s.id} className="combo-card" data-reveal style={{ '--d': `${Math.min(i, 5) * 90}ms` } as React.CSSProperties}>
                    <button type="button" className="combo-photo" onClick={() => book(s)} aria-label={`Agendar ${s.name}`}>
                      {s.photo_url && <img src={s.photo_url} alt="" loading="lazy" />}
                      <span className="badge-combo"><Sparkle size={10} /> Combo</span>
                      {sv && <span className="badge-save">Economize {fmtMoney(sv.save)}</span>}
                    </button>
                    <div className="combo-body">
                      <h4>{s.name}</h4>
                      {s.items.length > 0 && (
                        <p className="combo-items">
                          {s.items.map((it, k) => <span key={it.id}>{k > 0 && <PlusIcon size={12} />}{it.name}</span>)}
                        </p>
                      )}
                      {s.description && <p className="svc-desc">{s.description}</p>}
                      <div className="svc-meta">
                        <span className="price">
                          {sv && <s className="price-old">{fmtMoney(sv.separate)}</s>}
                          {fmtMoney(s.price_cents)}
                        </span>
                        <span className="duration"><ClockIcon size={14} /> {fmtDuration(s.duration_min)}</span>
                      </div>
                      <button type="button" className="btn btn-primary btn-block" onClick={() => book(s)}>Agendar combo</button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* ------------------------------------------------ galeria */}
      {gallery.length > 0 && (
        <section className="section section-rose has-wave">
          <WaveEdge fill={BG.rose} />
          <h2 className="section-title light">Galeria</h2>
          <Divider />
          <div data-reveal>
            <Gallery key={gallery.map((p) => p.src).join('|')} photos={gallery} />
          </div>
        </section>
      )}

      {/* ------------------------------------------------ sobre */}
      <section className="section section-cream has-wave">
        <WaveEdge fill={BG.cream} />
        <div className="about">
          <div className="about-photo" data-reveal><img src={aboutPhoto} alt={content.ownerFullName} loading="lazy" /></div>
          <div className="about-text" data-reveal>
            <h2 className="section-title">{content.about.title}</h2>
            <Divider />
            {aboutParagraphs.map((p) => <p key={p}>{p}</p>)}
          </div>
        </div>
        {/* Equipe: só quando mais de um profissional atende. */}
        {team.length > 1 && (
          <div className="team">
            {team.map((p, i) => (
              <figure key={p.id} className="team-card" data-reveal style={{ '--d': `${i * 80}ms`, '--pro': p.color } as React.CSSProperties}>
                <span className="team-photo">{p.photo_url ? <img src={p.photo_url} alt="" loading="lazy" /> : firstName(p.name)[0]}</span>
                <figcaption><strong>{p.name}</strong><span>{p.role}</span></figcaption>
              </figure>
            ))}
          </div>
        )}
      </section>

      {/* ------------------------------------------------ localização */}
      {b?.address && (
        <section className="section section-blush has-wave">
          <WaveEdge fill={BG.blush} />
          <h2 className="section-title">Localização</h2>
          <Divider />
          <p className="address" data-reveal><PinIcon size={18} /> {b.address}</p>
          <div className="map-frame" data-reveal>
            <iframe
              title="Mapa"
              src={`https://maps.google.com/maps?q=${mapsQuery}&z=16&output=embed`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <a className="btn btn-outline" href={b.maps_url || `https://www.google.com/maps/dir/?api=1&destination=${mapsQuery}`} target="_blank" rel="noreferrer">
            <PinIcon size={16} /> Como chegar
          </a>
        </section>
      )}

      {/* ------------------------------------------------ perguntas frequentes */}
      <section className="section section-cream has-wave">
        <WaveEdge fill={BG.cream} />
        <h2 className="section-title">Perguntas frequentes</h2>
        <Divider />
        <div className="faq">
          {content.faq.map((f, i) => (
            <details key={f.q} data-reveal style={{ '--d': `${i * 60}ms` } as React.CSSProperties}>
              <summary>{f.q}<span className="faq-icon"><PlusIcon size={18} /></span></summary>
              <p>{f.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------ rodapé */}
      <footer className="footer has-wave" ref={footerRef}>
        <WaveEdge fill={BG.rose} />
        <p className="footer-brand">{b?.business_name ?? 'AP Nails'}</p>
        <p className="footer-tagline">{content.footerTagline}</p>
        <button type="button" className="btn btn-gold btn-shine footer-cta" onClick={() => book()}>
          <CalendarIcon size={18} /> Agendar meu horário
        </button>
        <div className="footer-links">
          <a href={waLink(whatsapp)} target="_blank" rel="noreferrer"><WhatsAppIcon /> {fmtPhone(whatsapp)}</a>
          {b?.instagram && (
            <a href={`https://instagram.com/${b.instagram}`} target="_blank" rel="noreferrer"><InstagramIcon /> @{b.instagram}</a>
          )}
        </div>
        {hours.length > 0 && (
          <div className="footer-hours">
            <p className="footer-hours-title"><ClockIcon size={16} /> Horário de atendimento</p>
            {hours.map((h) => <p key={h.days}><strong>{h.days}</strong> · {h.label}</p>)}
          </div>
        )}
        <a className="credit" href={content.credit.href}>{content.credit.label}</a>
      </footer>

      <button type="button" className={`fab-book${showFab ? ' is-visible' : ''}`} aria-hidden={!showFab} tabIndex={showFab ? 0 : -1} onClick={() => book()}>
        <CalendarIcon size={17} /> Agendar
      </button>

      {booking && (
        <BookingSheet
          initialService={booking.service}
          services={services}
          professionals={team.length > 1 ? team : []}
          ownerName={ownerFirst}
          whatsapp={whatsapp}
          turnstileKey={catalog?.turnstile_site_key ?? null}
          onClose={() => setBooking(null)}
        />
      )}
    </div>
  );
}
