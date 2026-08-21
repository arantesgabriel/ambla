# AMBLA V1 MVP — Guia de handoff da missão One-Shot

**Snapshot:** 2026-08-21  
**Repositório:** `/Users/aidcrusadergabrielarantes/Documents/Fontes/ambla`  
**Branch de trabalho:** `feat/mvp-one-shot`  
**Objetivo:** permitir que outro agente retome a implementação completa M0–M8 sem repetir trabalho, perder decisões ou declarar entregas prematuramente.

Este arquivo é um guia operacional de retomada. Ele não substitui os documentos canônicos. Em caso de divergência, siga a precedência definida em `AGENTS.md` e `CONTEXT.md`.

## Resumo executivo

A missão One-Shot foi preparada, especificada e decomposta em 35 tickets. M0–M8 estão implementados no branch `feat/mvp-one-shot`.

Estado real:

- Tickets 01–35 estão `done`. M0–M8 estão fechados no repositório.
- A implementação local/CI está completa. Provisionamento externo (Railway, DNS, chaves live, drill de restore, dogfood em dispositivo) permanece checkpoint humano. O produto **não** está production ready.
- M1 está no commit `cc1893d`. M2 está no commit `a954f2e`. M3 está no commit `f63d1fd`. M4 está no commit `d1a34f6`. M5 está no commit `e57c117`. M6 está no commit `05fcd67`. M7 está no commit `5ad1bbb`.
- Ideas são TripItems `IDEA` sem day. InboxEntry vira candidato revisável; accept cria item/booking; dismiss preserva a origem. SSRF falha fechado.
- Overview é projeção. Free Time não gera aviso de incompletude. Os cinco destinos principais têm função real.
- Today é projeção Now/Next/Important Change/Rest of Day. Offline read é cache por usuário, sem fila de mutação. CurrentPositionContext é efêmero.
- Road Journey faz parte da Trip: TravelLeg ≠ RoutePlan, versões append-only, anchors protegidos, SmartStopCandidate ≠ RouteStop.
- CSRF, headers, rate limits configuráveis e direitos LGPD (acesso/correção/exportação/exclusão com purge em 30 dias) estão operacionais.
- Spend mensal de providers é atribuído por ambiente (70/85/95/100). Kill switches e falhas de adapter preservam o Trip manual, Timeline e colaboração. Sem créditos de IA visíveis.
- Backup/restore: dump criptografado portátil, restore em sibling, retenção 14/8/6, drill humano pendente (`docs/ops/Backup_Restore.md`).
- Auditoria Closed Alpha: oito seams E2E, evals, índice de evidência **not production ready** (`docs/ops/Closed_Alpha_Evidence.md`).

## Estado Git e checkpoints

Antes da criação deste guia, o worktree estava limpo em `58f0dbb`. M0 review findings fecharam em `fb56879`. M1 fechou em `cc1893d`. M2 fechou em `a954f2e`. M3 fechou em `f63d1fd`. M4 fechou em `d1a34f6`. M5 fechou em `e57c117`. M6 fechou em `05fcd67`. M7 fecha neste commit.

Commits relevantes, em ordem:

```text
2af4dee docs: add canonical AMBLA V1 documentation and agent guidance
d98f429 chore: configure one-shot MVP implementation
32f9a9c chore: bootstrap AMBLA monorepo
06523d8 fix: harden bootstrap quality gates
5d40471 chore: complete ticket 01
93abfbd feat: establish typed PostgreSQL platform
9e89581 feat: add accessible AMBLA UI foundations
58f0dbb fix: harden M0 runtime boundaries
f1bef93 docs: add one-shot implementation handoff
fb56879 fix: close M0 review findings
cc1893d feat: add magic-link auth, private trips, and itinerary timeline workspace
a954f2e feat: add guest collaboration, bookings, revision history, and realtime invalidation
```

O branch ainda é local. Não há push ou PR registrado. A autenticação do GitHub CLI estava inválida; por isso o tracker oficial desta missão é Markdown local. M7 fecha no commit `5ad1bbb`. M8 tickets 30 e 31 estão em `8619461` e `69b9f9a`. Ticket 32 está neste worktree, ainda sem commit.

