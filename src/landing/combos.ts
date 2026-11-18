import type { Service } from '../../shared/types';

/**
 * Quanto a cliente economiza num combo em relação a fazer os serviços separados.
 * Só devolve algo quando todos os serviços do combo estão no site e o combo é mais barato.
 */
export function comboSavings(combo: Service, services: Service[]): { separate: number; save: number } | null {
  if (!combo.is_combo || combo.items.length < 2) return null;
  let separate = 0;
  for (const it of combo.items) {
    const s = services.find((x) => x.id === it.id);
    if (!s) return null;
    separate += s.price_cents;
  }
  const save = separate - combo.price_cents;
  return save > 0 ? { separate, save } : null;
}

/** Combos do site que incluem este serviço (para sugerir no agendamento). */
export const combosWith = (service: Service, services: Service[]) =>
  service.is_combo ? [] : services.filter((s) => s.is_combo && s.items.some((i) => i.id === service.id));
