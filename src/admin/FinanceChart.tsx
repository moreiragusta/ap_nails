import { useEffect, useState } from 'react';
import { fmtDayMonth, fmtMoney, monthShort } from '../../shared/format';
import { addDays, addMonths, daysBetween, endOfMonth } from '../../shared/time';
import { PAYMENT_LABEL, type PaymentMethod } from '../../shared/types';

/**
 * Gráfico do Financeiro.
 *  - Mês (e período curto): barras. Para cima, o que entrou, empilhado pela cor de cada
 *    forma de pagamento; em cima, o previsto (tracejado); para baixo, as despesas.
 *  - Ano (e período longo): linhas mês a mês (não acumuladas) — faturamento em verde,
 *    despesas em vermelho, previsto tracejado — para ver picos e quedas.
 * Tocar numa barra/mês mostra o detalhe logo abaixo.
 */

export interface ChartInput {
  from: string;
  to: string;
  by_day_method: { date: string; method: string | null; total: number }[];
  by_day_expected: { date: string; total: number }[];
  by_day_expenses: { date: string; total: number }[];
}

export type ChartKind = 'month' | 'year' | 'custom';

const METHODS: (PaymentMethod | 'none')[] = ['pix', 'cash', 'debit', 'credit', 'none'];
// Dinheiro em dourado (antes era verde e se confundia com o verde-água do Pix nas barras).
export const METHOD_COLOR: Record<string, string> = { pix: '#32BCAD', cash: '#E0A11B', debit: '#3B6FB6', credit: '#8A4FBF', none: '#cbbdb7' };
const methodLabel = (m: string) => (m === 'none' ? 'Não informado' : PAYMENT_LABEL[m as PaymentMethod]);
const EXPENSE = '#c9773b';
const LINE_IN = '#2f8a57';
const LINE_OUT = '#c2453d';

interface Bucket {
  label: string;
  title: string;
  from: string;
  to: string;
  methods: Record<string, number>;
  income: number;
  planned: number;
  expenses: number;
}

function emptyBucket(label: string, title: string, from: string, to: string): Bucket {
  return { label, title, from, to, methods: {}, income: 0, planned: 0, expenses: 0 };
}

/** Divide o período em barras (dias ou semanas) ou pontos (meses). */
function buildBuckets(d: ChartInput, kind: ChartKind): { mode: 'bars' | 'lines'; buckets: Bucket[] } {
  const n = daysBetween(d.from, d.to) + 1;
  let mode: 'bars' | 'lines';
  const buckets: Bucket[] = [];
  if (kind === 'year' || (kind === 'custom' && n > 92)) {
    mode = 'lines';
    for (let m = d.from.slice(0, 7) + '-01'; m <= d.to; m = addMonths(m, 1)) {
      const mon = Number(m.slice(5, 7));
      const name = monthShort(mon);
      buckets.push(emptyBucket(name[0].toUpperCase(), `${name[0].toUpperCase()}${name.slice(1)}/${m.slice(2, 4)}`, m < d.from ? d.from : m, endOfMonth(m) > d.to ? d.to : endOfMonth(m)));
    }
  } else if (kind === 'custom' && n <= 14) {
    mode = 'bars';
    for (let i = 0; i < n; i++) {
      const day = addDays(d.from, i);
      buckets.push(emptyBucket(String(Number(day.slice(8))), fmtDayMonth(day), day, day));
    }
  } else {
    // Mês: 1–7, 8–14, 15–21, 22–28, 29–fim. Período médio: blocos de 7 dias a partir do início.
    mode = 'bars';
    for (let start = d.from; start <= d.to; start = addDays(start, 7)) {
      const end = addDays(start, 6) > d.to ? d.to : addDays(start, 6);
      const label = kind === 'month' ? `${Number(start.slice(8))}–${Number(end.slice(8))}` : fmtDayMonth(start);
      buckets.push(emptyBucket(label, `${fmtDayMonth(start)} a ${fmtDayMonth(end)}`, start, end));
    }
  }
  const find = (date: string) => buckets.find((b) => date >= b.from && date <= b.to);
  for (const r of d.by_day_method) {
    const b = find(r.date);
    if (!b) continue;
    const m = r.method ?? 'none';
    b.methods[m] = (b.methods[m] ?? 0) + r.total;
    b.income += r.total;
  }
  for (const r of d.by_day_expected) { const b = find(r.date); if (b) b.planned += r.total; }
  for (const r of d.by_day_expenses) { const b = find(r.date); if (b) b.expenses += r.total; }
  return { mode, buckets };
}

