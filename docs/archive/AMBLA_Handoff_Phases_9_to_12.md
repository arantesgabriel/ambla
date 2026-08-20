# AMBLA — Passada de Bastão para Continuidade das Fases 9–12

**Data:** 2026-08-20  
**Estado atual:** Fases 1–8 concluídas.  
**Próxima fase:** Fase 9 — Design System & UI Specification.

---

# 1. Instrução principal para o novo agente

Você está assumindo a continuidade do planejamento e definição do produto **AMBLA**.

Antes de propor qualquer nova decisão:

1. Leia integralmente todos os arquivos anexados pelo usuário.
2. Trate os documentos aprovados como fonte de verdade das fases já concluídas.
3. Não reabra decisões fechadas das Fases 1–8, a menos que:
   - o usuário peça explicitamente;
   - exista uma contradição real entre documentos;
   - uma decisão da fase atual dependa de corrigir uma incompatibilidade objetiva.
4. Quando houver conflito entre documentos de fases diferentes, prefira:
   - a decisão mais recente;
   - este handoff quando ele explicitamente marcar uma decisão como superseded.
5. Não iniciar implementação/codificação ainda. O objetivo atual é concluir as fases de definição restantes até chegar ao **one-shot prompt final**.
6. Continue no mesmo estilo de trabalho: decisões concretas, sem burocracia desnecessária, com research atual quando a decisão depender de bibliotecas, APIs, preços, padrões ou ferramentas que podem ter mudado.
7. Use `/grill-me` apenas quando existir uma decisão realmente relevante que mereça escolha do usuário. Sempre apresente antes uma recomendação clara.
8. Quando uma fase puder ser concluída com decisões seguras já sustentadas pelos documentos, avance sem interromper a cada detalhe menor.
9. Ao final de cada fase, produza um arquivo `.md` consolidado para download.
10. Preserve o princípio geral: **complexidade no sistema, simplicidade para o viajante**.

---

# 2. Visão do produto

AMBLA é um **Collaborative Travel Companion** B2C.

A proposta é transformar intenção, reservas, compromissos, preferências, restrições, prioridades e contexto do grupo em uma viagem realista, colaborativa, adaptável e utilizável antes e durante a execução.

O produto não é apenas:

- itinerary manager;
- calendar;
- gerador de itinerário por IA;
- chatbot;
- OTA;
- agência;
- rede social.

A promessa central é:

> **Transformar uma ideia ou conjunto fragmentado de informações em uma viagem que realmente funciona.**

Público prioritário:

- casais;
- pequenos grupos;
- famílias;
- viajantes solo;
- viagens complexas ou multi-city.

Quando decisões de produto conflitarem, **casais e pequenos grupos** são o principal cenário de referência.

---

# 3. Terminologia oficial — ATENÇÃO

A documentação inicial de Brand ainda contém o termo:

> Collaborative Travel Copilot

Essa terminologia está **superseded**.

A terminologia mais recente aprovada é:

> **Collaborative Travel Companion**

Evitar “Copilot” no posicionamento oficial do produto.

Dentro da interface, a inteligência continua sendo chamada simplesmente de:

> **Ambla**

Exemplos:

- Ask Ambla
- Ambla suggestion
- Ambla found a conflict

Não existe um personagem separado para a IA.

---

# 4. Marca e posicionamento

**Nome:** AMBLA

Origem conceitual: derivação leve de “amble”, ligada a deslocamento confortável e sem pressa excessiva.

**Tagline oficial:**

> **Travel better, not faster.**

**Supporting message:**

> **Made for the way you travel.**

**One-liner:**

> **Turn your travel ideas, bookings and preferences into a trip that actually works.**

Personalidade:

- Calm
- Clear
- Thoughtful
- Human
- Grounded
- Modern
- Warm
- Refined

Contrastes:

> Calm, not passive.  
> Helpful, not controlling.  
> Smart, not showy.