## Artefatos de planejamento já produzidos

- Especificação consolidada: `.scratch/ambla-v1-mvp/spec.md`
- 35 tickets: `.scratch/ambla-v1-mvp/issues/01-*.md` até `35-*.md`
- Grafo de dependências: `.scratch/ambla-v1-mvp/dependency-graph.md`
- Convenção do tracker: `docs/agents/issue-tracker.md`
- Convenção de domínio: `docs/agents/domain.md`
- Contrato persistente dos agentes: `AGENTS.md`

O grafo foi validado como acíclico. A ready frontier de implementação está vazia; restam checkpoints humanos.

## Workflow e skills já configurados

O setup `setup-matt-pocock-skills` foi executado uma vez neste repositório. As skills foram instaladas no ambiente local e utilizadas na seguinte cadeia:

```text
setup-matt-pocock-skills
→ to-spec
→ to-tickets
→ implement
→ tdd
→ code-review
```

Para o frontend, a skill `impeccable` também foi usada. O contexto de produto dela foi lido antes do ticket 03.

Não execute novamente o setup sem uma razão concreta. Ao retomar um ticket, leia integralmente a skill aplicável e siga o fluxo do `AGENTS.md`.

## Leitura canônica já realizada

Os documentos detalhados de Produto/UX, Domain/Architecture e Design/Integrations/NFR/Implementation foram lidos integralmente durante a especificação. A leitura total distribuída ultrapassou 21 mil linhas.

Essa leitura não dispensa o próximo agente de reler, na ordem exigida pelo `AGENTS.md`, os documentos relevantes ao ticket que for executar.

Não foi encontrada uma contradição canônica que bloqueie a missão inteira.

### Decisões de interpretação já estabilizadas

- Quando Ambla “executa”, isso significa raciocinar e produzir resposta/insight/proposta estruturada; não significa mutar Trip truth diretamente.
- Mudanças importantes de Ambla seguem `proposal → validation → preview → traveler decision → apply → ChangeRecord/TripRevision`.
- O atraso V1 é manual/contextual e pode usar localização somente em foreground; o comportamento urbano proativo fica fora de V1.
- Weather e FX são capacidades opcionais e degradáveis; não existe fluxo meteorológico proativo obrigatório em V1.
- Contexto básico de pedágio permanece em V1 conforme a missão/especificação mais recente.
- Ambla não é uma aba de navegação primária.
- Não há background location nem persistência de `LocationHistory` em V1.
- Preserve sempre: `Booking ≠ TripItem`, `Confirmed ≠ Fixed`, `Flexible ≠ Unspecified`, `User ≠ GuestIdentity ≠ TripParticipant`, `SmartStopCandidate ≠ RouteStop`, `CurrentPositionContext ≠ LocationHistory`, `TripProposal ≠ Trip oficial` e `provider fact ≠ domain truth`.

## O que foi implementado

### Ticket 01 — Bootstrap do monorepo

Status formal: `done`.

Entregas:

- Node 24 e pnpm 11.19.0 fixados.
- Turborepo com TypeScript estrito.
- Apps: `apps/web`, `apps/api`, `apps/worker`.
- Packages: `domain`, `application`, `contracts`, `database`, `integrations`, `ui`, `config`, `test-support`.
- Next.js, Fastify e worker com entrypoints executáveis.
- ESLint, Prettier, Vitest, build e gates Turbo.
- CI com lint, typecheck, unit, integration, build, architecture, secret scan e dependency audit.
- Checker de boundary que impede frameworks/providers/infra em `packages/domain`, incluindo fixture negativo para import relativo que escapa do package.
- Typecheck estrito dos próprios testes via `tsconfig.tests.json`.
- Secret scanner determinístico baseline.
- Lockfile e install frozen/offline validados.

### Ticket 02 — Config, PostgreSQL, health e observabilidade

Status formal: `claimed`; implementação e gates verdes; reauditoria final pendente.

Entregas:

- Contratos de ambiente tipados e separados para Web, API e Worker.
- Erros de configuração seguros e acionáveis, sem expor valores.
- PostgreSQL 18 com Prisma 7 e `@prisma/adapter-pg`.
- `apps/api` como único migration owner.
- Migration inicial e reconstrução de banco vazio.
- Harness de upgrade que trata explicitamente a primeira migration sem predecessor e ativa staging/executação N−1 quando houver a segunda migration.
- `/health/live` independente de providers.
- `/health/ready` dependente somente do banco.
- Readiness bounded no HTTP e no pool PostgreSQL.
- CORS por allowlist explícita, normalizada e obrigatória em produção.
- Correlation IDs de request, operation e job.
- Pino com redaction recursiva/semântica de tokens, URLs e campos proibidos.
- Sentry API/Worker no-op-safe sem DSN, sem PII padrão e com scrub semântico.
- Spans OTel-semantic no-op-safe para request e database readiness.
- Sentry Web client/server no-op-safe, com lazy import no client para preservar budget.
- `compose.yaml`, `.env.example`, README operacional e envs de CI.
- Override temporário `deepmerge-ts@8.0.1` para remover advisory transitivo do Prisma.
- `@sentry/cli` está explicitamente com build script desabilitado em `pnpm-workspace.yaml`.
- Prisma Client gerado em postinstall; `packages/database/src/generated/` é ignorado pelo Git.

Primeiro code review do ticket 02 encontrou:

- CORS configurado mas não aplicado.
- Readiness sem timeout bounded.
- Prisma config com fallback perigoso de `DATABASE_URL`.
- Config Web definida mas não aplicada.
- Redaction Pino insuficiente para nesting/URLs.
- Scrub Sentry apenas por nome de chave.
- Ausência de seam OTel-compatible.
- Ausência de Sentry Web.
- Harness “N−1” testando somente idempotência.

Todos esses findings receberam correção TDD e gates verdes. Ainda assim, a reauditoria final Standards + Spec foi interrompida e deve ser refeita do zero.

### Ticket 03 — Design foundations e shells

Status formal: `claimed`; implementação e gates verdes; code review formal pendente.

Entregas:

- Tokens semânticos canônicos.
- Instrument Sans, fallback e tipografia.
- Motion/reduced-motion e focus ring visível.
- Primitives React Aria: Button, IconButton, Link, TextField, FormField, Dialog, Sheet, Tabs, Menu, Popover e StatusLabel.
- Primitives de layout: Container, Stack e Inline.
- GlobalShell, TripShell e FocusShell mínimos.
- Overview placeholder responsivo para demonstrar composição do shell.
- Navegação global sem Ambla como aba.
- Controles de 44px e navegação mobile de 64px.
- Nenhuma implementação prematura de Timeline, Today ou Journey.

Validação visual já executada:

- Sem overflow horizontal em 320, 360, 390, 430, 768, 1024, 1280, 1440 e 1600px.
- Keyboard smoke com target de 44px e focus ring de 2px.
- Instrument Sans confirmada.
- Navegação mobile com Home, Trips e New Trip.
- Reduced-motion coberto por testes de token/CSS.
- Bundle inicial após Sentry lazy: 232.653 bytes gzip, abaixo do limite de 250 KB.

### Tickets 08–13 — M2 colaboração segura

Status formal: `done`. Implementação commitada em `a954f2e`.

Entregas:

- Policy matrix VIEW / PARTICIPATE / EDIT + ações de owner (`manageSharing`, `manageParticipants`, `administerTrip`).
- `User ≠ GuestIdentity ≠ TripParticipant`; claim preserva o mesmo participant id.
- Share links com hash only, default PARTICIPATE, estados ACTIVE/REVOKED/EXPIRED; GuestSession hashed, finita, revogável; cookie `ambla.guest_session`.
- Join rate limit 10 / 15 min / IP; outsider e cross-Trip isolados.
- Trip vs participant profiles; hard constraints outrank preferences; desacordo de grupo visível.
- Prioridades MUST_SEE / INTERESTED / IF_TIME com projeção atribuída; Fixed/Flexible/Unspecified por dimensão.
- Bookings ≠ TripItems; Money decimal + ISO currency; mismatch Confirmed vs Flexible visível.
- `applyMutation` com `SELECT … FOR UPDATE`, TripRevision, ChangeRecord (`actor` ≠ `executionSource`), If-Match e Idempotency-Key.
- PostgreSQL `NOTIFY ambla_trip_changes` pós-commit; WebSocket `/v1/realtime` com payload só de invalidation; `ENABLE_REALTIME` e `MAX_WEBSOCKETS_PER_USER=5`.
- UI: `/join`, `/trips/[tripId]/travelers`, Bookings real, itinerary Must see / Place and date fixed, `useTripLive`.
- Migration `20260820160000_collaboration`.

