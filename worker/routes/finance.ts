import { Hono } from 'hono';
import { addMonths, endOfMonth, isDate, nowIn, startOfMonth, toHHMM } from '../../shared/time';
import type { Appointment, Expense } from '../../shared/types';
import { APPT_SELECT, getSettings } from '../db';
import { bad, type AppEnv, type Ctx } from '../env';
import { fmtDateShort, fmtMoney } from '../../shared/format';
import { audit } from '../security';
import { idParam, int, text } from '../util';

export const financeRoutes = new Hono<AppEnv>();

/** Resumo financeiro e relatórios de um período (?from&to), comparado a ?cmp_from&cmp_to. */
financeRoutes.get('/', async (c) => {
  const now = nowIn(c.env.BUSINESS_TZ);
  const today = now.date;
  const nowTime = toHHMM(now.minutes);
  // Agendados (aguardando/confirmados) se dividem em dois:
  //  - previsto: ainda vão acontecer;
  //  - para concluir: o horário já passou e a Amanda não marcou como concluído.
  const OPEN = "status IN ('pending','confirmed') AND date BETWEEN ?1 AND ?2";
  const UPCOMING = `${OPEN} AND (date > ?3 OR (date = ?3 AND end_time > ?4))`;
  const OVERDUE = `${OPEN} AND (date < ?3 OR (date = ?3 AND end_time <= ?4))`;
  const from = c.req.query('from') ?? startOfMonth(today);
  const to = c.req.query('to') ?? endOfMonth(today);
  if (!isDate(from) || !isDate(to) || to < from) throw bad('Período inválido.');
  const db = c.env.DB;
  const DONE = "status = 'done' AND date BETWEEN ?1 AND ?2";
  const cmpFrom = c.req.query('cmp_from');
  const cmpTo = c.req.query('cmp_to');
  const hasCmp = isDate(cmpFrom) && isDate(cmpTo);

  const monthsFrom = startOfMonth(addMonths(to, -5));
  // Para o gráfico: por dia, o recebido em cada forma de pagamento e as despesas.
  // O painel agrupa em semanas ou meses conforme o período escolhido.
  const [byDayMethod, byDayExpenses] = await Promise.all([
    db.prepare(`SELECT date, payment_method AS method, SUM(price_cents) AS total FROM appointments WHERE ${DONE} GROUP BY date, payment_method`)
      .bind(from, to).all<{ date: string; method: string | null; total: number }>(),
    db.prepare('SELECT date, SUM(amount_cents) AS total FROM expenses WHERE date BETWEEN ?1 AND ?2 GROUP BY date')
      .bind(from, to).all<{ date: string; total: number }>(),
  ]);
  const [upcoming, overdue, overdueList, byDayExpected] = await Promise.all([
    db.prepare(`SELECT COALESCE(SUM(price_cents),0) AS total, COUNT(*) AS count FROM appointments WHERE ${UPCOMING}`).bind(from, to, today, nowTime).first<{ total: number; count: number }>(),
    db.prepare(`SELECT COALESCE(SUM(price_cents),0) AS total, COUNT(*) AS count FROM appointments WHERE ${OVERDUE}`).bind(from, to, today, nowTime).first<{ total: number; count: number }>(),
    db.prepare(`${APPT_SELECT} WHERE a.status IN ('pending','confirmed') AND a.date BETWEEN ?1 AND ?2
      AND (a.date < ?3 OR (a.date = ?3 AND a.end_time <= ?4)) ORDER BY a.date DESC, a.start_time DESC LIMIT 50`).bind(from, to, today, nowTime).all<Appointment>(),
    db.prepare(`SELECT date, SUM(price_cents) AS total FROM appointments WHERE ${UPCOMING} GROUP BY date`).bind(from, to, today, nowTime).all<{ date: string; total: number }>(),
  ]);
  const [totals, expTotal, byDay, byService, byClient, byMethod, byCategory, months, monthsExp, history, expenses, previous, byMonth, byMonthExp] = await Promise.all([
    db.prepare(`SELECT COALESCE(SUM(price_cents),0) AS revenue, COUNT(*) AS count FROM appointments WHERE ${DONE}`).bind(from, to).first<{ revenue: number; count: number }>(),
    db.prepare('SELECT COALESCE(SUM(amount_cents),0) AS total FROM expenses WHERE date BETWEEN ?1 AND ?2').bind(from, to).first<{ total: number }>(),
    db.prepare(`SELECT date, SUM(price_cents) AS total, COUNT(*) AS count FROM appointments WHERE ${DONE} GROUP BY date ORDER BY date`).bind(from, to).all<{ date: string; total: number; count: number }>(),
    db.prepare(`SELECT a.service_name AS name, COUNT(*) AS count, SUM(a.price_cents) AS total, MAX(s.photo_key) AS photo_key
      FROM appointments a LEFT JOIN services s ON s.id = a.service_id
      WHERE a.status = 'done' AND a.date BETWEEN ?1 AND ?2 GROUP BY a.service_name ORDER BY total DESC, count DESC LIMIT 10`).bind(from, to).all<{ name: string; count: number; total: number; photo_key: string | null }>(),
    db.prepare(`SELECT c.id, c.name, COUNT(*) AS count, SUM(a.price_cents) AS total FROM appointments a JOIN clients c ON c.id = a.client_id WHERE a.status = 'done' AND a.date BETWEEN ?1 AND ?2 GROUP BY c.id ORDER BY count DESC, total DESC LIMIT 10`).bind(from, to).all(),
    db.prepare(`SELECT payment_method AS method, COUNT(*) AS count, SUM(price_cents) AS total FROM appointments WHERE ${DONE} GROUP BY payment_method ORDER BY total DESC`).bind(from, to).all(),
    db.prepare('SELECT category, SUM(amount_cents) AS total FROM expenses WHERE date BETWEEN ?1 AND ?2 GROUP BY category ORDER BY total DESC').bind(from, to).all(),
    db.prepare("SELECT substr(date,1,7) AS month, SUM(price_cents) AS revenue FROM appointments WHERE status = 'done' AND date BETWEEN ?1 AND ?2 GROUP BY month").bind(monthsFrom, endOfMonth(to)).all<{ month: string; revenue: number }>(),
    db.prepare('SELECT substr(date,1,7) AS month, SUM(amount_cents) AS expenses FROM expenses WHERE date BETWEEN ?1 AND ?2 GROUP BY month').bind(monthsFrom, endOfMonth(to)).all<{ month: string; expenses: number }>(),
    db.prepare(`${APPT_SELECT} WHERE a.status = 'done' AND a.date BETWEEN ?1 AND ?2 ORDER BY a.date DESC, a.start_time DESC LIMIT 300`).bind(from, to).all<Appointment>(),
    db.prepare('SELECT * FROM expenses WHERE date BETWEEN ?1 AND ?2 ORDER BY date DESC, id DESC').bind(from, to).all<Expense>(),
    hasCmp
      ? db.prepare(`SELECT COALESCE(SUM(price_cents),0) AS revenue, COUNT(*) AS count FROM appointments WHERE ${DONE}`).bind(cmpFrom, cmpTo).first<{ revenue: number; count: number }>()
      : Promise.resolve(null),
    db.prepare(`SELECT substr(date,1,7) AS month, SUM(price_cents) AS revenue FROM appointments WHERE ${DONE} GROUP BY month ORDER BY month`).bind(from, to).all<{ month: string; revenue: number }>(),
    db.prepare('SELECT substr(date,1,7) AS month, SUM(amount_cents) AS expenses FROM expenses WHERE date BETWEEN ?1 AND ?2 GROUP BY month').bind(from, to).all<{ month: string; expenses: number }>(),
  ]);

  const revenue = totals?.revenue ?? 0;
  const count = totals?.count ?? 0;
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const m = addMonths(monthsFrom, i).slice(0, 7);
    const r = months.results.find((x) => x.month === m)?.revenue ?? 0;
    const e = monthsExp.results.find((x) => x.month === m)?.expenses ?? 0;
    return { month: m, revenue: r, expenses: e, profit: r - e };
  });

  return c.json({
    from, to,
    summary: {
      revenue, expenses: expTotal?.total ?? 0, profit: revenue - (expTotal?.total ?? 0), count,
      ticket: count ? Math.round(revenue / count) : 0,
      expected: upcoming?.total ?? 0, expected_count: upcoming?.count ?? 0,
      overdue: overdue?.total ?? 0, overdue_count: overdue?.count ?? 0,
    },
    today,
    overdue: overdueList.results,
    by_day: byDay.results,
    by_day_expected: byDayExpected.results,
    by_day_method: byDayMethod.results,
    by_day_expenses: byDayExpenses.results,
    by_service: byService.results.map(({ photo_key, ...r }) => ({ ...r, photo_url: photo_key ? `/photos/${photo_key}` : null })),
    // Todos os meses do período, inclusive os sem movimento.
    by_month: Array.from({ length: 24 }, (_, i) => addMonths(from, i).slice(0, 7))
      .filter((m) => m <= to.slice(0, 7))
      .map((m) => ({
        month: m,
        revenue: byMonth.results.find((x) => x.month === m)?.revenue ?? 0,
        expenses: byMonthExp.results.find((x) => x.month === m)?.expenses ?? 0,
      })),
    previous: previous ? { from: cmpFrom, to: cmpTo, revenue: previous.revenue, count: previous.count } : null,
    by_client: byClient.results,
    by_method: byMethod.results,
    by_category: byCategory.results,
    monthly,
    history: history.results,
    expenses: expenses.results,
  });
});