Princípio da relação com IA:

> **AI proposes; traveler decides.**

Padrão de recomendação:

1. Recommendation
2. Reason
3. Impact
4. Action

Comunicação de conflito:

> State the problem calmly. Explain why. Offer a way forward.

Evitar:

- AI hype;
- purple neon;
- glow;
- robots;
- digital brain;
- excessive sparkles;
- generic SaaS dashboard;
- dashboarditis;
- travel clichés como avião, globo, mala e pin genérico como símbolo principal;
- produtividade aplicada a férias.

Território visual já direcionado:

> editorial travel × modern restrained SaaS

Direção conceitual anterior:

- warm ivory;
- sand;
- charcoal;
- terracotta / burnt coral;
- muted sage.

Porém **cores HEX, tipografia final, logo final, tokens, icon library, component library, radius/spacing e telas finais foram propositalmente deixados para a Fase 9**.

Princípio visual importante:

> **Not everything should be a card.**

Mobile-first desde a fundação.

Desktop deve expandir o modelo mental mobile, não substituí-lo.

---

# 5. Princípios fundamentais do produto

Esses princípios estão fechados:

## Result-first

Uma boa primeira proposta é melhor do que uma tela vazia.

Perguntar somente quando a resposta muda materialmente o resultado.

## AI proposes; traveler decides

A IA prepara, recomenda, compara e explica.

Mudanças importantes não entram silenciosamente no roteiro oficial.

## Useful without AI

O usuário precisa conseguir criar, editar, navegar, consultar bookings, Today e Road Journey mesmo sem Ambla.

## Optimize experience, not activity count

Tempo livre é conteúdo válido.

Menos atividades pode ser a melhor solução.

## Structured truth over conversational state

Chat não é fonte de verdade.

Entidades estruturadas são.

## Private-first

Trips são privadas por default.

Compartilhamento é explícito.

## Existing commitments are anchors

Reservas e compromissos reais têm prioridade sobre sugestões.

Hierarquia conceitual:

1. confirmed commitments
2. hard constraints
3. priorities
4. preferences
5. opportunities

## Fixed × Flexible é por dimensão

Um item não é simplesmente “fixo”.

Exemplo:

- Place: FIXED
- Date: FIXED
- Time: FLEXIBLE
- Duration: FLEXIBLE

Confirmed ≠ Fixed.  
Unspecified ≠ Flexible.

---

# 6. V1 — pilares oficiais

A V1 está organizada em seis pilares.

## 1. Trip Workspace

- Trips
- Destinations
- Days
- Trip Items
- Ideas
- Inbox
- Bookings
- Travel Legs
- Fixed × Flexible
- states
- price/currency
- source/confidence
- notes/links

## 2. Map + Timeline

Tempo e geografia precisam fazer parte do mesmo modelo mental.

Mobile:

> Timeline dominante; mapa sob demanda/adaptativo.

Desktop:

> Map + Timeline lado a lado é forte opção.

## 3. Collaborative Planning

- share link
- code
- guest without account
- nickname only
- View / Participate / Edit
- priorities
- suggestions
- shared Inbox
- participant preferences
- guest identity persistence
- guest → registered account without losing contributions

## 4. Ambla Intelligence

Operações:

- Build
- Review
- Change
- Explain

Inclui:

- contextual Ask Ambla
- Current × Suggested
- Before × After
- Apply
- Undo
- conflict detection
- preserve what matters
- explicit uncertainty

## 5. Active Trip / Today

- Now
- Next
- rest of day
- bookings
- addresses
- directions
- Ask Ambla
- foreground location
- Delay & Position Awareness

## 6. Journey / Road Trip

- Travel Leg
- Route
- driving time
- expected journey time
- driver context
- vehicle context
- Road Preferences
- Smart Stops
- stops ahead
- detour awareness
- time-aware stops
- coffee / meal / fuel / rest / bathroom
- combine needs
- Route Anchors
- basic route cost
- fuel estimate
- manual contextual replan

