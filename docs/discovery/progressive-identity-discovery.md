# AMBLA — Discovery de Progressive Identity

Status: **discovery técnica concluída; decisões de produto ainda não aprovadas**  
Data: 2026-08-23  
Escopo: Visitor → Guest → Registered User, onboarding contextual, capabilities, convites e claim.  
Restrição observada: nenhum código de produção foi alterado.

## 1. Veredito executivo

A arquitetura existente deve ser **aprofundada, não substituída**. O AMBLA já possui as distinções
corretas entre `AuthUser`, `User`, `GuestIdentity`, `Actor` e `TripParticipant`; autorização
server-side por participante; `GuestSession` opaca com hash no banco; convites revogáveis; e um
claim que preserva o `TripParticipant`.

O comportamento atual, entretanto, ainda não implementa progressive identity:

- `Plan a trip` cria somente um draft em `sessionStorage`;
- `POST /v1/trips` exige `User` registrado;
- `GuestIdentity`/`GuestSession` nascem apenas por convite;
- não existe onboarding persistido ou versionado;
- `/v1/me` representa apenas `User`, não o Actor atual;
- a UI não consome a matriz de permissões já retornada pelo backend;
- o claim percorre Trips em transações separadas e não resolve colisões;
- não existe cleanup de Guests/Trips órfãs.

Recomendação arquitetural preliminar:

```text
AMBLA GuestSession: EVOLVE
Better Auth Anonymous: não substituir o modelo de domínio

Technical credentials
        ↓
ActorContext (application)
        ↓
ExperiencePolicy + OnboardingPolicy + CapabilitySnapshot
        ↓
same product surfaces
        ↓
server-side command policies

Guest credential + registered session
        ↓
IdentityUpgrade (single transaction, idempotent)
        ↓
same GuestIdentity history + same TripParticipant ids + registered User
```

Antes de especificar, cinco decisões de produto precisam ser resolvidas no grill: limite de Trips
do Guest, duração/recuperação, capacidades de colaboração/administração, significado da conclusão de
onboarding e regra de colisão quando Guest e User já participam da mesma Trip.

## 2. Evidências e método

Foram cruzados:

- contratos raiz e documentos canônicos de produto, UX, domínio, arquitetura, design e NFR;
- [auditoria de implementação anterior](../qa/Implementation_Audit_2026-08-21.md);
- código atual em `feat/mvp-one-shot` no commit `7ce2c53`;
- migrations e schema Prisma;
- testes de domínio, aplicação, API e web;
- Better Auth efetivamente resolvido no lockfile: `1.7.1`.

Validação executada:

- Domain collaboration: 11/11;
- Application identity + trips: 26/26;
- Web auth + public experience: 9/9;
- API/PostgreSQL: não executado neste ambiente porque não há container runtime; 20 casos foram
  coletados e pulados antes da execução.

## 3. Current-state architecture

```text
Browser
├── Better Auth session cookie ──→ AuthSession ──→ AuthUser ──→ AMBLA User
├── ambla.guest_session cookie ──→ GuestSession ──→ GuestIdentity
└── sessionStorage
    ├── ambla.trip-draft.v1
    └── ambla.pending-guest-claim

Fastify requireActor()
├── valid registered session → UserActor
├── otherwise valid guest cookie → GuestActor
└── otherwise → 401

Actor + Trip
→ find TripParticipant by userId or guestIdentityId
→ permissionsFor(participant)
→ application command
→ TripWorkspace / Prisma transaction
```

Evidências centrais:

- tipos de identidade: `packages/domain/src/user.ts`, `guest-identity.ts`, `participant.ts`;
- Actor discriminado: `packages/application/src/actor.ts`;
- resolução técnica: `apps/api/src/http.ts:24-49`;
- política de Trip: `packages/domain/src/policy.ts:4-68`;
- persistência: `packages/database/prisma/schema.prisma:20-102,249-323`;
- criação de Trip exige User: `apps/api/src/trips.ts:141-174`;
- draft pré-conta é browser-only: `apps/web/lib/trip-draft.ts:3-45`.

## 4. Current Guest lifecycle

### Creation

