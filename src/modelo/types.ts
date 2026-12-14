// Tipos dos ramos do mostruário (dados fictícios de cada negócio).

export type Slug = 'unhas' | 'barbearia' | 'cilios' | 'salao' | 'maquiagem';

export interface ProSeed {
  name: string;
  role: string;
  /** Cor do profissional na agenda. */
  color: string;
  /** Serviços que faz (nomes). Vazio = todos. */
  does?: string[];
}

export interface ServiceSeed {
  name: string;
  description: string;
  /** Em reais. */
  price: number;
  duration: number;
  color?: string;
  /** Combo: nomes dos serviços que fazem parte. */
  combo?: string[];
  /** Peso na agenda fictícia (quanto maior, mais aparece). */
  weight?: number;
}

export interface Theme {
  /** Variáveis do site (src/theme.css). */
  site: Record<string, string>;
  /** Variáveis do painel (src/admin/admin.css). */
  panel: Record<string, string>;
  /** Cores das ilustrações provisórias (no lugar das fotos). */
  art: string[];
}

export interface Profile {
  slug: Slug;
  /** Nome do ramo no seletor ("Barbearia"). */
  ramo: string;
  /** Público e equipe no masculino (ajusta palavras do painel). */
  masculine: boolean;
  business: {
    name: string;
    owner: string;
    instagram: string;
    address: string;
  };
  theme: Theme;
  content: {
    headline: string;
    intro: string;
    footerTagline: string;
    aboutTitle: string;
    about: string[];
    faq: { q: string; a: string }[];
    privacyNote: string;
    gallery: string[];
  };
  pros: ProSeed[];
  services: ServiceSeed[];
  clients: string[];
  /** Expediente por dia da semana (0 = domingo); null = fechado. */
  weekly: ([string, string] | null)[];
  /** Despesas fixas de todo mês: [descrição, categoria, valor em reais, dia]. */
  expenses: [string, string, number, number][];
  expenseCategories: string[];
  windowDays: number;
  templates: { confirm: string; reminder: string; reschedule: string };
}
