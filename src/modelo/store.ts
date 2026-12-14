/**
 * "Banco de dados" do mostruário: vive só na memória da aba e é recriado a cada visita.
 * Gera um ano de movimento fictício a partir de hoje, para a agenda e o financeiro parecerem reais.
 */
import { dayWindow } from '../../shared/schedule';
import { addDays, nowIn, toHHMM, toMin } from '../../shared/time';
import {
  DEFAULT_SETTINGS, serviceColor, type Appointment, type DateException, type Expense, type PaymentMethod, type Settings, type Status, type WeeklyHour,
} from '../../shared/types';
import { art } from './art';
import { photosOf, photoUrl } from './photos';
import { profile } from './active';

export const TZ = 'America/Sao_Paulo';

export interface SvcRow {
  id: number; name: string; description: string; price_cents: number; duration_min: number;
  photo_url: string; is_combo: boolean; active: boolean; sort: number; color: string; items: number[];
}
export interface ProRow { id: number; name: string; role: string; color: string; photo_url: string; does: number[] | null }
export interface ClientRow { id: number; name: string; phone: string; notes: string; created_at: string; deleted_at: string | null }
export interface ApptRow extends Omit<Appointment, 'client_name' | 'client_phone' | 'service_color'> { professional_id: number | null }
export interface PhotoRow { id: number; src: string; alt: string; sort: number; uploaded: boolean }
export interface AuditRow { id: number; type: string; category: 'security' | 'action' | 'alert'; detail: string; at: number }

/** Gerador pseudoaleatório com semente: o mesmo ramo gera o mesmo movimento. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => [...s].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261);

/** Telefones com DDD 00: não existem, nenhuma pessoa real recebe mensagem. */
export const fakePhone = (i: number) => `55009${String(80000000 + i * 7919).slice(-8)}`;
export const BUSINESS_PHONE = '5500900001234';

const OCCUPANCY: Record<string, number> = { unhas: 0.72, barbearia: 0.8, cilios: 0.62, salao: 0.6, maquiagem: 0.4 };