O Guest nasce somente em `joinTrip`, após validação de um `TripShareLink`. São criados, na mesma
mutação da Trip: `GuestIdentity`, `TripParticipant`, token aleatório de 32 bytes e `GuestSession`
com SHA-256 do token (`packages/application/src/trips.ts:2080-2193`).

### Credential and scope

O token bruto fica apenas no cookie `ambla.guest_session`; o banco guarda o hash. O cookie é
`HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=90d` e `Secure` em produção
(`apps/api/src/http.ts:65-77`).

Embora `GuestSession` grave `tripId` e `participantId`, a autorização posterior usa o
`guestIdentityId` como Actor. Portanto, seu poder efetivo é potencialmente multi-Trip, enquanto seu
modelo persistido continua ancorado na Trip de origem.

### Activity, renewal and expiration

- idle: 30 dias;
- absolute: 90 dias;
- cada resolução válida atualiza `lastActiveAt`;
- revogação é `revokedAt`;
- expiração é derivada, não persistida como estado.

Problema: cada touch passa por `TripWorkspace.applyMutation` e cria um `ChangeRecord` chamado
“Guest session renewed” sem mudar a revisão (`packages/application/src/trips.ts:2315-2355`). Uma
atividade técnica contamina o histórico de mudança da Trip e aumenta contenção.

### Revocation and cleanup

As sessões são revogadas no claim. Não existe comando de logout/revogação de Guest, job de remoção
de sessões expiradas, política de retenção de `GuestIdentity`, nem cleanup de Trip criada por Guest.
O worker atual executa apenas purge LGPD de Users registrados.

### Multi-Trip defect

Se um Guest já autenticado abre convite para outra Trip, `joinTrip` só reutiliza sua identidade se
ela já participa daquela Trip. Caso contrário cria outra `GuestIdentity` e outro cookie, substituindo
a credencial anterior (`packages/application/src/trips.ts:2142-2193`). Isso pode tornar a experiência
anterior inalcançável no mesmo browser e mostra que o escopo da Guest identity ainda não está
formalizado.

## 5. Current guest claim flow

```text
/join
→ sessionStorage remembers one tripId
→ Guest contributes
→ Google/Magic Link
→ /login detects User via /v1/me
→ POST /v1/trips/:tripId/claim
→ resolve guest cookie
→ claim every active Trip for that GuestIdentity
→ add userId to same TripParticipant
→ revoke all GuestSessions
→ return to remembered Trip
```

Pontos bons:

- preserva `TripParticipant.id` e, por consequência, prioridades/perfis/autoria;
- rejeita claim da mesma `GuestIdentity` por outro User;
- revoga sessões Guest;
- o fluxo existe para Magic Link e OAuth porque converge em `/login`.

Lacunas críticas:

1. O `:tripId` do endpoint não é validado nem usado; o command claims todas as Trips.
2. Cada Trip usa transação própria; falha intermediária deixa claim parcial.
3. Duas callbacks/abas podem competir por revisão e produzir resultado parcial/conflito.
4. Se o User já é participante da mesma Trip, o `@@unique([tripId,userId])` pode falhar; não há
   regra de merge entre participantes.
5. `sessionStorage` guarda só um `tripId` e pode ser sobrescrito.
6. Se a GuestIdentity não possui Trip ativa, o estado claimed não é persistido.
7. O cookie Guest é revogado no servidor, mas não é limpo no response.
8. Não há idempotency key ou resultado estável para retries.

Conclusão: o claim atual é um tracer bullet funcional, não uma operação segura de identidade.

## 6. Current onboarding behaviour

Não há `Onboarding`, `OnboardingState`, versão, timestamps ou precondição server-side. O que existe é
orientação contextual distribuída em copy/empty states. A rota `/trips/new` combina formulário,
preview, chamada pré-auth de Ambla e dialog de autenticação.

O onboarding descrito nos docs canônicos é contextual, mas ainda não foi materializado como política.

## 7. Current invitation behaviour

Existe apenas convite bearer/link-based:

- token URL: 32 bytes aleatórios (256 bits), hash no banco;
- código digitável: 8 caracteres em alfabeto de 32 símbolos (~40 bits), hash no banco;
- permission default: `PARTICIPATE`;
- expiração opcional e revogação;
- reutilizável enquanto ativo;
- rate limit de join por IP em memória;
- qualquer detentor pode escolher nickname e adquirir a permissão.

Não existe convite identity-bound, prova de email, one-time redemption, limite de usos ou registro de
destinatário. O token/código é, portanto, uma **capability credential para entrar**, não identidade.

## 8. Current authorization model

O backend está bem orientado: `requireActor` resolve credencial; `requireAccess` localiza
`TripParticipant`; `permissionsFor` aplica `VIEW | PARTICIPATE | EDIT` mais Owner. A posse de ID não
concede acesso (`packages/application/src/trips.ts:397-425`).

Matriz atual:

| Trip action | VIEW | PARTICIPATE | EDIT | Owner |
|---|---:|---:|---:|---:|
| read | yes | yes | yes | yes |
| own priority | no | yes | yes | yes |
| Inbox contribution | no | yes | yes | yes |
| own Trip profile | no | yes | yes | yes |
| official plan | no | no | yes | yes |
| bookings / Trip profile | no | no | yes | yes |
| participants / sharing / administration | no | no | no | yes |

Essa matriz depende da participação na Trip, não de Guest versus User. Isso já implementa o
princípio “same product, different capabilities” dentro de uma Trip.

Lacuna: a API retorna `permissions`, mas o schema tipado de `TripDetail` e a UI não as consomem. As
páginas continuam renderizando ações que podem resultar em 403. Também não há capabilities de
escopo de produto, como criar Trip adicional, sincronizar ou recuperar.

## 9. Current frontend identity and 401 behaviour

- `/v1/me` só responde para User registrado; Guest recebe 401;
- landing redireciona apenas User para `/home`;
- rotas de produto não possuem guard central/middleware;
- cada página faz requests e decide localmente como reagir;
- somente 401/403 de chamadas `/v1/me` limpam snapshots offline;
- 401 de outras rotas não restaura intent nem encaminha a login/join;
- `/home` e `/trips` aceitam Guest no backend, mas a apresentação não conhece explicitamente seu
  estado.

O resultado é a proliferação conceitual que a feature quer evitar: checks locais de User/Guest e
falhas silenciosas por página.

## 10. Domain model — vocabulário proposto

As definições abaixo são recomendações para o grill; ainda não alteram `CONTEXT.md`.

| Termo | Definição proposta | Evitar |
|---|---|---|
| Visitor | Browser sem credencial AMBLA válida. Não é Actor. | anonymous user |
| GuestIdentity | Identidade pseudônima AMBLA sem conta registrada, preservável através de Trips. | Guest User |
| Registered User | `User` global AMBLA associado a um `AuthUser`. | authenticated user |
| AuthUser | Identidade técnica registrada gerida pelo Better Auth. | User AMBLA |
| Actor | Sujeito efetivo de um comando: `GuestActor` ou `UserActor`. | session, participant |
| GuestSession | Credencial técnica bearer que autentica uma GuestIdentity em um browser/device context. | GuestIdentity |
| AuthSession | Credencial técnica Better Auth que autentica um AuthUser. | User |
| TripParticipant | A mesma pessoa representada dentro de uma Trip, com acesso e ownership. | account |
| EntryIntent | Razão preservada para entrar: plan-trip, accept-invite, return-to-product. | route |
| OnboardingProgress | Versão de onboarding concluída por uma identidade e momento de conclusão. | UI step state |
| Capability | Ação que o backend declara disponível no contexto atual; pode compor policy global e Trip policy. | feature flag |
| IdentityUpgrade | Associação transacional de GuestIdentity a User, preservando participantes e contexto. | signup, ownership transfer |

Respostas às ambiguidades:

- Guest é tecnicamente autenticado por uma GuestSession, mas não possui conta registrada.
- `authenticated` sozinho é proibitivamente ambíguo; usar `hasValidSession`, `isGuestActor` ou
  `hasRegisteredAccount` conforme a pergunta.
