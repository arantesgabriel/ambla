# Better Auth Anonymous vs. AMBLA GuestSession

**Data da pesquisa:** 2026-08-23

**Better Auth efetivamente resolvido:** `1.7.1`

**Decisão:** **EVOLVE** — preservar o `GuestSession` como mecanismo de identidade guest da AMBLA, endurecer seu ciclo de vida e sua operação, e **não** integrar o plugin Anonymous neste momento.

## Resumo executivo

O plugin Anonymous do Better Auth 1.7.1 resolve bem o caso genérico “criar um usuário autenticado sem PII e depois transferir seus dados para uma conta”. Ao entrar anonimamente, ele cria um registro no modelo `user`, atribui email temporário, marca `isAnonymous: true`, cria uma sessão Better Auth padrão e instala seu cookie. Durante Google, Magic Link e outros fluxos reconhecidos, um hook recebe o usuário anônimo e o novo usuário registrado para que a aplicação transfira dados; por padrão, o registro anônimo é apagado depois do hook. ([fonte oficial do código 1.7.1](https://github.com/better-auth/better-auth/blob/v1.7.1/packages/better-auth/src/plugins/anonymous/index.ts); [documentação oficial](https://better-auth.com/docs/plugins/anonymous))

Esse não é o mesmo problema que a AMBLA modela. Na AMBLA, guest não é um `User` com flag; é uma `GuestIdentity` sem conta, cuja autoridade vem exclusivamente de um `TripParticipant` e cuja conversão precisa preservar o mesmo `TripParticipant.id`, autoria, prioridades e histórico. Essa distinção é canônica em [`Domain_Model.md`](../domain/Domain_Model.md) (linhas 652–737) e a arquitetura limita o Better Auth à autenticação de contas registradas, deixando guest auth com o `AMBLA GuestSession` ([`Tech_Stack_Architecture.md`](../architecture/Tech_Stack_Architecture.md), linhas 333–431).

Adotar Anonymous “como está” deslocaria a identidade guest para `AuthUser`, exigiria reescrever a resolução de ator e a conversão, acrescentaria email sintético ao inventário e, principalmente, faria a preservação do participante depender de um hook posterior à criação da nova sessão. O benefício de reutilizar sessão/cookie e a ponte pronta para OAuth/Magic Link não compensa essa perda de alinhamento, nem o custo de migração e acoplamento.

A opção recomendada é **EVOLVE**: manter a fronteira atual e corrigir problemas operacionais observados — renovação com escrita em toda resolução, cookie não removido após claim, ausência de limpeza periódica explícita, vínculo frouxo entre `:tripId` e a sessão no endpoint de claim e experiência multi-trip limitada por um único cookie trip-scoped.

## Escopo e método

Foram inspecionados:

- manifesto, lockfile e pacote instalado;
- especificações canônicas de domínio, arquitetura e NFR;
- modelos de domínio e Prisma;
- criação, resolução, renovação, revogação e claim de guest;
- integração HTTP e restauração do fluxo no browser;
- testes unitários, API e E2E existentes;
- documentação, código-fonte e release oficiais do Better Auth, fixados no tag `v1.7.1` sempre que o comportamento dependia da versão.

Nenhuma fonte secundária foi usada para afirmações externas.

## Baseline efetivo da AMBLA

### Versão e configuração

O manifesto aceita `better-auth ^1.4.18`, mas o lockfile resolve `1.7.1` para API e web ([`apps/api/package.json`](../../apps/api/package.json), linha 25; [`pnpm-lock.yaml`](../../pnpm-lock.yaml), linhas 101–103 e 132–134). A comparação, portanto, usa **1.7.1**, não 1.4.x nem documentação beta 1.8.

O runtime atual:

- usa Prisma/PostgreSQL com `transaction: false` no adapter;
- habilita somente Google (quando configurado) e Magic Link;
- desabilita password;
- mantém sessão Better Auth DB-backed, sem cookie cache, com refresh a cada 12 horas;
- configura cookies `HttpOnly`, `SameSite=Lax` e `Secure` em produção.

Fonte local: [`apps/api/src/auth.ts`](../../apps/api/src/auth.ts), linhas 71–128.

### Modelo de identidade atual

```text
Better Auth AuthUser ──mapeia──> AMBLA User ──participa como──> TripParticipant

GuestIdentity ──participa como──> TripParticipant
      │                                  │
      └──────── GuestSession ────────────┘
```

As responsabilidades estão separadas:

- `AuthUser`: identidade técnica do Better Auth, não um `User` AMBLA nem participante ([`schema.prisma`](../../packages/database/prisma/schema.prisma), linhas 20–50).
- `User`: identidade global registrada; o código de domínio proíbe tratá-la como participante ([`user.ts`](../../packages/domain/src/user.ts), linhas 4–20).
- `GuestIdentity`: identidade sem conta, claimable uma única vez por um `User` ([`guest-identity.ts`](../../packages/domain/src/guest-identity.ts), linhas 3–42).
- `TripParticipant`: identidade situada na viagem, associada a `User` ou `GuestIdentity`, com permissão e estado próprios ([`participant.ts`](../../packages/domain/src/participant.ts), linhas 9–84).
- `GuestSession`: capability autenticadora trip/participant-scoped, com `tokenHash`, expiração idle/absoluta e revogação ([`guest-session.ts`](../../packages/domain/src/guest-session.ts), linhas 4–69; [`schema.prisma`](../../packages/database/prisma/schema.prisma), linhas 306–322).

### Fluxo atual

No join, a aplicação valida o `TripShareLink`, cria `GuestIdentity`, `TripParticipant` e `GuestSession` na mesma mutação, devolve o segredo uma vez e persiste apenas seu hash ([`trips.ts`](../../packages/application/src/trips.ts), linhas 2151–2193). A API o envia em `ambla.guest_session`, `HttpOnly`, `SameSite=Lax`, `Secure` em produção e com `Max-Age` de 90 dias ([`http.ts`](../../apps/api/src/http.ts), linhas 65–76; [`trips.ts`](../../apps/api/src/trips.ts), linhas 620–625).

Na autorização, a API tenta primeiro uma conta registrada; na ausência dela, resolve o cookie guest, procura por hash, verifica sessão e participante ativos e deriva o ator da `GuestIdentity` ([`http.ts`](../../apps/api/src/http.ts), linhas 32–48; [`trips.ts`](../../packages/application/src/trips.ts), linhas 2315–2355). Assim, permissão continua sendo política de `TripParticipant`, como exigem os NFRs ([`Non_Functional_Requirements.md`](../nfr/Non_Functional_Requirements.md), linhas 433–449).

Após Google ou Magic Link, o browser usa simultaneamente a sessão registrada e o cookie guest para chamar `/claim`; a aplicação associa o `User` à `GuestIdentity`, preserva o participante e revoga as sessões guest ([`apps/api/src/trips.ts`](../../apps/api/src/trips.ts), linhas 636–645; [`packages/application/src/trips.ts`](../../packages/application/src/trips.ts), linhas 660–698). O retorno de intenção é mantido em `sessionStorage` e repetido se o claim falhar ([`apps/web/lib/auth.ts`](../../apps/web/lib/auth.ts), linhas 116–134).

## O que o Better Auth Anonymous 1.7.1 realmente oferece

### Criação e persistência

`POST /sign-in/anonymous` rejeita uma segunda entrada anônima quando já existe sessão anônima. Caso contrário, gera um email temporário, cria um **Better Auth user** com `emailVerified: false` e `isAnonymous: true`, cria uma sessão padrão e instala o cookie de sessão ([código oficial 1.7.1, criação](https://github.com/better-auth/better-auth/blob/v1.7.1/packages/better-auth/src/plugins/anonymous/index.ts#L108-L180)). O único campo de schema adicionado pelo plugin ao usuário é `isAnonymous`; não há entidade própria equivalente a `GuestIdentity` ou vínculo nativo com um recurso/participante ([documentação oficial, schema](https://better-auth.com/docs/plugins/anonymous#schema)).

O Better Auth usa sessão tradicional baseada em cookie; com banco configurado, o cookie principal identifica uma linha de sessão que contém `token`, `userId` e `expiresAt`, com renovação controlada por `expiresIn`/`updateAge` ([documentação oficial de sessões](https://better-auth.com/docs/concepts/session-management#session-table)). O plugin Anonymous reutiliza exatamente essa sessão; ele não declara armazenamento hash-only específico para guest.

**Inferência de segurança:** adotar a sessão Anonymous sem uma adaptação adicional não satisfaz o contrato AMBLA “guest token armazenado hashed”. A AMBLA exige hash em banco ([`Non_Functional_Requirements.md`](../nfr/Non_Functional_Requirements.md), linhas 433–443), enquanto o schema central do Better Auth persiste o próprio `token` e o plugin apenas adiciona `isAnonymous` ao usuário ([documentação oficial do banco](https://better-auth.com/docs/concepts/database#session); [documentação oficial Anonymous](https://better-auth.com/docs/plugins/anonymous#schema)).

### Linking/conversão

O plugin reconhece respostas de sign-in/sign-up, callback social, verificação de Magic Link, Email OTP, One Tap, Passkey, telefone e verificação de email. Quando detecta uma nova sessão registrada e ainda encontra a sessão anônima, chama `onLinkAccount({ anonymousUser, newUser })` para a aplicação transferir seus dados ([código oficial 1.7.1, matcher e hook](https://github.com/better-auth/better-auth/blob/v1.7.1/packages/better-auth/src/plugins/anonymous/index.ts#L290-L399)). Para OAuth, também carrega o id anônimo no estado server-side, cobrindo callbacks que retornam sem o cookie original ([código oficial 1.7.1, resolução e estado OAuth](https://github.com/better-auth/better-auth/blob/v1.7.1/packages/better-auth/src/plugins/anonymous/index.ts#L35-L82)).

Isso é **transferência entre dois usuários de autenticação**, não claim de uma identidade de domínio. A nova sessão já existe quando o callback é executado. Depois do callback, o usuário anônimo é apagado por padrão; se essa limpeza falhar, o plugin registra o erro e continua ([código oficial 1.7.1, callback e cleanup](https://github.com/better-auth/better-auth/blob/v1.7.1/packages/better-auth/src/plugins/anonymous/index.ts#L366-L417)). `disableDeleteAnonymousUser` impede tanto a exclusão automática quanto o endpoint self-service de exclusão ([documentação oficial](https://better-auth.com/docs/plugins/anonymous#disabledeleteanonymoususer)).

### Cookies e autoridade

O plugin usa o mesmo cookie/sessão do Better Auth para usuários anônimos e registrados. Cookies Better Auth guardam o identificador opaco assinado da sessão; atributos podem ser configurados globalmente ([documentação oficial de cookies](https://better-auth.com/docs/concepts/cookies)). O plugin não conhece `TripParticipant`, nível de acesso, estado de participação, share link ou política de viagem; qualquer autorização desses conceitos continuaria integralmente na AMBLA.

## Comparação

| Dimensão | AMBLA GuestSession atual | Better Auth Anonymous 1.7.1 | Consequência para AMBLA |
|---|---|---|---|
| Lifecycle | Nasce somente após um share link válido; estados `ACTIVE/REVOKED/EXPIRED`; 30 dias idle e 90 absolutos. | Nasce por endpoint genérico de sign-in anônimo; segue lifecycle da sessão Better Auth; usuário pode ser apagado explicitamente ou após link. | O lifecycle AMBLA expressa o contexto de viagem; o genérico precisaria de novas políticas e hooks. |
| Semântica de identidade | `GuestIdentity` é distinta de `User` e de `TripParticipant`. | Guest é um Better Auth `user` com `isAnonymous`. | Integração direta viola a linguagem canônica “Guest não é User com flag”. |
| Persistência | Tabelas próprias guardam identidade, vínculo trip/participant, hash, revogação e timestamps. | Reusa `user` e `session`; acrescenta `isAnonymous` ao usuário. | Exigiria migration em `AuthUser`, mapeamento adicional e manutenção paralela do domínio de qualquer forma. |
| Linking/conversão | Claim associa `User`, preserva o mesmo participante e revoga sessões em mutação de aplicação. | Hook recebe usuário anônimo e novo usuário; aplicação transfere dados; anônimo é apagado por padrão. | O plugin não remove a lógica difícil: preservar participantes, autoria e invariantes continua sendo responsabilidade AMBLA. |
| Atomicidade | Persistência de cada Trip é transacional, mas claim que alcance múltiplas Trips itera transações separadas. | Hook roda depois que a nova sessão existe; cleanup do anônimo é posterior e best-effort. | Nenhuma opção entrega atomicidade fim a fim pronta; Anonymous acrescenta uma segunda fronteira de consistência. |
| Cookies | Cookie guest separado permite coexistir com a sessão registrada durante claim; segredo é conferido por hash. | Um cookie Better Auth muda de sessão anônima para registrada; OAuth tem fallback via estado server-side. | Anonymous simplifica a ponte OAuth, mas perde a coexistência explícita que o claim atual usa. |
| Compatibilidade com `AuthUser/User/TripParticipant` | Alinhamento direto com o modelo canônico. | O runtime atual trataria qualquer sessão Better Auth como registrada e criaria `User`; não discrimina `isAnonymous`. | Não é plug-and-play; exige reescrever `currentUser`, `requireActor`, repositórios e testes. |
| Segurança | Token guest de alta entropia armazenado como hash; revogação e autorização trip-scoped. | Sessão padrão Better Auth, cookie assinado, DB-backed e revogável; sem hash-only guest documentado. | O mecanismo atual atende melhor ao requisito AMBLA específico de hash-at-rest e least authority. |
| Migração | Nenhuma substituição de dados. | Alterar schema `AuthUser`; migrar sessões/guests ativos; decidir emails sintéticos; preservar claims em andamento; compatibilizar cookies. | Custo alto e rollout dual-read/dual-cookie seria necessário para evitar logout/perda de acesso. |
| Vendor coupling | Better Auth só autentica contas registradas; guest/domain continuam portáveis. | Guest lifecycle, linking e cleanup ficam presos a endpoints/hooks internos do plugin. | Aumenta acoplamento exatamente na fronteira de identidade de domínio. |
| Testabilidade | Domínio puro e repositório em memória testam join/claim sem framework; API/DB/E2E cobrem limites. | Testes de conversão passam a exigir hooks e contexto Better Auth além do domínio. | Piora isolamento; ainda seriam necessários todos os testes de domínio existentes. |
| Observabilidade | ChangeRecord explicita join/claim; hoje a renovação também gera registro em toda resolução. | Logger interno reporta falha de cleanup; restante depende de hooks/telemetria da aplicação. | O atual é mais controlável, mas precisa separar auditoria de negócio de manutenção de sessão. |
| Cleanup | Claim revoga; purge de conta remove sessões relacionadas; não foi localizado job periódico de expiradas/revogadas. | Endpoint pode apagar usuário anônimo; link apaga por padrão, com falha de cleanup apenas logada. | Ambos exigem política explícita de retenção, métricas e reconciliação. |

## Compatibilidade detalhada com as invariantes AMBLA

### `AuthUser`

Hoje ele representa somente uma identidade registrada do Better Auth e possui relação opcional 1:1 com `User` ([`schema.prisma`](../../packages/database/prisma/schema.prisma), linhas 20–34). Anonymous exige adicionar `isAnonymous` e criar `AuthUser`s que **não** devem estabelecer `User`. Contudo, `currentUser()` transforma toda sessão Better Auth válida em usuário AMBLA e infere “magic-link” quando não encontra uma conta Google ([`auth.ts`](../../apps/api/src/auth.ts), linhas 170–185 e seguintes). Sem uma nova união discriminada de identidade, um guest Anonymous seria erroneamente promovido a `User` registrado.

### `User`

Criar um `User` AMBLA para cada sessão anônima contraria a definição canônica e contaminaria o inventário com emails artificiais. Manter `AuthUser` anônimo sem `User` é tecnicamente possível, mas cria uma regra adicional em toda fronteira que hoje assume “sessão Better Auth válida = conta registrada”.

### `GuestIdentity`

Ela ainda seria necessária mesmo com o plugin, porque contém o estado de claim e é a identidade permitida do `TripParticipant`. Substituí-la por `AuthUser.isAnonymous` seria **REPLACE** do modelo de domínio, não simples integração, e contradiz explicitamente [`Domain_Model.md`](../domain/Domain_Model.md), linha 668.

### `TripParticipant`

O plugin não oferece equivalente. `onLinkAccount` teria de localizar todos os participantes do `AuthUser` anônimo, associá-los ao novo `User`, resolver colisões `@@unique([tripId, userId])`, preservar ids e revogar capacidades. Essa é a mesma lógica central que já existe; movê-la para um hook de provider reduziria a clareza arquitetural.

## Segurança e consistência

### Pontos fortes do mecanismo atual

1. **Least authority:** a sessão referencia explicitamente uma Trip e um participante; o poder real continua na política do participante.
2. **Hash-at-rest:** o segredo cru só sai no join; buscas usam `hashSecret(token)` e o schema persiste `tokenHash`.
3. **Dupla prova no claim:** a API exige simultaneamente sessão registrada e capability guest.
4. **Preservação de identidade:** testes provam o mesmo `participantId`, prioridades preservadas e isolamento de outsider ([`trips.test.ts`](../../packages/application/src/trips.test.ts), linhas 140–197; [`trips.integration.test.ts`](../../apps/api/src/trips.integration.test.ts), linhas 321–385).

### Lacunas a corrigir na evolução

1. **Renovação escreve em toda resolução.** `touchGuestSession` sempre cria um novo `lastActiveAt`; a condição atual compara referências de `Date`, portanto cada request guest persiste sessão e cria `ChangeRecord` “Guest session renewed” ([`guest-session.ts`](../../packages/domain/src/guest-session.ts), linhas 58–62; [`trips.ts`](../../packages/application/src/trips.ts), linhas 2331–2347). Isso aumenta write amplification e mistura manutenção técnica com histórico da viagem. Adotar uma janela de refresh — por exemplo, a mesma cadência de 12 horas da sessão registrada — e emitir métrica técnica, não `ChangeRecord` de produto.
2. **Claim não valida o `:tripId`.** O endpoint lê o path, mas não o compara com `guest.session.tripId`; chama claim pela identidade guest e devolve o participante da sessão ([`apps/api/src/trips.ts`](../../apps/api/src/trips.ts), linhas 636–645). Vincular explicitamente request, sessão e Trip evita semântica enganosa e endurece object-level authorization.
3. **Cookie permanece após claim.** As sessões são revogadas no banco, porém a resposta não expira `ambla.guest_session`. Limpar o cookie reduz segredo residual e requests inúteis.
4. **Cleanup periódico não está explícito.** A busca local encontrou exclusão de `GuestSession` no purge de conta ([`privacy.ts`](../../packages/database/src/privacy.ts), linhas 246–255), mas não um job de retenção para expiradas/revogadas e `GuestIdentity`s órfãs. Definir janela de retenção e reconciliação.
5. **Um cookie trip-scoped limita multi-trip.** Cada novo join guest substitui `ambla.guest_session`, e o join de outra Trip cria nova `GuestIdentity`; ao mesmo tempo, o claim já foi escrito para listar todas as Trips da mesma identidade. Antes de alterar schema, decidir canonicamente se uma guest identity de browser pode participar de várias Trips. O plugin Anonymous torna a sessão global, mas não resolve a semântica de domínio; essa decisão pertence ao domain model.
6. **Atomicidade cross-Trip.** `claimGuest` itera Trips e aplica uma transação por Trip. Se uma identidade vier a abranger várias Trips, uma falha intermediária pode produzir claim parcial. A decisão multi-trip deve anteceder uma unidade de consistência explícita ou reconciliação idempotente.

## Custo relativo das opções

| Opção | Resultado | Custo | Risco | Avaliação |
|---|---|---:|---:|---|
| **KEEP** | Mantém exatamente o estado atual. | Baixo | Médio | Rejeitada: preserva write amplification, cookie residual e lacunas de cleanup/multi-trip. |
| **EVOLVE** | Mantém entidades e autoridade AMBLA; melhora lifecycle, claim, cleanup e observabilidade. | Médio | Baixo–médio | **Recomendada.** Ataca problemas reais sem reabrir o modelo de identidade. |
| **INTEGRATE** | Usa Anonymous como sessão técnica, mantendo `GuestIdentity`/`TripParticipant`. | Alto | Médio–alto | Rejeitada agora: duas representações de guest, migrations e hook de consistência sem eliminar lógica AMBLA. |
| **REPLACE** | Troca GuestIdentity/GuestSession por `AuthUser.isAnonymous` e sessão Better Auth. | Muito alto | Alto | Rejeitada: viola documentação canônica, reduz least authority e não modela participação. |

## Recomendação: EVOLVE

Preservar este limite:

```text
Better Auth = autenticação de contas registradas
AMBLA GuestSession = autenticação guest
TripParticipant policy = autorização
```

Não adicionar `anonymous()` ao runtime atual. Não criar `AuthUser` para guest. Não transferir a regra de claim para `onLinkAccount`.

Evoluir o mecanismo AMBLA em uma sequência pequena e reversível:

1. **Hardening imediato:** validar `:tripId` contra a sessão; expirar cookie após claim/revogação; tornar claim e cleanup idempotentes; adicionar negativos de cross-Trip e replay.
2. **Operação:** renovar `lastActiveAt` por janela, sem `ChangeRecord`; adicionar métricas agregadas (`guest_session_created`, `resolved`, `expired`, `revoked`, `claim_succeeded/failed`) sem token ou localização; job de cleanup com retenção documentada.
3. **Domain decision:** decidir se `GuestIdentity` é por join, por Trip ou por browser/pessoa antes de suportar multi-trip; registrar ADR se a cardinalidade mudar.
4. **Consistência:** se uma `GuestIdentity` puder alcançar várias Trips, tornar claim atomic no escopo aprovado ou implementar saga/reconciliação idempotente com estado explícito.
5. **Reavaliar Anonymous somente se o produto mudar:** considerar integração futura apenas se a AMBLA quiser uma experiência anônima global antes de qualquer Trip, aceitar `AuthUser` anônimo como identidade técnica e puder manter hash-at-rest/least-authority por adaptação comprovada.

## Riscos, premissas e perguntas abertas

### Premissas

- O lockfile é a fonte operacional da versão instalada; deploys usam `pnpm --frozen-lockfile` ou equivalente.
- A documentação canônica vigente continua superior a conveniências de provider.
- “Hash at rest” para guest permanece requisito obrigatório, não preferência.
- Esta pesquisa avalia o plugin 1.7.1; comportamento futuro deve ser revalidado antes de upgrade.

### Riscos atuais

- O range `^1.4.18` permite saltos minor amplos; a versão efetiva já é 1.7.1. Fixar política de upgrade/revisão reduz drift de comportamento de autenticação.
- O fluxo real de Google depende de cookies/origins do ambiente; os testes locais exercitam a fronteira, mas credenciais e navegadores reais ainda exigem smoke de release.
- Claim parcial só se torna material quando uma identidade guest puder abarcar várias Trips; hoje o próprio código contém sinais contraditórios sobre essa cardinalidade.

### Perguntas para domain-modeling

1. `GuestIdentity` representa uma pessoa anônima global, uma identidade por browser ou uma identidade por entrada em Trip?
2. Uma guest pode manter acesso simultâneo a mais de uma Trip antes de criar conta?
3. Após claim, `guestIdentityId` deve permanecer no participante como proveniência ou ser removido quando `userId` é associado?
4. Qual a retenção de `GuestIdentity`, sessões expiradas/revogadas e registros de claim?
5. Claim multi-trip é uma única operação de negócio ou uma série recuperável por Trip?

## Verificação executada

- `pnpm --filter @ambla/application exec vitest run src/trips.test.ts` — **21 testes passaram**, incluindo join guest, enforcement de permissão, preservação do `TripParticipant` e revogação de sessão no claim.
- `git diff --no-index --check /dev/null docs/research/better-auth-anonymous-comparison.md` — sem diagnósticos de whitespace (o status não zero é esperado porque o arquivo é novo).
- Inspeção de versão em manifesto, lockfile e pacote instalado — todos os comportamentos externos version-sensitive foram confrontados com o tag oficial `v1.7.1`.

## Fontes externas primárias

- [Better Auth Anonymous — documentação oficial v1.7](https://better-auth.com/docs/plugins/anonymous)
- [Better Auth Anonymous — código-fonte oficial no tag v1.7.1](https://github.com/better-auth/better-auth/blob/v1.7.1/packages/better-auth/src/plugins/anonymous/index.ts)
- [Better Auth — Session Management](https://better-auth.com/docs/concepts/session-management)
- [Better Auth — Database/Core Schema](https://better-auth.com/docs/concepts/database)
- [Better Auth — Cookies](https://better-auth.com/docs/concepts/cookies)
- [Better Auth — release oficial v1.7.1](https://github.com/better-auth/better-auth/releases/tag/v1.7.1)