// ---------------------------------------------------------- despesas

async function readExpense(c: Ctx) {
  const b = await c.req.json<Record<string, unknown>>();
  if (!isDate(b.date)) throw bad('Informe a data.');
  const description = text(b.description, 120);
  if (!description) throw bad('Informe a descrição.');
  const amount = int(b.amount_cents, 'valor', 1, 100_000_00);
  const settings = await getSettings(c.env.DB);
  const category = settings.expense_categories.includes(String(b.category)) ? String(b.category) : 'Outros';
  return { date: b.date, description, amount, category };
}

financeRoutes.post('/expenses', async (c) => {
  const e = await readExpense(c);
  const r = await c.env.DB.prepare('INSERT INTO expenses (date, description, category, amount_cents) VALUES (?, ?, ?, ?) RETURNING *')
    .bind(e.date, e.description, e.category, e.amount).first<Expense>();
  await audit(c, 'expense_created', `${e.description} · ${fmtMoney(e.amount)} · ${fmtDateShort(e.date)}`);
  return c.json(r, 201);
});

financeRoutes.put('/expenses/:id', async (c) => {
  const id = idParam(c.req.param('id'));
  const e = await readExpense(c);
  const before = await c.env.DB.prepare('SELECT description, amount_cents FROM expenses WHERE id = ?').bind(id).first<{ description: string; amount_cents: number }>();
  if (!before) throw bad('Despesa não encontrada.', 404);
  await c.env.DB.prepare('UPDATE expenses SET date = ?, description = ?, category = ?, amount_cents = ? WHERE id = ?')
    .bind(e.date, e.description, e.category, e.amount, id).run();
  const value = before.amount_cents !== e.amount ? `${fmtMoney(before.amount_cents)} → ${fmtMoney(e.amount)}` : fmtMoney(e.amount);
  await audit(c, 'expense_updated', `${e.description} · ${value}`);
  return c.json({ ok: true });
});

financeRoutes.delete('/expenses/:id', async (c) => {
  const id = idParam(c.req.param('id'));
  const before = await c.env.DB.prepare('SELECT description, amount_cents, date FROM expenses WHERE id = ?').bind(id)
    .first<{ description: string; amount_cents: number; date: string }>();
  await c.env.DB.prepare('DELETE FROM expenses WHERE id = ?').bind(id).run();
  if (before) await audit(c, 'expense_deleted', `${before.description} · ${fmtMoney(before.amount_cents)} · ${fmtDateShort(before.date)}`);
  return c.json({ ok: true });
});
