# AMBLA — Domain Model v0.1

## 1. Objetivo

Este documento consolida a **Fase 6 — Information Architecture & Domain Model** da AMBLA.

Ele define o modelo conceitual oficial do produto antes de qualquer decisão de:

- banco de dados;
- ORM;
- framework;
- arquitetura de serviços;
- APIs;
- estrutura de repositório;
- schema físico.

A regra central é:

> **The domain should support the product vision without exposing its complexity directly to the user.**

A AMBLA precisa suportar planejamento, colaboração, bookings, inteligência contextual, viagem ativa e road journeys com um modelo consistente, auditável e evolutivo.

---

# 2. Princípios de modelagem

## 2.1 Domain before database

Entidades e relações deste documento representam conceitos do produto.

Nem tudo precisa virar:

- tabela;
- aggregate root;
- documento;
- endpoint;
- classe.

Essas decisões ficam para a fase técnica.

---

## 2.2 Structured truth over conversational state

A fonte da verdade da viagem deve ser composta por entidades estruturadas.

Chat e mensagens da Ambla não substituem:

- Trip Items;
- Bookings;
- Constraints;
- Preferences;
- Proposals;
- Route Plans;
- Participants.

---

## 2.3 Projections are not sources of truth

Conceitos de UX como:

- Overview;
- Timeline;
- Today;
- Trip Health;
- Group Priority;
- Cost Summary;

devem ser derivados do domínio.

Eles não devem criar fontes paralelas de dados.

---

## 2.4 User control is a domain invariant

Confirmed commitments, Fixed fields e Hard Constraints não podem ser alterados silenciosamente por:

- Ambla;
- imports;
- providers externos;
- colaboração.

---

## 2.5 Private-first

Trip é privada por padrão.

O acesso só acontece por:

- Participant autorizado;
- Share Link válido;
- futura publicação explícita.

---

# 3. Mapa conceitual de alto nível

```text
                              TRIP
                                │
        ┌───────────────────────┼────────────────────────┐
        │                       │                        │
        ↓                       ↓                        ↓
     PEOPLE                 PLANNING                 JOURNEY
        │                       │                        │
 TripParticipant           TripDestination          TravelLeg
 GuestIdentity             TripDay                  RoutePlan
 TripShareLink             TripItem                 RouteStop
 Priority                  InboxEntry               VehicleContext
 Suggestion                    │                    RoadJourneyProfile
        │                       │                        │
        └────────────┬──────────┘                        │
                     ↓                                   │
                COMMITMENTS                              │
                     │                                   │
                  Booking                                │
             BookingComponent                            │
              Constraints                               │
              Flexibility                               │
                     │                                   │
                     └───────────────────┬───────────────┘
                                         ↓
                                 TRAVEL CONTEXT
                                         │
                                 Preferences
                                 Priorities
                                 Constraints
                                 Current Position
                                         │
                                         ↓
                                       AMBLA
                                         │
                                Insight / Proposal
                                         │
                                     ChangeSet
                                         │
                                  Domain Validation
                                         │
                                         ↓
                                       TRIP
```

Conceitos transversais:

```text
PLACE
MONEY
SOURCE
CONFIDENCE
HISTORY
REVISION
```

---

# 4. Aggregate conceptual boundary

A principal fronteira conceitual da aplicação é:

> **Trip**

A Trip concentra:

- planejamento;
- colaboração;
- permissões;
- bookings;
- Travel Legs;
- context;
- Ambla proposals;
- histórico.

Isso não significa necessariamente que toda Trip deva ser um único aggregate físico ou transação gigante.

Significa que:

> todas as entidades relevantes precisam ser interpretadas no contexto de uma Trip.

---

# 5. Trip

## 5.1 Responsabilidade

Representa uma viagem planejável e compartilhável desde a primeira ideia até depois da conclusão.

```text
Trip

id
name

dateRange?
defaultCurrency

ownerParticipantId

administrativeState

revision

createdAt
updatedAt
archivedAt?
```

---

## 5.2 Trip pode existir sem datas

Exemplo:

```text
Japan
Dates not set
```

O usuário ainda pode:

- adicionar Ideas;
- usar Inbox;
- convidar participantes;
- configurar preferências;
- começar planejamento.

---

## 5.3 Trip Administrative State

```text
OPEN
ARCHIVED
CANCELLED
```

Isso é diferente da fase temporal da viagem.

---

## 5.4 Trip Phase

Derivada a partir de datas e momento atual:

```text
PLANNING
UPCOMING
ACTIVE
PAST
```

Conceitualmente:

```text
Trip dates
+
current time
↓
TripPhase
```

`TripPhase` não deve ser a fonte manual da verdade.

---

# 6. TripDestination

Representa uma etapa/destino dentro da viagem.

```text
TripDestination

id
tripId

placeId
name

order

arrivalDate?
departureDate?

notes?
```

O mesmo Place pode aparecer várias vezes.

Exemplo:

```text
São Paulo
↓
Paraty
↓
São Paulo
```

Essas são duas instâncias distintas de `TripDestination`.

---

# 7. TripDay

`TripDay` é uma entidade persistente.

```text
TripDay

id
tripId

ordinal
date?

primaryDestinationId?

title?
notes?
```

Pode existir sem data real.

Exemplo:

```text
Day 1
Tokyo

Day 2
Tokyo

Day 3
Kyoto
```

Depois pode receber datas.

Um Day não precisa pertencer exclusivamente a um Destination.

Isso suporta:

- dias de deslocamento;
- multi-city;
- Road Journey;
- viagens sem data.

---

# 8. TripItem

## 8.1 Responsabilidade

`TripItem` é a unidade genérica de conteúdo planejável da timeline.