## Evidência de qualidade atual

Última rodada integrada após M5 (worktree uncommitted, HEAD `d1a34f6`):

```bash
CI=true \
DATABASE_URL=postgresql://ambla:ambla@127.0.0.1:5432/ambla \
NEXT_PUBLIC_API_URL=http://localhost:3001 \
pnpm verify
```

Resultado:

- lint: 11/11 workspaces.
- strict typecheck: 18/18 tasks.
- unit/tooling smoke: 12 smoke tests; todos os packages verdes.
- config: 7/7.
- domain: 45, incluindo InboxEntry lifecycle, SSRF URL guard e Overview projection.
- application: 26, incluindo Ideas/Inbox accept idempotent e PARTICIPATE isolation.
- integrations: 11, incluindo OpenRouter fail-closed e Inbox SSRF DNS/redirect.
- database unit: 7/7.
- API unit + observability/tracing: verdes.
- API integration: 23, incluindo Ideas/Inbox accept e Overview.
- Web unit: verdes.
- Playwright Chromium: 10/10, incluindo `e2e/planning-completion.spec.ts`.
- PostgreSQL 18 real via Testcontainers: 2/2.
- build: 11/11 workspaces.
- architecture: 3/3.
- secret scan: verde.
- `pnpm format:check`: verde.
- Prisma generate: verde.

O teste PostgreSQL real exige Docker. No sandbox, o socket Docker precisou de execução escalada.

Última rodada integrada após o ticket 31 (worktree uncommitted):

- lint, typecheck, unit, API/web integration, Playwright Chromium 17/17 (inclui `e2e/degradation.spec.ts` e `e2e/privacy.spec.ts`), PostgreSQL 18 N−1, build e architecture: verdes.
- `pnpm format:check`: verde.
- `pnpm scan:secrets`: verde. O scanner ignora `.pnpm-store`; uma falha anterior veio de varrer o store pnpm, não de secret de produto.

Use `CI=true` em comandos pnpm não interativos. Sem isso, o pnpm pode abortar ao reconciliar `node_modules` por falta de TTY.

## M0 fechado

Tickets 02 e 03 estão `done`.

## M1 fechado

Tickets 04–07 estão `done`. A ready frontier apontava para o ticket 08; M2 fechou essa fronteira.

Um viajante registrado consegue:

```text
rascunho pré-auth
→ Google ou Magic Link
→ salvar Trip privado
→ Home/Trips
→ reabrir
→ editar itinerário e Free Time
→ Timeline
```

Checkpoint humano não bloqueante: credenciais de produção Google OAuth e email transacional. O mailbox de desenvolvimento cobre Magic Link. O botão Google só aparece quando ambos os secrets existem.

Residual não bloqueante:

- Firefox/WebKit e VoiceOver no ticket 32.
- Validação duplicada de `DATABASE_URL` em config/Prisma.
- Medição dedicada do budget público 180 KB gzip no ticket 32, se o shell autenticado crescer.
- Hydration warning em `/trips/new` quando sessionStorage já tem rascunho.

## M2 fechado

Tickets 08–13 estão `done`. A ready frontier apontava para o ticket 14; M3 fechou essa fronteira.

Um owner consegue compartilhar; um guest consegue:

```text
join por code/token
→ GuestSession HttpOnly
→ participar (prioridade, perfil)
→ claim de conta sem perder o mesmo TripParticipant
→ ver Bookings distintos de TripItems
→ receber invalidation e refetch após commit
```

