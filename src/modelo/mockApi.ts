/**
 * Simulador da API no navegador (mostruário). Responde às mesmas rotas do Worker real
 * (worker/routes/*), mas lendo e gravando só na memória da aba: nada sai do aparelho.
 */
import { fmtDateShort, fmtMoney } from '../../shared/format';
import { computeSlots, dayBlocks, dayWindow, overlaps, type Interval } from '../../shared/schedule';
import { addDays, addMonths, daysBetween, endOfMonth, isDate, isTime, nowIn, startOfMonth, toHHMM, toMin } from '../../shared/time';
import {
  DEFAULT_SETTINGS, PUBLIC_SETTING_KEYS, type Appointment, type ClientHabits, type DateException, type Expense, type PaymentMethod,
  type Professional, type Service, type Settings,
} from '../../shared/types';
import { ApiError } from '../lib/api';
import { BUSINESS_PHONE, TZ, db, type ApptRow, type ProRow, type SvcRow } from './store';
import { profile } from './active';

type Body = Record<string, unknown> | unknown[] | FormData | undefined;
const bad = (msg: string, status = 400, data: Record<string, unknown> = {}) => new ApiError(status, msg, { error: msg, ...data });
const clone = <T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const nowISO = () => new Date().toISOString();
const now = () => nowIn(TZ);
const ACTIVE = ['pending', 'confirmed', 'done'];
const PAYMENTS: PaymentMethod[] = ['pix', 'cash', 'debit', 'credit'];

/** Aviso que, no sistema real, chegaria como notificação no celular do profissional. */
function notify(title: string, body: string) {
  window.dispatchEvent(new CustomEvent('modelo:push', { detail: { title, body } }));
}

function audit(type: string, detail: string, category: 'security' | 'action' | 'alert' = 'action') {
  db.audit.unshift({ id: db.seq.audit++, type, category, detail, at: Date.now() });
}

// ------------------------------------------------------------------ leitura

const client = (id: number) => db.clients.find((c) => c.id === id);
const service = (id: number | null) => db.services.find((s) => s.id === id);
const pro = (id: number | null | undefined) => db.pros.find((p) => p.id === id);
const multi = () => db.pros.length > 1;

function apptOut(a: ApptRow): Appointment {
  const c = client(a.client_id)!;
  const pr = multi() ? pro(a.professional_id) : undefined;
  return {
    ...a,
    client_name: c.name,
    client_phone: c.phone,
    service_color: service(a.service_id)?.color ?? null,
    professional_name: pr?.name ?? null,
    professional_color: pr?.color ?? null,
  };
}
const byDateTime = (x: ApptRow, y: ApptRow) => x.date.localeCompare(y.date) || x.start_time.localeCompare(y.start_time);

function serviceOut(s: SvcRow): Service {
  return {
    id: s.id, name: s.name, description: s.description, price_cents: s.price_cents, duration_min: s.duration_min,
    photo_url: s.photo_url, is_combo: s.is_combo, active: s.active, sort: s.sort, color: s.color,
    items: s.items.map((id) => ({ id, name: service(id)?.name ?? '' })),
  };
}
const listServices = () => [...db.services].sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name)).map(serviceOut);

const proOut = (p: ProRow): Professional => ({ id: p.id, name: p.name, role: p.role, color: p.color, photo_url: p.photo_url, ...(p.does ? { services: p.does } : {}) });
const prosFor = (svcId: number) => db.pros.filter((p) => !p.does || p.does.includes(svcId));

// ------------------------------------------------------------------ horários

function busy(date: string, proId: number | null, excludeId: number | null): Interval[] {
  return db.appts
    .filter((a) => a.date === date && ACTIVE.includes(a.status) && a.id !== excludeId && (proId === null || a.professional_id === proId))
    .map((a) => ({ s: toMin(a.start_time), e: toMin(a.end_time) }));
}

/** Inícios livres do dia para o serviço: com equipe, vale o horário de qualquer profissional que faz o serviço. */
function slotsFor(svc: SvcRow, date: string, publicMode: boolean, opts: { proId?: number | null; excludeId?: number | null } = {}) {
  const n = now();
  if (date < n.date) return [];
  const s = db.settings;
  const minStart = date === n.date ? n.minutes + (publicMode ? s.min_advance_min : 0) : -1;
  const pros = opts.proId ? prosFor(svc.id).filter((p) => p.id === opts.proId) : prosFor(svc.id);
  const set = new Set<string>();
  for (const p of pros) {
    computeSlots(
      { date, weekly: db.weekly, exceptions: db.exceptions, busy: busy(date, p.id, opts.excludeId ?? null) },
      svc.duration_min,
      { mode: publicMode ? s.booking_mode : 'free', stepMin: publicMode ? s.slot_step_min : 15, bufferMin: s.buffer_min, minStart },
    ).forEach((t) => set.add(t));
  }
  return [...set].sort();
}

/** Primeiro profissional livre (que faz o serviço) nesse intervalo; null se ninguém. */
function freePro(svcId: number, date: string, start: string, end: string, excludeId: number | null, wanted?: number | null) {
  const iv = { s: toMin(start), e: toMin(end) };
  const list = prosFor(svcId).filter((p) => !wanted || p.id === wanted);
  return list.find((p) => !busy(date, p.id, excludeId).some((b) => overlaps(iv, b))) ?? null;
}

