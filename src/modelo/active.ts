// Qual ramo está aberto: o primeiro trecho do endereço (/barbearia, /unhas/admin…).
import { ORDER, PROFILES } from './profiles';
import type { Profile, Slug } from './types';

const first = location.pathname.split('/')[1] ?? '';
export const activeSlug: Slug | null = (ORDER as string[]).includes(first) ? (first as Slug) : null;
/** Ramo aberto; na página de escolha (sem ramo) usa o primeiro, só para os módulos não quebrarem. */
export const profile: Profile = PROFILES[activeSlug ?? 'unhas'];