Mutations oficiais passam por `applyMutation`: `SELECT … FOR UPDATE`, revision monotônica, ChangeRecord, idempotency e `pg_notify` pós-commit. WebSocket em `/v1/realtime` autentica, limita 5 sockets/ator e envia somente `{tripId, revision}` — nunca snapshot.

Residual não bloqueante:

- Firefox/WebKit e VoiceOver no ticket 32.
- Hydration warning em `/trips/new` quando sessionStorage já tem rascunho.
- `ShareLinkState` enum no Prisma ainda não é usado como coluna de modelo.
- Unique `(tripId, userId)` / `(tripId, guestIdentityId)` depende de NULLS DISTINCT no PostgreSQL.
- Playwright local precisa de `NEXT_PUBLIC_API_URL` (o `playwright.config.ts` agora defaulta para `http://127.0.0.1:3001`).

## M3 fechado

Tickets 14–16 estão `done`. A ready frontier apontava para o ticket 17; M4 fechou essa fronteira.

Um viajante consegue:

```text
buscar um place (ou cair no nome manual)
→ revisar factos normalizados
→ adicionar um TripItem ancorado num Place AMBLA
→ selecionar Timeline ↔ mapa (ou continuar só no Timeline)
→ ligar TravelLegs com estimate/provenance
→ ver custo original quando FX falha
```

Places/Routes usam `GOOGLE_MAPS_SERVER_KEY` só no servidor; Maps presentation usa `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY`. Sem chaves, o produto degrada e permanece útil. Field Masks de search não pedem hours/price/rating. Routes de planning são `TRAFFIC_UNAWARE`.

Residual não bloqueante:

- O canvas Google Maps JS não carrega sem browser key; o fallback textual cobre o ticket 15.
- FX ECB live continua omitido (original currency primary).
- Hydration warning em `/trips/new` quando sessionStorage já tem rascunho.

## M4 fechado

Tickets 17–21 estão `done`. A ready frontier apontava para o ticket 22; M5 fechou essa fronteira.

Um viajante consegue:

```text
perguntar sobre o Trip (Ask) sem mutação
→ revisar o plano (Review) sem bump de revision
→ Plan with Ambla pré-auth (intent estruturado)
→ Fit with Ambla → preview Current × Suggested
→ Dismiss sem mutação oficial
→ Apply explícito (confirmação) → TripRevision + ChangeRecord
→ Undo restaura o estado validado
→ job complexo QUEUED/FAILED com retry guidance
```

LLM nunca escreve persistência. OpenRouter só liga com `OPENROUTER_API_KEY`; ZDR/allowlist/no-logging falham fechados. Telemetria vai só para `ambla_usage_events` (capability, model, provider, latency, tokens, validity, errorCategory) — nunca prompt/response. Default model: DeepSeek V4 Flash. `ENABLE_AMBLA_COMPLEX` default false. Fila pg-boss `ambla.complex` carrega `{ jobId }` apenas. Migration `20260820210000_ambla_proposals_jobs`.

Residual não bloqueante:

- Hydration warning em `/trips/new` quando sessionStorage já tem rascunho (pré-existente).
- UI Adjust está na API (`POST .../adjust`); o ChangeDiff do itinerário liga Apply + Dismiss, não Adjust.
- Sem `OPENROUTER_API_KEY`, Ask/Fit degradam para `unavailable` e o plano manual permanece útil.
- Worker REVIEW/BUILD hoje é determinístico (sem LLM live no worker).

## M5 fechado

Tickets 22–23 estão `done`. A ready frontier apontava para o ticket 24; M6 fechou essa fronteira.

Um viajante consegue:

```text
capturar uma Idea sem day/hora
→ colocar no itinerário quando quiser
→ colar texto ou um link no Inbox
→ revisar o candidato (origem preservada se a extração falhar)
→ PARTICIPATE contribui; só EDIT/owner aceita no plano oficial
→ Accept idempotente → Idea/item/booking
→ Dismiss preserva o rawContent
→ Overview mostra próximo passo, sinais, viajantes e custos confirmados
→ navegar Overview / Itinerary / Ideas / Inbox / Bookings com deep-link do itinerário
```