**Road Journey é V1 Core.**

Overnight Journey Planning é V1+.

---

# 7. User Journey & UX oficial

Regra central:

> **Complexity in the system, simplicity for the traveler.**

## Global navigation V1

Somente:

- Home
- Trips
- New Trip

Ambla não é tab.

## Trip navigation

Principal:

- Overview
- Itinerary
- Ideas
- Inbox
- Bookings

Secundário:

- Travelers
- Search
- Share
- Settings

Ambla é transversal/contextual.

## Home

É contextual, não dashboard.

Prioridade:

1. Active Road Journey
2. Active Trip / Today
3. Upcoming Trip
4. Trips being planned
5. Past Trips

## Entrada na criação

Três intenções:

- Plan with Ambla
- Start from what I already have
- Build myself

Account only after value.

## Today

Hierarquia:

1. Now
2. Next
3. Important Change
4. Rest of Day

Mobile de baixa atenção.

## Road Journey

Journey View dentro da Trip.

Precisa privilegiar:

- tempo à frente;
- detour;
- fit;
- status;
- price when useful;
- rating como secundário.

“Ahead, not nearby” é princípio central.

---

# 8. Domain Model — decisões fundamentais

A fronteira conceitual principal é:

> **Trip**

Mas isso não significa uma transação/tabela física gigante.

## Core entities

- Trip
- TripDestination
- TripDay
- TripItem
- InboxEntry
- User
- GuestIdentity
- TripParticipant
- TripShareLink
- ParticipantItemPriority
- TripSuggestion
- Booking
- BookingComponent
- TravelConstraint
- FlexibilityProfile
- TravelLeg
- RoutePlan
- RouteStop
- RoadJourneyProfile
- VehicleContext
- CurrentPositionContext
- TripProfile
- ParticipantTripProfile
- GroupTravelContext
- EffectiveTravelContext
- AmblaInsight
- AmblaProposal
- ChangeSet
- ChangeOperation
- ChangeRecord
- Money
- FxQuote
- PriceObservation
- Place
- ExternalPlaceReference
- SourceReference

## Important non-entities / projections

Não criar entidade paralela para:

- Idea
- Timeline
- Today
- TripOverview
- TripHealth
- GroupPriority
- FreeTimeSlot
- RouteAnchor
- official SmartStop before acceptance

## TripItem

Tipos V1:

- PLACE
- RESTAURANT
- LODGING
- ACTIVITY
- EVENT
- TRANSPORT
- CUSTOM
- FREE_TIME

States:

- IDEA
- PLANNED
- CONFIRMED
- COMPLETED
- SKIPPED

## Booking ≠ TripItem

Booking representa compromisso/reserva.

Editar timeline não deve mutar silenciosamente booking externo.

## User ≠ GuestIdentity ≠ TripParticipant

Essa separação é mandatória.

Ao guest criar conta, o mesmo `TripParticipant` permanece.

## SmartStopCandidate ≠ RouteStop

Só vira parte oficial da rota depois de aceitação.

## Ambla

Outputs:

- ANSWER
- INSIGHT
- SUGGESTION
- PROPOSED_CHANGE

`AmblaProposal` usa `baseRevision`.

Mudanças passam por domain validation.

Undo é requisito.

---

# 9. AI, Maps, Location & Integrations

Princípio:

> **External providers supply facts and capabilities. AMBLA owns the travel intelligence, domain rules and UX.**

## AI Architecture

> **Hybrid Orchestrator**

Responsabilidade:

- Facts → providers
- Calculations → code/providers
- Rules → Domain
- Judgment/trade-offs/language → Ambla
- Final authority → User

Sem swarm/multi-agent na V1.

## Gateway/model

**Gateway:** OpenRouter

**Default:** DeepSeek V4 Flash

**Escalation:** DeepSeek V4 Pro