/** Valor do eixo: "R$ 450", "R$ 1,2 mil". */
function axisMoney(cents: number) {
  const r = Math.abs(cents) / 100;
  const s = r >= 1000 ? `${(r / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : String(Math.round(r));
  return `${cents < 0 ? '−' : ''}${s}`;
}

/** Teto "redondo" para o eixo. */
function niceMax(v: number) {
  if (v <= 0) return 0;
  const p = 10 ** Math.floor(Math.log10(v));
  const f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}

export default function FinanceChart({ data, kind, today }: { data: ChartInput; kind: ChartKind; today: string }) {
  const { mode, buckets } = buildBuckets(data, kind);
  const todayIdx = buckets.findIndex((b) => today >= b.from && today <= b.to);
  const [sel, setSel] = useState<number | null>(todayIdx >= 0 ? todayIdx : null);
  useEffect(() => { setSel(todayIdx >= 0 ? todayIdx : null); }, [data.from, data.to]); // eslint-disable-line react-hooks/exhaustive-deps

  const totals = { methods: {} as Record<string, number>, planned: 0, expenses: 0, income: 0 };
  for (const b of buckets) {
    for (const [m, v] of Object.entries(b.methods)) totals.methods[m] = (totals.methods[m] ?? 0) + v;
    totals.planned += b.planned; totals.expenses += b.expenses; totals.income += b.income;
  }
  const empty = !totals.income && !totals.planned && !totals.expenses;
  const selected = sel !== null ? buckets[sel] : null;

  return (
    <div className="fchart">
      <div className="fchart-legend">
        {mode === 'bars' ? (
          <>
            {METHODS.filter((m) => totals.methods[m]).map((m) => (
              <span key={m}><i style={{ background: METHOD_COLOR[m] }} />{methodLabel(m)} <b>{fmtMoney(totals.methods[m])}</b></span>
            ))}
            {totals.planned > 0 && <span><i className="sw-plan" />Previsto <b>{fmtMoney(totals.planned)}</b></span>}
            {totals.expenses > 0 && <span><i style={{ background: EXPENSE }} />Despesas <b>{fmtMoney(totals.expenses)}</b></span>}
          </>
        ) : (
          <>
            <span><i className="sw-line" style={{ background: LINE_IN }} />Faturamento <b>{fmtMoney(totals.income)}</b></span>
            {totals.planned > 0 && <span><i className="sw-line dashed" style={{ borderColor: LINE_IN }} />Previsto <b>{fmtMoney(totals.planned)}</b></span>}
            <span><i className="sw-line" style={{ background: LINE_OUT }} />Despesas <b>{fmtMoney(totals.expenses)}</b></span>
          </>
        )}
      </div>

      {empty ? (
        <p className="hint" style={{ margin: '18px 0 6px', textAlign: 'center' }}>Nada recebido, previsto ou gasto neste período.</p>
      ) : mode === 'bars' ? (
        <Bars buckets={buckets} sel={sel} onSel={setSel} />
      ) : (
        <Lines buckets={buckets} sel={sel} onSel={setSel} today={today} />
      )}

      {!empty && (
        <div className="fchart-detail" aria-live="polite">
          {selected ? <Detail b={selected} mode={mode} /> : <span className="muted">Toque {mode === 'bars' ? 'numa barra' : 'num mês'} para ver o detalhe.</span>}
        </div>
      )}
    </div>
  );
}

function Detail({ b, mode }: { b: Bucket; mode: 'bars' | 'lines' }) {
  const parts: { label: string; value: number; color?: string; out?: boolean }[] = [];
  if (mode === 'bars') {
    for (const m of METHODS) if (b.methods[m]) parts.push({ label: methodLabel(m), value: b.methods[m], color: METHOD_COLOR[m] });
  } else if (b.income) parts.push({ label: 'Faturamento', value: b.income, color: LINE_IN });
  if (b.planned) parts.push({ label: 'Previsto', value: b.planned });
  if (b.expenses) parts.push({ label: 'Despesas', value: b.expenses, color: mode === 'bars' ? EXPENSE : LINE_OUT, out: true });
  return (
    <>
      <strong>{b.title}</strong>
      {parts.length === 0 ? <span className="muted"> · sem movimento</span> : parts.map((p) => (
        <span key={p.label} className="fchart-part">
          {p.color ? <i style={{ background: p.color }} /> : <i className="sw-plan" />}
          {p.label} <b style={p.out ? { color: p.color } : undefined}>{p.out ? '−' : ''}{fmtMoney(p.value)}</b>
        </span>
      ))}
    </>
  );
}

// ---------------------------------------------------------------- barras

const W = 340;
const PAD_L = 38;
const PAD_R = 6;
const PAD_T = 8;
const PAD_B = 22;

function Bars({ buckets, sel, onSel }: { buckets: Bucket[]; sel: number | null; onSel: (i: number) => void }) {
  const H = 190;
  const up = niceMax(Math.max(...buckets.map((b) => b.income + b.planned)));
  const down = niceMax(Math.max(...buckets.map((b) => b.expenses)));
  const plotH = H - PAD_T - PAD_B;
  const total = up + down || 1;
  const zero = PAD_T + (up / total) * plotH;
  const y = (v: number) => zero - (v / total) * plotH;
  const slot = (W - PAD_L - PAD_R) / buckets.length;
  const bw = Math.min(26, slot * 0.62);
  const ticks = [...(up ? [up, up / 2] : []), 0, ...(down ? [-down] : [])];

  return (
    <svg className="fchart-svg" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Barras: ${buckets.map((b) => `${b.title}, entrou ${fmtMoney(b.income)}${b.planned ? `, previsto ${fmtMoney(b.planned)}` : ''}${b.expenses ? `, despesas ${fmtMoney(b.expenses)}` : ''}`).join('; ')}`}>
      <defs>
        <pattern id="fc-plan" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="6" height="6" fill="#f6ebe6" />
          <line x1="0" y1="0" x2="0" y2="6" stroke="#c9b3aa" strokeWidth="2.4" />
        </pattern>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD_L} x2={W - PAD_R} y1={y(t)} y2={y(t)} className={t === 0 ? 'fc-zero' : 'fc-grid'} />
          <text x={PAD_L - 6} y={y(t) + 3.5} className="fc-tick" textAnchor="end">{axisMoney(t)}</text>
        </g>
      ))}
      {buckets.map((b, i) => {
        const cx = PAD_L + slot * i + slot / 2;
        const x = cx - bw / 2;
        let top = 0;
        const segs = METHODS.filter((m) => b.methods[m]).map((m) => {
          const s = { m, from: top, to: top + b.methods[m] };
          top = s.to;
          return s;
        });
        return (
          <g key={b.from} onClick={() => onSel(i)} className="fc-slot">
            <rect x={PAD_L + slot * i} y={PAD_T} width={slot} height={plotH} className={sel === i ? 'fc-sel' : 'fc-hit'} rx="6" />
            {segs.map((s) => (
              <rect key={s.m} x={x} width={bw} y={y(s.to) + 1} height={Math.max(0, y(s.from) - y(s.to) - 1)} fill={METHOD_COLOR[s.m]} rx="2" />
            ))}
            {b.planned > 0 && (
              <rect x={x} width={bw} y={y(top + b.planned) + 1} height={Math.max(0, y(top) - y(top + b.planned) - 1)} fill="url(#fc-plan)" stroke="#b9a39a" strokeWidth="1" strokeDasharray="3 2" rx="2" />
            )}
            {b.expenses > 0 && (
              <rect x={x} width={bw} y={zero + 1} height={Math.max(0, y(-b.expenses) - zero - 1)} fill={EXPENSE} rx="2" />
            )}
            <text x={cx} y={H - 6} className={`fc-label${sel === i ? ' is-sel' : ''}`} textAnchor="middle">{b.label}</text>
          </g>
        );
      })}
    </svg>
  );
}

