/*
 * Conteúdo fixo da landing NO MOSTRUÁRIO: substitui src/landing/content.ts (ver vite.config.ts).
 * Vem do ramo aberto (/unhas, /barbearia…).
 */
import { profile } from './active';
import { photosOf, photoUrl } from './photos';

const p = profile;
const c = p.content;

export const content = {
  ownerFullName: p.business.owner,
  headline: c.headline,
  intro: c.intro,
  /** Sem logo em imagem: o site mostra o nome do negócio em letras. */
  logo: null as string | null,
  footerTagline: c.footerTagline,
  about: {
    title: c.aboutTitle,
    photo: photoUrl(photosOf(p.slug).about),
    paragraphs: c.about,
  },
  gallery: photosOf(p.slug).gallery.map(([file, alt]) => ({ src: photoUrl(file), alt })),
  faq: c.faq,
  privacyNote: c.privacyNote,
  credit: { label: 'Desenvolvido por NUKKI', href: '#' },
};