Pro somente quando evals mostram ganho real.

Não escalar apenas por prompt grande.

## Geo

Google-first atrás de AMBLA-owned adapters.

V1:

- Google Maps JavaScript API
- Google Places API (New)
- Google Routes
- Google Weather

## Places

Capabilities distintas:

- autocomplete
- text search
- nearby
- search along route
- place details

Progressive enrichment obrigatório para controlar custo.

## Routing

Traffic-aware contextual:

- planning → basic/appropriate estimates
- Today/Active Journey → traffic-aware quando puder mudar decisão

## Location

Adaptive Foreground Tracking:

- no need → OFF
- Today → moderate
- Active Journey → active
- precision-sensitive → temporary high accuracy

Sem background tracking V1.

Sem location history.

Sem localização compartilhada automaticamente.

## Smart Stops

Pipeline:

1. Need detection
2. Stop window
3. Search Along Route
4. Cheap prefilter
5. Progressive enrichment
6. Hard validation
7. Ambla contextual ranking
8. User decision
9. RouteStop
10. New RoutePlan

Google fornece geospatial intelligence.

AMBLA fornece travel intelligence.

## External context V1

- Weather → Google Weather
- Transit route planning → Google Routes
- Fuel → Google Places when available
- EV charger discovery → Google Places
- Hotel discovery → Google Places
- FX → ECB reference rates

Não V1:

- live hotel offers
- live flight status
- live train/bus operational status

---

# 10. Tech Stack & Architecture oficial

Princípio:

> **Start simple, preserve boundaries, measure everything, scale only from evidence.**

## Runtime / monorepo

- TypeScript
- Node.js 24 LTS
- pnpm Workspaces
- Turborepo

## Web

- Next.js 16
- React 19.2
- App Router
- Turbopack
- TanStack Query
- React state
- URL state
- Zustand only when justified
- PWA

## API

- Fastify 5
- REST/JSON
- Zod
- OpenAPI 3.1
- generated API client
- RFC 9457 Problem Details

## Database

- PostgreSQL 18
- Prisma ORM 7
- Prisma Migrate
- Repository boundaries
- UUIDv7
- NUMERIC money
- IANA timezone
- optimistic concurrency via TripRevision
- ChangeRecord
- no Event Sourcing

## Auth

- Better Auth self-hosted
- Google OAuth
- Email Magic Link
- no password auth initially
- AMBLA-owned GuestSession
- Trip authorization remains in Domain

## Async

- pg-boss

## Realtime

- @fastify/websocket
- PostgreSQL LISTEN / NOTIFY

REST executes commands.

WebSocket communicates changes.

## Search

- PostgreSQL FTS
- GIN
- pg_trgm
- unaccent

## No object storage in V1

Object storage only when first binary file capability appears.

Future candidate:

- S3-compatible abstraction
- Cloudflare R2 candidate

## Hosting

Railway-first.

Start with Railway Free for dogfooding.

Initial free topology may be:

- web
- api + worker
- postgres

Logical codebase still keeps `apps/api` and `apps/worker` separate.

Initial region:

> US East / Virginia

Measure actual Brazil latency before changing provider/region.

## Testing

- Vitest
- real PostgreSQL integration tests
- Playwright
- AI eval suite

## Observability

- Railway Metrics
- Sentry Developer Free
- Pino
- OpenTelemetry-compatible traces/metrics
- AMBLA Architecture Health

---

# 11. Architecture Health — requisito obrigatório

Observability must answer:

> **When should AMBLA upgrade its architecture?**

No upgrade by intuition.

Every significant architecture change must answer:

1. What measured problem exists?
2. Which metric proves it?
3. Which SLO/threshold is affected?
4. What is the root cause?
5. Does the proposed change solve that cause?
6. Is there a simpler fix?
7. How will we know it worked?

Examples:

## Railway Free → Hobby

Only when:

- free credits are consistently insufficient;
- Free restrictions hurt real usage;
- API + worker need separate services;
- resource limits are actually hit.

## Split API / Worker

Review when:

- worker activity degrades API latency;
- CPU is sustained high during jobs;
- queue start delay grows;
- worker failures affect HTTP availability.

## Redis / BullMQ

No user-count trigger.

Only when PostgreSQL-first queue/cache/realtime creates measurable contention.

## DB scale

Before scaling:

1. inspect query
2. EXPLAIN
3. indexes
4. N+1
5. read model
6. pooling
7. then compute

## V4 Flash → Pro

Only from eval quality/cost evidence.

---

# 12. Explicitly NOT in V1

Do not introduce these unless later evidence or scope explicitly requires them:

- microservices
- Kubernetes
- Redis
- BullMQ
- Kafka
- RabbitMQ
- NATS
- Elasticsearch
- OpenSearch
- Meilisearch
- Algolia
- vector DB
- pgvector
- PostGIS initially
- object storage initially
- GraphQL
- tRPC as public API
- Redux
- CRDT
- event sourcing
- multi-agent swarm
- password auth initially
- multi-region
- Vercel initially
- mandatory Cloudflare dependency
- AWS infrastructure
- dedicated feature-flag SaaS

Do not add technology because it is considered “best practice” for large systems.

AMBLA must add infrastructure only when it solves a measured problem.

---

# 13. Current project phase status

Planning framework:

```text
1. Vision & positioning                         ✅ COMPLETE
2. Product identity                            ✅ COMPLETE
3. Features & differentiators                  ✅ COMPLETE
4. MVP scope & product evolution               ✅ COMPLETE
5. User journey & UX                           ✅ COMPLETE
6. Information architecture & domain model     ✅ COMPLETE
7. AI, maps, location & integrations           ✅ COMPLETE
8. Tech stack & architecture                   ✅ COMPLETE

9. Design System & UI Specification            ← NEXT
10. Non-functional requirements                ⏳
11. Implementation strategy                    ⏳
12. Final one-shot prompt                      ⏳
```

Do not start implementation before these remaining definition phases are complete unless the user explicitly changes this strategy.

---

# 14. How to continue — Phase 9

Next:

> **Phase 9 — Design System & UI Specification**

Treat as authoritative inputs:

1. Brand Definition
2. User Journey & UX
3. V1 Product Definition
4. Domain Model
5. AI/Maps/Location/Integrations
6. Tech Stack & Architecture

The Phase 9 objective is to turn the conceptual brand/UX into an implementation-ready UI system.

It should likely define:

- design principles;
- final color palette and semantic colors;
- typography;
- spacing;
- grid/layout;
- breakpoints;
- radius;
- borders/shadows;
- iconography;
- motion;
- accessibility;
- interaction states;
- component primitives;
- component library strategy;
- navigation patterns;
- mobile shells;
- desktop shells;
- Map + Timeline composition;
- Trip Item visual language;
- Fixed × Flexible representation;
- source/confidence representation;
- Ambla suggestion/proposal visual language;
- Current × Suggested diff;
- Today;
- Road Journey;
- Smart Stop card/row;
- offline/realtime/error/loading states;
- empty states;
- responsive rules;
- visual anti-patterns;
- exact design tokens.

Strong existing constraints:

- mobile-first;
- editorial travel × modern SaaS;
- not everything should be a card;
- avoid dashboarditis;
- restrained motion;
- no AI glow/magic clichés;
- calm but not passive;
- Timeline is central;
- Ambla is contextual, not a separate navigation tab;
- mobile Travel/Today UX should be low-attention.

Suggested methodology:

- research current design-system approaches where materially useful;
- use `/grill-me` for high-impact visual/product decisions;
- use prototyping/visual exploration where helpful;
- do not let references override AMBLA's own brand principles.

At the end, produce:

> `AMBLA_Design_System_UI_Specification_v0.1.md`