`Idea` não é entidade paralela. InboxEntry só vira verdade depois da decisão. Overview/cost/group são projeções. SSRF: só http/https, sem credenciais, sem localhost/privado, DNS re-check, redirects limitados, timeout e teto de bytes. Capture de Inbox não bumpa Trip revision; accept usa `applyMutation`. Migration `20260820230000_ideas_inbox`.

Residual não bloqueante:

- Hydration warning em `/trips/new` quando sessionStorage já tem rascunho.
- UI de Inbox Accept cria Idea; booking/itinerary accept estão na API.
- Sem fetch live, URL fica `extractionFailed` e o sourceUrl permanece.

## M6 fechado

Tickets 24–26 estão `done`.

## M7 fechado

Tickets 27–29 estão `done`.

Um viajante consegue:

```text
criar e ativar uma Road Journey
→ ver driving time, journey time e arrival distintos
→ ver âncora protegida
→ ajustar preferências de parada
→ replanear numa nova versão sem apagar a anterior
→ continuar se Routes falhar
→ ver Smart Stops à frente, não apenas nearby
→ preview de impacto sem mutar o plano
→ aceitar um candidato → RouteStop + RoutePlan novo
```

TravelLeg ≠ RoutePlan. SmartStopCandidate ≠ RouteStop. Sem turn-by-turn. Completion de parada permanece explícita. Versões anteriores do plano ficam gravadas.

Residual não bloqueante:

- Hydration warning em `/trips/new` quando sessionStorage já tem rascunho.
- Service worker cobre o shell; o snapshot autenticado vive em localStorage, não no SW.
- Distância ao próximo stop só aparece com precisão/freshness úteis; atraso urbano proativo continua fora de V1.
- O shell renderiza antes de `/v1/me`. Leituras de cache crítico esperam a identidade da sessão para não vazar snapshot entre usuários.
- Undo de Smart Stop usa versões anteriores do RoutePlan; ADD_ROUTE_STOP genérico em ChangeSet de Ambla ainda não aplica paradas.

## M8 fechado

Tickets 30–35 estão `done`.

Operadores e viajantes conseguem, no código:

```text
controlar spend mensal por ambiente (alerta 70 / revisão 85 / degrade 95 / block 100)
→ matar Ambla complexo, Smart Stop deep enrich, Weather e fuel sem perder Timeline
→ continuar o Trip salvo se OpenRouter, Places, Routes, Maps, location, Weather, fuel, FX ou a rede falharem
→ nunca ver créditos de IA
→ /health/ready depende só do PostgreSQL
→ usar Home, Create Trip, Join, Today e Journey em Chromium, Firefox e WebKit
```

Weather é omitido. Fuel mostra `Price unavailable`. OpenRouter rejeita provider fora da allowlist mesmo se o gateway devolver um. Retry limitado só em queries idempotentes; circuito in-process falha rápido. Migrations `20260821000000_privacy_requests` e `20260821010000_provider_spend_events`.

Residual não bloqueante:

- Hydration warning em `/trips/new` quando sessionStorage já tem rascunho.
- Smoke live Google/OpenRouter e budgets de billing de produção continuam checkpoint humano.
- Spend estimado é atribuição operacional, não fatura.
- Sem fonte live de Weather/fuel, os adapters falham fechados com o fallback documentado.
- VoiceOver, Safari iOS e Chrome Android continuam checklist humano em `docs/qa/Closed_Alpha_Manual_Smoke.md`.
- Dump criptografado e restore em sibling estão automatizados; o drill de restore em ambiente autorizado continua checkpoint humano.

## Escopo já entregue em M6 (contexto)

Um viajante consegue:

```text
abrir Today num dia ACTIVE
→ ver Now / Next / Important Change / Rest of Day
→ Details, Booking e Directions externas
→ continuar sem Ambla, Maps ou localização
→ reler Trip/Today/Bookings em cache quando a rede cai
→ ver rótulo honesto de offline/stale
→ recusar localização e ainda usar Today
→ informar atraso manual → preview de proposta, sem mutação oficial
```

