# AMBLA — Auditoria de implementação e guia de finalização

Data da auditoria: 2026-08-21  
Branch auditada: `feat/mvp-one-shot`  
Baseline canônico: `2af4dee`  
Implementação auditada: `70fe17a`  
Modo da auditoria: somente leitura da aplicação; nenhum código foi alterado.

## 1. Veredito executivo

Os 35 tickets possuem implementação substancial e todos estão marcados como `done`, mas o produto
**não está integralmente implementado conforme a especificação** e **não está pronto para Closed
Alpha**.

O estado correto é:

| Pergunta | Resposta |
|---|---|
| O core pode ser testado localmente? | **Sim, com ressalvas.** Web, API, worker, PostgreSQL 18, Magic Link de desenvolvimento e persistência real foram exercitados. |
| O caminho local documentado funciona? | **Não.** O volume do PostgreSQL 18 em `compose.yaml` usa o mount antigo e o container encerra na inicialização. |
| Há ambiente remoto disponível? | **Não evidenciado.** A branch está apenas local, não há execução de GitHub Actions e não existe vínculo/configuração Railway no checkout. |
| Os 35 tickets estão realmente Done? | **Não.** Existem fluxos ausentes, critérios desmarcados e gates que validam presença de arquivos em vez do comportamento real. |
| Basta criar contas externas? | **Não.** Email transacional, Maps, Smart Stops, purge LGPD, concorrência e outros itens exigem código antes do provisionamento. |
| Pode liberar Closed Alpha agora? | **Não.** Existem bloqueadores de segurança, privacidade, integridade e jornadas críticas. |

Não foi encontrado um P0 que exija descartar a arquitetura. A base é aproveitável; a finalização deve
ser feita blockers-first e com E2E full-stack real.

## 2. Escopo e fontes auditadas

A implementação foi comparada com:

- `CONTEXT.md`, `PRODUCT.md`, `DOMAIN.md`, `ARCHITECTURE.md`, `DESIGN.md`, `INTEGRATIONS.md`,
  `NFR.md` e `IMPLEMENTATION.md`;
- os documentos canônicos detalhados em `docs/product`, `docs/domain`, `docs/architecture`,
  `docs/design`, `docs/integrations`, `docs/nfr` e `docs/implementation`;
- `.scratch/ambla-v1-mvp/spec.md`;
- os 35 tickets em `.scratch/ambla-v1-mvp/issues`;
- o diff completo `2af4dee...70fe17a` — 362 arquivos e aproximadamente 51,5 mil linhas
  adicionadas;
- código, migrations, testes, CI, Docker/Railway, observabilidade, backup e runbooks;
- execução local real com PostgreSQL 18 e inspeção do app no navegador.

## 3. O que foi comprovado

### 3.1 Engenharia e arquitetura

- Monorepo pnpm/Turbo com `apps/web`, `apps/api`, `apps/worker` e oito packages.
- Boundary do Domain independente de Next, Fastify, Prisma e providers.
- Fastify, Prisma/PostgreSQL 18, pg-boss, Better Auth, contratos Zod e design foundations existem.
- Migrations reconstruíram banco vazio em PostgreSQL 18 real.
- API e banco possuem integração real; os testes de API não são apenas unitários.
- Build dos 11 workspaces, lint, typecheck, architecture check, bundle budget, secret scan e
  dependency scan passaram.
- No audit de dependências não foram encontradas vulnerabilidades conhecidas.

### 3.2 Produto e domínio já cobertos de forma relevante

- Distinções canônicas como Booking ≠ TripItem, GuestIdentity ≠ User, Proposal ≠ Trip e RoutePlan
  versionado estão modeladas.
- Core de Trip privado, dias, Timeline, Bookings, participantes, prioridades, propostas Ambla,
  Apply/Undo, Today e estruturas de Journey existem.
- Password auth permanece desabilitado.
- CORS explícito, headers, redaction, autorização por Trip, tokens hashed e degradação de providers
  possuem cobertura relevante.
- A UI é mobile-first, mantém Ambla fora da navegação primária, possui foundations reutilizáveis e
  respeita o orçamento inicial de JavaScript medido durante a implementação.