---

# 15. Remaining phases after Phase 9

## Phase 10 — Non-functional Requirements

Define measurable NFRs such as:

- performance;
- accessibility;
- security;
- privacy/LGPD;
- reliability;
- data retention;
- offline expectations;
- browser/device support;
- scalability assumptions;
- backups/recovery;
- observability/SLOs;
- API/provider resilience;
- cost controls;
- rate limiting;
- abuse protection.

Use **research + `/grill-me`** where current standards/laws/tool behavior matter.

Deliver:

> `AMBLA_Non_Functional_Requirements_v0.1.md`

## Phase 11 — Implementation Strategy

Convert all product/architecture decisions into an executable build strategy.

Need to define:

- project bootstrap;
- repository foundation;
- implementation sequencing;
- phases/workstreams;
- dependencies;
- vertical slices;
- CI/CD foundation;
- provider setup order;
- DB migration order;
- design-system implementation order;
- first dogfooding milestone;
- release criteria;
- testing strategy per milestone;
- branch/PR strategy if relevant;
- agent workflow;
- how to avoid the coding agent attempting the entire system without checkpoints.

If Matt Pocock skills are available, expected useful sequence:

- `/setup-matt-pocock-skills`
- `/to-spec`
- `/to-tickets`
- `/implement`
- `tdd`
- `code-review`

Do not claim a skill is installed if it is not actually available.

Deliver:

> `AMBLA_Implementation_Strategy_v0.1.md`

## Phase 12 — Final One-Shot Prompt

Final goal of the entire process.

Generate the highly specified prompt that will be given to a coding agent such as Codex / Claude Code / Cursor.

The one-shot prompt must:

- treat all approved AMBLA docs as authoritative;
- define what V1 is and is not;
- preserve architecture boundaries;
- forbid silent stack substitutions;
- enforce quality gates;
- require tests;
- require migration validation;
- enforce domain isolation;
- respect mobile-first UI;
- preserve privacy;
- respect provider adapters;
- use progressive implementation internally even though the user supplies one top-level prompt;
- leave no major product/architecture choice to the coding agent.

Use a `writing-for-agents` methodology if available.

Deliver:

> `AMBLA_ONE_SHOT_IMPLEMENTATION_PROMPT_v1.md`

---

# 16. Files the user will attach in the new chat

The user intends to attach all generated documents.

Expected set:

1. `Definição Oficial do Produto — v0.1.md`
2. `AMBLA — Brand Definition v0.1.md`
3. `AMBLA_V1_Product_Definition.md`
4. `AMBLA_Product_Evolution_Roadmap.md`
5. `AMBLA_User_Journey_UX_v0.1.md`
6. `AMBLA_Domain_Model_v0.1.md`
7. `AMBLA_AI_Maps_Location_Integrations_v0.1.md`
8. `AMBLA_Tech_Stack_Architecture_v0.1.md`

Read them before beginning Phase 9.

The documents contain substantially more detail than this handoff.

This handoff is for:

- current status;
- locked decisions;
- conflict resolution;
- next actions.

The files remain the authoritative detailed specification.

---

# 17. Important behavioral instruction to the new agent

Do not spend the next turn re-summarizing everything back to the user.

After reading the files:

1. briefly confirm you understand the state;
2. state that Fases 1–8 are locked;
3. begin **Phase 9 — Design System & UI Specification**;
4. propose the Phase 9 contexts;
5. immediately start the first meaningful context.

The user wants continuity, not a restart.

---

# 18. Final handoff statement

Current state:

> **Product definition, brand foundation, V1 scope, roadmap, UX, domain model, external intelligence/integrations and technical architecture are already defined.**

The next agent should continue from:

> **Phase 9 — Design System & UI Specification**

and finish:

> **Phase 9 → Phase 10 → Phase 11 → Phase 12 → Final One-Shot Implementation Prompt**

without reopening the foundation unless explicitly requested.