```text
TripItem

id
tripId

type
status

dayId?
destinationId?
placeId?

participantIds[]

position

scheduledDate?
startTime?
endTime?
duration?

flexibilityProfile

createdByParticipantId

createdAt
updatedAt
deletedAt?
```

---

## 8.2 Tipos

V1:

```text
PLACE
RESTAURANT
LODGING
ACTIVITY
EVENT
TRANSPORT
CUSTOM
FREE_TIME
```

---

## 8.3 States

```text
IDEA
PLANNED
CONFIRMED
COMPLETED
SKIPPED
```

Transições relevantes:

```text
IDEA → PLANNED
PLANNED → IDEA
PLANNED → CONFIRMED
PLANNED → COMPLETED
CONFIRMED → COMPLETED
PLANNED → SKIPPED
CONFIRMED → SKIPPED
```

`Delete` é diferente de `Skipped`.

---

## 8.4 Ideas é uma projeção

Não existe entidade separada `Idea`.

Exemplo:

```text
TripItem
status = IDEA
dayId = null
```

Quando planejado:

```text
status = PLANNED
dayId = Tuesday
```

Mesma identidade.

---

## 8.5 Free Time é explícito

```text
TripItem

type = FREE_TIME
dayId = Tuesday
start = 15:00
end = 18:00
```

Isso permite diferenciar:

> tempo livre intencional

de:

> falta de planejamento.

---

## 8.6 Day é opcional

Todo TripItem pertence a uma Trip.

Mas pode ainda não pertencer a um Day.

Isso permite:

- Ideas;
- bookings ainda não encaixados;
- itens em organização.

---

## 8.7 Participants específicos

Um TripItem pode envolver todos ou apenas parte dos participantes.

Sem `participantIds` explícitos:

> aplica-se ao grupo relevante como um todo.

Com subconjunto:

> item específico para alguns participantes.

Isso deixa o domínio pronto para split activities futuras.

---

# 9. Position & scheduling

`position` permite ordenar itens mesmo quando não existe horário exato.

Exemplo:

```text
Breakfast
position = 1

Museum
position = 2

Lunch
position = 3
```

Isso evita falsa precisão.

Scheduling pode ser parcial:

```text
date?
startTime?
endTime?
duration?
```

A interpretação depende também de `FlexibilityProfile`.

---

# 10. Timezone

Trip não possui um único timezone como fonte da verdade.

Horários importantes devem preservar contexto local apropriado.

Especialmente:

- flights;
- trains;
- bookings;
- Route Anchors;
- Trip Items em destinos diferentes.

Conceitualmente:

```text
local date/time
+
timezone
```

---

# 11. InboxEntry

Representa conteúdo ainda não estruturado.

```text
InboxEntry

id
tripId

rawContent
contentType?
sourceUrl?

status

createdByParticipantId

createdAt
processedAt?

processedIntoTripItemId?
processedIntoBookingId?
```

States:

```text
UNPROCESSED
RECOGNIZED
PROCESSED
DISMISSED
```

O conteúdo original deve ser preservado.

---

# 12. Inbox processing

Fluxos possíveis:

```text
InboxEntry
↓
TripItem
```

ou:

```text
InboxEntry
↓
Booking
```

ou:

```text
InboxEntry
↓
Dismissed
```

Processar não destrói a origem.

---

# 13. User

Representa uma identidade global registrada na AMBLA.

```text
User

id
displayName

authIdentities
locale

createdAt
```

User não representa participação em uma viagem específica.

---

# 14. GuestIdentity

Representa uma identidade sem conta cadastrada.

```text
GuestIdentity

id
displayName

claimable
claimedByUserId?

createdAt
```

Guest não deve ser tratado conceitualmente como um `User` com flag.

---

# 15. TripParticipant

Representa uma pessoa dentro de uma Trip.

```text
TripParticipant

id
tripId

userId?
guestIdentityId?

displayName

accessLevel

isOwner

state

joinedAt
leftAt?
removedAt?
```

---

## 15.1 Identity rule

Um Participant pode estar associado a:

```text
User
```

ou:

```text
GuestIdentity
```

---

## 15.2 Guest claim

Conversão:

```text
GuestIdentity
↓
User
```

não cria novo Participant.

O mesmo `TripParticipant.id` é preservado.

Com isso permanecem:

- priorities;
- suggestions;
- preferences;
- authorship;
- Inbox contributions;
- history.

---

# 16. Participant access

Access levels V1:

```text
VIEW
PARTICIPATE
EDIT
```

Owner é responsabilidade adicional, não tipo de identidade.

Modelo mental:

```text
IDENTITY
User / Guest

+

ACCESS
View / Participate / Edit

+

OWNERSHIP
Owner / Non-owner
```

---

# 17. Participant lifecycle

```text
ACTIVE
LEFT
REMOVED
```

Participant histórico não deve ser apagado apenas por sair da Trip.

---

# 18. TripShareLink

```text
TripShareLink

id
tripId

code
accessLevel

createdByParticipantId

state

createdAt
expiresAt?
revokedAt?
```

States:

```text
ACTIVE
REVOKED
EXPIRED
```

O link representa:

> permissão para entrar

e não uma identidade.

---

# 19. ParticipantItemPriority

Prioridade é relação entre Participant e TripItem.

```text
ParticipantItemPriority

tripParticipantId
tripItemId

level
```

Levels:

```text
MUST_SEE
INTERESTED
IF_TIME
```

Ausência significa:

> sem prioridade informada.

---

# 20. Group Priority

É uma projeção derivada.

Nunca deve apagar prioridades individuais.

Exemplo da fonte da verdade:

```text
Gabriel ❤️
Ana 🤔
Pedro 👍
```

A UI pode derivar:

> High group priority.

---

# 21. TripSuggestion

Representa contribuição que ainda não foi incorporada oficialmente ao plano.

```text
TripSuggestion

id
tripId

createdByParticipantId

kind
candidateReference

status

createdAt
resolvedAt?
resolvedByParticipantId?

resultingTripItemId?
```

States:

```text
OPEN
ACCEPTED
DISMISSED
```

Suggestion e TripItem são conceitos distintos.

---

# 22. Booking

## 22.1 Responsabilidade

Representa um compromisso/reserva externa.

```text
Booking

id
tripId

type
provider

confirmationCode?

status

totalPrice?

sourceReferenceId?

createdByParticipantId

createdAt
updatedAt
```

Tipos:

```text
FLIGHT
LODGING
TRAIN
RESTAURANT
ACTIVITY
RENTAL_CAR
OTHER
```

---

# 23. BookingComponent

Booking pode possuir várias partes concretas.

```text
BookingComponent

id
bookingId

type

startLocalDateTime?
endLocalDateTime?

timezone?

originPlaceId?
destinationPlaceId?
placeId?

participantIds[]

status
```

Isso suporta:

- multi-segment flight;
- train changes;
- complex bookings.

---

# 24. Booking lifecycle

```text
PENDING
CONFIRMED
CANCELLED
COMPLETED
```

Payment status é outra dimensão e não faz parte do core inicial.

---

# 25. Booking ≠ TripItem

Booking representa realidade externa.

TripItem representa a forma como aquilo aparece no planejamento.

Exemplo:

```text
Booking
Vatican ticket
confirmation ABC123
```

relacionado a:

```text
TripItem
Visit Vatican
Tuesday · 10:00
```

Alterar o TripItem não altera automaticamente o Booking externo.

---

# 26. Booking relationships

Booking pode estar relacionado a:

```text
TripItem
TravelLeg
```

ou ambos.

Não assumir relação obrigatória 1:1.

---

# 27. Booking mismatch

Se:

```text
Booking
19:30
```

e:

```text
TripItem
20:00
```

o domínio deve conseguir representar:

> Booking mismatch.

A AMBLA nunca deve fingir que a reserva externa foi atualizada.

---

# 28. FlexibilityProfile

Fixed × Flexible precisa ser por dimensão.

```text
FlexibilityProfile

place
date
startTime
endTime
duration
participants
```

Cada dimensão:

```text
FIXED
FLEXIBLE
UNSPECIFIED
```

---

## 28.1 Confirmed ≠ Fixed

Exemplo:

```text
Colosseum

status = CONFIRMED

place      FIXED
date       FIXED
startTime  FIXED
duration   FLEXIBLE
```

Status e flexibilidade são dimensões independentes.

---

## 28.2 Unspecified ≠ Flexible

`UNSPECIFIED` significa:

> ainda não sabemos.

`FLEXIBLE` significa:

> sabemos que pode mudar.

---

# 29. TravelConstraint

Representa uma condição que não deve ser violada automaticamente.

```text
TravelConstraint

id
tripId

scope
targetId?

type
value

strength

source

createdByParticipantId?
```

Na primeira versão relevante:

```text
strength = HARD
```

Exemplos:

- não começar antes das 9;
- chegar ao aeroporto até 15:00;
- Route Anchor às 13:00;
- restrições de mobilidade.

---

# 30. Preference ≠ Constraint

Exemplo:

### Preference

> Preferimos começar depois das 9.

### Constraint

> Não podemos começar antes das 9.

AMBLA deve tratar esses conceitos de forma diferente.

---

# 31. Commitment hierarchy

Ordem conceitual oficial:

```text
1. Confirmed commitments
2. Hard constraints
3. Priorities
4. Preferences
5. Opportunities
```

Logística e contexto participam da avaliação, mas não sobrescrevem silenciosamente os níveis superiores.

---

# 32. TravelLeg

Representa um deslocamento estrutural da viagem.

```text
TravelLeg

id
tripId

origin
destination

mode

startDayId?
endDayId?

plannedDeparture?
plannedArrival?

state

activeRoutePlanId?

createdByParticipantId
```

Modes:

```text
CAR
TRAIN
FLIGHT
BUS
FERRY
WALK
OTHER
```

---

# 33. TravelLeg ≠ RoutePlan

TravelLeg representa intenção:

```text
Uberlândia → São Paulo
```

RoutePlan representa cálculo:

```text
590 km
7h32
route geometry
planned stops
arrival estimate
```

---

# 34. RoutePlan

```text
RoutePlan

id
travelLegId

version

distance
drivingDuration
estimatedJourneyDuration

estimatedDeparture
estimatedArrival

routeGeometryReference?

costEstimate?

source

createdAt
```

Replanning deve produzir nova versão.

---

# 35. RoutePlan versioning

```text
TravelLeg
│
├── RoutePlan v1
├── RoutePlan v2
└── RoutePlan v3 ← active
```

Não sobrescrever silenciosamente a versão anterior.

Isso suporta:

- Before × After;
- replan;
- undo;
- history.

---

# 36. RouteStop

```text
RouteStop

id
travelLegId

placeId?

purpose[]

state

plannedWindow?
plannedDuration?

position

flexibilityProfile?

createdByParticipantId?
```

Purposes:

```text
COFFEE
MEAL
REST
FUEL
CHARGE
BATHROOM
OVERNIGHT
EXPERIENCE
PICKUP
CUSTOM
```

Um RouteStop pode satisfazer múltiplas necessidades.

---

# 37. RouteStop states

```text
SUGGESTED
PLANNED
CONFIRMED
COMPLETED
SKIPPED
```

