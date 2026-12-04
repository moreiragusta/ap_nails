# Comece aqui: AP Nails / sistema NUKKI de agendamento

> Atualizado em **04/12/2026**. Este é o ponto de partida para continuar o projeto em outro computador, com outra pessoa ou com outro assistente, **sem o histórico das conversas**.
>
> - `README.md`: o manual técnico (como rodar, publicar, segurança).
> - `docs/CONTINUIDADE.md`: o histórico detalhado até 19/11. Algumas partes de lá estão **desatualizadas** (endereço, migrações na produção). Quando discordar deste arquivo, **vale este**.

---

## 1. O que é e para que serve

| | |
| --- | --- |
| **Cliente atual** | **AP Nails**, de **Amanda Penteado**: nail designer autônoma que atende sozinha, com hora marcada. Usa **só um celular Android** |
| **Quem fez** | **NUKKI** (Gustavo). O sistema é **white-label**: a ideia é vender o mesmo sistema para outras profissionais de beleza |
| **Problema que resolve** | Hoje esse público atende tudo pelo WhatsApp: perde horário, esquece confirmação, não sabe quanto ganhou. O sistema organiza isso sem tirar a cliente do WhatsApp |
| **Custo de hospedagem** | Zero até aqui (plano gratuito da Cloudflare). O domínio é pago à parte |

### O sistema tem duas partes

**1. Site público (landing)**
- Apresentação da profissional: logo, "Sobre mim", galeria de trabalhos, perguntas frequentes, mapa e contatos.
- Serviços com seletor **Individuais | Combos**, com foto, preço e duração; os combos mostram a economia.
- **Agendamento sozinha:** a cliente escolhe o serviço, vê só os horários livres, informa nome e WhatsApp e passa pelo antirrobô. O pedido nasce como *Aguardando* e já bloqueia o horário.

**2. Painel da profissional (`/admin`, app instalável no celular)**
- **Agenda** por semana ou mês. Os pontinhos mostram cada atendimento: verde é confirmado, anel laranja é aguardando. Com 4 ou mais no dia, aparecem pílulas com o número.
- **Confirmação e lembrete pelo WhatsApp:** o painel abre o WhatsApp com a mensagem pronta (`wa.me`); não há API paga.
- **Clientes:** histórico, hábitos (quando costuma voltar), "Agendar" pela ficha e exclusão (LGPD).
- **Serviços, combos e galeria:** foto com recorte no celular e organização arrastando com o dedo.
- **Financeiro:**
  - recebido por forma de pagamento (cores: Pix, dinheiro dourado, débito, crédito);
  - **Previsto** e **Para concluir**;
  - despesas;
  - gráfico com barras por semana no mês e linhas por mês no ano.
- **Ajustes:**
  - negócio e textos das mensagens;
  - horários e folgas;
  - "Sobre mim" (foto e texto);
  - notificações;
  - senha e segurança, com o registro de atividades.
- **Notificações push** no celular:
  - novo agendamento;
  - confirmação não enviada em 3 h;
  - lembretes;
  - alertas de segurança.

---

## 2. Onde tudo está

| O quê | Onde |
| --- | --- |
| **Código** | GitHub: https://github.com/moreiragusta/ap_nails (ver a seção 5 sobre branches **não enviadas**) |
| **Hospedagem** | Conta **Cloudflare da NUKKI** (login com o e-mail da NUKKI) |
| **Site da Amanda (produção)** | **https://apnails.com.br** (painel em `/admin`). Worker `ap-nails` |
| Endereços antigos | `ap-nails.nukkitech.workers.dev` e `www.apnails.com.br` **redirecionam** para `apnails.com.br`, pela variável `CANONICAL_HOST` |
| Banco de dados | Cloudflare **D1** `ap-nails` (SQLite) |
| Fotos | Cloudflare **R2** `ap-nails-photos` (pastas `services/`, `gallery/`, `about/`) |
| Tarefas automáticas | Cron do Worker a cada 15 min: alerta de 3 h, expiração de 48 h, lembretes, limpeza LGPD |
| Antirrobô | Cloudflare **Turnstile** (widget "AP Nails"). O hostname `apnails.com.br` precisa estar no widget |
| **Ambiente de teste** | https://ap-nails-staging.nukkitech.workers.dev. Worker, D1 e R2 próprios (`ap-nails-staging`, `ap-nails-photos-staging`). Dados **anonimizados**, faixa vermelha "Ambiente de TESTE", `routes: []` para nunca pegar o domínio |
| Segredos | Ficam **só na Cloudflare** (`VAPID_PRIVATE_KEY`, `TURNSTILE_SECRET_KEY`, de produção e de teste). Não precisam ser recriados em outro computador |
| Backups da produção | Pasta `backups/` **só no computador antigo** (dados pessoais, fora do Git). Último: `2026-11-23_1128` |