### 3.3 Smoke full-stack executado nesta auditoria

Com um PostgreSQL 18 descartável, migrations reais e os três runtimes locais:

1. `GET /health/live` da API retornou 200.
2. `GET /health/ready` da API retornou 200 com banco disponível.
3. Liveness e readiness do worker retornaram 200.
4. A Web retornou 200 e renderizou `/` e `/trips/new` sem erro de console em sessão limpa.
5. Um Magic Link de desenvolvimento foi solicitado e consumido.
6. A sessão autenticada retornou `/v1/me` 200.
7. Uma Trip foi criada com 201, persistida e reaberta com 200.

Conclusão: existe um **core local testável**. Isso não comprova as oito jornadas do Closed Alpha e
não representa uma implantação de staging.

## 4. Resultado dos gates

| Gate | Resultado da auditoria | Observação |
|---|---|---|
| lint | verde | 11 tarefas |
| typecheck | verde | 18 tarefas |
| unit/tooling | verde | Domain 77, Application 41, Integrations 19, UI 13, Web 21 e demais suites verdes |
| API integration | verde | 33 testes com PostgreSQL real |
| DB integration | verde | 3 testes, migrations PostgreSQL 18 e restore em sibling |
| build | verde | 11/11 |
| architecture | verde | 3/3 |
| bundle budgets | verde | dentro dos limites |
| deploy/backup/closed-alpha static checks | verde | porém estes checks têm falsos positivos descritos abaixo |
| secret scan | verde | nenhum segredo detectado |
| dependency audit | verde | nenhuma vulnerabilidade conhecida |
| Playwright local | **parcial** | 23/26; Firefox não iniciou porque o binário local não estava instalado |
| `pnpm verify` agregado | **vermelho** | interrompeu no Playwright/Firefox |
| `docker compose up -d postgres` | **vermelho** | mount incompatível com a imagem PostgreSQL 18 |

Os testes Chromium/WebKit que passaram não constituem E2E full-stack: as suites interceptam a API
da própria AMBLA com `page.route`.

## 5. Disponibilidade para teste

### 5.1 Local