---

# 38. Route Anchor

Route Anchor não precisa ser uma entidade diferente.

É um `RouteStop` com constraints fortes.

Exemplo:

```text
RouteStop

purpose = PICKUP
place = Ribeirão Preto
time = 13:00

place = FIXED
time = FIXED
```

---

# 39. SmartStopCandidate

Antes da adoção, uma recomendação de parada não deve virar RouteStop oficial.

Conceitualmente:

```text
SmartStopCandidate
```

vive dentro de uma recomendação/proposal.

Depois:

```text
Add stop
↓
RouteStop
```

Isso evita poluir a rota com dezenas de candidatos.

---

# 40. RoadJourneyProfile

```text
RoadJourneyProfile

travelLegId

driverParticipantIds[]

vehicleContext

stopPreference
detourTolerance
nightDrivingPreference
interestingStopsPreference
```

---

# 41. VehicleContext

V1:

```text
VehicleContext

energyType
averageConsumption?
```

Energy:

```text
GASOLINE
ETHANOL
DIESEL
HYBRID
ELECTRIC
UNKNOWN
```

---

# 42. TravelLeg lifecycle

```text
PLANNING
READY
ACTIVE
ARRIVED
CANCELLED
```

TravelLeg pode atravessar vários TripDays.

Não assumir viagem no mesmo dia.

Isso mantém Overnight Journey futuro compatível.

---

# 43. CurrentPositionContext

Foreground location da V1 deve ser contexto efêmero por padrão.

```text
CurrentPositionContext

lat
lng

observedAt
accuracy
```

Não criar automaticamente:

```text
LocationHistory[]
```

---

# 44. Location privacy rule

Current Position:

- pode alimentar Ambla;
- pode alimentar Today;
- pode alimentar Road Journey;
- não implica Completed;
- não é compartilhada com outros participantes por default;
- não gera histórico detalhado automaticamente.

---

# 45. Delay state

Atraso é uma projeção derivada:

```text
current position/time
+
current itinerary/route
↓
schedule deviation
```

Evitar transformar `isLate` em fonte principal.

---

# 46. RouteCostEstimate

```text
RouteCostEstimate

fuel?
tolls?
stops?
lodging?

currency

calculatedAt
```

Cada componente deve poder indicar:

- source;
- confidence;
- observedAt.

---

# 47. TripProfile

Representa preferências gerais daquela viagem.

```text
TripProfile

tripId

pace
walkingPreference
budgetSensitivity

earliestStart?
latestEnd?

interests[]
transportPreferences[]
```

---

# 48. ParticipantTripProfile

Preferências individuais no contexto daquela viagem.

```text
ParticipantTripProfile

tripParticipantId

pace?
walkingPreference?
budgetSensitivity?

interests[]
transportPreferences[]
```

Tudo é progressivo/opcional.

---

# 49. GroupTravelContext

É uma projeção derivada.

Não deve transformar:

```text
Gabriel = HIGH walking
Ana = LOW walking
```

em:

```text
Group = MODERATE
```

e perder o conflito real.

Precisa preservar:

- convergências;
- divergências;
- constraints;
- priorities.

---

# 50. Interests ≠ Item Priority

```text
Interest = HISTORY
```

é preferência geral.

```text
Colosseum = MUST_SEE
```

é prioridade sobre item concreto.

Ambla usa ambos.

---

# 51. Global Traveler Profile

É V1+.

Conceitualmente:

```text
GlobalTravelerProfile
```

Quando existir:

```text
Trip override
>
Global preference
```

Exemplo:

```text
Global pace = Balanced
Italy trip = Relaxed
```

Na Italy Trip:

> Relaxed.

---

# 52. Learned preferences

Later:

```text
PreferenceFact

value
source

EXPLICIT | INFERRED

confidence
```

Inferência nunca deve virar preferência explícita silenciosamente.

---

# 53. EffectiveTravelContext

Projeção central usada por Ambla.

```text
EffectiveTravelContext
```

Combina:

```text
confirmed commitments
+
hard constraints
+
participant priorities
+
trip preferences
+
participant preferences
+
road preferences
+
current position/time
+
external context
```

Não precisa ser persistida.

---

# 54. Ambla outputs

Tipos conceituais:

```text
ANSWER
INSIGHT
SUGGESTION
PROPOSED_CHANGE
```

Answer pode permanecer no domínio conversacional.

Insight e Proposal possuem relevância estruturada maior.

---

# 55. AmblaInsight

```text
AmblaInsight

id
tripId

scope
scopeId?

type
summary

reasons[]
evidence[]

createdAt
```

Não altera o estado.

---

# 56. AmblaProposal

```text
AmblaProposal

id
tripId

scope
scopeId?

status

changeSet

reasons[]
evidence[]

baseRevision

createdAt
appliedAt?
dismissedAt?
```

---

# 57. AmblaProposal lifecycle

```text
DRAFT
PRESENTED
APPLIED
DISMISSED
SUPERSEDED
UNDONE
```

---

# 58. ChangeSet

```text
ChangeSet

operations[]
summary
impact
```

É a representação estruturada das mudanças.

---

# 59. ChangeOperation

Tipos conceituais:

```text
ADD_ITEM
MOVE_ITEM
UPDATE_ITEM
UPDATE_SCHEDULE
UPDATE_FLEXIBILITY
REMOVE_FROM_PLAN

ADD_ROUTE_STOP
REMOVE_ROUTE_STOP
REPLACE_ROUTE_STOP
UPDATE_ROUTE_PLAN

UPDATE_TRIP_PREFERENCE
ADD_CONSTRAINT
REMOVE_CONSTRAINT

OTHER
```