---

## 3. Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Front | React 19, Vite 7, TypeScript, React Router 7. CSS próprio, sem biblioteca de componentes. Gráficos em SVG feitos à mão |
| API | Cloudflare Workers + Hono 4 (`worker/`) |
| Banco | Cloudflare D1, migrações em `migrations/` (aplicadas: `0001` a `0005`; **a próxima é `0006`**) |
| Fotos | Cloudflare R2. Recorte e compressão em WebP no próprio celular |
| Push | Web Push com VAPID (`@block65/webcrypto-web-push`) e service worker em `public/sw.js` |
| Build | `@cloudflare/vite-plugin`: `npm run build` gera `dist/` e o `wrangler.json` usado no deploy |
| Segurança | HTTPS obrigatório, CSP em `public/_headers`, sessão HttpOnly, bloqueio de conta e de IP, painel só do Brasil, auditoria (detalhes no README) |

### Mapa rápido

```
shared/      regras comuns ao front e à API (horários livres, fuso, formatação, tipos e ajustes padrão)
worker/      API: index.ts (montagem, redirecionamento, arquivos), auth, security, cron, push, photos
             routes/: public, appointments, services, gallery, clients, finance, settings
src/landing/ site público: Landing.tsx, BookingSheet.tsx, combos.ts, content.ts (textos), landing.css
src/admin/   painel: AdminApp.tsx, pages/ (Agenda, Clients, Finance, Services, Gallery, More, Settings),
             FinanceChart.tsx, PhotoCropper.tsx, useSortable.ts, admin.css
src/lib/     api.ts (toda chamada ao servidor passa por aqui), image.ts, push.ts, turnstile.tsx
scripts/     backup.mjs, staging-refresh.mjs, setup-link.mjs, generate-vapid.mjs
```

Para outra cliente (white-label), troque:
- os nomes, ids e variáveis do `wrangler.jsonc`;
- as cores e fontes (`src/theme.css`, `src/admin/admin.css`);
- os textos (`src/landing/content.ts`);
- a logo (`public/brand/`).

Os dados do negócio a profissional preenche pelo painel.

---

## 4. Estado atual (04/12/2026)

- **Produção:**
  - roda o commit `00312df`, com as migrações `0001` a `0005`;
  - em 23/11 tinha 12 clientes, 22 agendamentos, 7 serviços e 14 fotos na galeria;
  - "Sobre mim" já foi personalizado pela Amanda.
- **Teste:** mesmo código da produção.
- **Árvore de trabalho:** limpa, tudo commitado em `feat/fotos-galeria-valor`.

### Pendências conhecidas (nenhuma começou)

1. **Botão "Ativar notificações" (bug).**
   - Em 23/11 a Amanda tocou várias vezes e criou 4 inscrições no mesmo segundo; hoje são 5, e ela pode receber avisos repetidos.
   - Correção proposta:
     - desativar o botão enquanto processa;
     - reaproveitar a inscrição que já existe;
     - limpar as duplicadas.
   - Arquivos: `src/lib/push.ts` e `worker/routes/settings.ts`.
2. **LGPD.**
   - Página `/privacidade` (texto white-label), com link no rodapé e no formulário.
   - Prazo de guarda dos dados de clientes inativas; precisa do acordo da Amanda.
   - Mapa carregado só ao tocar e fontes servidas pelo próprio site.
   - Fora do sistema: contrato de tratamento de dados entre NUKKI e Amanda, e revisão de um advogado.
3. **Cloudflare (painel da zona `apnails.com.br`, feito pelo Gustavo):**
   - Bot Fight Mode;
   - regras do WAF (passo a passo no README, "Ajustes no painel da Cloudflare");
   - Always Use HTTPS.