function build() {
  const p = profile;
  const rand = rng(hash(p.slug));
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  const now = nowIn(TZ);
  const today = now.date;
  const nowISO = new Date().toISOString();

  // ---------------------------------------------------------------- ajustes
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    business_name: p.business.name,
    owner_name: p.business.owner.split(' ')[0],
    address: p.business.address,
    maps_url: '',
    whatsapp: BUSINESS_PHONE,
    instagram: p.business.instagram,
    window_days: p.windowDays,
    tpl_confirm: p.templates.confirm,
    tpl_reminder: p.templates.reminder,
    tpl_reschedule: p.templates.reschedule,
    expense_categories: p.expenseCategories,
    about_text: '',
    about_photo_key: '',
  };

  const ph = photosOf(p.slug);
  // ---------------------------------------------------------------- serviços
  const services: SvcRow[] = p.services.map((s, i) => ({
    id: i + 1,
    name: s.name,
    description: s.description,
    price_cents: s.price * 100,
    duration_min: s.duration,
    photo_url: ph.services[s.name] ? photoUrl(ph.services[s.name]) : art(p.slug, p.theme.art, i + 1, 800, 600),
    is_combo: !!s.combo,
    active: true,
    sort: i,
    color: s.color ?? serviceColor(i + 1),
    items: [],
  }));
  const idOf = (name: string) => services.find((s) => s.name === name)!.id;
  p.services.forEach((s, i) => { if (s.combo) services[i].items = s.combo.map(idOf); });

  const pros: ProRow[] = p.pros.map((x, i) => ({
    id: i + 1, name: x.name, role: x.role, color: x.color,
    photo_url: art(p.slug, p.theme.art, 40 + i, 600, 600),
    does: x.does ? x.does.map(idOf) : null,
  }));

  // Base de clientes do tamanho do movimento: combina os nomes e sobrenomes da lista do ramo.
  const names = [...p.clients];
  const firsts = [...new Set(p.clients.map((n) => n.split(' ')[0]))];
  const lasts = [...new Set(p.clients.map((n) => n.split(' ').slice(1).join(' ')))];
  const target = p.pros.length * (p.masculine ? 130 : 80);
  for (let i = 0; names.length < target && i < firsts.length * lasts.length; i++) {
    const n = `${firsts[i % firsts.length]} ${lasts[(i * 7 + Math.floor(i / firsts.length)) % lasts.length]}`;
    if (!names.includes(n)) names.push(n);
  }
  const clients: ClientRow[] = names.map((name, i) => ({
    id: i + 1, name, phone: fakePhone(i + 1), notes: '', created_at: nowISO, deleted_at: null,
  }));
  // Observações de exemplo em algumas fichas.
  const NOTES = p.masculine
    ? ['Prefere degradê baixo', 'Gosta de conversar sobre futebol', 'Sempre pede café sem açúcar']
    : ['Alergia a esmalte com formol', 'Prefere horários no fim da tarde', 'Gosta de tons nude'];
  NOTES.forEach((n, i) => { clients[i * 3].notes = n; });

  const weekly: WeeklyHour[] = p.weekly.map((w, d) => ({ weekday: d, open: !!w, start_time: w?.[0] ?? '09:00', end_time: w?.[1] ?? '18:00' }));

  // Feriados de fim de ano como folga, para mostrar o recurso.
  const year = Number(today.slice(0, 4));
  const exceptions: DateException[] = [];
  let exId = 1;
  for (const [md, reason] of [['12-25', 'Natal'], ['01-01', 'Ano-novo']] as const) {
    const y = md === '01-01' && today.slice(5) > '01-01' ? year + 1 : year;
    const d = `${y}-${md}`;
    if (d >= today) exceptions.push({ id: exId++, kind: 'closed', date_from: d, date_to: d, start_time: null, end_time: null, reason });
  }

  // ---------------------------------------------------------------- agenda
  const appts: ApptRow[] = [];
  let apptId = 1;
  const weightOf = (s: SvcRow) => p.services[s.id - 1].weight ?? 1;
  const allowed = (pro: ProRow) => services.filter((s) => !pro.does || pro.does.includes(s.id));
  const nClients = clients.length;
  const lapsed = new Set(clients.slice(-6).map((c) => c.id)); // "sumidas": só aparecem há mais de 2 meses
  const PAY: PaymentMethod[] = ['pix', 'pix', 'pix', 'pix', 'pix', 'credit', 'credit', 'debit', 'debit', 'cash'];
  const nowMin = now.minutes;
  const daysBack = 365;
  const horizon = p.slug === 'maquiagem' ? 45 : 28;
  let overdueLeft = 2;
  let pendingLeft = 5;

  for (let off = -daysBack; off <= horizon; off++) {
    const d = addDays(today, off);
    const win = dayWindow(d, weekly, exceptions);
    if (!win) continue;
    // Movimento cresce ao longo do ano (o negócio "está crescendo") e é menor nos dias futuros.
    const growth = off < 0 ? 0.68 + 0.32 * (1 - -off / daysBack) : 1;
    const ahead = off <= 0 ? 1 : off <= 3 ? 0.85 : off <= 7 ? 0.6 : off <= 14 ? 0.38 : 0.16;
    const occ = OCCUPANCY[p.slug] * growth * ahead;
    for (const pro of pros) {
      const svcs = allowed(pro);
      const total = svcs.reduce((s, x) => s + weightOf(x), 0);
      let t = win.s;
      while (t < win.e) {
        if (rand() > occ) { t += 30; continue; }
        let r = rand() * total;
        let svc = svcs[0];
        for (const s of svcs) { r -= weightOf(s); if (r <= 0) { svc = s; break; } }
        if (t + svc.duration_min > win.e) { t += 30; continue; }
        // Clientes frequentes aparecem mais (distribuição puxada para o começo da lista).
        let ci = Math.floor(Math.pow(rand(), 1.2) * nClients) + 1;
        if (off > -60 && lapsed.has(ci)) ci = (ci % (nClients - 6)) + 1;
        const start = toHHMM(t);
        const end = toHHMM(t + svc.duration_min);
        const isPast = off < 0 || (off === 0 && t + svc.duration_min <= nowMin);
        const fromSite = rand() < 0.6;
        let status: Status;
        if (isPast) {
          const x = rand();
          status = x < 0.06 ? 'cancelled' : x < 0.1 && fromSite ? 'expired' : 'done';
          if (status === 'done' && off >= -3 && overdueLeft > 0 && rand() < 0.15) { status = 'confirmed'; overdueLeft--; }
        } else {
          // Poucos pedidos ainda sem resposta: quem usa o sistema confirma rápido.
          status = pendingLeft > 0 && off <= 14 && rand() < 0.05 ? 'pending' : 'confirmed';
          if (status === 'pending') pendingLeft--;
        }
        const site = status === 'pending' || status === 'expired' ? true : fromSite;
        const created = `${addDays(d, -Math.ceil(rand() * 10))}T12:00:00.000Z`;
        const at = (day: string, min: number) => `${day}T${toHHMM(Math.max(0, min))}:00.000Z`;
        const done = status === 'done';
        let price = svc.price_cents;
        let list: number | null = null;
        if (done && rand() < 0.04) { list = price; price = price + (rand() < 0.5 ? -500 : 1000); }
        appts.push({
          id: apptId++,
          client_id: ci,
          service_id: svc.id,
          service_name: svc.name,
          price_cents: price,
          duration_min: svc.duration_min,
          date: d,
          start_time: start,
          end_time: end,
          status,
          source: site ? 'site' : 'admin',
          notes: '',
          confirmation_sent_at: status === 'pending' ? (rand() < 0.6 ? created : null) : site ? created : null,
          confirmed_at: status === 'confirmed' || done ? created : null,
          alert_sent_at: null,
          // Lembretes de hoje/amanhã: a maioria já enviada, sobram alguns para mostrar.
          reminder_sent_at: done || (status === 'confirmed' && isPast) ? at(d, t - 120)
            : status === 'confirmed' && off <= 1 && rand() < 0.75 ? new Date().toISOString() : null,
          completed_at: done ? at(d, t + svc.duration_min) : null,
          cancelled_at: status === 'cancelled' ? created : null,
          expired_at: status === 'expired' ? created : null,
          payment_method: done ? pick(PAY) : null,
          list_price_cents: list,
          created_at: created,
          professional_id: pro.id,
        });
        t += svc.duration_min;
      }
    }
  }
  // Maquiagem: noivas reservam com meses de antecedência.
  if (p.slug === 'maquiagem') {
    const bride = services.find((s) => s.name === 'Noiva completa')!;
    for (const off of [52, 67, 81, 96, 118, 140]) {
      let d = addDays(today, off);
      while (!weekly[new Date(`${d}T12:00:00Z`).getUTCDay()].open || new Date(`${d}T12:00:00Z`).getUTCDay() !== 6) d = addDays(d, 1);
      const ci = Math.floor(rand() * nClients) + 1;
      appts.push({
        id: apptId++, client_id: ci, service_id: bride.id, service_name: bride.name, price_cents: bride.price_cents, duration_min: bride.duration_min,
        date: d, start_time: '07:00', end_time: toHHMM(toMin('07:00') + bride.duration_min), status: 'confirmed', source: 'site', notes: 'Casamento às 16h',
        confirmation_sent_at: nowISO, confirmed_at: nowISO, alert_sent_at: null, reminder_sent_at: null, completed_at: null, cancelled_at: null,
        expired_at: null, payment_method: null, list_price_cents: null, created_at: nowISO, professional_id: 1,
      });
    }
  }

  // ---------------------------------------------------------------- despesas
  const expenses: Expense[] = [];
  let expId = 1;
  for (let m = 12; m >= 0; m--) {
    const base = new Date(`${today.slice(0, 7)}-01T12:00:00Z`);
    base.setUTCMonth(base.getUTCMonth() - m);
    const ym = base.toISOString().slice(0, 7);
    for (const [description, category, value, day] of p.expenses) {
      const date = `${ym}-${String(day).padStart(2, '0')}`;
      if (date > today) continue;
      const vary = category === 'Aluguel e contas' && !/aluguel/i.test(description) ? 0.85 + rand() * 0.3 : 1;
      expenses.push({ id: expId++, date, description, category, amount_cents: Math.round(value * vary) * 100 });
    }
  }

  // ---------------------------------------------------------------- galeria e registro
  const gallery: PhotoRow[] = ph.gallery.map(([file, alt], i) => ({ id: i + 1, src: photoUrl(file), alt, sort: i, uploaded: false }));

  const audit: AuditRow[] = [];
  const nowMs = Date.now();
  const H = 3600_000;
  [[2, 'login_ok', 'security', ''], [26, 'login_ok', 'security', ''], [50, 'new_device', 'alert', 'Chrome no Android'], [74, 'login_ok', 'security', '']]
    .forEach(([h, type, category, detail], i) => audit.push({ id: i + 1, type: type as string, category: category as AuditRow['category'], detail: detail as string, at: nowMs - (h as number) * H }));

  return {
    today, settings, services, pros, clients, appts, weekly, exceptions, expenses, gallery, audit,
    seq: { appt: apptId, client: clients.length + 1, service: services.length + 1, expense: expId, exception: exId, photo: gallery.length + 1, audit: audit.length + 1 },
  };
}

export const db = build();
export type DB = typeof db;