O ponto importante é:

> mudanças da Ambla não são armazenadas apenas como texto.

---

# 60. Reason

Categorias:

```text
LOGISTICS
TRAVEL_TIME
OPENING_HOURS
BOOKING
HARD_CONSTRAINT
PRIORITY
PREFERENCE
GROUP_BALANCE
WEATHER
COST
CURRENT_POSITION
OTHER
```

---

# 61. Evidence

Representa informação verificável que sustenta uma recomendação.

Exemplo:

```text
Reason
TRAVEL_TIME

Evidence
estimated travel = 45 min
source = routing provider
observedAt = ...
```

Não representa chain-of-thought.

---

# 62. TripConversation

Conceitualmente:

```text
TripConversation
└── Message[]
```

Serve para continuidade da experiência.

Mas decisões importantes devem sair do chat e virar entidades estruturadas.

Exemplo:

> "Nesta viagem não queremos começar antes das 9."

pode gerar, após confirmação:

```text
TripPreference
```

ou:

```text
TravelConstraint
```

---

# 63. Ambla domain validation

Fluxo obrigatório:

```text
Ambla ChangeSet
↓
Domain Validation
↓
Allowed?
↓
Apply atomically
```

Valida:

- permissions;
- Fixed fields;
- Hard Constraints;
- Booking mismatch;
- revision;
- stale state;
- ownership.

Ambla nunca contorna o domínio.

---

# 64. Base Revision

Proposal deve registrar:

```text
baseRevision
```

Exemplo:

```text
Proposal based on Trip revision 42
```

Se Trip mudou para revision 45:

> proposal precisa ser revalidada antes de Apply.

Não aplicar cegamente.

---

# 65. Undo

Toda mudança relevante aplicada pela Ambla precisa ter informação suficiente para reversão.

A implementação física pode usar:

- inverse operations;
- snapshots;
- event log;
- outra estratégia.

Mas `Undo` é requisito de domínio.

---

# 66. Preserve What Matters

É uma projeção derivada de:

```text
before
+
after
+
constraints
+
priorities
```

Pode mostrar:

```text
KEPT
CHANGED
IMPACT
```

Mas não precisa ser fonte de verdade separada.

---

# 67. Money

Value object:

```text
Money

amount
currency
```

Nunca armazenar preço sem moeda.

---

# 68. FX conversion

Valor original deve ser preservado.

Exemplo:

```text
EUR 100
```

pode ser exibido como:

```text
≈ BRL 640
```

Mas a fonte continua `EUR 100`.

---

# 69. FxQuote

```text
FxQuote

fromCurrency
toCurrency

rate

observedAt
source
```

Conversão é projeção temporal.

---

# 70. PriceObservation

```text
PriceObservation

subject

amount?
minAmount?
maxAmount?

currency

priceType

observedAt
validUntil?

source
confidence
```

Price types:

```text
CONFIRMED
ESTIMATED
INDICATIVE
```

---

# 71. Restaurant prices

Pode usar:

```text
PriceBand

$
$$
$$$
$$$$
```

ou faixa monetária real quando disponível.

Não inventar preço exato.

---

# 72. FuelPriceObservation

```text
FuelPriceObservation

placeId

fuelType
pricePerUnit
unit
currency

observedAt

source
confidence
```

---

# 73. HotelOffer

Preço de hotel depende de:

- datas;
- guests;
- room/offer;
- observedAt.

Conceitualmente:

```text
HotelOffer

placeId

checkIn
checkOut

guestContext
offerContext

price

observedAt
source
```

Hotel não possui um `price` estático como verdade.

---

# 74. Place

Representa identidade geográfica/comercial reutilizável.

```text
Place

id

name
category

latitude
longitude

address?
timezone?

externalReferences[]
```

---

# 75. Place ≠ TripItem

Exemplo:

```text
Place
Colosseum
```

e:

```text
TripItem
Visit Colosseum Tuesday 10:30
```

são conceitos distintos.

---

# 76. ExternalPlaceReference

```text
ExternalPlaceReference

provider
externalId
url?
```

Um Place pode possuir múltiplas referências.

Não assumir deduplicação perfeita entre providers.

---

# 77. SourceReference

```text
SourceReference

provider

externalId?
url?

sourceType

isOfficial?

observedAt
```

Source types:

```text
USER
OFFICIAL_PROVIDER
THIRD_PARTY
AMBLA_DERIVED
```

---

# 78. Evidence Level / Confidence

Conceitualmente:

```text
USER_CONFIRMED
TRUSTED_SOURCE
ESTIMATED
UNVERIFIED
```

Mapeamento UX:

```text
Confirmed
Source-based
Estimated
Unverified
```

Confidence do dado é diferente de status do TripItem.

---

# 79. Provenance rule

Dados que mudam decisões importantes precisam poder indicar origem.

Principalmente:

- opening hours;
- price;
- booking;
- travel time;
- weather;
- closure;
- fuel;
- route.

---

# 80. User-confirmed truth

Novo provider não pode sobrescrever silenciosamente uma correção explícita do usuário.

Fluxo correto:

```text
User-confirmed value
+
new external observation
↓
discrepancy / review
```

Não:

```text
silent overwrite
```

---

# 81. TripRevision

Trip precisa possuir revisão lógica.

```text
TripRevision
```

Não necessariamente snapshot completo.

Mudanças relevantes incrementam a revisão.

Isso suporta:

- collaboration;
- concurrency;
- Ambla stale proposals;
- history;
- Undo.

---

# 82. ChangeRecord

```text
ChangeRecord

tripId
revision

actor
executionSource

changeSet

createdAt
```

---

# 83. Actor vs execution source

Mesmo quando Ambla executa:

```text
actor = Gabriel
executionSource = Ambla
```

Ambla não vira owner da decisão.

---

# 84. Concurrency

Se:

```text
Participant A edits revision 42
Participant B edits revision 42
```

e A salva:

```text
revision 43
```

B não deve sobrescrever silenciosamente mudanças conflitantes.

Mudanças não relacionadas podem ser mescladas quando seguro.

---

# 85. Soft delete

Entidades relevantes devem preservar histórico quando necessário.

Principalmente:

- TripItem;
- Booking;
- RouteStop;
- Participant contributions.

Conceitualmente:

```text
deletedAt?
```

ou mecanismo equivalente.

---

# 86. Archive

Archive preserva a Trip.

Não é Delete.

Trips arquivadas continuam historicamente acessíveis.

---

# 87. Source-of-truth matrix

| Conceito | Fonte da verdade |
|---|---|
| Trip structure | TripDestination / TripDay / TripItem / TravelLeg |
| Overview | projeção |
| Timeline | projeção |
| Today | projeção |
| Booking | Booking / BookingComponent |
| Booking schedule in itinerary | TripItem / TravelLeg |
| Group priority | prioridades individuais derivadas |
| Current Position | observação atual autorizada |
| TripPhase | dates + current time |
| Cost summary | PriceObservations / Money / Bookings |
| Ambla changes | ChangeSet + ChangeRecord |
| Chat decisions | devem virar entidades estruturadas quando relevantes |

---

# 88. State machines consolidadas

## Trip

```text
Administrative:
OPEN
ARCHIVED
CANCELLED

Derived Phase:
PLANNING
UPCOMING
ACTIVE
PAST
```

---

## TripItem

```text
IDEA
PLANNED
CONFIRMED
COMPLETED
SKIPPED
```

---

## InboxEntry

```text
UNPROCESSED
RECOGNIZED
PROCESSED
DISMISSED
```

---

## TripParticipant

```text
ACTIVE
LEFT
REMOVED
```

---

## TripShareLink

```text
ACTIVE
REVOKED
EXPIRED
```

---

## TripSuggestion

```text
OPEN
ACCEPTED
DISMISSED
```

---

## Booking

```text
PENDING
CONFIRMED
CANCELLED
COMPLETED
```

---

## TravelLeg

```text
PLANNING
READY
ACTIVE
ARRIVED
CANCELLED
```

---

## RouteStop

```text
SUGGESTED
PLANNED
CONFIRMED
COMPLETED
SKIPPED
```

---

## AmblaProposal

```text
DRAFT
PRESENTED
APPLIED
DISMISSED
SUPERSEDED
UNDONE
```

---

# 89. Core domain invariants

## Trip

1. Toda Trip possui exatamente um Owner ativo.
2. Trip pode existir sem datas.
3. TripPhase é derivada.
4. Trip pode possuir destinos repetidos em etapas diferentes.
5. Trip não possui um único timezone como fonte global.

## TripDay

6. Day pode existir sem calendar date.
7. Day não precisa pertencer exclusivamente a um Destination.

## TripItem

8. Todo TripItem pertence exatamente a uma Trip.
9. `dayId` pode ser opcional.
10. `Idea` é estado/projeção de TripItem.
11. Free Time é conteúdo explícito.
12. Confirmed ≠ Fixed.
13. Fixed/Flexible é por dimensão.
14. `UNSPECIFIED` ≠ `FLEXIBLE`.
15. autoria ≠ ownership.

## People

16. User ≠ TripParticipant.
17. GuestIdentity ≠ User.
18. Guest claim preserva TripParticipant.
19. ShareLink representa acesso, não identidade.
20. Prioridade é individual.
21. Group Priority é derivada.
22. Remover Participant não apaga contribuições históricas.

## Booking

23. Booking ≠ TripItem.
24. Booking pode possuir múltiplos Components.
25. Alterar itinerary não altera Booking externo.
26. Booking mismatch deve ser detectável.
27. Confirmed Booking não pode ser silenciosamente alterado pela Ambla.

## Constraints & Preferences

28. Constraint ≠ Preference.
29. Hard Constraint vence Preference.
30. Trip Preference ≠ Participant Preference.
31. Group Context não apaga divergências individuais.
32. Item Priority ≠ Interest.

## Journey

33. TravelLeg ≠ RoutePlan.
34. Replan produz nova RoutePlan.
35. RouteStop pertence ao TravelLeg.
36. RouteStop pode resolver múltiplas necessidades.
37. RouteAnchor = RouteStop + hard constraints.
38. SmartStopCandidate ≠ RouteStop oficial.
39. TravelLeg pode atravessar vários TripDays.
40. Driving time ≠ Estimated Journey Time.

## Location

41. CurrentPosition é contexto efêmero por padrão.
42. Location não implica Completed.
43. Não existe Location History automática.
44. Localização não é compartilhada entre participantes por default.

## Ambla

45. Ambla nunca contorna validação de domínio.
46. Proposed Change não altera estado antes de Apply.
47. Mudanças acionáveis usam ChangeSet estruturado.
48. Proposal carrega baseRevision.
49. Stale Proposal precisa ser revalidada.
50. Fixed/Hard Constraints não podem ser violados silenciosamente.
51. Mudanças relevantes precisam ser reversíveis.
52. Conversation não é fonte única da verdade.
53. Reasons/Evidence não representam chain-of-thought.

## Money & Data

54. Money sempre possui currency.
55. Conversão não substitui valor original.
56. FX possui source + timestamp.
57. Preço volátil possui contexto temporal.
58. Hotel price pertence a Offer/contexto, não ao Place isolado.
59. Fuel price possui tipo, unidade e timestamp.
60. Place ≠ TripItem.
61. Dados externos importantes possuem provenance.
62. Confidence ≠ entity status.
63. External data não sobrescreve user-confirmed truth silenciosamente.