Today é projeção, não verdade paralela. Itens não completam pelo relógio. Cache crítico é por usuário, expira em 7 dias e não aceita mutação offline. `CurrentPositionContext` não vira `LocationHistory`. POST `/v1/trips/:id/today/context` não persiste coordenadas. POST `/v1/trips/:id/today/delay` cria proposta PRESENTED sem bump de revision.

Residual não bloqueante:

- Hydration warning em `/trips/new` quando sessionStorage já tem rascunho.
- Service worker cobre o shell; o snapshot autenticado vive em localStorage, não no SW.
- Distância ao próximo stop só aparece com precisão/freshness úteis; atraso urbano proativo continua fora de V1.
- O shell renderiza antes de `/v1/me`. Leituras de cache crítico esperam a identidade da sessão para não vazar snapshot entre usuários.

## Escopo M8 — Closed Alpha hardening (feito)

### M1 — Private manual Trip, auth e Timeline — feito

- 04 — Intent/value/account e autenticação Google + Magic Link, sem password.
- 05 — Criar, reabrir e administrar Trip privado com exatamente um owner ativo.
- 06 — Editor manual de TripItems e Free Time explícito.
- 07 — Destinations/Days e Timeline signature.

### M2 — Colaboração segura e Trip truth — feito

- 08 — Participants, políticas centrais, profiles, preferences e constraints.
- 09 — Share link, GuestSession e claim de identidade.
- 10 — Prioridades individuais e todas as dimensões Fixed/Flexible.
- 11 — Booking e BookingComponents sem colapsar em TripItem.
- 12 — TripRevision, stale writes, ChangeRecord e histórico.
- 13 — Realtime apenas para comunicar invalidation de mudanças já commitadas.

### M3 — Places, Map e Routes — feito

- 14 — Places Search e normalização de provider facts.
- 15 — Sincronização Map + Timeline.
- 16 — Routes, TravelLegs, estimate/provenance e custo honesto.

### M4 — Ambla seguro — feito

- 17 — Answer/Insight com contexto privacy-safe.
- 18 — Build/Review com outputs estruturados.
- 19 — Proposal preview/lifecycle.
- 20 — Apply transacional e Undo confiável.
- 21 — Jobs idempotentes, budgets e evals.

### M5 — Ideas, Inbox e navegação completa — feito

- 22 — Ideas, Inbox text e URL candidates.
- 23 — Overview e todos os destinos principais de planejamento.

### M6 — Today e contexto foreground — feito

- 24 — Today: Now, Next, changes e Directions.
- 25 — Leitura offline crítica e honesta.
- 26 — CurrentPositionContext efêmero em foreground e replanning de atraso.

### M7 — Road Journey e Smart Stops — feito

- 27 — Road Journey versionado, RoutePlan, anchors e low-attention UI.
- 28 — Search Along Route, descoberta/ranking/explicação de Smart Stops.
- 29 — Preview de impacto, accept/apply e replanning coerente.

### M8 — Closed Alpha hardening

- 30 — Segurança e caminhos operacionais LGPD. **feito**
- 31 — Provider budgets, falhas e degradação. **feito**
- 32 — Acessibilidade, browsers, responsive e performance. **feito**
- 33 — Observabilidade, deploy, SLO e release smoke. **feito**
- 34 — Backup/restore/recovery. **feito**
- 35 — Auditoria final Closed Alpha. **feito**

Os arquivos individuais dos tickets são autoritativos para blockers e acceptance criteria. Não execute um ticket apenas porque o status textual diz `ready-for-agent`; recalcule os blockers primeiro.

## Próxima sequência blockers-first

```text
M0–M8 closed in-repo (tickets 01–35 done)
→ human provisioning / restore drill / device dogfood
→ production Closed Alpha gate (NFR) only after those checkpoints
```

Não há ticket de implementação restante. Não declarar production ready.

## Comandos de retomada

```bash
git status --short
git branch --show-current
git log --oneline -10
CI=true pnpm install --frozen-lockfile
CI=true DATABASE_URL=postgresql://ambla:ambla@127.0.0.1:5432/ambla NEXT_PUBLIC_API_URL=http://localhost:3001 pnpm verify
CI=true pnpm scan:dependencies
pnpm format:check
```