// ---------------------------------------------------------------- linhas

function Lines({ buckets, sel, onSel, today }: { buckets: Bucket[]; sel: number | null; onSel: (i: number) => void; today: string }) {
  const H = 180;
  const max = niceMax(Math.max(...buckets.map((b) => Math.max(b.income + b.planned, b.expenses))));
  const plotH = H - PAD_T - PAD_B;
  const y = (v: number) => PAD_T + plotH - (v / (max || 1)) * plotH;
  const slot = (W - PAD_L - PAD_R) / buckets.length;
  const xAt = (i: number) => PAD_L + slot * i + slot / 2;
  const path = (vals: (number | null)[]) => vals.reduce((acc, v, i) => (v === null ? acc : `${acc}${acc && vals[i - 1] !== null ? 'L' : 'M'}${xAt(i).toFixed(1)},${y(v).toFixed(1)}`), '');
  // Meses que ainda não começaram não "caem para zero": as linhas param no mês atual.
  const started = (b: Bucket) => b.from <= today;
  const income = buckets.map((b) => (started(b) ? b.income : null));
  const expenses = buckets.map((b) => (started(b) || b.expenses ? b.expenses : null));
  // Previsto: a linha tracejada sai do faturamento e soma o que está agendado.
  const hasPlan = buckets.some((b) => b.planned > 0);
  const firstPlan = buckets.findIndex((b) => b.planned > 0);
  const plan = buckets.map((b, i) => (hasPlan && i >= Math.max(0, firstPlan - 1) ? b.income + b.planned : null));

  return (
    <svg className="fchart-svg" viewBox={`0 0 ${W} ${H}`} role="img"
      aria-label={`Linhas por mês: ${buckets.map((b) => `${b.title}, faturamento ${fmtMoney(b.income)}, despesas ${fmtMoney(b.expenses)}`).join('; ')}`}>
      {[max, max / 2, 0].map((t) => (
        <g key={t}>
          <line x1={PAD_L} x2={W - PAD_R} y1={y(t)} y2={y(t)} className={t === 0 ? 'fc-zero' : 'fc-grid'} />
          <text x={PAD_L - 6} y={y(t) + 3.5} className="fc-tick" textAnchor="end">{axisMoney(t)}</text>
        </g>
      ))}
      {sel !== null && <line x1={xAt(sel)} x2={xAt(sel)} y1={PAD_T} y2={PAD_T + plotH} className="fc-guide" />}
      {hasPlan && <path d={path(plan)} fill="none" stroke={LINE_IN} strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" opacity=".75" />}
      <path d={path(expenses)} fill="none" stroke={LINE_OUT} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      <path d={path(income)} fill="none" stroke={LINE_IN} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {buckets.map((b, i) => (
        <g key={b.from} onClick={() => onSel(i)} className="fc-slot">
          <rect x={PAD_L + slot * i} y={PAD_T} width={slot} height={plotH + PAD_B} className="fc-hit" />
          {expenses[i] !== null && <circle cx={xAt(i)} cy={y(b.expenses)} r={sel === i ? 4.5 : 3} fill={LINE_OUT} stroke="#fff" strokeWidth="1.5" />}
          {income[i] !== null && <circle cx={xAt(i)} cy={y(b.income)} r={sel === i ? 4.5 : 3} fill={LINE_IN} stroke="#fff" strokeWidth="1.5" />}
          {plan[i] !== null && !started(b) && <circle cx={xAt(i)} cy={y(b.income + b.planned)} r={3} fill="#fff" stroke={LINE_IN} strokeWidth="1.5" />}
          <text x={xAt(i)} y={H - 6} className={`fc-label${sel === i ? ' is-sel' : ''}`} textAnchor="middle">{b.label}</text>
        </g>
      ))}
    </svg>
  );
}