- GuestSession representa uma credencial de browser/device, não a pessoa nem a participação.
- aceitar convite cria/reutiliza um `TripParticipant` somente após validar a capability credential.
- claim não deve “transferir ownership”; deve associar identidades e preservar/mesclar
  participações segundo regra explícita.

## 11. Proposed Experience State model

Não persistir enum de tela como fonte de verdade. Resolver uma projeção:

```ts
type ExperienceContext = {
  actor: Visitor | GuestActor | UserActor;
  registration: "VISITOR" | "GUEST" | "REGISTERED";
  onboarding: { required: boolean; currentVersion: number; completedVersion?: number };
  entryIntent?: EntryIntent;
  capabilities: CapabilitySnapshot;
  destination: string;
};
```

Estados como `GUEST_NEEDS_ONBOARDING` são derivados dessa projeção, não entidades persistidas.

Seam recomendado: módulo profundo de Application, exposto por uma query HTTP única para o web
shell. Ele recebe a resolução de credenciais da API, consulta onboarding/capabilities e devolve um
snapshot. Não deve viver em Next middleware: o middleware não é fonte de domínio, complicaria a
sessão cross-origin e duplicaria regras do Fastify.

## 12. Proposed Onboarding model

Um motor, jornadas contextuais:

```text
OnboardingPolicy.resolve(actor, entryIntent, completedVersion)
→ required steps
→ resume destination
```

Recomendação:

- registry de versões em código, testável;
- `onboardingVersion` e `onboardingCompletedAt` persistidos em `GuestIdentity` e `User`;
- estado visual de step permanece local;
- completion é comando server-side idempotente;
- IdentityUpgrade carrega o maior progresso válido do Guest para User;
- Guest já onboarded não repete tudo após registrar; recebe apenas delta de versão/contexto;
- intent escolhe composição, não cria engines separadas.

Onboarding não deve pedir localização, ensinar todo o produto ou preceder qualquer valor que possa
ser mostrado com segurança.

## 13. Proposed Capability model

Não substituir `TripPolicy`. Compor dois níveis:

```text
ExperienceCapabilities (identity/product scope)
+
TripPermissionMatrix (participant/trip scope)
=
CapabilitySnapshot returned by backend
```

Matriz inicial para discussão:

| Capability | Guest | Registered | Motivo/gate natural | Policy |
|---|---:|---:|---|---|
| create first Trip | yes | yes | valor inicial | identity + quota |
| read/edit first owned Trip | yes | yes | produto real | TripPolicy |
| priorities/Inbox/preferences | yes | yes | colaboração real | TripPolicy |
| create additional Trip | decision | yes | persistência/abuso | experience policy |
| invite people | decision | yes | continuidade/collaboration | TripPolicy + experience |
| manage participants/share | decision | yes | poder administrativo | TripPolicy + experience |
| cross-device recovery | no | yes | requer identidade recuperável | experience policy |
| account recovery/history | no | yes | requer identidade recuperável | experience policy |
| AI/manual planning | quota-limited | yes | produto útil sem AI | provider + experience |

O backend calcula; a UI usa o mesmo snapshot para esconder, adaptar, explicar ou abrir conversion
gate. Feature flags continuam operacionais, nunca autorização.

## 14. Proposed Guest → User conversion

Criar um módulo profundo `IdentityUpgrade` (nome provisório) fora do atual command gigante de Trip.

Interface candidata:

```ts
upgradeIdentity({ guestCredential, registeredUserId }): Promise<{
  status: "upgraded" | "already-upgraded";
  affectedTripIds: string[];
  participantIds: string[];
}>;
```

O módulo deve esconder em **uma transação**:

1. lock de GuestIdentity e participantes;
2. validação de credencial ainda ativa e vinculada à identidade;
3. claim compare-and-set;
4. detecção/merge de participante duplicado por Trip;
5. preservação dos IDs canônicos escolhidos;
6. transferência de onboarding/preferências aplicáveis;
7. revogação de todas as GuestSessions;
8. revisões/ChangeRecords somente para Trips realmente alteradas;
9. resultado idempotente para callback/retry/múltiplas abas;
10. emissão pós-commit de invalidações.