Notas:

- `scan:dependencies` requer acesso ao registry/rede.
- `test:integration` usa Testcontainers/PostgreSQL 18 e exige Docker.
- Não grave secrets reais em `.env`, fixtures, logs ou commits.
- O valor `ambla:ambla` acima é somente credencial local do Compose; não é segredo de produção.
- Se `ERR_PNPM_ABORTED_REMOVE_MODULES_DIR_NO_TTY` aparecer, mantenha `CI=true`.
- Se houver mismatch do store pnpm no sandbox, use o install escalado autorizado; não apague o workspace.

## Estratégia de agentes recomendada

O principal continua responsável por interpretação canônica, grafo, integração e release gates.

Use no máximo 1–3 agentes de implementação simultâneos e somente quando ownership não se sobrepuser. Para cada handoff de subagente, exija:

- outcome;
- arquivos alterados;
- testes executados;
- assumptions;
- risks;
- follow-ups.

Nunca faça merge/commit cego do trabalho de um subagente. Separe commits por ticket e revise contra fixed points claros.

Especializações úteis nas próximas fases:

- Domain/Application + Persistence/API para Road Journey e Smart Stops.
- Frontend/Design System para JourneyShell e low-attention UI.
- QA/A11y/NFR independente no ticket 32 e no restante do M8.

## Riscos e checkpoints conhecidos

- GitHub Actions foi validado por gates locais, mas ainda não rodou em infraestrutura GitHub real.
- Railway, Sentry, OAuth Google, email transacional, Google Maps, OpenRouter, DNS e restore environment exigirão provisioning humano; nenhum deles deve receber credencial fabricada.
- As migrations de produto já cobrem auth/users, trips, items, destinations, colaboração, Places/Routes, Ambla, Inbox (`inbox_entries`), privacy requests e provider spend.
- O harness N−1 já executa predecessor → full. Após as migrations de privacy e provider spend, o teste N−1 passou de novo; reconfirme-o ao adicionar a próxima migration.
- `tooling/security/scan-secrets.mjs` ignora `.pnpm-store` além de `node_modules`/`dist`.
- Remova o override `deepmerge-ts@8.0.1` quando o Prisma adotar versão corrigida compatível e revalide audit/generate/migrations.
- O Sentry client é lazy. Erros ocorridos antes do chunk carregar podem não ser capturados; observabilidade não pode tornar o core Trip indisponível.
- Playwright instala Chromium, Firefox e WebKit no CI. A suíte completa permanece no Chromium; Firefox/WebKit correm o smoke crítico.

## Prompt de retomada para outro agente

Copie o bloco abaixo como instrução inicial, além de apontar para este arquivo:

```text
Retome a missão AMBLA One-Shot no repositório
/Users/aidcrusadergabrielarantes/Documents/Fontes/ambla,
branch feat/mvp-one-shot.

Leia integralmente AGENTS.md, CONTEXT.md e
docs/agents/ONE_SHOT_HANDOFF.md. Não confunda gates verdes com ticket Done.

M0–M8 (tickets 01–35) estão done no repositório. A implementação local/CI
está completa. Não declare production ready: Railway, DNS, chaves live,
policy OpenRouter, restore drill e dogfood em dispositivo continuam
checkpoints humanos em docs/ops/Closed_Alpha_Evidence.md.

LLM nunca escreve direto na
persistência. Preserve provider fact ≠ domain truth, TripProposal ≠ Trip
oficial, Idea = TripItem em estado IDEA e CurrentPositionContext ≠
LocationHistory, não invente credenciais, e continue ticket a ticket até
M8/Closed Alpha. Pare apenas o ticket afetado por contradição canônica,
risco de autorização/privacy ou dependência realmente humana; continue
todo trabalho independente seguro.
```

## Critério final da missão

A missão não termina quando uma tela renderiza nem quando M0 fecha. Ela termina somente quando os tickets 01–35 estão implementados, revisados, com findings resolvidos, tracker atualizado e o ticket 35 comprova todos os gates Closed Alpha aplicáveis.
