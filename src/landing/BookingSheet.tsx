import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtDateLong, fmtDuration, fmtMoney, monthShort, weekdayShort } from '../../shared/format';
import type { Professional, Service } from '../../shared/types';
import { api, ApiError, errorMessage } from '../lib/api';
import { isValidPhone, maskPhone, waLink } from '../lib/phone';
import { Turnstile } from '../lib/turnstile';
import { comboSavings, combosWith } from './combos';
import { content } from './content';
import { CloseIcon, Sparkle, WhatsAppIcon } from './Ornaments';

interface Day { date: string; slots: string[] }
interface Booked { id: number; service_name: string; price_cents: number; date: string; start_time: string; end_time: string; professional_name?: string | null }

type Step = 'service' | 'when' | 'details' | 'done';

/**
 * Agendamento em etapas: serviço → dia e horário → dados → pronto.
 * Aberto por um cartão de serviço, já começa no "dia e horário";
 * aberto pelo botão do topo ou o flutuante, começa pela escolha do serviço.
 */
export default function BookingSheet({ initialService, services, professionals = [], ownerName, whatsapp, turnstileKey, onClose }: {
  initialService: Service | null;
  services: Service[];
  /** Equipe: com mais de um, a cliente escolhe com quem (ou "sem preferência"). */
  professionals?: Professional[];
  /** Primeiro nome da profissional (vem do painel). */
  ownerName: string;
  whatsapp: string;
  turnstileKey: string | null;
  onClose: () => void;
}) {
  const [service, setService] = useState<Service | null>(initialService);
  const [step, setStep] = useState<Step>(initialService ? 'when' : 'service');
  const [tab, setTab] = useState<'single' | 'combo'>(initialService?.is_combo ? 'combo' : 'single');
  const [days, setDays] = useState<Day[] | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [booked, setBooked] = useState<Booked | null>(null);
  const [token, setToken] = useState<string | null>(null);
  /** Profissional escolhido; null = sem preferência. */
  const [proId, setProId] = useState<number | null>(null);
  const proName = (pid: number | null) => professionals.find((p) => p.id === pid)?.name.split(' ')[0];
  const [tsReset, setTsReset] = useState(0);
  const stripRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);

  const singles = services.filter((s) => !s.is_combo);
  const combos = services.filter((s) => s.is_combo);

  async function loadDays(svc: Service, keepDate?: string | null) {
    setDays(null);
    try {
      const r = await api<{ days: Day[] }>(`/api/public/availability?service_id=${svc.id}${proId ? `&professional_id=${proId}` : ''}`);
      setDays(r.days);
      const keep = keepDate && r.days.find((d) => d.date === keepDate && d.slots.length);
      setDate(keep ? keepDate! : r.days.find((d) => d.slots.length)?.date ?? null);
    } catch (e) {
      setError(errorMessage(e));
      setDays([]);
    }
  }

  useEffect(() => { if (service) loadDays(service, date); }, [service?.id, proId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Equipe que faz o serviço escolhido (quem não faz não aparece para escolher).
  const team = professionals.filter((p) => !p.services || (service && p.services.includes(service.id)));
  useEffect(() => { if (proId && !team.some((p) => p.id === proId)) setProId(null); }, [service?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = ''; window.removeEventListener('keydown', onKey); };
  }, [onClose]);

  // Ao trocar de etapa, volta ao topo da janela.
  useEffect(() => { sheetRef.current?.scrollTo({ top: 0 }); }, [step]);

  // Mantém o dia selecionado visível na faixa.
  useEffect(() => {
    stripRef.current?.querySelector('.day-chip.is-selected')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [date, days]);

  const slots = useMemo(() => days?.find((d) => d.date === date)?.slots ?? [], [days, date]);
  const hasAny = days?.some((d) => d.slots.length);
  const suggestions = service ? combosWith(service, services) : [];

  function choose(s: Service) {
    setError(null);
    if (s.id !== service?.id) { setTime(null); setService(s); }
    setTab(s.is_combo ? 'combo' : 'single');
    setStep('when');
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!service) return;
    if (name.trim().length < 2) return setError('Informe seu nome.');
    if (!isValidPhone(phone)) return setError('Informe seu WhatsApp com DDD.');
    setError(null);
    setSending(true);
    try {
      const r = await api<{ appointment: Booked }>('/api/public/book', {
        body: { service_id: service.id, date, time, name: name.trim(), phone, turnstile: token, ...(proId ? { professional_id: proId } : {}) },
      });
      setBooked(r.appointment);
      setStep('done');
    } catch (err) {
      if (err instanceof ApiError && err.data.code === 'slot_taken') {
        setTime(null);
        setStep('when');
        await loadDays(service, date);
      }
      setError(errorMessage(err));
      setTsReset((n) => n + 1); // cada verificação vale para um envio
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="bk-overlay" onClick={onClose}>
      <section ref={sheetRef} className="bk-sheet" role="dialog" aria-modal="true" aria-labelledby="bk-title" onClick={(e) => e.stopPropagation()}>
        <div className="bk-handle" aria-hidden="true" />
        <header className="bk-head">
          {service && step !== 'service' ? (
            <div className="bk-service">
              {service.photo_url && <img src={service.photo_url} alt="" />}
              <div>
                <h2 id="bk-title">{service.name}</h2>
                <p className="num">{fmtMoney(service.price_cents)} · {fmtDuration(service.duration_min)}</p>
              </div>
            </div>
          ) : (
            <div className="bk-service">
              <div>
                <h2 id="bk-title">Agendar horário</h2>
                <p>Escolha o serviço</p>
              </div>
            </div>
          )}
          <button type="button" className="bk-close" onClick={onClose} aria-label="Fechar"><CloseIcon size={18} /></button>
        </header>

        {step !== 'done' && (
          <ol className="bk-steps" aria-label="Etapas">
            <li className={step === 'service' ? 'is-current' : 'is-done'}>
              {step === 'service' ? 'Serviço' : <button type="button" onClick={() => setStep('service')}>Serviço</button>}
            </li>
            <li className={step === 'when' ? 'is-current' : step === 'details' ? 'is-done' : ''}>
              {step === 'details' ? <button type="button" onClick={() => setStep('when')}>Dia e horário</button> : 'Dia e horário'}
            </li>
            <li className={step === 'details' ? 'is-current' : ''}>Seus dados</li>
          </ol>
        )}

        {error && <p className="bk-error" role="alert">{error}</p>}

        {step === 'service' && (
          <div className="bk-body">
            {combos.length > 0 && singles.length > 0 && (
              <div className="bk-tabs" role="tablist" aria-label="Tipo de serviço">
                <button type="button" role="tab" aria-selected={tab === 'single'} className={tab === 'single' ? 'is-active' : ''} onClick={() => setTab('single')}>
                  Serviços <small>{singles.length}</small>
                </button>
                <button type="button" role="tab" aria-selected={tab === 'combo'} className={tab === 'combo' ? 'is-active' : ''} onClick={() => setTab('combo')}>
                  <Sparkle size={10} /> Combos <small>{combos.length}</small>
                </button>
              </div>
            )}
            {tab === 'combo' && combos.length > 0 && singles.length > 0 && (
              <p className="bk-hint">Mais de um serviço no mesmo horário.</p>
            )}
            <div className="bk-pick">
              {(combos.length && singles.length ? (tab === 'combo' ? combos : singles) : services).map((s) => {
                const sv = comboSavings(s, services);
                return (
                  <button key={s.id} type="button" className={`bk-pick-item${s.id === service?.id ? ' is-selected' : ''}`} onClick={() => choose(s)}>
                    {s.photo_url ? <img src={s.photo_url} alt="" /> : <span className="bk-pick-ph" />}
                    <span className="bk-pick-text">
                      <strong>{s.name}</strong>
                      {s.is_combo && s.items.length > 0 && <small>{s.items.map((i) => i.name).join(' + ')}</small>}
                      <span className="num">{fmtMoney(s.price_cents)} · {fmtDuration(s.duration_min)}</span>
                    </span>
                    {sv && <span className="bk-save">−{fmtMoney(sv.save)}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 'when' && service && (
          <div className="bk-body">
            {/* Escolheu um serviço que faz parte de um combo: sugere o combo. */}
            {suggestions.map((c) => {
              const sv = comboSavings(c, services);
              const others = c.items.filter((i) => i.id !== service.id).map((i) => i.name);
              return (
                <div key={c.id} className="bk-suggest">
                  <Sparkle size={12} />
                  <span>
                    Vai fazer também {others.join(' e ')}? O combo <strong>{c.name}</strong> sai por <strong className="num">{fmtMoney(c.price_cents)}</strong>
                    {sv ? <> (você economiza <span className="num">{fmtMoney(sv.save)}</span>).</> : ', tudo num horário só.'}
                  </span>
                  <button type="button" className="link" onClick={() => choose(c)}>Trocar</button>
                </div>
              );
            })}

            {team.length > 1 && (
              <>
                <h3 className="bk-label">Com quem?</h3>
                <div className="pro-strip">
                  <button type="button" className={`pro-chip${proId === null ? ' is-selected' : ''}`} onClick={() => { setProId(null); setTime(null); }}>
                    <span className="pro-avatar any"><Sparkle size={14} /></span>Sem preferência
                  </button>
                  {team.map((p) => (
                    <button key={p.id} type="button" className={`pro-chip${proId === p.id ? ' is-selected' : ''}`}
                      style={{ '--pro': p.color } as React.CSSProperties} onClick={() => { setProId(p.id); setTime(null); }}>
                      <span className="pro-avatar">{p.photo_url ? <img src={p.photo_url} alt="" /> : p.name[0]}</span>{p.name.split(' ')[0]}
                    </button>
                  ))}
                </div>
              </>
            )}
            {days === null && <p className="bk-muted">Buscando horários livres…</p>}
            {days && !hasAny && (
              <div className="bk-empty">
                <p>No momento, não há horários livres para este serviço.</p>
                <a className="btn btn-outline" href={waLink(whatsapp, `Olá, ${ownerName}! Queria agendar ${service.name}. Tem algum horário?`)} target="_blank" rel="noreferrer">
                  <WhatsAppIcon size={18} /> Pedir um horário no WhatsApp
                </a>
              </div>
            )}
            {days && hasAny && (
              <>
                <h3 className="bk-label">Escolha o dia</h3>
                <div className="day-strip" ref={stripRef}>
                  {days.map((d, i) => {
                    const showMonth = i === 0 || d.date.endsWith('-01');
                    return (
                      <button
                        key={d.date}
                        type="button"
                        className={`day-chip${d.date === date ? ' is-selected' : ''}`}
                        disabled={!d.slots.length}
                        onClick={() => { setDate(d.date); setTime(null); setError(null); }}
                        aria-label={`${fmtDateLong(d.date)}${d.slots.length ? '' : ', sem horários'}`}
                      >
                        <span className="dc-month">{showMonth ? monthShort(Number(d.date.slice(5, 7))) : ' '}</span>
                        <span className="dc-week">{weekdayShort(d.date)}</span>
                        <span className="dc-day">{Number(d.date.slice(8))}</span>
                      </button>
                    );
                  })}
                </div>
                {date && (
                  <>
                    <h3 className="bk-label">Horários de {fmtDateLong(date)}</h3>
                    <div className="slot-grid">
                      {slots.map((s) => (
                        <button key={s} type="button" className={`slot${s === time ? ' is-selected' : ''}`} onClick={() => { setTime(s); setError(null); }}>
                          {s}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
            <div className="bk-actions">
              <button type="button" className="btn btn-primary" disabled={!date || !time} onClick={() => setStep('details')}>
                Continuar
              </button>
            </div>
          </div>
        )}

        {step === 'details' && service && date && time && (
          <form className="bk-body" onSubmit={submit} noValidate>
            <div className="bk-summary">
              <Sparkle size={12} />
              <span><strong>{fmtDateLong(date)}</strong>, às <strong className="num">{time}</strong>{proId && <> · com {proName(proId)}</>}</span>
              <button type="button" className="link" onClick={() => setStep('when')}>Alterar</button>
            </div>
            <label className="field">
              <span>Seu nome</span>
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} placeholder="Como você se chama?" required />
            </label>
            <label className="field">
              <span>Seu WhatsApp</span>
              <input
                value={phone}
                onChange={(e) => setPhone(maskPhone(e.target.value))}
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="(18) 99999-9999"
                required
              />
            </label>
            <p className="bk-privacy">{content.privacyNote}</p>
            <Turnstile siteKey={turnstileKey} action="booking" onToken={setToken} resetKey={tsReset} />
            <div className="bk-actions">
              <button type="submit" className="btn btn-primary" disabled={sending || (!!turnstileKey && !token)}>
                {sending ? 'Enviando…' : turnstileKey && !token ? 'Verificando segurança…' : 'Confirmar agendamento'}
              </button>
            </div>
          </form>
        )}

        {step === 'done' && booked && (
          <div className="bk-body bk-done">
            <div className="bk-done-icon" aria-hidden="true"><Sparkle size={28} /></div>
            <h3>Recebi seu pedido!</h3>
            <p>Vou confirmar seu horário pelo WhatsApp em breve.</p>
            <div className="bk-ticket">
              <strong>{booked.service_name}</strong>
              <span>{fmtDateLong(booked.date)}</span>
              <span className="num">{booked.start_time} às {booked.end_time}</span>
              {booked.professional_name && <span>com {booked.professional_name}</span>}
              <span className="num">{fmtMoney(booked.price_cents)}</span>
            </div>
            <div className="bk-actions stacked">
              <a className="btn btn-outline" href={waLink(whatsapp, `Olá, ${ownerName}! Acabei de agendar ${booked.service_name} para ${fmtDateLong(booked.date)}, às ${booked.start_time}.`)} target="_blank" rel="noreferrer">
                <WhatsAppIcon size={18} /> Falar no WhatsApp
              </a>
              <button type="button" className="btn btn-ghost" onClick={onClose}>Fechar</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
