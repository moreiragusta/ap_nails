import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';
import { fileURLToPath } from 'node:url';

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url)).replace(/\\/g, '/');

/**
 * Modo "modelo" (npm run dev:modelo / deploy:modelo): o mostruário de vendas da NUKKI.
 * Mesmo site e mesmo painel, mas com dados fictícios no navegador, sem servidor de dados.
 * Nada deste modo entra no build da cliente (a constante __MODELO__ é false lá).
 */
function modelo(): Plugin {
  const landingContent = here('./src/landing/content.ts');
  // Textos e contatos da cliente real que não podem aparecer no mostruário (nem no código).
  const SCRUB: [RegExp, string][] = [
    [/Amanda Penteado/g, 'Profissional'],
    [/AP Nails/g, 'Studio'],
    [/apnails\.pp/g, ''],
    [/apnails/gi, 'studio'],
    [/5518988095805/g, '5500000000000'],
    [/Penteado/g, ''],
    [/Amanda/g, 'Profissional'],
  ];
  return {
    name: 'nukki-modelo',
    enforce: 'pre',
    async resolveId(source, importer, opts) {
      if (!importer || !/(^|\/)content$/.test(source)) return null;
      const r = await this.resolve(source, importer, { ...opts, skipSelf: true });
      if (r && r.id.replace(/\\/g, '/') === landingContent) return here('./src/modelo/content.ts');
      return null;
    },
    transform(code, id) {
      const file = id.replace(/\\/g, '/');
      if (!/\/(src|shared)\//.test(file) || file.includes('/src/modelo/') || !/\.(tsx?|css)$/.test(file)) return null;
      let out = code;
      for (const [re, to] of SCRUB) out = out.replace(re, to);
      return out === code ? null : { code: out, map: null };
    },
    transformIndexHtml(html) {
      return html
        .replace(/<title>[\s\S]*?<\/title>/, '<title>Modelo · Sistema de agendamento NUKKI</title>')
        .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="Veja como funciona o sistema de agendamento da NUKKI: site para as clientes e painel para o profissional." />\n    <meta name="robots" content="noindex, nofollow" />')
        .replace(/<meta name="theme-color"[^>]*>/, '<meta name="theme-color" content="#1f2a37" />')
        .replace(/\s*<link rel="icon"[^>]*>/, '\n    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />')
        .replace(/\s*<link rel="apple-touch-icon"[^>]*>/, '')
        .replace(/\s*<meta property="og:[^>]*>/g, '')
        .replace(
          /family=Cinzel[^"]*/,
          'family=Cinzel:wght@400;500;600&family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Great+Vibes&family=Jost:wght@400;500;600'
          + '&family=Oswald:wght@400;500;600&family=Playfair+Display:ital,wght@0,500;0,600;1,500&family=Italiana&family=Montserrat:wght@400;500;600&display=swap',
        );
    },
  };
}

export default defineConfig(({ mode }) => {
  const isModelo = mode === 'modelo';
  return {
    plugins: [...(isModelo ? [modelo()] : []), react(), cloudflare()],
    define: { __MODELO__: JSON.stringify(isModelo) },
    // O mostruário tem arquivos públicos próprios: nada da marca da cliente (logo, fotos, app).
    publicDir: isModelo ? 'modelo/public' : 'public',
    build: isModelo ? { outDir: 'dist-modelo' } : undefined,
  };
});
