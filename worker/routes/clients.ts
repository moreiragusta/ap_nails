import { Hono } from 'hono';
import { addDays, daysBetween, nowIn } from '../../shared/time';
import type { Appointment, Client, ClientHabits } from '../../shared/types';
import { APPT_SELECT, getSettings } from '../db';
import { bad, type AppEnv } from '../env';
import { audit } from '../security';
import { idParam, longText, normalizePhone, text, validPhone } from '../util';

export const clientRoutes = new Hono<AppEnv>();

const CLIENT_SELECT = `
  SELECT c.*,
    (SELECT COUNT(*) FROM appointments a WHERE a.client_id = c.id AND a.status = 'done') AS visits,
    (SELECT COALESCE(SUM(price_cents), 0) FROM appointments a WHERE a.client_id = c.id AND a.status = 'done') AS total_cents,
    (SELECT MAX(date) FROM appointments a WHERE a.client_id = c.id AND a.status = 'done') AS last_visit,
    (SELECT MIN(date) FROM appointments a WHERE a.client_id = c.id AND a.status IN ('pending','confirmed') AND a.date >= ?) AS next_visit
  FROM clients c`;

/** ?q= busca por nome/telefone · ?filter=missing lista clientes sumidas. */
clientRoutes.get('/', async (c) => {
  const today = nowIn(c.env.BUSINESS_TZ).date;
  const q = text(c.req.query('q'), 60);
  const filter = c.req.query('filter');
  let sql = `SELECT * FROM (${CLIENT_SELECT}) t`;
  const args: unknown[] = [today];
  const where: string[] = ['deleted_at IS NULL'];
  if (q) {
    const digits = q.replace(/\D/g, '');
    where.push(digits.length >= 3 ? '(name LIKE ? OR phone LIKE ?)' : 'name LIKE ?');
    args.push(`%${q}%`);
    if (digits.length >= 3) args.push(`%${digits}%`);
  }
  if (filter === 'missing') {
    const settings = await getSettings(c.env.DB);
    where.push('last_visit IS NOT NULL AND last_visit <= ? AND next_visit IS NULL');
    args.push(addDays(today, -settings.missing_after_days));
  }
  if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
  sql += filter === 'missing' ? ' ORDER BY last_visit' : ' ORDER BY name COLLATE NOCASE';
  const { results } = await c.env.DB.prepare(`${sql} LIMIT 300`).bind(...args).all<Client>();
  return c.json(results);
});

clientRoutes.get('/:id', async (c) => {
  const id = idParam(c.req.param('id'));
  const today = nowIn(c.env.BUSINESS_TZ).date;
  const client = await c.env.DB.prepare(`${CLIENT_SELECT} WHERE c.id = ? AND c.deleted_at IS NULL`).bind(today, id).first<Client>();
  if (!client) throw bad('Cliente não encontrada (pode ter sido excluída).', 404);
  const { results } = await c.env.DB.prepare(`${APPT_SELECT} WHERE a.client_id = ? ORDER BY a.date DESC, a.start_time DESC`)
    .bind(id).all<Appointment>();
  return c.json({ ...client, history: results, habits: habitsOf(results) });
});

/**
 * Hábitos a partir do histórico: serviço que mais faz, de quanto em quanto tempo
 * costuma voltar (média entre visitas concluídas) e quantas vezes cancelou ou não confirmou.
 */
function habitsOf(history: Appointment[]): ClientHabits {
  const done = history.filter((a) => a.status === 'done');
  const count = new Map<string, number>();
  for (const a of done) count.set(a.service_name, (count.get(a.service_name) ?? 0) + 1);
  const [top] = [...count.entries()].sort((x, y) => y[1] - x[1]);
  const dates = [...new Set(done.map((a) => a.date))].sort();
  const every = dates.length >= 2 ? Math.round(daysBetween(dates[0], dates.at(-1)!) / (dates.length - 1)) : null;
  return {
    top_service: top?.[0] ?? null,
    top_count: top?.[1] ?? 0,
    every_days: every && every > 0 ? every : null,
    cancelled: history.filter((a) => a.status === 'cancelled').length,
    expired: history.filter((a) => a.status === 'expired').length,
  };
}

/**
 * Exclui a cliente a pedido dela (LGPD). Os atendimentos continuam no financeiro com o
 * valor, mas sem nada que a identifique: nome, WhatsApp, observações (da ficha e dos
 * atendimentos) e o nome nos registros de alterações são apagados.
 */
clientRoutes.delete('/:id', async (c) => {
  const id = idParam(c.req.param('id'));
  const db = c.env.DB;
  const today = nowIn(c.env.BUSINESS_TZ).date;
  const client = await db.prepare('SELECT name FROM clients WHERE id = ? AND deleted_at IS NULL').bind(id).first<{ name: string }>();
  if (!client) throw bad('Cliente não encontrada.', 404);
  const upcoming = await db.prepare("SELECT COUNT(*) AS n FROM appointments WHERE client_id = ? AND status IN ('pending','confirmed') AND date >= ?")
    .bind(id, today).first<{ n: number }>();
  if (upcoming?.n) throw bad(`Ela tem ${upcoming.n} ${upcoming.n === 1 ? 'horário marcado' : 'horários marcados'}. Cancele antes de excluir.`);

  const prefix = `${client.name} · `;
  await db.batch([
    db.prepare("UPDATE clients SET name = 'Cliente excluída', phone = 'excluida-' || id, notes = '', deleted_at = ? WHERE id = ?")
      .bind(new Date().toISOString(), id),
    db.prepare("UPDATE appointments SET notes = '' WHERE client_id = ?").bind(id),
    // Registros de alterações começam com o nome da cliente ("Fulana · Manicure · 12/11 18:00").
    db.prepare("UPDATE security_events SET detail = 'Cliente excluída · ' || substr(detail, ?) WHERE category = 'action' AND substr(detail, 1, ?) = ?")
      .bind(prefix.length + 1, prefix.length, prefix),
  ]);
  await audit(c, 'client_deleted', `ficha nº ${id} · atendimentos mantidos no financeiro sem identificação`);
  return c.json({ ok: true });
});

clientRoutes.put('/:id', async (c) => {
  const id = idParam(c.req.param('id'));
  const b = await c.req.json<Record<string, unknown>>();
  const name = text(b.name, 80);
  const phone = normalizePhone(b.phone);
  if (name.length < 2) throw bad('Informe o nome.');
  if (!validPhone(phone)) throw bad('WhatsApp inválido.');
  const dup = await c.env.DB.prepare('SELECT id FROM clients WHERE phone = ? AND id <> ?').bind(phone, id).first();
  if (dup) throw bad('Já existe outra cliente com esse WhatsApp.');
  const before = await c.env.DB.prepare('SELECT name, phone FROM clients WHERE id = ?').bind(id).first<{ name: string; phone: string }>();
  if (!before || before.phone.startsWith('excluida-')) throw bad('Cliente não encontrada.', 404);
  await c.env.DB.prepare('UPDATE clients SET name = ?, phone = ?, notes = ? WHERE id = ?')
    .bind(name, phone, longText(b.notes, 2000), id).run();
  const ch: string[] = [];
  if (before.name !== name) ch.push(`nome: ${before.name} → ${name}`);
  if (before.phone !== phone) ch.push('WhatsApp alterado');
  await audit(c, 'client_updated', `${name}${ch.length ? ` · ${ch.join(' · ')}` : ' · observações'}`);
  return c.json({ ok: true });
});