4. **Link do crédito NUKKI** no rodapé: ainda `'#'` em `src/landing/content.ts`.
5. **Juntar as branches ao `main`** (seção 5).

---

## 5. Antes de trocar de computador (no computador ANTIGO)

> ⚠️ **A branch atual, `feat/fotos-galeria-valor`, nunca foi enviada ao GitHub.** Ela tem tudo desde 16/11: galeria, revisão do painel, nova landing e domínio. Sem enviar, o computador novo não recebe esse código. A `feat/publicacao` também tem 1 commit (`d1bb039`) não enviado, que já está dentro da `feat/fotos-galeria-valor`.

```powershell
git push -u origin feat/fotos-galeria-valor
```

O que **não** vai pelo Git, de propósito:

| Item | O que fazer no computador novo |
| --- | --- |
| `.dev.vars` (chaves locais) | Criar de novo (passo 4 abaixo). Não copie as chaves de produção |
| `backups/` (dados pessoais) | Não copie. Rode `npm run db:backup` no computador novo antes de qualquer mudança. Se quiser guardar os antigos, use um pendrive ou disco **seu**, nunca nuvem pública ou e-mail |
| `.wrangler/` (banco local de testes) | Começa vazio; os dados locais são só de teste |
| `.claude/` (memória do assistente) | Não precisa: as regras estão na seção 6 deste arquivo |

---

## 6. Regras de trabalho (obrigatórias)

1. **A Amanda usa o sistema de verdade.** Ordem de qualquer mudança: **backup → ambiente de teste → produção → conferir**. O passo a passo está em `docs/CONTINUIDADE.md`, seção 13.
2. **Produção só com OK explícito do Gustavo, a cada vez.** Um OK anterior não vale para a próxima publicação. Sem OK, tudo fica **só no ambiente de teste**.
3. Na produção, a ordem é `npm run db:migrate:remote` e **depois** `npm run deploy`. Os dois fazem backup sozinhos antes.
4. **Migrações só acrescentam** (tabela nova, coluna com `DEFAULT`). Nunca apagar ou renomear coluna em uso; nunca editar migração já aplicada.
5. **Commit e push só quando o Gustavo pedir.** Mensagens em português, no formato `tipo(escopo): descrição`.
6. **Nunca** versionar `.dev.vars`, `.claude/` ou `backups/`. **Nunca** colar senha, Secret Key ou chave privada em conversa ou arquivo.
7. **A NUKKI não conhece a senha da Amanda.** Se ela perder a senha **e** o código de recuperação:
   - gerar um link de primeiro acesso com `npm run setup-link -- --remote https://apnails.com.br`;
   - entregar o link só a ela, por canal privado;
   - quem gerou o link nunca o abre.
8. O link de acesso do **teste** (`npm run setup-link -- --staging https://ap-nails-staging.nukkitech.workers.dev`) é entregue só ao Gustavo. Depois de um `staging:refresh` o teste fica sem senha.
9. Depois de qualquer mudança, `npx tsc -b` e `npm run build` precisam passar. Telas pensadas primeiro para o celular; textos simples, em português.

---

## 7. Montar o computador novo

Pré-requisitos: **Node 20+**, **Git**, acesso ao GitHub e à conta Cloudflare da NUKKI.

```powershell
git clone https://github.com/moreiragusta/ap_nails.git
```

```powershell
cd ap_nails
```

```powershell
git checkout feat/fotos-galeria-valor
```

```powershell
npm install
```

Chaves locais (servem só para o computador, nunca as de produção):

```powershell
Copy-Item .dev.vars.example .dev.vars
```

```powershell
npm run vapid
```

Cole as duas chaves geradas no `.dev.vars`. Depois crie o banco local e suba o site:

```powershell
npm run db:migrate:local
```

```powershell
npm run dev
```

- Site: http://localhost:5173. Painel: http://localhost:5173/admin.
- Para criar a senha local:

```powershell
npm run setup-link -- --local http://localhost:5173
```

Para publicar ou fazer backup, entre uma vez na conta da NUKKI (abre o navegador):

```powershell
npx wrangler login
```

E faça um backup novo da produção (só lê, não altera nada):

```powershell
npm run db:backup
```

---