O `TripWorkspace.applyMutation` atual é o seam errado porque a operação é identity-scoped e pode
atravessar várias Trips.

## 15. Better Auth Anonymous comparison

Pesquisa primária registrada separadamente em
[Better Auth Anonymous comparison](../research/better-auth-anonymous-comparison.md).

Decisão preliminar: **EVOLVE** o `AMBLA GuestSession`. O modelo AMBLA preserva a separação canônica
entre credencial, GuestIdentity e TripParticipant e mantém autorização no domínio. Better Auth deve
continuar responsável por contas registradas; integração pontual só deve ocorrer se reduzir risco
técnico sem converter a identidade anônima do provider em verdade de domínio.

## 16. Proposed Invite model

Manter dois conceitos explícitos:

- `LINK_BASED`: bearer capability, reutilizável/revogável, nickname permitido;
- `IDENTITY_BOUND`: futuro convite com destinatário e prova de email antes de conceder identidade.

Para V1, link-based é compatível com a promessa atual se o usuário compreender que forwarding
transfere a capacidade de entrar. Recomenda-se adicionar uso/aceites observáveis, opção de expiração
default, rotação/revogação clara e reuso da mesma GuestIdentity ao entrar em outra Trip.

## 17. Guest lifecycle and cleanup policy

Proposta operacional:

```text
active credential: idle 30d / absolute 90d
expired credential: inaccessible immediately
unclaimed Guest Trip: soft-expire after configurable retention
warning/recovery window: product decision
cleanup: scheduled, idempotent, observable
claimed data: follows registered User/Trip retention
```

Não apagar contribuições históricas necessárias à integridade da Trip. Separar:

- credencial expirada;
- identidade não mais recuperável;
- Trip soft-expired;
- conteúdo elegível para purge/anonymization.

## 18. Security analysis

| Threat | Current state | Required control |
|---|---|---|
| GuestSession fixation | server generates token after join | rotate on privilege/context transition; never accept client token |
| stolen guest cookie | bearer grants GuestIdentity powers | Secure/HttpOnly, finite TTL, revoke/logout, sensitive-action gates |
| cross-browser claim hijack | requires auth + guest cookie | bind claim to active credential, CSRF, transaction, audit |
| CSRF | current API blocks missing/untrusted Origin for cookie mutations | retain and test claim specifically |
| privilege escalation | policy is server-side | capability snapshot must never replace command policy |
| duplicate participant | DB uniqueness detects but command does not resolve | explicit merge/collision invariant |
| invite leakage/forwarding | bearer design | clear product semantics, revoke/expiry, no token logs/referrer leakage |
| replay/multiple callbacks | claim lacks idempotency seam | compare-and-set + stable replay result |
| multiple tabs | per-Trip transactions race | row locks/CAS + one identity transaction |
| stale capabilities | snapshot can age | recheck every backend command |
| logout/session replacement | no Guest logout UI/command | revoke credential and clear cookie/cache |
| orphan resources | no cleanup | scheduled lifecycle policy |
| raw secrets in observability | redaction exists | retain negative tests for invite/guest/magic tokens |

## 19. Architecture seams (codebase-design)

### 19.1 ActorContext

Deepens technical resolution now split between `/v1/me`, `requireActor` and page-local checks.
Interface returns current Actor facts; implementation hides Better Auth, cookie parsing and User
materialization. Dependency: local-substitutable database/session adapters.

### 19.2 ExperiencePolicy

Pure/application module deriving registration, onboarding requirement, entry continuation and
experience capabilities. Small interface; rules tested as behavior. It must not perform HTTP
redirects.

### 19.3 OnboardingPolicy

Pure version registry plus persistence port. Hides journey composition and version migration.

### 19.4 IdentityUpgrade

Identity-scoped transactional module. Highest leverage/risk seam. Production Prisma adapter plus
real-PostgreSQL tests; in-memory adapter only for fast application scenarios.

### 19.5 InvitationAcceptance

Deepens validation, existing-actor reuse, identity-bound versus link-based rules and participant
deduplication now embedded in the 3k-line `trips.ts`.

### Deletion test