Disponível apenas com correção temporária do banco. O comando documentado no README falha porque
[`compose.yaml`](../../compose.yaml#L15) monta `/var/lib/postgresql/data`. A imagem oficial 18 exige
o mount em `/var/lib/postgresql`, que então contém diretórios versionados.

Até o compose ser corrigido, um agente pode testar com um PostgreSQL 18 descartável em outra porta,
aplicar `pnpm db:migrate:deploy` e iniciar Web/API/worker. Não usar esse workaround como evidência de
que o onboarding documentado funciona.

### 5.2 Remoto

Não há URL de staging/produção auditável:

- `feat/mvp-one-shot` não possui upstream remoto;
- `origin/main` permanece no baseline documental `2af4dee`;
- `gh run list` não retornou execuções;
- não há Railway CLI/link, project ID ou domain configurado no checkout.

Logo, o app **não está disponível para terceiros testarem por URL**.

## 6. Review — Standards

Esta coluna verifica aderência às regras canônicas do repositório e de engenharia.

### P1

1. **Concorrência pode sobrescrever estado.**
   [`trip-workspace.ts`](../../packages/database/src/trip-workspace.ts#L358) aceita a revisão atual
   igual à revisão de saída ou à anterior. Duas escritas derivadas de N podem gravar N+1 sem que a
   segunda receba 409. Implementar CAS estrito com base revision obrigatória.

2. **Magic Link de produção não envia email.**
   [`auth.ts`](../../apps/api/src/auth.ts#L109) entrega apenas a `mailbox?.deliver`, enquanto
   [`config`](../../packages/config/src/index.ts#L388) desliga o mailbox em produção. É necessário
   criar porta, adapter de ESP, config e teste de entrega.

3. **GuestSession nunca recebe `Secure`.**
   [`trips.ts`](../../apps/api/src/trips.ts#L647) passa `false` incondicionalmente ao serializer do
   cookie. Derivar o atributo do ambiente/proxy HTTPS e testar produção.

4. **Exclusão LGPD não é operacional.**
   [`completeDuePurges`](../../packages/application/src/privacy.ts#L128) não é chamado pelo worker e
   a anonimização atual cobre User, não todo o inventário primário. Criar job agendado, purge
   transacional e evidência de execução.

5. **Mapa canônico ausente.**
   [`map-pane.tsx`](../../apps/web/app/trips/[tripId]/itinerary/map-pane.tsx#L22) apenas testa a
   existência da chave e mostra texto/lista; não carrega Maps JS, pins, rota ou sincronização.

6. **Evidência de release não testa o produto real.**
   Playwright inicia somente Next e fabrica respostas da AMBLA. Além disso,
   [`post-deploy-smoke.mjs`](../../tooling/release/post-deploy-smoke.mjs#L28) aceita 401 como sucesso
   em leitura/escrita e [`check-closed-alpha.mjs`](../../tooling/release/check-closed-alpha.mjs#L79)
   verifica arquivos e fixa `blockingP1: false`.

7. **Cache offline pode expor o usuário anterior.**
   Se `/v1/me` falha por rede, [`api.ts`](../../apps/web/lib/api.ts#L73) ainda lê snapshots usando a
   última identidade em [`offline-cache.ts`](../../apps/web/lib/offline-cache.ts#L52). Em dispositivo
   compartilhado, logout seguido de offline pode revelar uma Trip privada.

### P2

- Rate limit considera qualquer Cookie como autenticado e usa o conteúdo rotacionável como chave
  ([`app.ts`](../../apps/api/src/app.ts#L123)).
- CSRF permite comando cookie-auth quando Origin/Referer estão ausentes
  ([`security.ts`](../../apps/api/src/security.ts#L39)).
- Web Vitals/tracing/alertas são principalmente declarativos, sem backend/exporter operacional.
- SmartStop vindo do cliente pode ser oficializado sem revalidação server-side e vínculo opaco com
  rota/revisão.

### P3

- Application, API, contracts e workspace concentram capacidades demais em arquivos gigantes,
  aumentando divergent change e risco de regressão.

Contagem independente da revisão Standards: **P0 0 · P1 7 · P2 4 · P3 1**.

## 7. Review — Spec

Esta coluna verifica se o comportamento entregue corresponde à spec e aos tickets.

### P1

1. E2E das oito jornadas usa mock da API interna; deve usar Web + API + PostgreSQL reais e mockar
   somente Google, OpenRouter, email, geolocation, relógio e Sentry.
2. Ticket 15 não possui Google Maps nem seleção bidirecional Timeline ↔ marker.
3. A UI de Road Journey só faz GET de uma Journey preexistente; não há fluxo alcançável para criar a
   Journey/TravelLeg (`journey/page.tsx`).
4. O adapter Google Places não implementa `searchAlongRoute`; Smart Stops reais existem apenas em
   fixtures.
5. A UI de guest join promete claim futuro, mas nenhum frontend chama `POST /claim`.
6. O editor manual não oferece todas as mutações prometidas: data, início/fim, duração e movimento
   para um dia arbitrário.
7. `If-Match` é opcional e várias páginas não o enviam; stale writes não estão bloqueadas.
8. Purge LGPD não é executado e não abrange Trips, Bookings e conteúdo pessoal inventariado.
9. Magic Link não entrega email fora do mailbox de desenvolvimento.
10. Jobs complexos são enfileirados sem UX de conclusão; o processamento atual não demonstra o
    resultado real do provider Ambla.
11. Realtime não possui reconnect, retry nem polling de fallback após `close`.
12. Inbox URL resolve DNS na validação e novamente no `fetch`, permanecendo exposto a DNS rebinding.

### P2/P3

- OpenAPI 3.1 exigido pela arquitetura/spec não foi produzido.
- O gate Closed Alpha mede presença/texto, não sucesso das jornadas.
- Tickets 01 e 08–16 somam **39 acceptance criteria ainda desmarcados**, apesar de `Status: done`.
- TanStack Query previsto na stack não foi adotado.

Contagem independente da revisão Spec: **P0 0 · P1 12 · P2 3 · P3 1**.

## 8. Lacunas adicionais encontradas em runtime/deploy

1. **Compose PostgreSQL 18 quebrado.** Corrigir o mount e adicionar um teste de onboarding limpo.
2. **Hydration mismatch em `/trips/new`.** O estado inicial lê `sessionStorage` apenas no cliente
   ([`page.tsx`](../../apps/web/app/trips/new/page.tsx#L27)); com draft existente, server e client
   renderizam árvores diferentes e React regenera a página.
3. **Variáveis públicas não entram na imagem Web.**
   [`Dockerfile.web`](../../deploy/Dockerfile.web#L22) declara somente `NEXT_PUBLIC_API_URL` como
   `ARG`. Maps e Sentry são valores build-time em Next e não serão embutidos pela Railway sem
   `ARG/ENV` correspondentes.
4. **Google provider incompleto.** Places Text/Details, Routes e Weather existem, mas Maps JS e
   Places Along Route não.
5. **Fuel e FX não são providers vivos.** Fuel sempre lança indisponibilidade; ECB só retorna taxa
   1 quando as moedas são iguais. A conta/provider ainda precisa ser decidida e implementada.
6. **Google auth atribui provider incorreto.** Os hooks/current user persistem `provider:
   "magic-link"` mesmo para sessão criada por Google.
7. **OpenRouter precisa de validação real de policy/endpoint.** O código fixa modelos DeepSeek,
   allowlist `DeepSeek`, `zdr: true` e `allow_fallbacks: false`. Confirmar slug exato e existência de
   endpoint simultaneamente ZDR antes de habilitar a feature.
8. **Railway exige configuração manual adicional.** Os TOMLs estão em `deploy/railway`, fora do
   nome/local default; cada serviço precisa apontar explicitamente para seu config path. O catálogo
   usa `us-east4`, enquanto a documentação Railway atual identifica Virginia como
   `us-east4-eqdc4a`; validar antes de criar ambientes.
9. **Backup externo não está automatizado.** `backup.mjs` grava em `AMBLA_BACKUP_DIR`, mas não faz
   upload, validação ou rotação em storage remoto.

## 9. Matriz de milestones

| Milestone / tickets | Estado auditado | Falta principal |
|---|---|---|
| M0 — 01–03 | substancial | compose limpo; CI remoto; critérios do ticket 01 |
| M1 — 04–07 | parcial | email prod; editor manual completo; hydration |
| M2 — 08–13 | parcial | guest claim UI; CAS/If-Match; reconnect; cookie Secure |
| M3 — 14–16 | incompleto | Maps real, sync, Along Route; critérios 14–16 |
| M4 — 17–21 | parcial | provider/policy real; conclusão de jobs; E2E full-stack |
| M5 — 22–23 | substancial | SSRF DNS pinning e journey real de Inbox |
| M6 — 24–26 | parcial | isolamento offline pós-logout e evidência full-stack |
| M7 — 27–29 | incompleto | criação de Journey, Smart Stops reais, validação server-side |
| M8 — 30–35 | incompleto | purge, security hardening, telemetry, staging, restore drill, dogfood |

## 10. Contas e plataformas — o que exige código antes

Não criar contas esperando que estes itens passem a funcionar automaticamente:

| Capacidade | Situação | Ação anterior ao provisionamento |
|---|---|---|
| Email Magic Link | sem adapter/config de produção | escolher ESP; criar port/adapter; vars; teste de entrega/bounce |
| Google Maps Web | UI é placeholder | implementar loader/canvas/markers/sync e Docker build args |
| Smart Stops | Along Route só em fixtures | implementar busca Google/Routes compatível e ranking com dados reais |
| Fuel | adapter sempre indisponível | decidir se continua degradado no V1 ou escolher provider e implementar |
| FX ECB | sem consulta cross-currency | implementar feed oficial ECB ou declarar explicitamente degradado |
| Purge LGPD | função órfã | job agendado + purge completo + auditoria |
| SLO/alerts | sem exporter/destino | implementar envio de métricas/alertas e definir owner |
| Backup externo | destino não escolhido | escolher storage fora do Railway e automatizar upload/rotação |

## 11. Provisionamento externo — passo a passo

Executar apenas depois dos P1 de segurança/integridade e do E2E full-stack.

### 11.1 GitHub e CI

1. Publicar `feat/mvp-one-shot` no repositório remoto.
2. Abrir PR contra `main`; não fazer deploy direto desta branch sem review.
3. Executar GitHub Actions com Chromium, Firefox e WebKit instalados.
4. Exigir no branch protection: lint, typecheck, unit, integration, full-stack E2E, build,
   architecture, bundles, deploy, backup, secret e dependency scans.
5. Remover o falso positivo de `check:closed-alpha` antes de torná-lo required.
6. Somente mergear quando os P1 e achados de review estiverem resolvidos.

Referência: [GitHub Actions](https://docs.github.com/actions).

### 11.2 Domínio e DNS

1. Definir o domínio canônico e o responsável pelo registrador/DNS.
2. Reservar, no mínimo, `app.<domínio>` e `api.<domínio>`.
3. Criar os domains na Railway depois que Web/API estiverem saudáveis.
4. Adicionar CNAME/ALIAS/ANAME e o TXT de verificação retornado pela Railway.
5. Esperar certificado TLS emitido e testar HSTS, cookies Secure e CORS.
6. Usar esses domínios em OAuth, Maps referrers, email e Sentry.

Referência: [Railway — domains e DNS](https://docs.railway.com/guides/manage-domains).

### 11.3 Railway + PostgreSQL 18

1. Criar conta/organização Railway e vinculá-la ao GitHub.
2. Criar projeto `ambla-staging` em Virginia/US East conforme o runbook.
3. Adicionar PostgreSQL 18.
4. Criar serviços `web`, `api` e `worker` a partir do mesmo monorepo.
5. Apontar configs para `/deploy/railway/web.toml`, `/deploy/railway/api.toml` e
   `/deploy/railway/worker.toml`; confirmar os Dockerfiles correspondentes.
6. Compartilhar `DATABASE_URL` com API/worker; a API permanece o único migration owner.
7. Definir secrets/vars por serviço a partir de `.env.example`, sem copiar valores reais ao git.
8. Na API: `NODE_ENV=production`, `AUTH_SECRET`, `DATABASE_URL`, `CORS_ORIGINS`,
   `API_PUBLIC_URL`, `WEB_APP_URL`, provider keys, budgets e `SENTRY_DSN`.
9. Na Web: os `NEXT_PUBLIC_*` necessários em build time; corrigir antes os `ARG` ausentes.
10. No worker: `DATABASE_URL`, flags, concorrência e `SENTRY_DSN`.
11. Gerar domain apenas para Web/API; validar health e readiness de API/worker.
12. Configurar spend limits e alertas de custo.
13. Rodar o smoke pós-deploy com sessão real; 401 não deve contar como sucesso de Trip.
14. Confirmar o identificador regional atual da Railway; não copiar `us-east4` sem validação.

Referências: [serviços/monorepo](https://docs.railway.com/guides/deploying-a-monorepo),
[variables](https://docs.railway.com/variables) e
[Dockerfile build args](https://docs.railway.com/builds/dockerfiles).

### 11.4 Google Cloud — Maps, Places, Routes e Weather

1. Criar uma organização/projeto Cloud separado para staging e outro para produção, se a operação
   permitir.
2. Vincular billing e criar budgets/alerts.
3. Habilitar Maps JavaScript API, Places API (New), Routes API e Weather API.
4. Criar uma **browser key** separada; restringir por HTTP referrer aos domains Web e por API apenas
   ao Maps JS/serviços client-side usados.
5. Criar uma **server key** separada; restringir por APIs Places/Routes/Weather e, quando viável,
   por origem/IP da infraestrutura. Nunca expor essa key ao browser.
6. Configurar quotas por API e alertas de consumo.
7. Guardar a server key apenas no secret store; a browser key entra como build arg público.
8. Executar testes reais de Text Search, Place Details, Routes, Weather e Along Route.
9. Confirmar fallback: Timeline/core continuam funcionais sem chave ou quando a quota falha.

Se a restrição da server key depender de IP, a Railway documenta static outbound IP como recurso do
plano Pro: [Static Outbound IPs](https://docs.railway.com/networking/static-outbound-ips).

Referência: [Google Maps Platform — segurança de API keys](https://developers.google.com/maps/api-security-best-practices).

### 11.5 Google OAuth

1. No Google Auth Platform, configurar Branding, audiência e Data Access.
2. Publicar homepage, privacy policy e termos no domínio autorizado.
3. Criar OAuth Client do tipo Web Application.
4. Adicionar origins de staging/produção e o callback exato
   `https://api.<domínio>/v1/auth/callback/google`.
5. Guardar `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no serviço API.
6. Corrigir antes a atribuição de provider no User.
7. Testar novo usuário, usuário existente, logout, revogação e claim de GuestIdentity.
8. Concluir verificação/produção do consent screen quando aplicável.

Referência: [Google Identity — obter client ID](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid).

### 11.6 Email transacional para Magic Link

O fornecedor não foi escolhido pelos documentos/código. Este item é primeiro uma decisão técnica e
operacional.

Se não houver preferência institucional, Resend é um caminho simples para staging por API HTTPS;
isso é uma recomendação operacional, não uma decisão canônica já aprovada. SMTP de saída possui
restrições por plano na Railway, portanto confirme o plano antes de escolher um ESP baseado somente
em SMTP.

1. Escolher ESP com API, região/política aceitável, logs sem token permanente, domínio verificado,
   suppression/bounce e limites adequados.
2. Criar conta/organização e separar staging/produção.
3. Verificar domínio de envio com SPF e DKIM; configurar DMARC.
4. Criar API key restrita ao envio e armazenar no secret store.
5. Implementar o adapter chamado por `sendMagicLink`; nunca logar a URL/token.
6. Adicionar config tipada e fail-fast em produção.
7. Criar template transacional com expiração e aviso de uso único.
8. Testar entrega real, token único, expiração, rate limit, bounce e generic response.
9. Monitorar taxa de entrega sem persistir Magic Link bruto.

Referências: [Better Auth — Magic Link e `sendMagicLink`](https://better-auth.com/docs/plugins/magic-link),
[Resend — domains](https://resend.com/docs/dashboard/domains/introduction) e
[Railway — outbound networking](https://docs.railway.com/networking/outbound-networking).

### 11.7 OpenRouter

1. Criar workspace/conta e adicionar billing controlado.
2. Confirmar nos endpoints atuais quais combinações modelo/provider suportam ZDR.
3. Validar os slugs usados em `provider.order`; não assumir que o nome visual é o slug.
4. Ativar ZDR para o grupo aplicável e manter prompt logging/data collection desabilitados.
5. Criar guardrail com provider/model allowlist e teto mensal.
6. Criar API key própria para staging com limite baixo; depois uma de produção.
7. Definir `OPENROUTER_API_KEY`, allowlist aprovada, budget e gates inicialmente `false`.
8. Rodar evals e um canary real; confirmar falha fechada se nenhum endpoint satisfaz a policy.
9. Habilitar primeiro Answer/Insight; só então jobs complexos após UX de conclusão.

Referências: [ZDR](https://openrouter.ai/docs/guides/features/zdr),
[provider routing](https://openrouter.ai/docs/guides/routing/provider-selection) e
[API keys](https://openrouter.ai/docs/api/api-reference/api-keys/create-keys). Verificar também os
[endpoints atuais do modelo DeepSeek V4 Pro](https://openrouter.ai/deepseek/deepseek-v4-pro), pois
policy é propriedade do endpoint/provider, não apenas do nome do modelo.

### 11.8 Sentry e observabilidade

1. Criar organização Sentry e três projetos: `ambla-web`, `ambla-api`, `ambla-worker`.
2. Obter DSNs separados; Web usa DSN público build-time e API/worker usam secret/runtime vars.
3. Corrigir o Docker build arg do Web antes do deploy.
4. Configurar ambientes `staging` e `production`, releases e source maps sem expor auth token no
   runtime.
5. Verificar redaction com evento sintético e confirmar ausência de tokens, booking codes,
   coordenadas e prompts.
6. Criar alertas para core 5xx, auth failure e worker failures; apontar para um owner real.
7. Implementar exporter/ingestão para Web Vitals e SLOs; o código atual em memória não basta.
8. Definir retenção de 30 dias quando suportado pelo plano/processo.

Referências: [Sentry Next.js](https://docs.sentry.io/platforms/javascript/guides/nextjs/) e
[Sentry Node](https://docs.sentry.io/platforms/javascript/guides/node/).

### 11.9 Backup, PITR e destino externo

1. Habilitar scheduled volume backups no PostgreSQL Railway.
2. Habilitar PITR e aguardar o primeiro base backup.
3. Escolher storage externo ao projeto Railway (S3-compatible ou equivalente) e um secret manager.
4. Gerar chave AES-256, armazená-la fora do repo e limitar acesso do operador/job.
5. Implementar um cron/job que envie os artefatos criados por `backup.mjs` ao storage externo e
   valide o objeto após upload.
6. Agendar dump diário e rotação 14 dias/8 semanas/6 meses.
7. Criar sibling recovery DB e executar restore completo.
8. Validar tabelas, autenticação, Trip/revision, jobs e uma jornada real.
9. Medir RPO/RTO, registrar evidência e agendar drill trimestral.
10. Criar alerta de falha de backup/restore.

Referência: [Railway — backup, PITR e restore](https://docs.railway.com/guides/postgres-backups-restores).

### 11.10 Dogfood e operação humana

1. Criar contas descartáveis de owner, participante e guest.
2. Executar as oito jornadas sem mock em staging.
3. Testar Safari iPhone, Safari iPad, Chrome Android e VoiceOver + Safari.
4. Testar logout/offline em dispositivo compartilhado especificamente para impedir vazamento.
5. Testar provider outage, quota, localização negada, stale write e reconnect.
6. Registrar data, operador, SHA e resultado em `docs/qa/Dogfood.md`.
7. Definir owner e canal de alerta; Closed Alpha não exige 24/7, mas P1 precisa de destinatário.
8. Só então reexecutar a release audit com gates que derivem de resultados reais.

## 12. Ordem recomendada para delegação

1. Corrigir segurança/integridade: CAS, offline identity, Guest cookie, CSRF/rate limit e SSRF.
2. Tornar auth/privacidade operacionais: email prod, guest claim e purge LGPD.
3. Completar jornadas: editor, Map, Journey creation, Along Route e jobs/realtime.
4. Construir E2E full-stack e substituir os falsos gates de release.
5. Corrigir compose, Web build args e OpenAPI.
6. Publicar branch/PR e obter CI remoto verde.
7. Provisionar domínio, Railway/PostgreSQL e staging.
8. Provisionar Google, OAuth, email, OpenRouter e Sentry.
9. Configurar backups externos, PITR, alerts e restore drill.
10. Executar device dogfood e reavaliar Closed Alpha.

## 13. Definition of Done para a próxima auditoria

- Nenhum P1 deste documento permanece aberto.
- Cada ticket possui acceptance criteria marcados com evidência, não apenas `Status: done`.
- `pnpm verify` e CI remoto passam integralmente.
- O onboarding limpo `docker compose up`, migrate e dev funciona.
- Oito jornadas passam Web → API → PostgreSQL reais; somente providers externos são mockados.
- Maps e Journey são alcançáveis e funcionam com provider real, mantendo fallback textual.
- Email chega a uma caixa real e o Magic Link é único/expira.
- Stale write gera um sucesso e um 409, sem overwrite.
- Logout/offline não revela snapshots do usuário anterior.
- Purge agendado elimina/anônimiza todo o inventário previsto.
- Staging Railway possui health/readiness, domains TLS e smoke autenticado.
- Google/OpenRouter policy, quotas e budgets possuem evidência.
- Sentry/alerts recebem eventos redigidos.
- Backup externo e restore em sibling foram comprovados dentro de RPO/RTO.
- Dogfood real e acessibilidade manual foram registrados.

Somente depois desses itens o rótulo “Closed Alpha-ready” será sustentado pelas evidências.
