# AP Nails — Documento de continuidade

> **Comece por [`COMECE-AQUI.md`](COMECE-AQUI.md)** (atualizado em 04/12/2026). Este arquivo é o histórico detalhado até 19/11; partes dele (endereço do site, migrações na produção, branches) estão desatualizadas.

Este documento reúne tudo o que foi feito no projeto até 16/11/2026, as decisões tomadas e o que falta fazer. O objetivo é permitir continuar o trabalho em outra máquina (ou com outra pessoa ou outro assistente) sem precisar do histórico das conversas.

O `README.md` continua sendo o manual de uso: como rodar, publicar e manter. Este arquivo é o **contexto**: por que as coisas são como são, o estado atual e os próximos passos.

---

> ## ⚠️ A Amanda já usa o sistema de verdade
>
> Desde 13/11/2026 a produção tem **dados reais**: serviços, clientes, agendamentos e folgas. **Nenhuma mudança vai direto para a produção.** Siga sempre o protocolo da [seção 13](#13-protocolo-de-mudanças-dados-reais-em-produção): **backup → teste no ambiente de teste → publicação → conferência**.

## 1. O projeto em uma página

| | |
| --- | --- |
| **Cliente** | AP Nails, de **Amanda Penteado**: nail designer autônoma que atende sozinha, com hora marcada |
| **Desenvolvedora** | **NUKKI** (nukkitech.com.br). O sistema foi pensado como **white-label**, para ser reaproveitado em outros clientes |
| **O que é** | Uma **landing page** pública onde a cliente agenda sozinha e um **painel** (app instalável) onde a Amanda gerencia tudo |
| **Uso real** | A Amanda usa **apenas um celular Android**. Todo o painel é pensado primeiro para o celular |
| **Custo** | **Zero**: tudo no plano gratuito da Cloudflare |
| **Leis** | LGPD: só dados mínimos (nome e WhatsApp), retenção limitada e limpeza automática |
| **Site no ar** | https://ap-nails.nukkitech.workers.dev (painel em `/admin`) |
| **Ambiente de teste** | https://ap-nails-staging.nukkitech.workers.dev (cópia anonimizada; faixa vermelha "Ambiente de TESTE") |
| **Repositório** | https://github.com/moreiragusta/ap_nails (branch principal: `main`) |

### O que o sistema faz

**Landing (`/`)**
- Apresentação: logo, chamada, "Sobre mim", galeria ("Alguns trabalhos"), perguntas frequentes, mapa e contatos.
- A galeria vem do painel (tabela `gallery_photos`). Se a API falhar, a página mostra as fotos fixas de `content.ts`. *(No teste; ainda não está na produção.)*
- Catálogo de serviços e combos com foto, preço e duração. Só aparece serviço **com foto** e **visível**.
- Agendamento: a cliente escolhe o serviço, vê **só os horários livres**, informa nome e WhatsApp e passa pelo antirrobô (Turnstile).
- O agendamento nasce como **Aguardando** e já bloqueia o horário.

**Painel (`/admin`)**
- **Agenda:** dia e semana, atendimentos com cor por status e itens que precisam de atenção (confirmações não enviadas).
- **Confirmação e lembrete pelo WhatsApp:** abre o WhatsApp com a mensagem pronta (`wa.me`). Não há API paga do WhatsApp.
- **Clientes:** histórico, observações e total gasto.
- **Serviços e combos:** com foto (enviada para o R2), ordenação, ocultar e excluir.
- **Recorte manual das fotos** *(no teste)*: ao escolher uma foto, abre uma tela cheia para arrastar, aproximar com dois dedos ou pela barra e girar 90°. A moldura tem a proporção em que a foto aparece no site: 4:3 nos serviços e 4:5 na galeria.
- **Galeria do site** *(no teste)*: em *Mais → Galeria do site*, a Amanda adiciona (com recorte), troca, descreve, reordena e remove as fotos de "Alguns trabalhos". Máximo de 24 fotos; a nova entra em primeiro lugar.
- **Valor final do atendimento** *(no teste)*: ao concluir, dá para alterar o valor cobrado, para mais (um detalhe extra decidido na hora) ou para menos (desconto). O painel mostra a diferença em relação ao valor agendado.
- **Financeiro:** receitas dos atendimentos concluídos e despesas lançadas.
- **Ajustes:**
  - dados do negócio;
  - textos das mensagens;
  - horários semanais e folgas;
  - modo de encaixe;
  - notificações;
  - segurança;
  - registro de atividades.
- **Notificações push no celular:** novo agendamento, confirmação não enviada em 3 h, lembretes e alertas de segurança.

---

## 2. Estado atual (16/11/2026)

### Em produção

- [x] Conta Cloudflare da NUKKI criada (login com o e-mail da NUKKI) e subdomínio `nukkitech.workers.dev`.
- [x] Worker `ap-nails` publicado, com cron a cada 15 min.
- [x] Banco **D1** `ap-nails` (id `60d30529-237e-4d95-8669-70d77ff1a28d`, região ENAM) com as migrações `0001`, `0002` e `0003` aplicadas.
- [x] Bucket **R2** `ap-nails-photos`.
- [x] Chaves **VAPID** de produção. A pública está no `wrangler.jsonc`; a privada só existe como segredo na Cloudflare.
- [x] **Turnstile:** widget "AP Nails" (Managed). A Site Key está no `wrangler.jsonc`; a Secret Key está como segredo. Foi testado: a Cloudflare aceita a chave.
- [x] HTTPS obrigatório em **todas** as páginas, verificado em produção (`http://` → 301 para `https://`; envio de dados por http → 403).
- [x] **Amanda já usa o sistema**: criou a senha e cadastrou dados reais (em 16/11: 6 serviços com foto, 11 clientes, 16 agendamentos, 2 folgas).
- [x] **Ambiente de teste** `ap-nails-staging` com banco, fotos e chaves próprios (seção 13).
- [x] **Backups** da produção em `backups/` (16/11 e 18/11, só nesta máquina), restauração testada.

> **Decisão de 18/11/2026:** até nova ordem do Gustavo, **todas** as alterações ficam **só no ambiente de teste**. Nada de `npm run deploy` nem `npm run db:migrate:remote`.
- [x] A produção continua **só com as migrações 0001–0003** e o código do commit `d1bb039`. Os dados reais foram conferidos depois dos testes: nada mudou.

### No ambiente de teste, aguardando aprovação

Os três pedidos da Amanda (commit `a9d6ce0`, seção 14):
- recorte manual das fotos;
- galeria do site editável pelo painel;
- valor final alterável ao concluir o atendimento.

Situação:
- Testados no local e publicados no teste, onde a migração `0004` já foi aplicada.
- **Não foram para a produção.** Falta:
  1. a aprovação do Gustavo depois de testar no celular;
  2. `npm run db:migrate:remote`;
  3. `npm run deploy` (seção 13, passo 6).

### Branches

| Branch | Situação |
| --- | --- |
| `main` | MVP + redesign + segurança + logo (PRs #1, #2, #3 já juntados) |
| `feat/publicacao` | `d0dc49a` (configuração de produção e HTTPS) **enviado** ao GitHub. `d1bb039` (backup, ambiente de teste e este documento) **só local, ainda não enviado**. PR ainda não aberto. **O site publicado já roda esse código** |
| `feat/fotos-galeria-valor` | `a9d6ce0`, criada a partir de `feat/publicacao`. **Só local, não enviada.** É o que está no ambiente de teste |

Ordem sugerida para juntar ao `main`:
1. enviar e juntar `feat/publicacao`;
2. depois de aprovada e publicada na produção, `feat/fotos-galeria-valor`.

### Ainda não feito

- Publicar na produção as mudanças que estão no teste (acima).
- Domínio próprio. O site está só no `workers.dev`, então o WAF e as regras do painel da Cloudflare ainda não estão ativos (ver seção 8).
- Outros ajustes no app (o Gustavo vai listar) e **remodelação da landing page** (ver seção 10).

---

## 3. Como continuar em outra máquina

### 3.1 Pré-requisitos

- **Node 20+** e **Git**.
- Acesso ao repositório no GitHub.
- Acesso à conta Cloudflare da NUKKI (só para publicar e para tarefas de produção).

### 3.2 Passo a passo

```bash
git clone https://github.com/moreiragusta/ap_nails.git
```

```bash
cd ap_nails
```

```bash
npm install
```

**1. Junte o `feat/publicacao`.** Se o PR ainda não tiver sido juntado, faça o merge pelo GitHub e depois rode:

```bash
git checkout main
```

```bash
git pull
```

**2. Crie as variáveis locais.** O `.dev.vars` **nunca** vai para o Git.

```bash
cp .dev.vars.example .dev.vars
```

```bash
npm run vapid
```

- Cole as duas chaves geradas no `.dev.vars`. Para uso local servem chaves novas; **não** use as de produção.
- O `.dev.vars.example` já traz as chaves **de teste** do Turnstile, que sempre aprovam.

**3. Crie o banco local e suba o servidor.**

```bash
npm run db:migrate:local
```

```bash
npm run dev
```

**4. Abra o site e crie a senha local.**
- Landing: http://localhost:5173
- Painel: http://localhost:5173/admin. Gere o link para criar a senha local:

```bash
npm run setup-link -- --local http://localhost:5173
```

- Para disparar as tarefas do cron na hora: http://localhost:5173/cdn-cgi/handler/scheduled

### 3.3 Dados de teste locais

- O banco local fica em `.wrangler/state/` e **não vai para o Git**. Numa máquina nova ele começa vazio: crie serviços e agendamentos pelo painel.
- Para levar os dados da máquina antiga, exporte lá e importe na nova:

```bash
npx wrangler d1 export ap-nails --local --output=dados-locais.sql
```

```bash
npx wrangler d1 execute DB --local --file=dados-locais.sql
```

> **Cuidado:** o arquivo local do D1 é identificado pelo `database_id` do `wrangler.jsonc`. Quando trocamos o id de exemplo (`0000…`) pelo id de produção, o modo local passou a abrir um banco vazio. Na máquina original, os dados foram copiados para o arquivo novo. Se um dia mudar o `database_id`, exporte os dados locais antes.

### 3.4 Publicar uma alteração

Na máquina nova, faça o login uma vez (abre o navegador para autorizar a conta da NUKKI):

```bash
npx wrangler login
```

Depois siga **obrigatoriamente** o protocolo da [seção 13](#13-protocolo-de-mudanças-dados-reais-em-produção): backup, teste no ambiente de teste e só então produção.

Os segredos (`VAPID_PRIVATE_KEY`, `TURNSTILE_SECRET_KEY`) ficam guardados na Cloudflare, tanto os da produção quanto os do teste. **Não** precisam ser gravados de novo em outra máquina.

Os backups (`backups/`) ficam só na máquina onde foram feitos. Em outra máquina, rode `npm run db:backup` antes de qualquer mudança.

---

## 4. Arquitetura

```
Navegador (cliente / Amanda)
        │ HTTPS
        ▼
Cloudflare Worker "ap-nails"  ── run_worker_first: true (todo pedido passa pelo Worker)
  ├─ requireHttps            → http:// vira https://
  ├─ /api/public/*           → catálogo, horários livres, agendar (Turnstile + limites)
  ├─ /api/admin/*            → sameOrigin (CSRF) → geoGuard (só Brasil) → requireAuth
  ├─ /photos/*               → fotos dos serviços e da galeria (R2), cache longo;
  │                            só chaves services/… e gallery/… (PHOTO_KEY)
  └─ *                       → arquivos do site (ASSETS) com SPA fallback
        │
        ├─ D1 (SQLite)       → dados
        ├─ R2                → fotos
        └─ Cron (15 min)     → alerta de 3 h, expiração de 48 h, aviso de lembretes, limpeza LGPD
```

### Stack

| Camada | Tecnologia |
| --- | --- |
| Front | React 19, Vite 7, TypeScript, React Router 7 |
| API | Cloudflare Workers + Hono 4 |
| Banco | Cloudflare D1 (SQLite), migrações em `migrations/` |
| Fotos | Cloudflare R2 |
| Push | Web Push com VAPID (`@block65/webcrypto-web-push`) e service worker em `public/sw.js` |
| Antirrobô | Cloudflare Turnstile (`src/lib/turnstile.tsx`, validado em `worker/security.ts`) |
| Build | `@cloudflare/vite-plugin`: `npm run build` gera `dist/` e um `wrangler.json` próprio, que o `wrangler deploy` usa |

### Mapa de arquivos

```
shared/            usado pela API e pelo front
  schedule.ts      cálculo de horários livres (modo blocos/livre, folgas, antecedência)
  time.ts          datas no fuso America/Sao_Paulo
  format.ts        dinheiro, datas, mensagens
  types.ts         tipos + DEFAULT_SETTINGS (textos padrão das mensagens, WhatsApp, Instagram)

worker/
  index.ts         montagem do app Hono, rotas de autenticação, fallback de arquivos
  auth.ts          login, sessão, bloqueio da conta, primeiro acesso, recuperação, análise de login
  security.ts      HTTPS, IP, geolocalização, bloqueio de IP, Turnstile, rate limit, logEvent/audit, limpeza LGPD
  cron.ts          tarefas a cada 15 min
  push.ts          envio de notificações
  db.ts / util.ts  utilitários de banco e validação
  env.ts           tipos dos bindings (DB, PHOTOS, ASSETS, vars, segredos)
  photos.ts        validação da foto pelo conteúdo real (máx. 3 MB; WebP/JPEG/PNG) e gravação no R2
  routes/          public, appointments, services, gallery, clients, finance, settings

src/
  main.tsx         rotas: "/" landing, "/admin/*" painel
  theme.css        tokens da marca (cores, fontes); usado pela landing
  landing/         Landing.tsx, BookingSheet.tsx (agendamento), Gallery.tsx, Ornaments.tsx,
                   content.ts (textos fixos), landing.css
  admin/           AdminApp.tsx (roteamento/estado), AuthScreens.tsx (login, primeiro acesso,
                   recuperação, bloqueio), pages/ (Agenda, Clients, Finance, Services, Gallery,
                   More, Settings), AppointmentForm/Sheet, ApptCard, PhotoCropper.tsx (recorte),
                   ui.tsx, admin.css (tokens próprios)
  lib/             api.ts, image.ts (carrega com orientação EXIF, recorta e comprime em WebP),
                   phone.ts, push.ts, turnstile.tsx

public/
  _headers         CSP, HSTS, nosniff, frame-ancestors, painel sem cache e sem indexação
  brand/           logo.webp, ícones (192, 512, maskable), apple-touch-icon, favicon, og-image
  gallery/         fotos iniciais da galeria (a migração 0004 as cadastra no banco)
  manifest.webmanifest, sw.js

design/admin-v2.html   protótipo estático do redesign do painel (direção "ateliê")
scripts/               generate-vapid.mjs, setup-link.mjs (--local/--remote/--staging),
                       backup.mjs (npm run db:backup), staging-refresh.mjs (npm run staging:refresh)
```

### Banco de dados (tabelas)

| Tabela | Para que serve |
| --- | --- |
| `settings` | Ajustes chave/valor. Chaves começando com `_` são internas: `_password_hash`, `_recovery`, `_lock`, `_setup`, `_geo` |
| `services`, `combo_items` | Serviços e combos (combo = serviço composto de outros) |
| `clients` | Clientes, identificadas pelo WhatsApp |
| `appointments` | Agendamentos: status, preço gravado no momento, datas de envio, alerta e lembrete. `price_cents` é o valor cobrado. `list_price_cents` *(0004)* guarda o valor agendado original quando a Amanda altera o valor ao concluir; fica `NULL` se não houve mudança |
| `gallery_photos` *(0004)* | Fotos de "Alguns trabalhos": `photo_key` (R2) **ou** `static_src` (foto fixa em `public/gallery/`), `alt` e `sort` |
| `weekly_hours`, `date_exceptions` | Expediente semanal e folgas/bloqueios por data |
| `expenses` | Despesas do financeiro |
| `sessions` | Sessões do painel (hash do token, aparelho, IP, país, cidade) |
| `push_subscriptions` | Aparelhos com notificação ativa |
| `booking_attempts`, `rate_hits` | Limites de tentativas |
| `security_events` | Registro de auditoria. `category`: `security` (acessos), `action` (alterações) ou `alert` |
| `ip_blocks` | IPs bloqueados por tentativas erradas |

### Rotas da API

- **Públicas:** `GET /api/public/catalog`, `GET /api/public/availability`, `POST /api/public/book`.
- **Autenticação:** `GET /api/admin/auth/config`, `POST /api/admin/login`, `/setup`, `/recover`, `/logout`.
- **Painel** (exigem sessão):
  - `/me`;
  - `/appointments` (lista, `/attention`, `/slots`, `/:id`, criar, editar, `/:id/action`);
  - `/services` (CRUD e `/reorder`);
  - `/gallery` *(0004)*: listar, adicionar (multipart `photo` + `alt`), `PUT /:id` (trocar foto ou descrição), `/reorder` (`{ ids }`), `DELETE /:id`;
  - `/clients`;
  - `/finance` (e `/expenses`);
  - `/settings` (ajustes, `/hours`, `/exceptions`, `/password`, `/recovery-code`, `/security`, `/audit`, `/geo`, `/ip-blocks/:ip`, `/sessions/*`, `/push/*`).

---

## 5. Regras de negócio

- **Encaixe em blocos** (padrão): o site só oferece como horário de início o começo do expediente e o fim de cada atendimento ou bloqueio. Assim não sobram buracos na agenda. Em Ajustes dá para mudar para o **modo livre** (a cada 30 min).
- **Antecedência mínima** de 60 min e **janela** de 60 dias (configuráveis).
- **Agendamento pelo site:** nasce *Aguardando* e bloqueia o horário. Cada WhatsApp pode ter no máximo **2 aguardando**.
- **Alerta de 3 h:** se a Amanda não enviar a confirmação em 3 h, recebe uma notificação (uma vez só).
- **Expiração de 48 h:** se a cliente não responder em 48 h **depois do envio da confirmação**, o agendamento vira *Expirado* e o horário é liberado. Não expira se o atendimento acontecer antes.
- **Agendamento lançado no painel** já nasce confirmado. Pode ficar fora do expediente; o painel avisa se houver conflito.
- **Financeiro** usa o preço gravado no agendamento. Mudar o preço do serviço não altera o histórico.
- **Valor final:** ao concluir, a Amanda pode cobrar outro valor (de R$ 0 a R$ 10.000). O financeiro passa a usar o valor cobrado, e o original fica em `list_price_cents`. O registro de atividades guarda a mudança (ex.: "R$ 35,00 → R$ 50,00 · pix"). Trocar o serviço do agendamento descarta o valor original guardado.
- **Fotos:** o recorte e a compressão acontecem no celular (WebP, até 1200 px de largura). O servidor confere o tipo real do arquivo. Ao trocar uma foto da galeria, a antiga é apagada do R2.
- **Mensagens de WhatsApp** são modelos editáveis com variáveis como `{nome}`, `{servico}`, `{data}`, `{hora}`, `{valor}` e `{endereco}`.

---

## 6. Segurança (critérios 3 e 4 exigidos pela NUKKI)

A tabela completa está no `README.md`, seção **Segurança**. Os pontos principais:

### Critério 3 — Proteção da aplicação

- **HTTPS em todas as páginas:** Worker com `requireHttps`, `run_worker_first: true` e HSTS de 1 ano.
- **SQL Injection:** todas as consultas usam parâmetros `?`. Só há trechos fixos interpolados.
- **XSS:** o React escapa tudo, não há `innerHTML` e a CSP é restrita.
- **Força bruta, conta:** 3 senhas erradas bloqueiam a conta por 30 min, depois 2 h, depois 24 h.
  - A tentativa é **reservada antes** de conferir a senha, o que impede rajadas paralelas.
  - O código de recuperação desbloqueia na hora.
- **Força bruta, IP:** 3 falhas do mesmo IP em 24 h bloqueiam o IP por 1 h, depois 6 h, 24 h e 7 dias.
  - Contam como falha: senha errada, código de recuperação errado ou link de acesso inválido.
  - A recuperação continua possível mesmo com o IP bloqueado (3 por hora por IP, 10 por dia no total).
- **Painel só no Brasil:** política interna `_geo`, ligada por padrão.
  - Bloqueia outros países, local desconhecido e Tor.
  - Desligar exige a senha atual.
  - Não deixa ligar a restrição se a pessoa estiver fora do Brasil naquele momento.
- **Antirrobô (Turnstile)** no agendamento, login, recuperação e primeiro acesso. Se faltar a chave em produção, o sistema **recusa** em vez de aceitar sem verificar.
- **Sessão:** cookie `apn_session` HttpOnly, Secure e SameSite=Strict, válido por 30 dias; no banco fica só o hash do token. Proteção CSRF por `Origin`.
- **Senha:** PBKDF2-SHA256 com 100 mil iterações, mínimo de 8 caracteres e bloqueio de senhas óbvias.
- **WAF:** depende do domínio próprio (seção 8).

### Critério 4 — Monitoramento e auditoria

- **Registro de acessos:** todo login (certo ou errado), bloqueio, recuperação e desconexão, com IP, aparelho, país, cidade e provedor (`request.cf`).
- **Ações críticas** registradas com o antes e o depois (ex.: "R$ 45,90 → R$ 52,90"): agendamentos (inclusive o valor final), serviços, galeria (`gallery_added`, `gallery_updated`, `gallery_removed`), clientes, despesas, ajustes, horários e folgas.
- **Tela:** *Mais → Registro de atividades*, com filtros Tudo / Alertas / Acessos / Alterações.
- **Alertas de comportamento**, que geram push no celular:
  - país novo;
  - aparelho novo;
  - horário incomum (0 h–6 h);
  - tentativa de fora do Brasil;
  - IP bloqueado;
  - ataque distribuído (3 ou mais IPs errando em 1 h).
- **Retenção:** acessos e alertas 90 dias, alterações 1 ano, tentativas 1 dia, IPs bloqueados 7 dias após o fim do bloqueio.

### Senha da Amanda: a NUKKI não é responsável

Esta foi uma exigência explícita: **a NUKKI não conhece nem guarda a senha da Amanda**.

- Ela cria a senha pelo **link de primeiro acesso** (uso único, válido por 48 h).
- Ao criar, recebe um **código de recuperação** e redefine a senha sozinha em *Esqueci minha senha*.
- Só se ela perder a senha **e** o código, a NUKKI gera um link novo:

```bash
npm run setup-link -- --remote https://ap-nails.nukkitech.workers.dev
```

- O link nunca deve ser aberto por quem o gerou: quem abre primeiro cria a senha.
- Envie o link só para a Amanda, por um canal privado.

### Testar localmente simulando outro lugar

Só em `localhost`, estes cabeçalhos simulam outro visitante: `x-dev-ip`, `x-dev-country` e `x-dev-city`. Em produção eles são ignorados.

---

## 7. Identidade visual

- **Logo oficial:** `public/brand/logo.webp` (sem fundo, proporção 636×653). Ícones do app gerados a partir dela, incluindo o maskable com círculo esfumado.
- **Landing:** tokens em `src/theme.css`.
  - Cores: rosé/malva (`--rose-*`), creme e rose gold (`--gold-*`, `--gold-gradient`).
  - Fontes: Cinzel (títulos), Cormorant Garamond (serifa), Great Vibes (script) e Jost (interface).
- **Painel:** tokens próprios em `src/admin/admin.css`, na direção **"ateliê"** (protótipo em `design/admin-v2.html`).
  - Cores: marfim, tinta, malva e rose gold; status em verde, âmbar, terracota, ameixa e vermelho.
  - Fontes: Cormorant Garamond e Jost.
  - **Valores e horários usam Jost com algarismos alinhados** (`.money`, `.num`). Isso atendeu à observação de que a fonte serifada ficava ruim em números, "R$" e horários.
- As cores atuais foram **aprovadas**.

---

## 8. Domínio e Cloudflare (pendente)

- O site está em `ap-nails.nukkitech.workers.dev`. Opções para o endereço definitivo:
  - **`apnails.nukkitech.com.br`**, enquanto a Amanda não tiver domínio próprio. Exige que `nukkitech.com.br` esteja na conta Cloudflare da NUKKI.
  - Um domínio em nome da cliente, recomendado a longo prazo.
- Para conectar: *Workers & Pages → ap-nails → Settings → Domains & Routes → Add custom domain*. Depois, acrescente o hostname novo no widget do **Turnstile**.
- Com o domínio ativo, siga o passo a passo do README, em **"Ajustes no painel da Cloudflare"**:
  - Full (strict);
  - Always Use HTTPS e TLS 1.2;
  - HSTS;
  - Managed Ruleset;
  - regras próprias (painel fora do Brasil, métodos estranhos);
  - rate limit no login;
  - Bot Fight Mode.
- E-mail das notificações (`VAPID_SUBJECT`): o da conta da NUKKI na Cloudflare.

---

## 9. Histórico (commits principais)

| Commit | O que entrou |
| --- | --- |
| `e9374c9` | MVP: agendamento, painel, financeiro, push, cron |
| `5bfad5f` | Redesign do painel (direção "ateliê") |
| `a2864d9` | Turnstile, segurança do login, senha gerida pela própria administradora, cores aprovadas |
| `35c6041` | Bloqueio da conta após 3 senhas erradas (PR #1) |
| `fa90861` | Logo oficial no site, painel e ícones (PR #2) |
| `77daf61` | HTTPS obrigatório, bloqueio de IP, restrição por país, auditoria e alertas (PR #3) |
| `d0dc49a` | Configuração de produção e HTTPS em todas as páginas (`feat/publicacao`, PR pendente) |
| `d1bb039` | Backup da produção, ambiente de teste e este documento (`feat/publicacao`, ainda não enviado) |
| `a9d6ce0` | Recorte manual das fotos, galeria editável e valor final do atendimento, com a migração 0004 (`feat/fotos-galeria-valor`; só no teste) |

A especificação original do MVP está no documento **"AP Nails — Especificação do MVP"** (Claude Docs da conta).

---

## 10. Próximos passos

### 10.1 Imediato

1. Testar no celular, no ambiente de teste, o recorte, a galeria e o valor final (roteiro na seção 14).
2. Com a aprovação, publicar na produção: `npm run db:migrate:remote` e depois `npm run deploy` (seção 13, passos 6 e 7).
3. Enviar as branches e juntar ao `main`: primeiro `feat/publicacao`, depois `feat/fotos-galeria-valor`.
4. Confirmar com a Amanda se as notificações chegam no celular.
5. Definir o domínio e aplicar os ajustes de WAF (seção 8).

### 10.2 Correções no app

Pedidos da Amanda depois do primeiro uso:
- [x] Recorte manual das fotos dos serviços. *(no teste)*
- [x] Alterar as fotos de "Alguns trabalhos" com o mesmo recorte. *(no teste)*
- [x] Alterar o valor ao concluir o atendimento, para mais ou para menos. *(no teste)*
- [ ] Outros ajustes que o Gustavo vai listar. Sugestão: anote cada item com **tela, o que acontece e o que deveria acontecer**.

Itens conhecidos que podem entrar aqui:
- O `README.md`, em "Pendências de conteúdo", ainda diz que a logo é provisória. A logo oficial já foi aplicada; falta só o monograma "AP", se for desejado.
- A próxima migração nova é a `0006_*.sql`.
- No banco **local** desta máquina, a foto do serviço "Manicure" foi trocada por uma imagem de teste. Não afeta o teste nem a produção.
- Não há testes automatizados. Vale criar ao menos testes de `shared/schedule.ts` (cálculo de horários) e do fluxo de bloqueio do login.

### 10.3 Remodelar a landing page

O que existe hoje (`src/landing/`):
- **Seções:** topo com logo e chamada, catálogo, "Sobre mim", galeria, perguntas frequentes, mapa/endereço, contatos e rodapé com crédito NUKKI.
- **Conteúdo fixo** em `content.ts`.
  - **Provisório:** texto e foto do "Sobre mim", respostas das perguntas frequentes (a confirmar com a Amanda) e o link do crédito NUKKI (`#`).
  - As fotos da galeria em `content.ts` (recortes do flyer) só aparecem se a API falhar. Depois da migração 0004, a Amanda troca a galeria pelo painel.
- **Conteúdo vindo do painel:** serviços, preços, horários, endereço, contatos e, a partir da 0004, a galeria.
- **Fluxo de agendamento** em `BookingSheet.tsx`: abre por cima da página, com serviço → dia → horário → dados → Turnstile → confirmação.

**Regras a manter na remodelação:**
- Mobile first: a maioria das clientes chega pelo Instagram, no celular.
- Ao mudar `content.ts`, manter o contrato com a API (`/api/public/catalog`, `/availability`, `/book`).
- Manter o Turnstile no envio e o aviso de privacidade (LGPD) perto do formulário.
- Respeitar a **CSP** de `public/_headers`. Fontes vêm só do Google Fonts; scripts externos só do Turnstile. Qualquer recurso externo novo exige ajustar a CSP.
- Imagens em **WebP** com cerca de 1200 px. Usar `loading="lazy"` abaixo da dobra.
- Manter o **white-label**: cores e fontes nos tokens de `theme.css`, textos em `content.ts`.

- A galeria usa cartões **4:5** e as fotos dos serviços **4:3**. Se a remodelação mudar essas proporções, mude também o `aspect` passado ao `PhotoCropper` (`pages/Gallery.tsx` e `pages/Services.tsx`). Fotos já enviadas foram recortadas na proporção antiga.

**Material a pedir para a Amanda:**
- fotos originais dos trabalhos (ela já pode enviar pelo painel, depois da 0004);
- foto e texto do "Sobre mim";
- confirmação das perguntas frequentes (pagamento, atraso, cancelamento);
- endereço e link do Maps (ela preenche no painel).

### 10.4 Ideias para depois (não pedidas ainda)

- Página de **política de privacidade** (LGPD) com link no rodapé e no formulário.
- Lista de espera para dias lotados.
- Relatórios do financeiro por período ou serviço.
- Backup automático do D1 (export agendado).

---

## 11. Convenções de trabalho

- **Commits e push só quando pedido.** Trabalho novo sempre em branch `feat/...` a partir do `main`, com PR para juntar.
- Mensagens de commit em português, no formato `tipo(escopo): descrição`.
- **Nunca** versionar `.dev.vars` nem `.claude/`.
- **Nunca** colar senhas, Secret Keys ou chaves privadas em conversas ou arquivos. Segredos vão direto para a Cloudflare com `npx wrangler secret put NOME`.
- Depois de qualquer mudança: `npx tsc -b` e `npm run build` precisam passar.
- **Dados reais em produção:** nenhuma mudança vai direto para a produção. Sempre backup → ambiente de teste → produção (seção 13).
- Migração nova = arquivo novo em `migrations/` (nunca editar uma já aplicada), só acrescentando. Aplicar no teste (`db:migrate:staging`), depois na produção (`db:migrate:remote`) **antes** do `npm run deploy`.
- **Nunca** versionar a pasta `backups/` (dados pessoais).
- Textos visíveis em português, simples e diretos, pensando na Amanda e nas clientes.

---

## 12. Problemas já enfrentados (e a solução)

| Problema | Solução |
| --- | --- |
| Depois de trocar o `database_id`, o banco local apareceu vazio | O arquivo local é identificado pelo id. Exporte e importe os dados (seção 3.3) |
| Páginas abertas por `http://` não redirecionavam em produção | Os arquivos estáticos eram servidos antes do Worker. Solução: `run_worker_first: true` + binding `ASSETS` + rota final `app.all('*', …ASSETS.fetch)` |
| Logo após o deploy, o http ainda devolvia 200 | Propagação da Cloudflare; alguns segundos depois o 301 já aparecia |
| No `wrangler dev`, o cabeçalho `Location` aparecia com `http://` | O proxy local reescreve o endereço; em produção sai `https://` |
| `vite dev` responde 403 para um Host desconhecido | Para testar com outro Host, use `npm run build` e depois `npx wrangler dev --port 8799` |
| `wrangler r2 bucket create` falhou com o código 10042 | O R2 precisa ser ativado antes no painel da Cloudflare |
| `staging:refresh` falhou com `no such table: booking_attempts` | A tabela foi removida na migração 0002; o script só limpa tabelas que existem no backup |
| Rajada de tentativas de login em paralelo passava do limite | A tentativa é reservada antes de verificar a senha, e o excesso aplica o bloqueio (`applyLock`) |
| No recorte, toques rápidos em "girar" giravam duas vezes | O botão de girar e o "Usar" ficam desativados enquanto a foto recarrega |
| Esc no recorte fechava também o formulário de baixo | O recorte escuta o Esc na fase de captura e para a propagação |
| Landing sem galeria se a tabela `gallery_photos` não existir (produção antes da 0004) | O catálogo usa `listGallery(...).catch(() => null)` e a landing volta às fotos fixas. Assim o código novo não quebra se for publicado antes da migração |

---

## 13. Protocolo de mudanças (dados reais em produção)

A Amanda usa o sistema de verdade. Toda mudança segue estes passos, **nesta ordem**.

### Os dois ambientes

| | Produção | Teste (staging) |
| --- | --- | --- |
| Endereço | https://ap-nails.nukkitech.workers.dev | https://ap-nails-staging.nukkitech.workers.dev |
| Worker | `ap-nails` | `ap-nails-staging` |
| Banco D1 | `ap-nails` | `ap-nails-staging` |
| Fotos R2 | `ap-nails-photos` | `ap-nails-photos-staging` |
| Turnstile | widget real "AP Nails" | chaves de teste (sempre aprovam) |
| Notificações | chaves VAPID próprias | chaves VAPID próprias (não chegam no celular da Amanda) |
| Dados | reais | cópia **anonimizada** da produção ("Cliente 1"… com WhatsApp fictício) |
| Acesso ao painel | senha da Amanda (a NUKKI não sabe) | senha própria da NUKKI, criada pelo link de primeiro acesso do teste |

No `wrangler.jsonc`, o teste é o bloco `env.staging`. O arquivo `.env.staging` faz o build usar esse bloco.

### Passo a passo

**1. Backup da produção.** Gera `backups/AAAA-MM-DD_HHMM/` com o banco completo, as fotos, o resumo de registros e o marcador do Time Travel.

```bash
npm run db:backup
```

> `npm run deploy` e `npm run db:migrate:remote` já fazem o backup sozinhos antes de agir. Se o backup falhar, eles param.

**2. Atualizar o teste com os dados atuais (anonimizados).** Faz um backup novo e recria o banco e as fotos do teste:

```bash
npm run staging:refresh -- --novo
```

- O script apaga **todas** as tabelas do teste (inclusive as que a produção ainda não tem), importa o backup e, no fim, **reaplica sozinho** as migrações que só o teste tem. Assim o teste pode ficar à frente da produção sem quebrar. O que foi cadastrado só no teste (ex.: fotos da galeria enviadas lá) se perde, o que não tem problema.
- O teste fica **sem senha**. Para entrar, gere o link da NUKKI:

```bash
npm run setup-link -- --staging https://ap-nails-staging.nukkitech.workers.dev
```

**3. Desenvolver e testar localmente** (`npm run dev`). Depois rode `npx tsc -b`.

**4. Se houver migração nova** (a próxima é `migrations/0006_*.sql`), aplique primeiro no teste:

```bash
npm run db:migrate:staging
```

**5. Publicar no teste e conferir tudo lá**, com os dados copiados da produção:

```bash
npm run deploy:staging
```

- Conferir: agenda, agendamento pelo site, clientes, serviços (fotos), financeiro e ajustes.
- Conferir também que os dados antigos continuam aparecendo certos.

**6. Só então, produção** (cada comando faz o backup antes):

```bash
npm run db:migrate:remote
```

```bash
npm run deploy
```

**7. Conferir a produção** logo depois: abrir o site e o catálogo, e acompanhar os logs por alguns minutos:

```bash
npx wrangler tail ap-nails
```

### Regras para migrações com dados reais

- **Só acrescentar:** nova tabela, nova coluna com `DEFAULT`, novo índice.
- **Nunca** apagar ou renomear coluna ou tabela em uso, nem mudar o tipo, na mesma publicação do código novo. Se for preciso, faça em duas etapas: primeiro o código para de usar, numa publicação seguinte a migração remove.
- Nunca editar uma migração já aplicada. O D1 não tem "desfazer migração": a volta é pelo backup ou pelo Time Travel.
- Toda migração é aplicada **primeiro no teste**, com os dados copiados da produção.

### Se algo der errado na produção

- **Código com problema** (dados intactos): voltar para a versão anterior do Worker. Em *Workers & Pages → ap-nails → Deployments*, escolha a versão anterior e *Rollback*, ou:

  ```bash
  npx wrangler rollback
  ```

- **Dados estragados:** restaurar o banco para o instante do backup com o Time Travel. O marcador fica em `time-travel.json` dentro da pasta do backup; o plano gratuito guarda 7 dias.

  ```bash
  npx wrangler d1 time-travel restore ap-nails --bookmark=<marcador>
  ```

  Isso desfaz **tudo** o que aconteceu no banco depois do backup, inclusive agendamentos novos das clientes. Antes de restaurar, faça um backup do estado atual para recuperar o que for preciso.

- **Fotos apagadas:** estão em `photos/` dentro da pasta do backup. Para enviar de volta:

  ```bash
  npx wrangler r2 object put "ap-nails-photos/services/<arquivo>" --file=<caminho> --remote
  ```

  O backup copia as fotos dos serviços e, a partir da 0004, também as da galeria (`gallery/…`). Para a galeria, troque `services/` por `gallery/` no comando acima.

### Cuidados com os backups

- A pasta `backups/` tem **dados pessoais das clientes** e o hash da senha da Amanda. Ela está no `.gitignore`: **nunca** versionar, enviar por e-mail ou colocar em nuvem pública.
- Apagar backups antigos de vez em quando (LGPD: guardar só o necessário).

---

## 14. Mudanças de 16/11/2026: recorte, galeria e valor final

Pedidos da Amanda depois do primeiro uso real. Commit `a9d6ce0` na branch `feat/fotos-galeria-valor`. **Estão só no ambiente de teste.**

### O que mudou

**1. Recorte manual das fotos** (`src/admin/PhotoCropper.tsx`, `src/lib/image.ts`)
- Antes, o sistema recortava sozinho. Agora, ao escolher a foto, abre uma tela cheia de recorte:
  - arrastar com um dedo para posicionar;
  - pinça com dois dedos, barra ou roda do mouse para aproximar (até 4×);
  - botão para girar 90°.
- A moldura tem a proporção em que a foto aparece no site: **4:3** nos serviços e **4:5** na galeria.
- A foto é lida já na orientação certa (EXIF), reduzida para no máximo 2400 px para não pesar no celular e salva em **WebP**, com até 1200 px de largura. Se o navegador não gerar WebP, sai em JPEG.
- O servidor (`worker/photos.ts`) confere o tipo real do arquivo e aceita no máximo 3 MB.

**2. Galeria do site editável** (`src/admin/pages/Gallery.tsx`, `worker/routes/gallery.ts`)
- Novo item em *Mais → Galeria do site*.
- Adicionar foto, sempre com recorte. A nova entra em **primeiro** lugar. Máximo de 24 fotos.
- Tocar numa foto abre a edição: trocar a foto (com recorte), mudar a descrição ou remover do site.
- Setas ← → mudam a ordem.
- A migração 0004 cadastra as 4 fotos que já estavam no site (`public/gallery/trabalho-N.webp`), então nada muda para as clientes até a Amanda mexer.
- Trocar ou remover uma foto enviada apaga o arquivo antigo do R2. As fotos fixas de `public/gallery/` não são apagadas.
- Sem nenhuma foto, a seção "Alguns trabalhos" some da landing.

**3. Valor final do atendimento** (`src/admin/AppointmentSheet.tsx`, `worker/routes/appointments.ts`)
- Na hora de concluir, "Alterar valor" abre um campo para digitar o valor cobrado.
- O painel mostra a diferença ("+ R$ 15,00 de acréscimo" ou "− R$ 5,00 de desconto") e tem o atalho "Voltar ao valor agendado".
- O valor cobrado vai para `price_cents`, que o financeiro usa. O valor original fica em `list_price_cents`, só quando for diferente.
- No detalhe do atendimento concluído aparece o valor ajustado. O botão "Alterar valor ou pagamento" permite corrigir depois.
- Quem não mexe no valor continua igual a antes.

### Migração 0004 (`migrations/0004_galeria_valor_final.sql`)

Só acrescenta; não altera nem apaga nada:
- cria a tabela `gallery_photos` e insere as 4 fotos atuais;
- adiciona a coluna `appointments.list_price_cents` (vazia em todos os agendamentos existentes).

O código novo também funciona **antes** da migração: se a tabela não existir, a landing mostra as fotos fixas. Mesmo assim, a ordem certa é migrar e depois publicar.

### Testes já feitos

- **Local:**
  - recorte (arrastar, aproximar, girar);
  - foto de serviço salva em 1000×750 e foto da galeria em 720×900, ambas WebP;
  - galeria: adicionar, reordenar, trocar, descrever e remover;
  - valor: acréscimo (R$ 35 → R$ 50, com registro "R$ 35,00 → R$ 50,00 · pix"), desconto (R$ 35 → R$ 30), volta ao original (o `list_price_cents` fica vazio de novo), valor negativo recusado (erro 400) e conclusão sem mexer no valor mantém o preço.
- **Teste (staging):** migração 0004 aplicada; o catálogo traz os 6 serviços e as 4 fotos da galeria; `/admin/galeria` abre.
- **Produção:** conferida depois dos testes, sem nenhuma mudança (11 clientes, 16 agendamentos, senha da Amanda presente, migrações 0001–0003).

### Roteiro para aprovar no celular (no ambiente de teste)

1. Entrar no painel do teste. Se pedir senha, gere o link: `npm run setup-link -- --staging https://ap-nails-staging.nukkitech.workers.dev`.
2. **Serviços:** editar um serviço, trocar a foto, testar arrastar, pinça e girar, salvar e conferir a foto na landing do teste.
3. **Galeria:** adicionar uma foto da galeria do celular, mudar a ordem, trocar uma das fotos antigas e remover uma. Conferir "Alguns trabalhos" na landing.
4. **Valor final:** concluir um atendimento com valor maior, outro com desconto, e conferir o Financeiro e o Registro de atividades.
5. Conferir que os agendamentos e clientes antigos aparecem como antes.

### Para publicar na produção (depois da aprovação)

```bash
npm run db:migrate:remote
```

```bash
npm run deploy
```

Os dois fazem backup antes. Depois:
- abrir o site e o painel;
- conferir a galeria e os agendamentos;
- acompanhar `npx wrangler tail ap-nails` por alguns minutos.

O backup já inclui as fotos `gallery/…` (commit `949eb1e`).

---

## 15. Revisão do sistema (18/11/2026), só no ambiente de teste

Feita em etapas pequenas, a pedido do Gustavo. **Nada disso está na produção** (decisão de 18/11: tudo fica no teste até nova ordem). A produção continua com as migrações 0001–0003; o teste tem 0001–0005.

| Etapa | O que mudou | Banco |
| --- | --- | --- |
| 0 | `db:backup` copia também as fotos da galeria. `staging:refresh` apaga todas as tabelas do teste e reaplica sozinho as migrações que só o teste tem | — |
| 1 | Seletores com seta própria afastada da borda; datas e horas com ícone e texto à esquerda; horários da semana em linha própria; "Outro horário" mais largo | — |
| 2 | O registro de atividades fica só em *Senha e segurança* ("Atividade recente": 3 últimas + "Ver registro completo"). O item saiu do *Mais*; alertas das últimas 24h aparecem no item "Senha e segurança" | — |
| 3 | Financeiro: meses seguintes liberados; num período futuro o destaque é o **Previsto** e o **Lucro previsto**; "A receber" virou **Previsto** (ainda vai acontecer) + **Para concluir** (já passou e não foi concluído, com atalho); comparação por extenso ("↑ 20% em relação a outubro"); indicadores em grade; gráfico com o previsto listrado | — |
| 4 | Agenda: botão **Semana / Mês**. No mês: pontinho nos dias com atendimento (âmbar se aguardando), dia apagado quando não atende, lista do dia logo abaixo. A escolha fica guardada no aparelho (`localStorage`, chave `apn_agenda_view`) | — |
| 5 | Clientes: **Agendar** pela ficha (já com a cliente escolhida); **hábitos** (serviço que mais faz, de quanto em quanto tempo volta, quando deve voltar, cancelamentos); **Excluir cliente** (LGPD) | `0005` |

### Exclusão de cliente (LGPD)

- A ficha não é apagada de verdade, porque os atendimentos fazem parte do financeiro. A rota `DELETE /api/admin/clients/:id`:
  - troca o nome por "Cliente excluída", o WhatsApp por `excluida-<id>` e apaga as observações;
  - apaga as observações dos atendimentos dela;
  - troca o nome no começo dos registros de alterações por "Cliente excluída";
  - marca `clients.deleted_at` (migração 0005), e a ficha some das listas e da busca.
- **Não deixa excluir** se ela tiver horário marcado: é preciso cancelar antes.
- Se a mesma pessoa agendar de novo, ela entra como cliente nova (o WhatsApp antigo não existe mais).
- Registro de atividades: `client_deleted`, sem dados pessoais.

### Antes de levar à produção (quando o Gustavo autorizar)

- Migrações pendentes na produção: `0004` e `0005`, nesta ordem, com `npm run db:migrate:remote` (faz backup antes) e só depois `npm run deploy`.
- Testar no celular, no ambiente de teste, cada etapa acima.

### Landing remodelada (19/11/2026, só no teste)

- **Voz em primeira pessoa** ("eu te chamo no WhatsApp"). O nome aparece só na logo e no "Sobre mim"; o primeiro nome vem do painel (`owner_name`), não está mais escrito no código do agendamento.
- **Serviços** com um seletor *Individuais | Combos* (mostra uma lista de cada vez; sem combos, o seletor some): individuais em cartões em linha e combos (destaque dourado, "Economize R$ X" e preço riscado quando o combo sai mais barato que os serviços separados — `src/landing/combos.ts`).
- **Agendar** (topo, rodapé e botão flutuante) abre a janela já na etapa **Serviço**, com abas Serviços | Combos. Pelo cartão de um serviço, começa no "Dia e horário". Se o serviço faz parte de um combo, aparece a sugestão de trocar pelo combo.
- **Botão flutuante** dourado (contrasta no creme e no rosé), some no rodapé e com a janela aberta.
- **Visual**: ondas entre as seções (`WaveEdge`), entrada suave ao rolar (`useReveal`, atributo `data-reveal`), estrelinhas e brilho no botão do topo, ícones SVG no lugar de ‹ › ✕ +, números em Jost. Tudo desliga com "reduzir movimento".
- **Sobre mim editável** em *Mais → Sobre mim*: foto (recorte 4:5, gravada no R2 em `about/…`, a anterior é apagada) e texto (parágrafos separados por linha em branco). Ficam nos ajustes `about_photo_key` e `about_text`, sem migração; vazios = padrão de `content.ts`. O `db:backup` copia essa foto.
- Pendente: a Amanda colocar a foto e o texto dela pelo painel; link do crédito da NUKKI.