## 8. Próximo passo: o mostruário (demonstração para vender)

### Objetivo

Um endereço público para mostrar a interessadas como o sistema funciona, **sem risco nenhum** para a Amanda nem para a NUKKI:
- a pessoa navega pelo site **e** pelo painel completo;
- pode mexer em tudo: criar agendamento, concluir, lançar despesa, trocar foto, mudar cores;
- **nada é guardado**: ao recarregar a página, tudo volta ao começo.

### Decisões já tomadas

- **Um terceiro Worker, separado**, não o ambiente de teste. O teste continua sendo cópia da produção para testar mudanças.
- **Sem banco, sem fotos no R2, sem senha, sem segredos, sem push e sem cron.** Os dados são fictícios e vivem só na memória do navegador.
- **Nenhuma menção** a AP Nails, Amanda, endereço ou fotos reais.
- O código da demonstração **não entra no build da produção**.

### Como fazer (plano técnico)

1. **Camada de dados falsa.**
   - Toda chamada ao servidor passa por `src/lib/api.ts`. No modo demo, `api()` chama um simulador (ex.: `src/demo/mockApi.ts`), que responde às mesmas rotas (`/api/public/*`, `/api/admin/*`) a partir de dados em memória.
   - Usar `import.meta.env.VITE_DEMO` com `import()` dinâmico, para o Vite remover o simulador do build normal.
   - As regras de horário de `shared/schedule.ts` podem ser reaproveitadas, assim os horários livres saem reais.
2. **Dados fictícios gerados a partir do dia de hoje**, para a agenda sempre parecer viva:
   - cerca de 20 clientes;
   - atendimentos na semana e no mês, com confirmados, aguardando e concluídos;
   - recebimentos por forma de pagamento e algumas despesas.
3. **Fotos.**
   - Imagens próprias ou livres de direitos em `public/demo/`.
   - Foto enviada pelo visitante vira um endereço temporário do próprio navegador (`URL.createObjectURL`): nada é enviado.
4. **Entrada direta no painel**, sem tela de senha.
   - Turnstile e push desligados no modo demo.
   - O WhatsApp de confirmação abre normalmente (`wa.me`) para mostrar a ideia.
5. **Recursos de venda:**
   - faixa fixa "Demonstração: nada aqui é salvo";
   - botão **"Quero esse sistema"** para o WhatsApp da NUKKI;
   - **troca de cores ao vivo**, para mostrar que vira a marca de cada cliente;
   - **tour guiado** curto pelas telas principais.
6. **Publicação:**
   - Worker próprio, só com os arquivos do site, sem bindings;
   - `noindex`, para não aparecer no Google;
   - as rotas `/api/*` do Worker respondem 404;
   - um `env.demo` no `wrangler.jsonc` (com `routes: []` e sem crons) ou configuração separada, e um script `npm run deploy:demo`.
   - Publicar a demonstração **não** é publicar a produção, mas confirmar com o Gustavo antes do primeiro envio.

### Falta o Gustavo definir

1. **Nome da marca fictícia** (ex.: "Studio Exemplo").
2. **Endereço:** `algo.nukkitech.workers.dev` ou `demo.nukkitech.com.br` (o segundo exige o domínio `nukkitech.com.br` na conta Cloudflare).
3. **WhatsApp da NUKKI** para o botão "Quero esse sistema".

---

## 9. Histórico resumido (commits principais)

| Commit | O que entrou |
| --- | --- |
| `e9374c9` → `77daf61` | MVP, redesign do painel, segurança, logo, auditoria (já no `main`, PRs #1–#3) |
| `d0dc49a`, `d1bb039` | Configuração de produção, backup e ambiente de teste |
| `a9d6ce0` | Recorte de fotos, galeria editável, valor final do atendimento (migração 0004) |
| `949eb1e` → `dcd8491` | Revisão do painel: agenda mensal, financeiro novo, ficha da cliente, exclusão LGPD (0005), arrastar para organizar, gráfico por forma de pagamento, pílulas na agenda |
| `a6dc8cb` → `3746876` | Nova landing: Individuais / Combos, agendamento pela escolha do serviço, visual refinado, "Sobre mim" editável |
| `00312df` | Domínio `apnails.com.br`, redirecionamentos e recarga automática depois de uma publicação |
