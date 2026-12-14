/**
 * Worker do MOSTRUÁRIO (env "modelo" no wrangler.jsonc).
 * Só entrega os arquivos do site: não existe banco, API, foto nem segredo aqui.
 * Os dados fictícios vivem no navegador de quem visita (src/modelo/) e somem ao recarregar.
 */
interface ModeloEnv { ASSETS: Fetcher }

const isLocal = (host: string) => host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost');

export default {
  async fetch(req: Request, env: ModeloEnv): Promise<Response> {
    const url = new URL(req.url);
    if (url.protocol === 'http:' && !isLocal(url.hostname)) {
      url.protocol = 'https:';
      return Response.redirect(url.toString(), 301);
    }
    // Não há servidor de dados no mostruário: qualquer /api ou /photos é recusado.
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/photos/')) {
      return new Response('Não encontrado', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
    }
    const res = await env.ASSETS.fetch(req);
    // Arquivo de uma versão anterior que não existe mais: 404 em vez do HTML (o site recarrega).
    if (url.pathname.startsWith('/assets/') && res.headers.get('content-type')?.includes('text/html')) {
      return new Response('Arquivo não encontrado', { status: 404, headers: { 'Cache-Control': 'no-store' } });
    }
    return res;
  },
} satisfies ExportedHandler<ModeloEnv>;
