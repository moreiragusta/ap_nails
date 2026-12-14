/**
 * Ilustrações provisórias (SVG) no lugar das fotos, nas cores de cada ramo.
 * Serão trocadas por fotos de bancos de imagem gratuitos (Unsplash/Pexels).
 */
import type { Slug } from './types';

// Um traço simples por ramo, desenhado num quadro de 100×100.
const GLYPH: Record<Slug, string> = {
  // frasco de esmalte
  unhas: '<rect x="40" y="22" width="20" height="22" rx="3"/><path d="M33 46h34l3 6v24a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8V52z"/>',
  // tesoura
  barbearia: '<circle cx="34" cy="70" r="9"/><circle cx="66" cy="70" r="9"/><path d="M40 63 62 22M60 63 38 22"/>',
  // olho com cílios
  cilios: '<path d="M18 52c10-14 22-20 32-20s22 6 32 20c-10 12-22 18-32 18S28 64 18 52z"/><circle cx="50" cy="51" r="8"/><path d="M30 38l-5-7M42 33l-2-8M58 33l2-8M70 38l5-7"/>',
  // pente e secador
  salao: '<path d="M26 30h40a14 14 0 0 1 0 28H26z"/><path d="M40 58l-4 22h12l2-22"/><path d="M70 40h10M70 48h10"/>',
  // batom
  maquiagem: '<rect x="38" y="52" width="24" height="30" rx="3"/><rect x="41" y="40" width="18" height="12"/><path d="M42 40V28l16-8v20"/>',
};

const cache = new Map<string, string>();

/** Imagem com degradê suave e o traço do ramo. `seed` muda o ângulo e as bolhas. */
export function art(slug: Slug, colors: string[], seed: number, w = 800, h = 1000): string {
  const key = `${slug}:${seed}:${w}x${h}:${colors.join()}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c1 = colors[seed % colors.length];
  const c2 = colors[(seed + 2) % colors.length];
  const c3 = colors[(seed + 3) % colors.length];
  const angle = (seed * 47) % 360;
  const bx = 15 + ((seed * 37) % 70);
  const by = 15 + ((seed * 53) % 70);
  const size = Math.min(w, h) * 0.42;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">`
    + `<defs><linearGradient id="g" gradientTransform="rotate(${angle} .5 .5)"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`
    + `<radialGradient id="r"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>`
    + `<rect width="100%" height="100%" fill="url(#g)"/>`
    + `<circle cx="${bx}%" cy="${by}%" r="${Math.max(w, h) * 0.45}" fill="url(#r)"/>`
    + `<circle cx="${100 - bx}%" cy="${100 - by}%" r="${Math.max(w, h) * 0.3}" fill="${c3}" opacity=".25"/>`
    + `<g transform="translate(${(w - size) / 2} ${(h - size) / 2}) scale(${size / 100})" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${GLYPH[slug]}</g>`
    + '</svg>';
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(key, url);
  return url;
}