Deleting any module above would redistribute credential/onboarding/collision logic across Fastify,
Trip commands and Next pages. Portanto, são módulos profundos; um helper que apenas reexporte checks
locais não seria.

## 20. Migration and backward compatibility

1. Adicionar onboarding fields nullable; ausência significa “não concluído”, sem bloquear rotas até
   o resolver estar ativo.
2. Introduzir Actor/Experience endpoint sem remover `/v1/me` imediatamente.
3. Fazer UI consumir `CapabilitySnapshot`; policies existentes permanecem fonte de segurança.
4. Permitir criação de primeira Trip por Guest por novo command, preservando criação registrada.
5. Migrar claim para `IdentityUpgrade`; manter endpoint antigo como adapter temporário.
6. Tratar GuestIdentities múltiplas existentes e participantes duplicados antes de constraint nova.
7. Só então habilitar gates e onboarding como precondição.
8. Implantar cleanup em modo report-only antes de qualquer purge material.

Rollback: campos e endpoint novos são aditivos; manter leitura antiga durante rollout. Claim e
cleanup exigem expand-contract e recovery point por serem alto risco.

## 21. Relationship with passwordless audit

| Finding | Classification | Current evidence |
|---|---|---|
| concurrent AMBLA User creation | **BLOCKER** | find-then-create race in `application/identity.ts:17-29` |
| current guest claim | **BLOCKER** | multi-Trip, non-atomic, no collision/idempotency policy |
| uniform 401 recovery | **PREREQUISITE** | only `/v1/me` centrally affects identity/cache |
| logout | **PREREQUISITE** | Better Auth route exists; no product UI; no Guest revoke flow |
| alternate Magic Link endpoint | **PREREQUISITE** | wildcard exposes Better Auth `/sign-in/magic-link` outside custom limiter |
| rate limiting | **PREREQUISITE** | fixed-window in process; join/auth limits can reset per instance |
| IP/proxy trust | **PREREQUISITE** | Fastify is created without explicit `trustProxy` |
| AUTH_SECRET | parallel operational gate | production fail-fast exists |
| development mailbox | unrelated to model; operational | Resend adapter exists for production config |

## 22. Test strategy

### Unit — domain/application

- vocabulary/invariants of Actor, GuestIdentity and TripParticipant;
- ExperiencePolicy state table;
- onboarding version/delta rules;
- capability matrix;
- participant collision policy;
- lifecycle/retention calculations.

### Integration — real PostgreSQL

- Visitor → Guest creates identity/session/owner/Trip atomically;
- claim locks, merges, revokes and preserves onboarding in one transaction;
- retries, duplicate callbacks and concurrent claims;
- same User already participant;
- Guest with multiple Trips;
- expired/revoked credential;
- cleanup report-only and purge boundaries;
- uniqueness and migration upgrade from current schema.

### API — Fastify

- Actor/Experience query for Visitor, Guest and User;
- all capabilities rechecked on command;
- CSRF and rate limits on creation/join/claim;
- invite invalid/expired/revoked/forwarded;
- 401/403/RFC 9457 behavior;
- guest logout and cookie clearing.

### E2E — real Web + API + PostgreSQL

- landing → Guest onboarding → first Trip → reload;
- Guest manual planning and denied gated action;
- Magic Link and Google upgrade preserving exact URL/Trip/action;
- invite → new Guest, existing Guest, User;
- multiple tabs/callbacks;
- logout, expired session, offline/stale state;
- keyboard, screen reader, reduced motion and canonical breakpoints.

## 23. Risks

1. Confundir technical authentication com registration e reintroduzir `if (!user)` espalhado.
2. Colocar capabilities somente no frontend.
3. Forçar claim multi-Trip dentro de uma transação centrada em Trip.
4. Perder uma participação ao “deduplicar” User/Guest sem regra de precedência.
5. Tornar onboarding uma segunda fonte de autorização.
6. Apagar Trips Guest sem recovery/report-only.
7. Usar Better Auth Anonymous como Domain model e acoplar TripParticipant ao provider.
8. Expor um Guest tão limitado que a promessa de valor seja falsa.

## 24. Open product decisions — ordem do grill