function conflict(svcId: number, date: string, start: string, end: string, excludeId: number | null): string | null {
  if (!freePro(svcId, date, start, end, excludeId)) {
    const iv = { s: toMin(start), e: toMin(end) };
    const other = db.appts.find((a) => a.date === date && ACTIVE.includes(a.status) && a.id !== excludeId && overlaps(iv, { s: toMin(a.start_time), e: toMin(a.end_time) }));
    if (other) return `Conflita com ${client(other.client_id)?.name} (${other.start_time}–${other.end_time}).`;
  }
  const iv = { s: toMin(start), e: toMin(end) };
  if (dayBlocks(date, db.exceptions).some((b) => overlaps(iv, b))) return 'Esse horário está bloqueado.';
  const win = dayWindow(date, db.weekly, db.exceptions);
  if (!win) return 'Esse dia está fechado na agenda.';
  if (iv.s < win.s || iv.e > win.e) return 'Fora do horário de atendimento do dia.';
  return null;
}

// ------------------------------------------------------------------ escrita

const text = (v: unknown, max = 200) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
const longText = (v: unknown, max = 2000) => String(v ?? '').trim().slice(0, max);
function normalizePhone(p: unknown) {
  let d = String(p ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  return d;
}
const validPhone = (d: string) => /^\d{12,13}$/.test(d);
function int(v: unknown, field: string, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const n = Number(v);
  if (!Number.isFinite(n) || Math.round(n) !== n || n < min || n > max) throw bad(`Valor inválido: ${field}.`);
  return n;
}

function upsertClient(name: string, phone: string) {
  const found = db.clients.find((c) => c.phone === phone && !c.deleted_at);
  if (found) return found.id;
  const id = db.seq.client++;
  db.clients.push({ id, name, phone, notes: '', created_at: nowISO(), deleted_at: null });
  return id;
}

/** Foto escolhida no aparelho: vira um endereço temporário da própria aba (não é enviada a lugar nenhum). */
function photoOf(form: FormData): string | null {
  const f = form.get('photo');
  return f instanceof Blob && f.size ? URL.createObjectURL(f) : null;
}

// ------------------------------------------------------------------ roteador

type Handler = (m: RegExpMatchArray, q: URLSearchParams, body: Body) => unknown;
const routes: [string, RegExp, Handler][] = [];
const on = (method: string, re: RegExp, h: Handler) => routes.push([method, re, h]);

export async function mockApi<T>(path: string, opts: { method?: string; body?: Body } = {}): Promise<T> {
  const method = opts.method ?? (opts.body ? 'POST' : 'GET');
  const url = new URL(path, location.origin);
  // Pequena espera, para as telas de "carregando" se comportarem como no sistema real.
  await new Promise((r) => setTimeout(r, 120 + Math.random() * 160));
  for (const [m, re, h] of routes) {
    const match = url.pathname.match(re);
    if (m === method && match) return clone(await h(match, url.searchParams, opts.body)) as T;
  }
  throw bad('Rota não encontrada.', 404);
}

const obj = (b: Body) => (b && !(b instanceof FormData) && !Array.isArray(b) ? b as Record<string, unknown> : {});
const id = (m: RegExpMatchArray) => Number(m[1]);

// --------------------------------------------------------------- site público

on('GET', /^\/api\/public\/catalog$/, () => ({
  business: Object.fromEntries(PUBLIC_SETTING_KEYS.map((k) => [k, db.settings[k]])),
  services: listServices().filter((s) => s.active && s.photo_url),
  weekly: db.weekly,
  gallery: [...db.gallery].sort((a, b) => a.sort - b.sort).map(({ src, alt }) => ({ src, alt })),
  professionals: multi() ? db.pros.map(proOut) : undefined,
  turnstile_site_key: null,
}));

on('GET', /^\/api\/public\/availability$/, (_m, q) => {
  const svc = service(Number(q.get('service_id')));
  if (!svc || !svc.active) throw bad('Serviço indisponível.', 404);
  const proId = Number(q.get('professional_id')) || null;
  const today = now().date;
  const days = [];
  for (let d = today; d <= addDays(today, db.settings.window_days - 1); d = addDays(d, 1)) days.push({ date: d, slots: slotsFor(svc, d, true, { proId }) });
  return { today, days };
});

on('POST', /^\/api\/public\/book$/, (_m, _q, b) => {
  const body = obj(b);
  const name = text(body.name, 80);
  const phone = normalizePhone(body.phone);
  const { date, time } = body;
  if (name.length < 2) throw bad('Informe seu nome.');
  if (!validPhone(phone)) throw bad('Informe um WhatsApp válido, com DDD.');
  if (!isDate(date) || !isTime(time)) throw bad('Escolha o dia e o horário.');
  const svc = service(Number(body.service_id));
  if (!svc || !svc.active) throw bad('Esse serviço não está disponível.');
  const wanted = Number(body.professional_id) || null;
  if (!slotsFor(svc, date, true, { proId: wanted }).includes(time)) throw bad('Esse horário acabou de ser ocupado. Escolha outro, por favor.', 409, { code: 'slot_taken' });
  const end = toHHMM(toMin(time) + svc.duration_min);
  const p = freePro(svc.id, date, time, end, null, wanted);
  if (!p) throw bad('Esse horário acabou de ser ocupado. Escolha outro, por favor.', 409, { code: 'slot_taken' });
  const clientId = upsertClient(name, phone);
  const a: ApptRow = {
    id: db.seq.appt++, client_id: clientId, service_id: svc.id, service_name: svc.name, price_cents: svc.price_cents, duration_min: svc.duration_min,
    date, start_time: time, end_time: end, status: 'pending', source: 'site', notes: '', confirmation_sent_at: null, confirmed_at: null,
    alert_sent_at: null, reminder_sent_at: null, completed_at: null, cancelled_at: null, expired_at: null, payment_method: null,
    list_price_cents: null, created_at: nowISO(), professional_id: p.id,
  };
  db.appts.push(a);
  notify('Novo agendamento', `${name} · ${svc.name} · ${fmtDateShort(date)} ${time}${multi() ? ` · com ${p.name.split(' ')[0]}` : ''}`);
  return { ok: true, appointment: { id: a.id, service_name: svc.name, price_cents: svc.price_cents, date, start_time: time, end_time: end, professional_name: multi() ? p.name : null } };
});

// --------------------------------------------------------------- painel: entrada

on('GET', /^\/api\/admin\/auth\/config$/, () => ({ turnstile_site_key: null, has_password: true, locked_until: null, ip_locked_until: null, geo_blocked: false }));
on('POST', /^\/api\/admin\/(login|logout)$/, () => ({ ok: true }));
on('GET', /^\/api\/admin\/me$/, () => {
  const n = now();
  return { today: n.date, minutes: n.minutes, settings: db.settings, professionals: multi() ? db.pros.map(proOut) : [] };
});

// --------------------------------------------------------------- agendamentos

on('GET', /^\/api\/admin\/appointments$/, (_m, q) => {
  let list = db.appts;
  const date = q.get('date'); const from = q.get('from'); const to = q.get('to'); const st = q.get('status'); const cid = q.get('client_id');
  if (isDate(date)) list = list.filter((a) => a.date === date);
  if (isDate(from)) list = list.filter((a) => a.date >= from);
  if (isDate(to)) list = list.filter((a) => a.date <= to);
  if (st) { const s = st.split(','); list = list.filter((a) => s.includes(a.status)); }
  if (cid) list = list.filter((a) => a.client_id === Number(cid));
  return [...list].sort(byDateTime).slice(0, 2000).map(apptOut);
});

on('GET', /^\/api\/admin\/appointments\/attention$/, () => {
  const today = now().date;
  const reminderDate = db.settings.reminder_when === 'day_before' ? addDays(today, 1) : today;
  const sorted = [...db.appts].sort(byDateTime);
  return {
    today,
    reminder_date: reminderDate,
    pending: sorted.filter((a) => a.status === 'pending').map(apptOut),
    reminders: sorted.filter((a) => a.status === 'confirmed' && a.date === reminderDate && !a.reminder_sent_at).map(apptOut),
    expired: sorted.filter((a) => a.status === 'expired' && a.date >= today).map(apptOut),
  };
});

on('GET', /^\/api\/admin\/appointments\/slots$/, (_m, q) => {
  const date = q.get('date');
  const svc = service(Number(q.get('service_id')));
  if (!isDate(date) || !svc) throw bad('Informe data e serviço.');
  const excludeId = Number(q.get('exclude_id')) || null;
  return { slots: slotsFor(svc, date, false, { excludeId }), suggested: slotsFor(svc, date, true, { excludeId }) };
});

on('GET', /^\/api\/admin\/appointments\/(\d+)$/, (m) => {
  const a = db.appts.find((x) => x.id === id(m));
  if (!a) throw bad('Agendamento não encontrado.', 404);
  const done = db.appts.filter((x) => x.client_id === a.client_id && x.status === 'done');
  const last = done.filter((x) => x.id !== a.id && x.date <= a.date).map((x) => x.date).sort().at(-1) ?? null;
  return { ...apptOut(a), client: { visits: done.length, total_cents: done.reduce((s, x) => s + x.price_cents, 0), last_visit: last, notes: client(a.client_id)?.notes ?? '' } };
});

on('POST', /^\/api\/admin\/appointments$/, (_m, _q, b) => {
  const body = obj(b);
  let clientId: number;
  if (body.client_id) {
    clientId = Number(body.client_id);
    if (!client(clientId)) throw bad('Cliente não encontrada.');
  } else {
    const name = text(body.client_name, 80);
    const phone = normalizePhone(body.client_phone);
    if (name.length < 2) throw bad('Informe o nome da cliente.');
    if (!validPhone(phone)) throw bad('Informe um WhatsApp válido, com DDD.');
    clientId = upsertClient(name, phone);
  }
  const svc = service(Number(body.service_id));
  if (!svc) throw bad('Escolha o serviço.');
  const { date, start_time: start } = body;
  if (!isDate(date) || !isTime(start)) throw bad('Informe data e horário.');
  const end = toHHMM(toMin(start) + svc.duration_min);
  const c = conflict(svc.id, date, start, end, null);
  if (c && !body.force) throw bad(c, 409, { code: 'conflict', can_force: true });
  const p = freePro(svc.id, date, start, end, null) ?? prosFor(svc.id)[0] ?? db.pros[0];
  const t = nowISO();
  const a: ApptRow = {
    id: db.seq.appt++, client_id: clientId, service_id: svc.id, service_name: svc.name, price_cents: svc.price_cents, duration_min: svc.duration_min,
    date, start_time: start, end_time: end, status: 'confirmed', source: 'admin', notes: longText(body.notes, 1000), confirmation_sent_at: null,
    confirmed_at: t, alert_sent_at: null, reminder_sent_at: null, completed_at: null, cancelled_at: null, expired_at: null, payment_method: null,
    list_price_cents: null, created_at: t, professional_id: p.id,
  };
  db.appts.push(a);
  audit('appt_created', `${client(clientId)?.name} · ${svc.name} · ${fmtDateShort(date)} ${start}`);
  return apptOut(a);
});

on('PATCH', /^\/api\/admin\/appointments\/(\d+)$/, (m, _q, b) => {
  const a = db.appts.find((x) => x.id === id(m));
  if (!a) throw bad('Agendamento não encontrado.', 404);
  const body = obj(b);
  const before = { ...a };
  let svc = service(a.service_id);
  if (body.service_id !== undefined && Number(body.service_id) !== a.service_id) {
    svc = service(Number(body.service_id));
    if (!svc) throw bad('Serviço não encontrado.');
  }
  const date = body.date !== undefined ? body.date : a.date;
  const start = body.start_time !== undefined ? body.start_time : a.start_time;
  if (!isDate(date)) throw bad('Data inválida.');
  if (!isTime(start)) throw bad('Horário inválido.');
  const dur = svc?.duration_min ?? a.duration_min;
  const end = toHHMM(toMin(start) + dur);
  const moved = date !== a.date || start !== a.start_time || dur !== a.duration_min;
  if (moved && ['pending', 'confirmed'].includes(a.status)) {
    const c = conflict(svc?.id ?? 0, date, start, end, a.id);
    if (c && !body.force) throw bad(c, 409, { code: 'conflict', can_force: true });
    const p = svc ? freePro(svc.id, date, start, end, a.id, a.professional_id) ?? freePro(svc.id, date, start, end, a.id) : null;
    if (p) a.professional_id = p.id;
  }
  if (svc && svc.id !== a.service_id) {
    Object.assign(a, { service_id: svc.id, service_name: svc.name, price_cents: svc.price_cents, duration_min: svc.duration_min, list_price_cents: null });
  }
  Object.assign(a, { date, start_time: start, end_time: end });
  if (body.notes !== undefined) a.notes = longText(body.notes, 1000);
  if (moved) a.reminder_sent_at = null;
  const ch: string[] = [];
  if (date !== before.date || start !== before.start_time) ch.push(`${fmtDateShort(before.date)} ${before.start_time} → ${fmtDateShort(date)} ${start}`);
  if (a.service_id !== before.service_id) ch.push(`${before.service_name} → ${a.service_name}`);
  if (ch.length) audit('appt_updated', `${client(a.client_id)?.name} · ${ch.join(' · ')}`);
  return apptOut(a);
});

on('POST', /^\/api\/admin\/appointments\/(\d+)\/action$/, (m, _q, b) => {
  const a = db.appts.find((x) => x.id === id(m));
  if (!a) throw bad('Agendamento não encontrado.', 404);
  const { action, payment_method, force, price_cents } = obj(b);
  const t = nowISO();
  const need = (...st: string[]) => { if (!st.includes(a.status)) throw bad('Essa ação não vale para o status atual do agendamento.'); };
  const name = client(a.client_id)?.name;
  switch (action) {
    case 'confirmation_sent': need('pending'); a.confirmation_sent_at = t; break;
    case 'undo_confirmation_sent': need('pending'); a.confirmation_sent_at = null; break;
    case 'confirm': need('pending'); a.status = 'confirmed'; a.confirmed_at = t; audit('appt_confirmed', `${name} · ${fmtDateShort(a.date)} ${a.start_time}`); break;
    case 'reminder_sent': need('confirmed'); a.reminder_sent_at = t; break;
    case 'undo_reminder_sent': a.reminder_sent_at = null; break;
    case 'complete': {
      need('confirmed', 'pending', 'done');
      if (!PAYMENTS.includes(payment_method as PaymentMethod)) throw bad('Escolha a forma de pagamento.');
      const charged = price_cents === undefined ? a.price_cents : int(price_cents, 'valor', 0, 10_000_00);
      const original = a.list_price_cents ?? a.price_cents;
      Object.assign(a, { status: 'done', payment_method, price_cents: charged, list_price_cents: charged === original ? null : original, completed_at: a.completed_at ?? t, confirmed_at: a.confirmed_at ?? t });
      audit('appt_completed', `${name} · ${fmtDateShort(a.date)} ${a.start_time} · ${fmtMoney(charged)} · ${payment_method}`);
      break;
    }
    case 'cancel': need('pending', 'confirmed'); a.status = 'cancelled'; a.cancelled_at = t; audit('appt_cancelled', `${name} · ${fmtDateShort(a.date)} ${a.start_time}`); break;
    case 'reopen': {
      need('cancelled', 'expired', 'done');
      if (a.status !== 'done') {
        const c = conflict(a.service_id ?? 0, a.date, a.start_time, a.end_time, a.id);
        if (c && !force) throw bad(c, 409, { code: 'conflict', can_force: true });
        Object.assign(a, { status: 'pending', cancelled_at: null, expired_at: null, confirmation_sent_at: null, alert_sent_at: null });
      } else {
        Object.assign(a, { status: 'confirmed', completed_at: null, payment_method: null });
      }
      audit('appt_reopened', `${name} · ${fmtDateShort(a.date)} ${a.start_time}`);
      break;
    }
    default: throw bad('Ação desconhecida.');
  }
  return apptOut(a);
});

// --------------------------------------------------------------- serviços

on('GET', /^\/api\/admin\/services$/, () => listServices());

function saveService(sid: number | null, b: Body) {
  if (!(b instanceof FormData)) throw bad('Dados inválidos.');
  let data: Record<string, unknown>;
  try { data = JSON.parse(String(b.get('data') ?? '{}')); } catch { throw bad('Dados inválidos.'); }
  const photo = photoOf(b);
  const name = text(data.name, 80);
  if (name.length < 2) throw bad('Informe o nome do serviço.');
  const price = int(data.price_cents, 'preço', 0, 10_000_00);
  const duration = int(data.duration_min, 'duração', 15, 12 * 60);
  if (duration % 15 !== 0) throw bad('A duração deve ser em passos de 15 minutos.');
  const isCombo = !!data.is_combo;
  const items = Array.isArray(data.items) ? [...new Set(data.items.map(Number))].filter((x) => x !== sid && !service(x)?.is_combo && service(x)) : [];
  if (isCombo && items.length < 2) throw bad('Um combo precisa ter pelo menos 2 serviços.');
  const current = sid ? service(sid) : undefined;
  if (sid && !current) throw bad('Serviço não encontrado.', 404);
  if (!photo && !current?.photo_url) throw bad('A foto do serviço é obrigatória.');
  const color = typeof data.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(data.color) ? data.color : null;
  const fields = { name, description: longText(data.description, 300), price_cents: price, duration_min: duration, is_combo: isCombo, active: data.active === undefined ? true : !!data.active, items: isCombo ? items : [] };
  let row: SvcRow;
  if (current) {
    Object.assign(current, fields, color ? { color } : {}, photo ? { photo_url: photo } : {});
    row = current;
    audit('service_updated', name);
  } else {
    row = { id: db.seq.service++, ...fields, photo_url: photo!, sort: Math.max(-1, ...db.services.map((s) => s.sort)) + 1, color: color ?? '#5B8DD9' };
    db.services.push(row);
    audit('service_created', `${name} · ${fmtMoney(price)}`);
  }
  return serviceOut(row);
}
on('POST', /^\/api\/admin\/services$/, (_m, _q, b) => saveService(null, b));
on('PUT', /^\/api\/admin\/services\/(\d+)$/, (m, _q, b) => saveService(id(m), b));
on('POST', /^\/api\/admin\/services\/reorder$/, (_m, _q, b) => {
  const ids = (obj(b).ids as number[]) ?? [];
  ids.forEach((x, i) => { const s = service(Number(x)); if (s) s.sort = i; });
  return { ok: true };
});
on('DELETE', /^\/api\/admin\/services\/(\d+)$/, (m) => {
  const s = service(id(m));
  if (!s) throw bad('Serviço não encontrado.', 404);
  if (db.appts.some((a) => a.service_id === s.id)) {
    s.active = false;
    audit('service_hidden', `${s.name} (tem histórico, ficou oculto)`);
    return { deleted: false, deactivated: true };
  }
  db.services.splice(db.services.indexOf(s), 1);
  audit('service_deleted', `${s.name} · ${fmtMoney(s.price_cents)}`);
  return { deleted: true };
});

// --------------------------------------------------------------- clientes

function clientOut(c: (typeof db.clients)[number], today: string) {
  const mine = db.appts.filter((a) => a.client_id === c.id);
  const done = mine.filter((a) => a.status === 'done');
  const next = mine.filter((a) => ['pending', 'confirmed'].includes(a.status) && a.date >= today).map((a) => a.date).sort()[0] ?? null;
  return {
    ...c, visits: done.length, total_cents: done.reduce((s, a) => s + a.price_cents, 0),
    last_visit: done.map((a) => a.date).sort().at(-1) ?? null, next_visit: next,
  };
}

on('GET', /^\/api\/admin\/clients$/, (_m, q) => {
  const today = now().date;
  const term = text(q.get('q'), 60).toLowerCase();
  const digits = term.replace(/\D/g, '');
  let list = db.clients.filter((c) => !c.deleted_at).map((c) => clientOut(c, today));
  if (term) list = list.filter((c) => c.name.toLowerCase().includes(term) || (digits.length >= 3 && c.phone.includes(digits)));
  if (q.get('filter') === 'missing') {
    const limit = addDays(today, -db.settings.missing_after_days);
    list = list.filter((c) => c.last_visit && c.last_visit <= limit && !c.next_visit).sort((a, b) => a.last_visit!.localeCompare(b.last_visit!));
  } else {
    list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }
  return list.slice(0, 300);
});

on('GET', /^\/api\/admin\/clients\/(\d+)$/, (m) => {
  const c = client(id(m));
  if (!c || c.deleted_at) throw bad('Cliente não encontrada (pode ter sido excluída).', 404);
  const history = db.appts.filter((a) => a.client_id === c.id).sort((x, y) => byDateTime(y, x)).map(apptOut);
  return { ...clientOut(c, now().date), history, habits: habitsOf(history) };
});

function habitsOf(history: Appointment[]): ClientHabits {
  const done = history.filter((a) => a.status === 'done');
  const count = new Map<string, number>();
  for (const a of done) count.set(a.service_name, (count.get(a.service_name) ?? 0) + 1);
  const [top] = [...count.entries()].sort((x, y) => y[1] - x[1]);
  const dates = [...new Set(done.map((a) => a.date))].sort();
  const every = dates.length >= 2 ? Math.round(daysBetween(dates[0], dates.at(-1)!) / (dates.length - 1)) : null;
  return {
    top_service: top?.[0] ?? null, top_count: top?.[1] ?? 0, every_days: every && every > 0 ? every : null,
    cancelled: history.filter((a) => a.status === 'cancelled').length, expired: history.filter((a) => a.status === 'expired').length,
  };
}

on('PUT', /^\/api\/admin\/clients\/(\d+)$/, (m, _q, b) => {
  const c = client(id(m));
  if (!c || c.deleted_at) throw bad('Cliente não encontrada.', 404);
  const body = obj(b);
  const name = text(body.name, 80);
  const phone = normalizePhone(body.phone);
  if (name.length < 2) throw bad('Informe o nome.');
  if (!validPhone(phone)) throw bad('WhatsApp inválido.');
  if (db.clients.some((x) => x.phone === phone && x.id !== c.id)) throw bad('Já existe outra cliente com esse WhatsApp.');
  Object.assign(c, { name, phone, notes: longText(body.notes, 2000) });
  audit('client_updated', name);
  return { ok: true };
});

on('DELETE', /^\/api\/admin\/clients\/(\d+)$/, (m) => {
  const c = client(id(m));
  if (!c || c.deleted_at) throw bad('Cliente não encontrada.', 404);
  const today = now().date;
  const upcoming = db.appts.filter((a) => a.client_id === c.id && ['pending', 'confirmed'].includes(a.status) && a.date >= today).length;
  if (upcoming) throw bad(`Ela tem ${upcoming} ${upcoming === 1 ? 'horário marcado' : 'horários marcados'}. Cancele antes de excluir.`);
  Object.assign(c, { name: 'Cliente excluída', phone: `excluida-${c.id}`, notes: '', deleted_at: nowISO() });
  db.appts.filter((a) => a.client_id === c.id).forEach((a) => { a.notes = ''; });
  audit('client_deleted', `ficha nº ${c.id} · atendimentos mantidos no financeiro sem identificação`);
  return { ok: true };
});

// --------------------------------------------------------------- financeiro

on('GET', /^\/api\/admin\/finance$/, (_m, q) => {
  const n = now();
  const today = n.date;
  const nowTime = toHHMM(n.minutes);
  const from = q.get('from') ?? startOfMonth(today);
  const to = q.get('to') ?? endOfMonth(today);
  if (!isDate(from) || !isDate(to) || to < from) throw bad('Período inválido.');
  const inRange = (d: string, f = from, t = to) => d >= f && d <= t;
  const done = db.appts.filter((a) => a.status === 'done' && inRange(a.date));
  const open = db.appts.filter((a) => ['pending', 'confirmed'].includes(a.status) && inRange(a.date));
  const isUpcoming = (a: ApptRow) => a.date > today || (a.date === today && a.end_time > nowTime);
  const upcoming = open.filter(isUpcoming);
  const overdue = open.filter((a) => !isUpcoming(a));
  const exps = db.expenses.filter((e) => inRange(e.date));
  const sum = <X,>(l: X[], f: (x: X) => number) => l.reduce((s, x) => s + f(x), 0);
  const group = <X,>(l: X[], key: (x: X) => string) => {
    const m = new Map<string, X[]>();
    for (const x of l) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
    return m;
  };
  const revenue = sum(done, (a) => a.price_cents);
  const expTotal = sum(exps, (e) => e.amount_cents);
  const cmpFrom = q.get('cmp_from'); const cmpTo = q.get('cmp_to');
  const prev = isDate(cmpFrom) && isDate(cmpTo) ? db.appts.filter((a) => a.status === 'done' && inRange(a.date, cmpFrom, cmpTo)) : null;
  const monthsFrom = startOfMonth(addMonths(to, -5));
  const monthOf = (d: string) => d.slice(0, 7);

  return {
    from, to,
    summary: {
      revenue, expenses: expTotal, profit: revenue - expTotal, count: done.length, ticket: done.length ? Math.round(revenue / done.length) : 0,
      expected: sum(upcoming, (a) => a.price_cents), expected_count: upcoming.length,
      overdue: sum(overdue, (a) => a.price_cents), overdue_count: overdue.length,
    },
    today,
    overdue: [...overdue].sort((x, y) => byDateTime(y, x)).slice(0, 50).map(apptOut),
    by_day: [...group(done, (a) => a.date)].sort().map(([date, l]) => ({ date, total: sum(l, (a) => a.price_cents), count: l.length })),
    by_day_expected: [...group(upcoming, (a) => a.date)].map(([date, l]) => ({ date, total: sum(l, (a) => a.price_cents) })),
    by_day_method: [...group(done, (a) => `${a.date}|${a.payment_method}`)].map(([k, l]) => ({ date: k.split('|')[0], method: l[0].payment_method, total: sum(l, (a) => a.price_cents) })),
    by_day_expenses: [...group(exps, (e) => e.date)].map(([date, l]) => ({ date, total: sum(l, (e) => e.amount_cents) })),
    by_service: [...group(done, (a) => a.service_name)].map(([name, l]) => ({ name, count: l.length, total: sum(l, (a) => a.price_cents), photo_url: service(l[0].service_id)?.photo_url ?? null }))
      .sort((x, y) => y.total - x.total || y.count - x.count).slice(0, 10),
    by_month: Array.from({ length: 24 }, (_, i) => addMonths(from, i).slice(0, 7)).filter((mo) => mo <= to.slice(0, 7)).map((mo) => ({
      month: mo, revenue: sum(done.filter((a) => monthOf(a.date) === mo), (a) => a.price_cents), expenses: sum(exps.filter((e) => monthOf(e.date) === mo), (e) => e.amount_cents),
    })),
    previous: prev ? { from: cmpFrom, to: cmpTo, revenue: sum(prev, (a) => a.price_cents), count: prev.length } : null,
    by_client: [...group(done, (a) => String(a.client_id))].map(([cid, l]) => ({ id: Number(cid), name: client(Number(cid))?.name ?? '', count: l.length, total: sum(l, (a) => a.price_cents) }))
      .sort((x, y) => y.count - x.count || y.total - x.total).slice(0, 10),
    by_method: [...group(done, (a) => String(a.payment_method))].map(([method, l]) => ({ method, count: l.length, total: sum(l, (a) => a.price_cents) })).sort((x, y) => y.total - x.total),
    by_category: [...group(exps, (e) => e.category)].map(([category, l]) => ({ category, total: sum(l, (e) => e.amount_cents) })).sort((x, y) => y.total - x.total),
    by_professional: multi()
      ? db.pros.map((p) => { const l = done.filter((a) => a.professional_id === p.id); return { id: p.id, name: p.name, color: p.color, count: l.length, total: sum(l, (a) => a.price_cents) }; })
        .sort((x, y) => y.total - x.total)
      : undefined,
    monthly: Array.from({ length: 6 }, (_, i) => {
      const mo = addMonths(monthsFrom, i).slice(0, 7);
      const r = sum(db.appts.filter((a) => a.status === 'done' && monthOf(a.date) === mo), (a) => a.price_cents);
      const e = sum(db.expenses.filter((x) => monthOf(x.date) === mo), (x) => x.amount_cents);
      return { month: mo, revenue: r, expenses: e, profit: r - e };
    }),
    history: [...done].sort((x, y) => byDateTime(y, x)).slice(0, 300).map(apptOut),
    expenses: [...exps].sort((x, y) => y.date.localeCompare(x.date) || y.id - x.id),
  };
});

function readExpense(b: Body) {
  const body = obj(b);
  if (!isDate(body.date)) throw bad('Informe a data.');
  const description = text(body.description, 120);
  if (!description) throw bad('Informe a descrição.');
  const amount = int(body.amount_cents, 'valor', 1, 100_000_00);
  const category = db.settings.expense_categories.includes(String(body.category)) ? String(body.category) : 'Outros';
  return { date: body.date, description, category, amount_cents: amount };
}
on('POST', /^\/api\/admin\/finance\/expenses$/, (_m, _q, b) => {
  const e: Expense = { id: db.seq.expense++, ...readExpense(b) };
  db.expenses.push(e);
  audit('expense_created', `${e.description} · ${fmtMoney(e.amount_cents)} · ${fmtDateShort(e.date)}`);
  return e;
});
on('PUT', /^\/api\/admin\/finance\/expenses\/(\d+)$/, (m, _q, b) => {
  const e = db.expenses.find((x) => x.id === id(m));
  if (!e) throw bad('Despesa não encontrada.', 404);
  Object.assign(e, readExpense(b));
  audit('expense_updated', `${e.description} · ${fmtMoney(e.amount_cents)}`);
  return { ok: true };
});
on('DELETE', /^\/api\/admin\/finance\/expenses\/(\d+)$/, (m) => {
  const i = db.expenses.findIndex((x) => x.id === id(m));
  if (i >= 0) { const [e] = db.expenses.splice(i, 1); audit('expense_deleted', `${e.description} · ${fmtMoney(e.amount_cents)} · ${fmtDateShort(e.date)}`); }
  return { ok: true };
});

// --------------------------------------------------------------- galeria

const galleryOut = () => [...db.gallery].sort((a, b) => a.sort - b.sort || a.id - b.id).map(({ id: gid, src, alt, uploaded }) => ({ id: gid, src, alt, uploaded }));
on('GET', /^\/api\/admin\/gallery$/, () => galleryOut());
on('POST', /^\/api\/admin\/gallery$/, (_m, _q, b) => {
  if (!(b instanceof FormData)) throw bad('Escolha uma foto.');
  const src = photoOf(b);
  if (!src) throw bad('Escolha uma foto.');
  if (db.gallery.length >= 24) throw bad('A galeria aceita até 24 fotos. Remova alguma antes.');
  const row = { id: db.seq.photo++, src, alt: text(b.get('alt'), 160), sort: Math.min(0, ...db.gallery.map((g) => g.sort)) - 1, uploaded: true };
  db.gallery.push(row);
  audit('gallery_added', row.alt || 'sem descrição');
  return { id: row.id, src, alt: row.alt, uploaded: true };
});
on('PUT', /^\/api\/admin\/gallery\/(\d+)$/, (m, _q, b) => {
  const g = db.gallery.find((x) => x.id === id(m));
  if (!g || !(b instanceof FormData)) throw bad('Foto não encontrada.', 404);
  const src = photoOf(b);
  if (src) Object.assign(g, { src, uploaded: true });
  g.alt = text(b.get('alt'), 160);
  audit('gallery_updated', g.alt || 'sem descrição');
  return { id: g.id, src: g.src, alt: g.alt, uploaded: g.uploaded };
});
on('POST', /^\/api\/admin\/gallery\/reorder$/, (_m, _q, b) => {
  ((obj(b).ids as number[]) ?? []).forEach((x, i) => { const g = db.gallery.find((p) => p.id === Number(x)); if (g) g.sort = i; });
  return galleryOut();
});
on('DELETE', /^\/api\/admin\/gallery\/(\d+)$/, (m) => {
  const i = db.gallery.findIndex((x) => x.id === id(m));
  if (i < 0) throw bad('Foto não encontrada.', 404);
  const [g] = db.gallery.splice(i, 1);
  audit('gallery_removed', g.alt || 'sem descrição');
  return { ok: true };
});

// --------------------------------------------------------------- ajustes

on('GET', /^\/api\/admin\/settings$/, () => db.settings);
on('PUT', /^\/api\/admin\/settings$/, (_m, _q, b) => {
  const body = obj(b) as Partial<Settings>;
  const s = db.settings as unknown as Record<string, unknown>;
  for (const k of ['business_name', 'owner_name', 'address', 'maps_url'] as const) if (body[k] !== undefined) s[k] = text(body[k], k === 'maps_url' ? 500 : 200);
  if (body.instagram !== undefined) s.instagram = text(body.instagram, 60).replace(/^@/, '');
  // O WhatsApp do mostruário é sempre fictício (DDD 00): nenhuma mensagem chega a ninguém.
  if (body.whatsapp !== undefined) s.whatsapp = BUSINESS_PHONE;
  for (const k of ['booking_mode', 'reminder_when', 'reminder_notice_time', 'about_text'] as const) if (body[k] !== undefined) s[k] = body[k];
  for (const k of ['slot_step_min', 'buffer_min', 'min_advance_min', 'window_days', 'missing_after_days'] as const) if (body[k] !== undefined) s[k] = Number(body[k]);
  for (const k of ['tpl_confirm', 'tpl_reminder', 'tpl_reschedule'] as const) if (body[k] !== undefined) s[k] = longText(body[k], 1500) || DEFAULT_SETTINGS[k];
  if (body.expense_categories !== undefined) {
    const cats = [...new Set((body.expense_categories ?? []).map((x) => text(x, 40)).filter(Boolean))];
    if (!cats.length) throw bad('Mantenha pelo menos uma categoria.');
    s.expense_categories = cats;
  }
  audit('settings_updated', 'ajustes');
  return db.settings;
});
on('POST', /^\/api\/admin\/settings\/about-photo$/, (_m, _q, b) => {
  const src = b instanceof FormData ? photoOf(b) : null;
  if (!src) throw bad('Escolha uma foto.');
  db.settings.about_photo_key = src;
  audit('about_photo_updated', 'foto trocada');
  return db.settings;
});
on('DELETE', /^\/api\/admin\/settings\/about-photo$/, () => { db.settings.about_photo_key = ''; return db.settings; });

on('GET', /^\/api\/admin\/settings\/hours$/, () => db.weekly);
on('PUT', /^\/api\/admin\/settings\/hours$/, (_m, _q, b) => {
  const rows = Array.isArray(b) ? b as { weekday: number; open: boolean; start_time: string; end_time: string }[] : [];
  for (const r of rows) {
    if (!isTime(r.start_time) || !isTime(r.end_time) || toMin(r.end_time) <= toMin(r.start_time)) throw bad('Confira os horários: o fim precisa ser depois do início.');
  }
  for (const r of rows) Object.assign(db.weekly.find((w) => w.weekday === r.weekday)!, { open: !!r.open, start_time: r.start_time, end_time: r.end_time });
  audit('hours_updated', 'semana padrão');
  return db.weekly;
});

on('GET', /^\/api\/admin\/settings\/exceptions$/, (_m, q) => {
  const from = q.get('from') ?? now().date; const to = q.get('to') ?? '9999-12-31';
  return db.exceptions.filter((x) => x.date_to >= from && x.date_from <= to).sort((a, b) => a.date_from.localeCompare(b.date_from));
});
on('POST', /^\/api\/admin\/settings\/exceptions$/, (_m, _q, b) => {
  const body = obj(b) as Partial<DateException> & { kind: DateException['kind'] };
  if (!['closed', 'block', 'special'].includes(body.kind)) throw bad('Tipo inválido.');
  if (!isDate(body.date_from)) throw bad('Informe a data.');
  const to = body.kind === 'closed' && body.date_to ? body.date_to : body.date_from;
  if (!isDate(to) || to < body.date_from) throw bad('A data final precisa ser depois da inicial.');
  let start: string | null = null; let end: string | null = null;
  if (body.kind !== 'closed') {
    if (!isTime(body.start_time) || !isTime(body.end_time) || toMin(body.end_time) <= toMin(body.start_time)) throw bad('Informe o horário de início e fim.');
    start = body.start_time; end = body.end_time;
  }
  if (body.kind === 'special') db.exceptions = db.exceptions.filter((x) => !(x.kind === 'special' && x.date_from === body.date_from));
  const x: DateException = { id: db.seq.exception++, kind: body.kind, date_from: body.date_from, date_to: to, start_time: start, end_time: end, reason: text(body.reason, 120) };
  db.exceptions.push(x);
  audit('exception_created', `${body.date_from}${to !== body.date_from ? ` a ${to}` : ''}`);
  const affected = db.appts.filter((a) => a.date >= body.date_from! && a.date <= to && ['pending', 'confirmed'].includes(a.status)).length;
  return { exception: x, affected };
});
on('DELETE', /^\/api\/admin\/settings\/exceptions\/(\d+)$/, (m) => {
  db.exceptions = db.exceptions.filter((x) => x.id !== id(m));
  audit('exception_deleted', '');
  return { ok: true };
});

// Segurança: no mostruário só se olha. Senha e restrições não mudam.
const DEMO_LOCK = 'No modelo de demonstração isso fica bloqueado. No sistema real, só o profissional altera, com a senha dele.';
on('POST', /^\/api\/admin\/settings\/(password|recovery-code|geo)$/, () => { throw bad(DEMO_LOCK); });
on('POST', /^\/api\/admin\/settings\/sessions\/revoke-others$/, () => ({ ok: true }));
on('DELETE', /^\/api\/admin\/settings\/(sessions|ip-blocks)\/.+$/, () => ({ ok: true }));
on('GET', /^\/api\/admin\/settings\/security$/, () => {
  const city = profile.business.address.split(',').at(-1)?.replace(/ - \w\w$/, '').trim() ?? '';
  return {
    sessions: [{ id: 1, created_at: Date.now() - 20 * 86400_000, last_seen: Date.now(), device: 'Chrome no Android', current: true }],
    events: db.audit.filter((e) => e.category !== 'action').slice(0, 15).map((e) => ({ type: e.type, at: e.at, device: 'Chrome no Android' })),
    recovery: { created_at: Date.now() - 20 * 86400_000 },
    ip_blocks: [],
    geo: { enabled: true, countries: ['BR'] },
    here: { ip: '—', country: 'BR', country_name: 'Brasil', city },
  };
});
on('GET', /^\/api\/admin\/settings\/audit$/, (_m, q) => {
  const cat = q.get('category');
  const before = Number(q.get('before')) || Date.now() + 1;
  const list = db.audit.filter((e) => e.at < before && (!cat || e.category === cat));
  const city = profile.business.address.split(',').at(-1)?.replace(/ - \w\w$/, '').trim() ?? '';
  return {
    events: list.slice(0, 40).map((e) => ({ ...e, ip: '—', device: 'Chrome no Android', country: 'BR', country_name: 'Brasil', city, network: '' })),
    more: list.length > 40,
  };
});

// Notificações: no mostruário aparecem como um aviso na própria tela.
on('GET', /^\/api\/admin\/settings\/push\/key$/, () => ({ key: 'modelo' }));
on('POST', /^\/api\/admin\/settings\/push\/subscribe$/, () => ({ ok: true }));
on('POST', /^\/api\/admin\/settings\/push\/test$/, () => {
  notify('Notificações ativadas', 'Você vai ser avisado a cada novo agendamento.');
  return { sent: 1 };
});