## Collaboration & History

64. Toda mutação valida permission no domínio/backend.
65. Trip é privada por padrão.
66. Projections devem ser reconstruíveis.
67. Soft delete deve ser preferido quando histórico/Undo importa.
68. ChangeRecord registra mudanças relevantes.
69. Ambla é execution source, não owner da decisão.
70. Importações precisam ser idempotentes quando existe identidade externa confiável.

---

# 90. Derived projections

Estas estruturas não são fontes da verdade:

## TripOverview

Derivada de:

```text
Destinations
Days
TravelLegs
Bookings
Prices
Issues
```

---

## Timeline

Derivada de:

```text
TripItems
TravelLegs
positions
scheduling
```

---

## Today

Derivada de:

```text
current date/time
TripDays
TripItems
TravelLegs
Bookings
CurrentPosition
```

---

## TripHealth

Derivada de:

```text
constraints
bookings
logistics
schedule
priorities
preferences
external context
```

---

## GroupTravelContext

Derivada de:

```text
participant profiles
priorities
constraints
trip profile
```

---

## CostSummary

Derivada de:

```text
Booking prices
PriceObservations
RouteCostEstimates
currency conversion
```

---

## PreserveWhatMatters

Derivada de:

```text
before
after
ChangeSet
constraints
priorities
```

---

# 91. Entity relationship overview

```text
Trip
│
├── TripDestination*
├── TripDay*
├── TripItem*
│    ├── Place?
│    ├── TripDay?
│    ├── TripDestination?
│    └── ParticipantItemPriority*
│
├── InboxEntry*
│
├── TripParticipant*
│    ├── User?
│    ├── GuestIdentity?
│    └── ParticipantTripProfile?
│
├── TripShareLink*
├── TripSuggestion*
│
├── Booking*
│    └── BookingComponent*
│
├── TravelConstraint*
├── TripProfile
│
├── TravelLeg*
│    ├── RoutePlan*
│    ├── RouteStop*
│    └── RoadJourneyProfile?
│         └── VehicleContext?
│
├── AmblaInsight*
├── AmblaProposal*
│    └── ChangeSet
│
└── ChangeRecord*
```

Transversal:

```text
Place
ExternalPlaceReference
SourceReference
Money
PriceObservation
FxQuote
Evidence
Confidence
```

---

# 92. Recommended conceptual aggregates for future technical design

Ainda não são decisões finais, mas estes boundaries merecem avaliação na fase técnica:

```text
Trip Core
Participants & Access
Bookings
Journey
Ambla Proposals
Place Catalog / External Data
```

A recomendação inicial é evitar:

> um mega-modelo monolítico onde qualquer mudança carrega toda a Trip.

Mas também evitar:

> microserviços prematuros.

A fase de arquitetura técnica definirá os boundaries reais.

---

# 93. V1 domain minimum

Mesmo que o domínio conceitual suporte evolução, a V1 não precisa expor tudo.

## Necessário na V1

```text
Trip
TripDestination
TripDay
TripItem
InboxEntry

User
GuestIdentity
TripParticipant
TripShareLink
ParticipantItemPriority
TripSuggestion

Booking
BookingComponent
FlexibilityProfile
TravelConstraint

TravelLeg
RoutePlan
RouteStop
RoadJourneyProfile
VehicleContext

TripProfile
ParticipantTripProfile

AmblaInsight
AmblaProposal
ChangeSet
ChangeRecord

Place
Money
SourceReference
Confidence
PriceObservation
```

---

# 94. Architect for later, do not overbuild now

Conceitos que devem ser suportáveis, mas não necessariamente completos na V1:

```text
GlobalTravelerProfile
Learned PreferenceFact
GroupProfile
HotelOffer
Advanced EV data
Overnight multi-day orchestration
Advanced voting/comments
Public itinerary
Settlement
Document Vault
Location History
```

Especialmente:

> `LocationHistory` não deve ser criado apenas porque pode existir no futuro.

---

# 95. Domain rules for AMBLA V1 acceptance

A V1 só pode ser considerada coerente se o domínio conseguir representar sem hacks:

## Start from bookings

```text
Booking
+
TripItem
+
Fixed/Flexible
```

---

## Collaboration without account

```text
GuestIdentity
+
TripParticipant
+
TripShareLink
```

---

## Group priorities

```text
ParticipantItemPriority
```

---

## Ideas

```text
TripItem
status = IDEA
dayId = null
```

---

## Trip Inbox

```text
InboxEntry
→ process
→ TripItem / Booking
```

---

## Ambla Build/Review/Change

```text
EffectiveTravelContext
→ AmblaProposal
→ ChangeSet
→ Validation
→ Apply
→ ChangeRecord
```

---

## Today

```text
TripPhase
+
TripDay
+
TripItem
+
Booking
+
CurrentPositionContext
→ Today projection
```

---

## Road Journey

```text
TravelLeg
+
RoutePlan
+
RouteStop
+
RoadJourneyProfile
+
CurrentPositionContext
```

---

## Replan

```text
current RoutePlan
+
new context
→ new RoutePlan
→ compare
→ apply
```

---

# 96. Naming decisions

Nomenclatura conceitual recomendada:

| Product Concept | Domain Name |
|---|---|
| Trip | `Trip` |
| Destination in trip | `TripDestination` |
| Day | `TripDay` |
| Activity/place/item | `TripItem` |
| Ideas | TripItems in `IDEA` state |
| Inbox | `InboxEntry` |
| Account | `User` |
| Guest | `GuestIdentity` |
| Traveler inside trip | `TripParticipant` |
| Share link | `TripShareLink` |
| ❤️ / 👍 / 🤔 | `ParticipantItemPriority` |
| Suggested contribution | `TripSuggestion` |
| Reservation | `Booking` |
| Booking segment | `BookingComponent` |
| Fixed × Flexible | `FlexibilityProfile` |
| Hard rule | `TravelConstraint` |
| Structural transfer | `TravelLeg` |
| Calculated route | `RoutePlan` |
| Journey stop | `RouteStop` |
| Road preferences | `RoadJourneyProfile` |
| Vehicle data | `VehicleContext` |
| Trip preferences | `TripProfile` |
| Participant preferences | `ParticipantTripProfile` |
| AI insight | `AmblaInsight` |
| AI proposed change | `AmblaProposal` |
| Structured mutation | `ChangeSet` |
| Audit/history mutation | `ChangeRecord` |
| Geographic/commercial place | `Place` |
| Monetary value | `Money` |
| External provenance | `SourceReference` |
| Data reliability | `EvidenceLevel / Confidence` |

---

# 97. Concepts deliberately not modeled as standalone entities

Não criar por padrão:

```text
Idea
Timeline
TripOverview
Today
TripHealth
GroupPriority
FreeTimeSlot
RouteAnchor
SmartStopOfficialEntity
```

Porque:

- Idea = TripItem state;
- Timeline = projection;
- Overview = projection;
- Today = projection;
- TripHealth = projection;
- GroupPriority = projection;
- Free Time = TripItem;
- RouteAnchor = constrained RouteStop;
- Smart Stop candidate = recommendation until accepted.

Isso reduz duplicação e inconsistência.

---

# 98. Context A–H status

## A — Trip Core

Defined:

- Trip
- TripDestination
- TripDay
- TripItem
- InboxEntry
- TripItem states
- Free Time
- scheduling
- timezone principles

## B — People & Collaboration

Defined:

- User
- GuestIdentity
- TripParticipant
- TripShareLink
- ParticipantItemPriority
- TripSuggestion
- guest claim
- access model

## C — Commitments & Bookings

Defined:

- Booking
- BookingComponent
- FlexibilityProfile
- TravelConstraint
- Booking mismatch
- Confirmed ≠ Fixed

## D — Journey & Route

Defined:

- TravelLeg
- RoutePlan
- RouteStop
- Route Anchor semantics
- RoadJourneyProfile
- VehicleContext
- CurrentPositionContext
- Route costs

## E — Preferences & Traveler Context

Defined:

- TripProfile
- ParticipantTripProfile
- GroupTravelContext
- EffectiveTravelContext
- Global Profile evolution

## F — Ambla Intelligence

Defined:

- AmblaInsight
- AmblaProposal
- ChangeSet
- ChangeOperation
- Reason
- Evidence
- base revision
- validation
- Undo

## G — Money, Place Data & Provenance

Defined:

- Money
- FxQuote
- PriceObservation
- Place
- external references
- SourceReference
- confidence
- data freshness

## H — Lifecycles & Invariants

Defined:

- state machines
- TripRevision
- ChangeRecord
- concurrency principles
- soft deletion
- private-first
- source-of-truth rules

---

# 99. Phase 6 Definition of Done

A Fase 6 é considerada concluída quando:

1. entidades principais estão definidas;
2. User / Guest / Participant estão separados;
3. Trip Core suporta viagens simples e complexas;
4. Ideas não exigem entidade paralela;
5. Booking e itinerary estão separados;
6. Fixed × Flexible é modelado por dimensão;
7. Constraints e Preferences são distintos;
8. Road Journey suporta TravelLeg / RoutePlan / RouteStop;
9. Smart Stops não poluem o plano antes da adoção;
10. Current Position possui regras claras de privacidade;
11. Ambla produz mudanças estruturadas e validáveis;
12. Undo e stale proposal possuem base conceitual;
13. Places e preços possuem provenance;
14. estados principais estão definidos;
15. projeções e fontes da verdade estão separadas;
16. invariantes críticos estão documentados;
17. o modelo suporta a AMBLA V1 sem hacks conceituais;
18. evoluções futuras relevantes podem ser adicionadas sem reescrever o core.

---

# 100. Status da Fase 6

## PHASE 6 — INFORMATION ARCHITECTURE & DOMAIN MODEL

**STATUS: COMPLETE**

Contextos concluídos:

```text
A — Trip Core                         ✅
B — People & Collaboration            ✅
C — Commitments & Bookings            ✅
D — Journey & Route                   ✅
E — Preferences & Traveler Context    ✅
F — Ambla Intelligence                ✅
G — Money, Place Data & Provenance    ✅
H — Lifecycles & Invariants           ✅
I — Domain Model v0.1                 ✅
```

---

# 101. Próxima fase

> **Phase 7 — AI, Maps, Location & Integrations**

Objetivo:

Definir como a AMBLA obterá e combinará dados externos e inteligência para materializar o domínio.

A Fase 7 deve avaliar:

- LLM architecture;
- structured AI outputs;
- context assembly;
- Maps provider;
- routing;
- travel-time estimation;
- geocoding;
- place search;
- place details;
- opening hours;
- restaurant price ranges;
- fuel prices;
- hotel offers;
- weather;
- transport information;
- location APIs;
- foreground/background location;
- route projection;
- Smart Stop candidate generation;
- external source confidence;
- caching;
- rate limits;
- fallback strategies;
- privacy boundaries;
- provider abstraction;
- integration cost.

Princípio para a próxima fase:

> **Use external intelligence to enrich the domain, never to become the domain.**