1. **Resolved — PI-001:** uma GuestIdentity pode manter uma Guest-created Trip recuperável/reivindicável e participar
   de múltiplas Trips por convite. Ver `progressive-identity-decisions.md`.
2. **Resolved — PI-002/PI-003:** slot, retenção e recuperação.
3. **Resolved — PI-005:** Guest owner pode convidar uma pessoa para sua Guest-created Trip.
4. **Resolved — PI-007:** conclusão e delta contextual de onboarding.
5. **Resolved — PI-010/PI-011/PI-012:** upgrade identity-wide, colisão e proveniência.
6. **Resolved — PI-006:** convites V1 continuam link-based.
7. **Resolved — PI-008:** Guest recebe uma pequena cota interna de AI e planejamento manual.

Decisões complementares estabilizadas no mesmo grill: escopo browser-profile da GuestIdentity
(PI-004), gate da Trip adicional (PI-009), recuperação após expiração (PI-013) e logout Guest
(PI-014). Ver `progressive-identity-decisions.md`.

## 25. Decision records — recomendações preliminares

### D1 — Preserve AMBLA GuestSession

**Current state:** domínio e autorização já distinguem credencial, identidade e participação.  
**Problem:** lifecycle e product entry são incompletos.  
**Options considered:** keep unchanged, evolve, integrate provider anonymous, replace.  
**Recommended option:** **EVOLVE**.  
**Trade-offs:** mais código AMBLA, mas menor vendor coupling e sem violar o modelo canônico.  
**Code affected:** auth/application/database/API/web shell.  
**Tests affected:** identity, lifecycle, claim, API e E2E.

### D2 — Derive experience state

**Current state:** checks locais e `/v1/me` User-only.  
**Problem:** estado de experiência fragmentado.  
**Options considered:** Next middleware, enum persistido, application resolver.  
**Recommended option:** projeção central em Application exposta pela API.  
**Trade-offs:** uma consulta de composição adicional; em troca, uma fonte coerente para o shell.  
**Code affected:** application, API contract, root/product shells.  
**Tests affected:** state table, HTTP, navigation E2E.

### D3 — Compose capabilities, do not replace TripPolicy

**Current state:** Trip permissions são sólidas; product capabilities não existem.  
**Problem:** Guest/User gates não cabem apenas em participação de Trip.  
**Options considered:** boolean guest, one giant matrix, two composed policy scopes.  
**Recommended option:** ExperienceCapabilities + existing TripPermissionMatrix.  
**Trade-offs:** dois níveis explícitos; evita uma matriz global acoplada.  
**Code affected:** domain/application/contracts/UI.  
**Tests affected:** capability matrix e negative API cases.

### D4 — Identity-scoped transactional upgrade

**Current state:** loop de transações por Trip.  
**Problem:** partial failure, retries e duplicates.  
**Options considered:** patch current loop, saga, single DB transaction.  
**Recommended option:** módulo identity-scoped em uma transação PostgreSQL.  
**Trade-offs:** transação mais ampla e seam novo; corretude e idempotência muito superiores.  
**Code affected:** application port, Prisma adapter, claim endpoint/callback.  
**Tests affected:** concurrency, idempotency, multi-Trip, rollback.

## 26. Recommended architecture

```text
Public / Product shell
        │
        ▼
GET ExperienceContext
        │
        ├── ActorContext
        ├── OnboardingPolicy
        ├── ExperienceCapabilities
        └── resume destination
        │
        ▼
Same Trip surfaces
        │
        ▼
REST command
        │
        ├── Experience policy (product-scope)
        └── TripPolicy (trip-scope)
        │
        ▼
Domain/Application behavior

Guest → registered
        │
        ▼
IdentityUpgrade
        │ single PostgreSQL transaction
        ├── GuestIdentity claim
        ├── participant merge/preservation
        ├── onboarding preservation
        ├── GuestSession revocation
        ├── Trip revisions/history
        └── post-commit invalidation
```

Esta discovery não autoriza implementação. O próximo passo é o grill, uma decisão por vez; depois,
e somente depois das decisões estabilizadas, a iniciativa pode seguir para spec e tickets.
