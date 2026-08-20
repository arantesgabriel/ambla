# AMBLA — User Journey & UX v0.1

## 1. Objetivo

Este documento consolida a **Fase 5 — User Journey & UX** da AMBLA.

Seu objetivo é transformar as capacidades funcionais definidas nas fases anteriores em uma experiência coerente, navegável, mobile-first e orientada por contexto.

A regra central da experiência é:

> **Complexidade no sistema, simplicidade para o viajante.**

A AMBLA deve esconder complexidade até que ela seja necessária, priorizando sempre o contexto atual do usuário.

---

# 2. Princípios oficiais de UX

## 2.1 The itinerary is the center

O roteiro é o centro da experiência.

Overview, Ideas, Inbox, Bookings, Travelers, Ambla e Road Journey existem para apoiar o roteiro.

---

## 2.2 Context over completeness

A interface deve priorizar o que é relevante naquele momento.

Não mostrar tudo apenas porque a informação existe.

Exemplo:

- durante planejamento → foco em Itinerary;
- durante viagem ativa → foco em Today;
- durante Road Journey → foco em Journey View;
- durante uma decisão → foco em proposal / change preview.

---

## 2.3 Progressive complexity

A complexidade visual deve crescer junto com a complexidade da viagem.

Uma viagem simples para um único destino não deve parecer uma ferramenta corporativa.

Uma viagem multi-destination pode revelar mais estrutura quando necessário.

---

## 2.4 Progressive disclosure

Mostrar apenas o necessário para a próxima decisão.

Detalhes adicionais devem aparecer sob demanda.

Exemplo:

Timeline:

```text
Colosseum
10:30 · 2h
❤️ Must-see
```

Detalhes:

- endereço;
- opening hours;
- custo;
- fonte;
- Fixed × Flexible;
- notas;
- participantes;
- links.

---

## 2.5 AI proposes; traveler decides

Ambla pode:

- entender;
- analisar;
- sugerir;
- comparar;
- preparar mudanças.

Mas recomendações proativas não devem substituir silenciosamente o plano oficial.

---

## 2.6 Useful without AI

A experiência principal deve continuar funcionando sem Ambla.

O usuário precisa conseguir:

- criar;
- visualizar;
- editar;
- navegar;
- consultar booking;
- usar Today;
- usar Road Journey básico.

---

## 2.7 Result-first

AMBLA deve tentar entregar valor antes de criar questionários longos.

Perguntar apenas quando a resposta muda materialmente o resultado.

---

## 2.8 Plan from structure to detail

Ao gerar uma viagem, começar pela estrutura macro:

```text
Destinations
↓
Days
↓
Activities
↓
Times
```

Evitar falsa precisão prematura.

---

## 2.9 Capture first, structure later

Trip Inbox existe para reduzir fricção.

O usuário pode jogar links, textos e ideias primeiro e organizar depois.

---

## 2.10 Domain complexity does not imply navigation complexity

Ter muitas entidades internas não significa criar uma página ou menu para cada uma.

A navegação deve permanecer pequena.

---

## 2.11 Travel better, not faster

A UX deve refletir a filosofia da marca.

Tempo livre é válido.

Menos atividades pode ser a melhor recomendação.

AMBLA não deve transformar férias em produtividade.

---

# 3. Arquitetura geral da experiência

A arquitetura mental possui três níveis:

```text
AMBLA
│
├── GLOBAL
│   ├── Home
│   └── Trips
│
├── TRIP
│   ├── Overview
│   ├── Itinerary
│   ├── Ideas
│   ├── Inbox
│   └── Bookings
│
└── CONTEXTUAL
    ├── Today
    ├── Day
    ├── Trip Item
    ├── Booking
    ├── Road Journey
    └── Ambla
```

Ambla não é uma seção de navegação.

É uma camada contextual de inteligência sobre a experiência atual.

---

# 4. Navegação global

## 4.1 V1 global navigation

A navegação global deve conter apenas:

- Home;
- Trips;
- New Trip como ação.

Account fica secundário.

Não entram na navegação global da V1:

- Discover;
- Community;
- Saved Places global;
- Budget;
- Ambla;
- Social.

---

## 4.2 Home

Home é contextual, não um dashboard.

### Sem viagens

```text
AMBLA

Where do you want to go next?

[ Plan a trip ]
```

### Viagem futura

```text
UPCOMING

Italy
Apr 12–22
2 travelers

[ Continue planning ]
```

### Viagem ativa

```text
ROME · DAY 3

NEXT
Colosseum
10:00

[ Open today ]
```

### Road Journey ativa

```text
ON THE ROAD

Uberlândia → São Paulo

Next stop
Lunch · ~28 min ahead

[ Continue journey ]
```

Prioridade contextual:

```text
ACTIVE ROAD JOURNEY
↓
ACTIVE TRIP / TODAY
↓
UPCOMING TRIP
↓
TRIPS BEING PLANNED
↓
PAST TRIPS
```

---

# 5. Trips

A biblioteca de viagens deve usar estados simples:

```text
Active
Upcoming
Planning
Past
```

Exemplo:

```text
TRIPS

Active
Italy · Apr 12–22

Upcoming
Portugal · Sep 3–12

Planning
Japan · Dates not set

Past
Rio de Janeiro · Dec 2026
```

Filtros complexos não são necessários inicialmente.

---

# 6. Jornada A — Entrada & primeira viagem

## 6.1 Landing

Mensagem principal:

```text
AMBLA

Travel better, not faster.

Turn your travel ideas, bookings and preferences
into a trip that actually works.

[ Start planning ]
```

O usuário não deve ser obrigado a criar conta antes de experimentar valor.

---

## 6.2 Três portas de entrada

Ao iniciar:

```text
Create a trip

[ Plan with Ambla ]

[ Start from what I already have ]

[ Build it myself ]
```

Essas opções representam intenções, não necessariamente fluxos técnicos totalmente separados.

---

## 6.3 Plan with Ambla

Entrada em linguagem natural.

Exemplo:

> Quero viajar 10 dias pela Itália em abril com minha esposa. Já temos hotel em Roma e queremos conhecer Florença e Veneza. Gostamos muito de comida e história.

Ambla extrai contexto estruturado:

```text
Italy
10 days
April
2 travelers

Rome
Hotel exists

Florence
Venice

Food
History
```

Depois mostra o entendimento para revisão.

---

## 6.4 Confirmar entendimento

Antes de gerar mudanças importantes:

```text
Here's what I got

Italy
10 days · April

Travelers
2

Places
Rome
Florence
Venice

Already booked
Hotel in Rome

Priorities
Food · History

[ Looks right ]

Edit anything
```

---

## 6.5 Perguntas adicionais

Perguntar apenas o necessário.

Exemplos:

```text
Do you know your exact dates?
```

ou:

```text
How should this trip feel?

Relaxed
Balanced
Full
```

Evitar wizard longo.

---

## 6.6 Start from what I already have

Fluxo orientado a compromissos existentes:

```text
What do you already have?

[ Add booking ]
[ Add place ]
[ Paste a link ]
[ Add transport ]
[ Use Trip Inbox ]
```

Depois:

> **Build around these**

Esse é um hero flow da AMBLA.

---

## 6.7 Build it myself

Pedir apenas:

- trip name;
- destination;
- dates optional.

Depois entrar no Trip Workspace.

Ambla continua disponível, mas não obrigatória.

---

## 6.8 Cadastro

Pedir conta quando existir valor concreto para salvar.

Ordem:

```text
INTENT
↓
VALUE
↓
ACCOUNT
```

Não:

```text
ACCOUNT
↓
FORM
↓
MAYBE VALUE
```

Guest em viagem compartilhada continua sem obrigação de conta.

---

## 6.9 Viagem sem datas

Trips podem existir como:

```text
Japan
Dates not set
```

Usuário pode:

- salvar ideias;
- usar Inbox;
- convidar pessoas;
- definir preferências.

Datas entram depois.

---

## 6.10 Onboarding

Evitar tour tradicional.

Usar onboarding contextual.

Exemplos:

Inbox:

> Drop anything here. You can organize it later.

Fixed × Flexible:

> Fixed details stay protected when Ambla reorganizes your trip.

---

# 7. Jornada B — Trip Workspace

## 7.1 Estrutura principal

```text
TRIP WORKSPACE
│
├── Overview
├── Itinerary
├── Ideas
├── Inbox
└── Bookings
```

Secundário:

```text
Travelers
Search
Share
Settings
```

Transversal:

```text
Ask Ambla
```

---

## 7.2 Header da Trip

Exemplo:

```text
← Trips

ITALY
Apr 12–22 · 10 days

Rome · Florence · Venice

👥 2 travelers      [ Share ]   [...]
```

Mobile deve simplificar quando necessário.

---

## 7.3 Overview

Overview responde:

> Como esta viagem está estruturada?

Exemplo:

```text
ROME
Apr 12–16
4 nights

↓ Train · 1h30

FLORENCE
Apr 16–19
3 nights

↓ Train · 2h

VENICE
Apr 19–22
3 nights
```

Também pode mostrar:

```text
3 things worth checking

! Apr 16 transport not planned
! Saturday looks quite full
✓ All confirmed bookings fit
```

E custo básico:

```text
TRIP COST

€1,420 confirmed
~€630 estimated
```

---

## 7.4 Itinerary

Principal área de planejamento.

Exemplo:

```text
TUESDAY · ROME

09:00
● Breakfast

   12 min walk

10:30
● Colosseum
  ❤️ 2 must-see

   18 min

13:00
● Lunch

15:00–18:00
Free time

19:30
● Roscioli
  🔒 Confirmed
```

---

## 7.5 Free Time

Tempo livre deve ser explicitamente válido.

Exemplo:

```text
15:00–18:00

Free time

Explore nearby, take a break,
or leave it open.
```

Nunca tratar automaticamente como gap a preencher.

---

## 7.6 Map + Timeline

### Desktop

Timeline e mapa podem coexistir.

Seleção sincronizada:

- toca item → destaca pin;
- toca pin → foca item.

### Mobile

Timeline domina.

Mapa fica acessível sob demanda.

---

## 7.7 Navegação entre dias

Precisa ser rápida.

Exemplos:

```text
‹ Tuesday, Apr 13 ›
```

ou seletor horizontal.

Multi-destination deve deixar cidade atual evidente.

---

## 7.8 Travel Legs no Itinerary

Exemplo trem:

```text
09:30
🚆 Rome → Florence
   1h32
   🔒 Confirmed
```

Exemplo carro:

```text
06:00
🚗 Uberlândia → São Paulo

590 km
~7h30 driving
Smart Stops planned

[ Open journey ]
```

Travel Leg continua dentro da Trip.

---

# 8. Ideas

Ideas contém possibilidades já entendidas.

Exemplo:

```text
IDEAS · ROME

Roscioli
Restaurant
❤️ 2 travelers

Borghese Gallery
Museum
👍 1 · ❤️ 1
```

Ações:

- Add to day;
- Ask Ambla to fit;
- Edit;
- Remove.

Item pode existir sem data.

---

# 9. Inbox

Inbox contém conteúdo ainda não estruturado.

Exemplo:

```text
TRIP INBOX

Drop anything here.
Organize it later.

[ Paste something... ]
```

Pode conter:

- URLs;
- textos;
- Instagram;
- Google Maps;
- Booking;
- observações.

Fluxo:

```text
INBOX
↓ process
IDEA / BOOKING / OTHER
↓ plan
ITINERARY
```

---

## 9.1 Ambla no Inbox

Ambla pode reconhecer:

```text
5 new items

3 places
1 restaurant
1 possible booking

[ Review ]
```

Nada sensível vira confirmado sem revisão.

---

# 10. Bookings

Bookings consolida compromissos reais.

Exemplo:

```text
BOOKINGS

APR 12
Flight to Rome
🔒 Confirmed

APR 12–16
Hotel Roma
🔒 Confirmed

APR 14
Vatican Museums
10:00
🔒 Confirmed
```

Booking detail pode mostrar:

- data;
- horário;
- confirmation;
- preço;
- source;
- Fixed × Flexible;
- booking document/link.

---

# 11. Trip Item Detail

Exemplo:

```text
COLOSSEUM

Tuesday · 10:30
2h

❤️ Must-see
3 travelers interested

Place
Confirmed location

Date
Fixed

Time
Flexible

Duration
Flexible

Estimated travel
12 min from previous stop

[ Ask Ambla ]
```

Fixed × Flexible completo deve ficar no detalhe, não poluir a timeline.

---

# 12. Edição manual

O usuário pode:

- mover item;
- mover entre dias;
- alterar horário;
- alterar duração;
- mudar estado;
- fixar/desafixar;
- mandar para Ideas;
- excluir;
- reorganizar;
- Undo.

A IA não é requisito para editar.

---

# 13. Jornada C — Planejamento colaborativo

## 13.1 Princípio

> **Everyone can contribute. Not everyone needs to directly edit the plan.**

Permissões:

```text
View
Participate
Edit
```

---

## 13.2 Share

Ação:

```text
Invite people

[ Copy link ]

Access
● Participate
○ View only
○ Edit

[ More options ]
```

Participate é o padrão recomendado.

---

## 13.3 Entrada guest

Fluxo:

```text
Shared link
↓
Join trip
↓
What should we call you?
↓
Trip
```

Sem:

- email;
- password;
- phone.

---

## 13.4 Sensação de pertencimento

Evitar:

> Gabriel's trip you can access.

Preferir experiência de:

> our trip.

---

## 13.5 Participate

Pode:

- marcar prioridades;
- adicionar ao Inbox;
- sugerir items;
- definir preferências.

Não edita diretamente o roteiro oficial.

---

## 13.6 Prioridades

```text
❤️ Must-see
👍 Interested
🤔 If there’s time
```

São individuais.

Exemplo:

```text
Colosseum

Gabriel  ❤️
Ana      ❤️
Pedro    👍
```

Não mostrar score numérico gamificado.

---

## 13.7 Suggest

Sugestão é diferente de edição.

Exemplo:

```text
Roscioli

Suggested by Ana

[ Add to Ideas ]
[ Add to itinerary ]
[ Not for this trip ]
```

Sugestão estruturada tende a entrar em Ideas.

---

## 13.8 Editor

Edit pode:

- mover;
- alterar;
- adicionar diretamente;
- reorganizar.

Confirmed bookings continuam protegidos.

Alterar roteiro não altera automaticamente reserva externa.

---

## 13.9 Guest conversion

```text
Guest identity
↓
Create account
↓
Registered user
```

Preservar:

- priorities;
- suggestions;
- preferences;
- Inbox additions;
- attribution.

---

## 13.10 Links

Links representam permissão, não identidade.

Podem ser:

- revogáveis;
- diferentes por grupo;
- View / Participate / Edit.

---

## 13.11 Group-aware planning

Ambla não cria um viajante médio abstrato.

Preferências individuais e constraints precisam permanecer distintas.

Divergências devem ser tratadas por trade-offs.

Exemplo:

```text
Why this works for the group

✓ keeps Ana’s must-see
✓ keeps Gabriel’s restaurant
✓ reduces walking
```

---

## 13.12 Notificações

Apenas relevantes:

- suggestion;
- priority importante;
- confirmed booking changed.

Evitar ruído.

---

# 14. Jornada D — Ambla Intelligence UX

## 14.1 Princípio

> **Ambla should feel embedded in the trip, not bolted onto it.**

Ambla não é uma aba.

Ela acompanha o contexto atual.

---

## 14.2 Context awareness

Contextos:

- Trip;
- Day;
- Item;
- Booking;
- Road Journey.

Regra:

> **Never ask for context the interface already provides.**

---

## 14.3 Quick Actions

### Trip

- Review trip
- Build missing days
- What should I check?
- Make the trip more relaxed

### Day

- Review this day
- Reduce travel
- Make it more relaxed
- Fit an idea
- Keep the afternoon free

### Item

- Find the best time
- Check conflicts
- Find alternatives
- What’s nearby?

### Road Journey

- Replan stops
- Find lunch ahead
- Find fuel ahead
- We need a break

Prompt livre permanece disponível.

---

## 14.4 Tipos de resposta

Ambla pode responder como:

### Answer

Informação simples.

### Insight

Algo detectado.

### Suggestion

Recomendação.

### Proposed Change

Mudança estruturada pronta para revisar/aplicar.

---

## 14.5 Proposal State

Mudanças proativas entram em preview.

Plano oficial continua intacto.

Ações:

```text
Apply
Adjust
Dismiss
```

---

## 14.6 Current × Suggested

Mudanças relevantes mostram diferença.

Exemplo:

```text
CHANGED

Trevi
Tuesday → Wednesday

Lunch
13:00 → 13:45

Free time
+1h20
```

---

## 14.7 Preserve what matters

Antes de aplicar:

```text
KEPT

🔒 Vatican booking
❤️ Colosseum
🔒 Dinner reservation
```

```text
CHANGED

Trevi → Wednesday
Lunch +45 min
Added 1h20 free time
```

```text
WHY

~48 min less travel
Less rushing before dinner
```

---

## 14.8 Explainability

Responder primeiro.

Explicar em profundidade quando útil.

`Why Ambla suggests this` pode mostrar:

- travel time;
- closing hours;
- booking;
- priority;
- weather;
- constraint.

Não expor chain-of-thought interno.

---

## 14.9 Trust hierarchy

```text
USER CONFIRMED
↓
TRUSTED SOURCE
↓
ESTIMATE
↓
AMBLA INFERENCE
```

Estados:

- Confirmed;
- Source-based;
- Estimated;
- Unverified.

---

## 14.10 Autonomia

### Explicit request

Pode executar.

### Generic improvement request

Pode propor.

### Proactive detection

Precisa aprovação antes de alterar.

Confirmed items possuem proteção adicional.

---

## 14.11 Undo

Depois de aplicar:

> Trip updated. **Undo**

Mudanças relevantes devem ser reversíveis.

---

## 14.12 Context structured from conversation

Exemplo:

> We don't want to start before 9 on this trip.

Ambla pode perguntar:

> Use 9 AM as the earliest start for the rest of this trip?

Se aprovado, vira Trip Preference.

Chat não deve ser fonte única de verdade.

---

## 14.13 Partial value over total failure

Se opening hours falhar:

> Travel-time review complete. Opening-hours check unavailable.

A análise não deve falhar inteira.

---

## 14.14 Proatividade

Somente quando há:

- conflito;
- risco real;
- mudança;
- oportunidade fortemente relevante.

Se nada precisa ser dito, Ambla deve sair do caminho.

---

# 15. Jornada E — Active Trip / Today

## 15.1 Estado Active

Trip possui estados:

```text
Upcoming
Active
Past
```

Quando Active, Today vira entrada principal.

Não é necessário um Travel Mode manual.

---

## 15.2 Hierarquia Today

```text
1. NOW
2. NEXT
3. IMPORTANT CHANGE
4. REST OF DAY
5. OPTIONAL CONTEXT
```

---

## 15.3 Now

Exemplo:

```text
NOW

Colosseum
10:00–12:00

[ Details ]
[ Directions ]
[ Ask Ambla ]
```

Se não há atividade:

```text
NOW

Free time
until 15:30
```

---

## 15.4 Next

Exemplo:

```text
NEXT

Roscioli
Dinner · 19:30
🔒 Confirmed

Leave around 19:00
~22 min travel

[ Directions ]
[ Booking ]
```

Next precisa responder:

- o que;
- quando;
- onde;
- deslocamento;
- quando sair;
- status de booking.

---

## 15.5 Leave around

Estimativa baseada em:

```text
start time
-
estimated travel
-
appropriate buffer
```

Buffer depende do tipo de compromisso.

---

## 15.6 Rest of Day

Timeline simplificada.

Exemplo:

```text
15:30
● Pantheon

17:00–18:30
Free time

19:30
● Roscioli
  🔒 Confirmed
```

---

## 15.7 Quick Actions

- What’s next?
- I’m running late
- Find something nearby
- Change of plans

Em Road Journey:

- We need a break

---

## 15.8 Delay & Position Awareness

### V1 Core

Com consentimento contextual, AMBLA usa localização enquanto o produto estiver em uso para:

- estimar distância real ao próximo item;
- detectar atraso/desvio relevante;
- melhorar Find something nearby/ahead;
- apoiar replanejamento;
- melhorar Road Journey.

Modelo:

```text
CURRENT LOCATION
+
CURRENT TIME
+
TODAY'S PLAN
+
NEXT COMMITMENT
+
TRAVEL TIME
↓
AMBLA
```

### Fallback sem localização

Usar:

- roteiro teórico;
- horário;
- input manual.

Exemplos:

> Still at the museum.

> We're 40 minutes late.

> We just left.

### V1+

Tracking contínuo/background.

Motivos para adiar:

- privacidade;
- bateria;
- plataforma;
- permissões.

Localização nunca transforma inferência em fato absoluto.

Preferir:

> You appear to still be near the Colosseum.

---

## 15.9 Find something nearby

Precisa considerar:

```text
current area
+
available time
+
next commitment
+
preferences
+
group
+
opening hours
```

Não retornar ranking genérico.

---

## 15.10 Important Change

Exemplo:

```text
IMPORTANT

Your train is delayed by 45 min.

2 later plans may be affected.

[ Review day ]
```

---

## 15.11 Push notifications

Só quando protegem a viagem.

Exemplos:

- leave time;
- transport change;
- weather affecting next plan;
- booking changed.

Não para gerar engajamento artificial.

---

## 15.12 Offline / connectivity

Today deve manter, quando possível:

- itinerary;
- next items;
- addresses;
- booking metadata;
- confirmation numbers;
- critical notes.

Se offline:

```text
You're offline.

Your saved trip information is still available.
Some live information may be unavailable.
```

Ambla pode ficar indisponível, mas a viagem continua utilizável.

---

## 15.13 Completed / Skipped

Não gamificar.

Completed pode ficar visualmente reduzido.

Skipped é diferente de Delete.

---

## 15.14 Today colaborativo

Today é a fonte compartilhada de verdade da viagem.

Participantes veem o mesmo plano oficial conforme permissões.

---

# 16. Jornada F — Road Journey UX

## 16.1 Travel Leg creation

Fluxo inicial curto:

```text
ROAD JOURNEY

From
Uberlândia

To
São Paulo

Departure
06:00

[ Plan journey ]
```

Depois contexto adicional progressivo:

- travelers;
- drivers;
- vehicle;
- stops;
- detours.

---

## 16.2 Dados iniciais

Resultado:

```text
Uberlândia → São Paulo

590 km

~7h30 driving
~9h estimated journey

Departure
06:00

Estimated arrival
~15:00
```

Diferenciar:

- driving time;
- journey time.

---

## 16.3 Estados da Journey

```text
PLANNING
↓
READY
↓
ACTIVE
↓
ARRIVED
```

---

## 16.4 Route Map + Journey Timeline

Mapa e timeline sincronizados.

Mobile prioriza Next Stop e timeline.

Mapa fica sob demanda.

---

## 16.5 Smart Stops

Ambla calcula janelas de necessidade com base em:

```text
departure
+
route duration
+
time of day
+
stop preference
+
vehicle
+
travelers
```

Exemplo:

```text
06:00
Departure

08:00–09:00
Coffee / short break

11:30–13:00
Lunch

14:30–15:30
Possible rest / fuel

~17:30
Arrival
```

Depois procura locais adequados.

---

## 16.6 Smart Stops são flexíveis

Parada sugerida:

```text
08:20
○ Café da Serra
  Suggested stop
```

Anchor:

```text
13:00
● Pick up Ana
  🔒 Fixed
```

Replanning pode alterar a primeira, não a segunda.

---

## 16.7 Smart Stop Card

Hierarquia:

```text
Café da Serra

Good stop in ~35 min

+4 min detour
$$
Open now

Coffee · Bathroom
Fuel nearby

[ Add stop ]
```

Prioridade:

1. quando;
2. desvio;
3. fit;
4. status;
5. preço;
6. rating como secundário.

---

## 16.8 Ahead

Primitive central da UX:

- Find coffee ahead
- Find lunch ahead
- Find fuel ahead
- We need a break

Com localização, a busca parte da posição real atual na rota.

---

## 16.9 Progress

Durante Journey ativa:

```text
ON THE ROAD

Next planned stop
Coffee · ~24 min

Expected arrival
~15:25
```

A posição real alimenta o planejamento.

---

## 16.10 We need a break

Fluxo rápido:

```text
BEST STOP

Posto Serra Azul

~18 min ahead
+2 min detour

Bathroom
Coffee
Fuel

[ Add stop ]
[ Directions ]
```

Baixa interação.

---

## 16.11 Combine needs

Ambla deve preferir uma boa parada que resolva múltiplas necessidades quando fizer sentido.

Exemplo:

```text
Lunch + Fuel + Rest

~50 min stop
+5 min detour
```

Pode explicar:

> One stop instead of two.

---

## 16.12 Costs

Mostrar como contexto.

Exemplo:

```text
ESTIMATED JOURNEY COST

Fuel
~R$ 340

Stops
Not included
```

Quando possível:

- combustível por litro;
- pedágio;
- restaurante;
- hospedagem futuramente.

Sempre distinguir estimado de confirmado.

---

## 16.13 Vehicle consumption

Opcional:

```text
Average consumption
11.5 km/L
```

Se ausente, não fingir precisão.

---

## 16.14 Replan Journey

Ação:

> Replan journey

Motivos:

- saída atrasou;
- posição real divergiu;
- parada foi pulada;
- condição mudou.

Preview antes de aplicar.

---

## 16.15 Current × Updated Journey

Exemplo:

```text
CURRENT

Coffee   08:20
Lunch    11:45
Fuel     15:00
Arrival  18:30


UPDATED

Coffee   removed
Lunch    12:35 · new place
Fuel     15:40
Arrival  ~19:20
```

Ações:

- Apply updated journey
- Keep current plan

---

## 16.16 Route Anchors

Compromissos fixos no percurso devem ser preservados.

Exemplo:

```text
13:00
● Ribeirão Preto
  Pick up Ana
  🔒 Fixed time
```

Smart Stops precisam se adaptar ao anchor.

---

## 16.17 Scenic Stops

Opcionais e secundários.

Podem aparecer quando `Interesting stops = On`.

Não competem com:

- fuel;
- meals;
- fixed commitment.

---

## 16.18 Skip / Passed Stop

Skip pode perguntar se vale replanejar.

Com localização, se parada foi ultrapassada:

> You've passed the planned stop.

Ambla pode encontrar outra à frente.

---

## 16.19 Arrival

Ao chegar:

```text
ARRIVED

São Paulo
```

Sem gamificação.

Depois retornar ao fluxo normal da Trip.

---

## 16.20 Overnight

Continua V1+.

A arquitetura precisa suportar no futuro:

```text
DAY 1
Origin → Overnight

DAY 2
Overnight → Destination
```

---

## 16.21 Safety

Durante Journey ativa:

- poucas ações principais;
- touch targets grandes;
- baixa atenção;
- uso por passageiro recomendado;
- voz/CarPlay/Android Auto podem vir depois.

---

## 16.22 Connectivity

Manter quando possível:

- route;
- planned stops;
- next stop;
- anchors;
- timing;
- critical booking data.

Live data pode ficar indisponível sem destruir a Journey.

---

# 17. Arquitetura mobile

## 17.1 Global Shell

```text
Home
Trips
+ New Trip
```

## 17.2 Trip Shell

```text
Overview
Itinerary
Ideas
Inbox
Bookings
```

Ambla aparece como overlay/bottom sheet.

## 17.3 Active Trip

Today ganha prioridade.

## 17.4 Active Road Journey

Journey vira experiência focada.

A navegação completa da Trip fica secundária até o usuário voltar.

---

# 18. Arquitetura desktop

```text
GLOBAL SIDEBAR
│
├── Home
├── Trips
└── New trip

TRIP NAV
│
├── Overview
├── Itinerary
├── Ideas
├── Inbox
└── Bookings

MAIN CONTENT
│
├── Timeline
├── Map
└── Details

OPTIONAL RIGHT PANEL
└── Ambla
```

Desktop ganha simultaneidade.

Mobile ganha foco.

Os conceitos permanecem os mesmos.

---

# 19. Responsive principle

Responsividade significa:

> **recompor, não espremer.**

Desktop:

```text
Trip Nav + Timeline + Map + optional Ambla
```

Mobile:

```text
Timeline
↓
Map on demand
↓
Ambla overlay
```

---

# 20. Details & overlays

Desktop deve preferir:

- side panel;
- drawer;
- inspector.

Mobile:

- bottom sheet;
- detail screen.

Objetivo:

> preservar contexto.

---

# 21. Search

V1 prioriza search dentro da Trip.

Buscar:

- items;
- bookings;
- ideas;
- notes.

Global Search pode vir depois.

---

# 22. Contextual create actions

Na Home:

> New Trip

No Itinerary:

> Add to Tuesday

No Ideas:

> Add idea

No Inbox:

> Paste / Add

Na Road Journey:

> Add stop

Evitar mega-menu global.

---

# 23. Travelers

Não é aba principal.

Acesso pelo header:

```text
👥 3
```

Pode mostrar:

- participants;
- permissions;
- trip preferences;
- invite.

---

# 24. Share

Deve permanecer sempre acessível.

Configurações avançadas podem ficar em Sharing Settings.

---

# 25. Settings

Trip Settings:

- trip name;
- dates;
- destinations;
- currency;
- sharing;
- permissions;
- archive/delete.

Account Settings:

- profile;
- language;
- account/security;
- app preferences.

---

# 26. Deep Links

Devem ser first-class para:

- Trip;
- Day;
- Item;
- Booking;
- Shared Trip;
- Road Journey.

Se houver fluxo guest, depois da resolução de acesso o usuário precisa cair no destino exato.

---

# 27. Back behavior

Hierarquia:

```text
Home
↓
Trip
↓
Day / Journey
↓
Item
```

Back sobe de forma previsível.

Fechar Ambla não é Back.

Ambla é overlay contextual.

---

# 28. Preserve navigation state

Ao voltar:

- mesmo dia;
- mesma posição;
- mesmo contexto;
- mesma Journey.

Não resetar para Overview desnecessariamente.

---

# 29. Permission-aware UX

Se usuário não pode editar:

- mostrar conteúdo;
- adaptar ação.

Exemplo:

> Suggest change

em vez de:

> Edit.

Evitar Access Denied quando é possível preservar contexto.

---

# 30. Estados principais do produto

## Trip

```text
Planning
Upcoming
Active
Past
```

## Trip Item

V1 simplificada:

```text
Idea
Planned
Confirmed
Completed
```

Conceitualmente também pode existir:

```text
Skipped
```

## Travel Leg

```text
Planning
Ready
Active
Arrived
```

## Ambla Response

```text
Answer
Insight
Suggestion
Proposed Change
```

## Proposed Change

```text
Preview
Applied
Dismissed
Undone
```

---

# 31. Estados de confiança

Dados devem poder carregar:

```text
Confirmed
Source-based
Estimated
Unverified
```

Esse conceito atravessa:

- opening hours;
- travel time;
- booking;
- cost;
- recommendation;
- route data.

---

# 32. Jornadas end-to-end prioritárias

## Journey 1 — First Trip with Ambla

```text
Landing
↓
Start planning
↓
Tell Ambla
↓
Structured understanding
↓
Review
↓
Trip created
↓
Workspace
```

---

## Journey 2 — Start from Existing Commitments

```text
Start from what I already have
↓
Bookings / Links / Places
↓
Fixed × Flexible
↓
Build around these
↓
Suggested itinerary
↓
Review
↓
Apply
```

---

## Journey 3 — Manual Planner

```text
Build it myself
↓
Trip Workspace
↓
Add Ideas
↓
Move to Days
↓
Map + Timeline
↓
Manual editing
```

Precisa funcionar sem Ambla.

---

## Journey 4 — Collaborative Planning

```text
Owner
↓
Share
↓
Guest link
↓
Name
↓
Trip
↓
Priority / Inbox / Suggestion
↓
Shared Context
↓
Ambla
↓
Group-aware plan
```

---

## Journey 5 — Review & Improve

```text
Existing itinerary
↓
Review with Ambla
↓
Issues found
↓
Suggested change
↓
Current × Suggested
↓
Preserve what matters
↓
Apply
↓
Undo if needed
```

---

## Journey 6 — Active Trip

```text
Trip becomes Active
↓
Home prioritizes trip
↓
Today
↓
Now
↓
Next
↓
Directions / Booking / Ambla
↓
Rest of Day
```

---

## Journey 7 — Delay with Location

```text
Active Trip
↓
Location consent
↓
Current position + current time
↓
Delay detected
↓
Ambla proposes adjustment
↓
User decides
```

Fallback:

```text
No location
↓
User says “we're 40 minutes late”
↓
Replan
```

---

## Journey 8 — Road Journey

```text
Add Travel Leg
↓
Origin / Destination / Departure
↓
Route
↓
Smart Stop windows
↓
Suggested stops
↓
Journey Ready
↓
Active
↓
Next stop / Ahead / Replan
↓
Arrived
```

---

## Journey 9 — Road Journey Adjustment

```text
Journey Active
↓
Position or departure changed
↓
Original stops no longer fit
↓
Replan Journey
↓
Current × Updated
↓
Apply
```

---

## Journey 10 — Guest Conversion

```text
Guest contributes
↓
Creates account
↓
Guest identity claimed
↓
All contributions preserved
```

---

# 33. UX principles for Ambla responses

Ambla should:

1. understand context;
2. state what matters;
3. explain when necessary;
4. suggest the next best step;
5. avoid overlong answers;
6. avoid fake certainty;
7. avoid AI spectacle;
8. preserve user control;
9. remain quiet when no intervention is needed.

Operational rule:

> **Trust and control beat AI spectacle.**

---

# 34. Empty states

## Itinerary

> Nothing planned yet.  
> Add an idea yourself or ask Ambla to build a first plan.

## Ideas

> No ideas yet.  
> Save places you might want to visit. Decide when later.

## Inbox

> Your Inbox is clear.  
> Paste anything here while planning.

## Bookings

> No bookings added yet.  
> Add anything already confirmed so Ambla can plan around it.

---

# 35. Error principles

Errors should:

- preserve context;
- explain what failed;
- offer a next action;
- not use humor for meaningful problems.

Example:

> We couldn't verify opening hours for this place.  
> You can still keep it in the itinerary and check the official source.

---

# 36. Mobile-first requirements

Critical actions need:

- large touch targets;
- clear hierarchy;
- low cognitive load;
- one-hand usability when appropriate;
- minimal text during Active Trip;
- no dependence on hover;
- map accessible but not dominant;
- Ambla available without covering the whole experience permanently.

---

# 37. Active Trip density

During travel:

- less text;
- larger actions;
- Next prioritized;
- booking information closer;
- directions easy;
- advanced editing secondary.

Planning mode may be denser.

---

# 38. Safety

Road Journey UX must not encourage complex interaction while driving.

Prefer:

- passenger usage;
- large actions;
- low-attention interactions.

Future:

- voice;
- CarPlay;
- Android Auto.

---

# 39. Key UX signatures of AMBLA

The following patterns are considered core signatures of the product:

## 39.1 Start from what you already have

The trip can begin from reality, not a blank itinerary.

## 39.2 Trip Inbox

Capture first, organize later.

## 39.3 Fixed × Flexible

Ambla knows what can change and what must be preserved.

## 39.4 Map + Timeline

Time and geography work together.

## 39.5 Collaborate without an account

Low-friction participation.

## 39.6 Suggest before editing

Collaboration without chaos.

## 39.7 Group-aware planning

Ambla plans for real people, not an average traveler.

## 39.8 Context-aware Ambla

The intelligence understands the current trip context.

## 39.9 Explainable recommendations

Recommendations show useful reasons and trade-offs.

## 39.10 Preserve what matters

Changes clearly show what was kept and what changed.

## 39.11 Today-first Active Trip

The product shifts from planning to operational support.

## 39.12 Delay & Position Awareness

Foreground location improves real-time travel decisions.

## 39.13 Road Journey

Travel between destinations is part of the trip.

## 39.14 Smart Stops

Stops are planned around route, time, needs and detour.

## 39.15 Ahead, not nearby

Road-trip recommendations understand direction of travel.

## 39.16 Route Cost Awareness

Costs become part of journey decisions when reliable data exists.

---

# 40. V1 vs later UX boundaries

## V1

- onboarding value before account;
- Trip Workspace;
- Overview / Itinerary / Ideas / Inbox / Bookings;
- Map + Timeline;
- Fixed × Flexible;
- collaboration guest flow;
- priorities;
- suggestions;
- Ask Ambla;
- Proposal State;
- Current × Suggested;
- Apply / Undo;
- Today;
- foreground location;
- Road Journey;
- Smart Stops;
- Ahead;
- route replanning;
- basic route costs.

## V1+

- comments;
- formal voting;
- richer Activity Feed;
- Catch me up;
- I'm running late urban experience;
- proactive weather;
- smart notifications;
- background location;
- Overnight Journey Planning;
- hotels along route;
- richer real-time adaptation.

## Later

- advanced learned preferences;
- public itineraries;
- social/creator;
- complex proposal comparison;
- advanced group branches;
- CarPlay / Android Auto;
- richer offline;
- advanced EV planning.

---

# 41. Phase 5 Definition of Done

A Fase 5 está concluída quando:

1. o usuário consegue entender como entra no produto;
2. existe um fluxo claro para criar a primeira viagem;
3. Trip Workspace possui arquitetura definida;
4. colaboração possui jornada definida;
5. Ambla possui comportamento UX definido;
6. Active Trip possui hierarquia operacional definida;
7. localização e atraso possuem comportamento definido;
8. Road Journey possui experiência ponta a ponta definida;
9. mobile e desktop compartilham o mesmo modelo mental;
10. a navegação global e contextual é previsível;
11. estados principais estão definidos;
12. jornadas críticas estão documentadas.

---

# 42. Status

## PHASE 5 — USER JOURNEY & UX

**STATUS: COMPLETE**

Contextos concluídos:

- A — Entrada & primeira viagem
- B — Trip Workspace
- C — Planejamento colaborativo
- D — Ambla Intelligence UX
- E — Active Trip / Today
- F — Road Journey UX
- G — Navegação global & Arquitetura UX
- H — Consolidação User Journey v0.1

---

# 43. Próxima fase

> **Phase 6 — Information Architecture & Domain Model**

Objetivo:

Transformar a experiência definida em um modelo conceitual consistente.

A Fase 6 deve definir:

- entidades;
- relações;
- ownership;
- estados;
- constraints;
- Fixed × Flexible;
- Trip Item model;
- Participant / Guest;
- Booking;
- Destination;
- Day;
- Travel Leg;
- Route Stop;
- Preferences;
- Priorities;
- Suggestions;
- Ambla proposals;
- Price / Currency;
- Source / Confidence;
- lifecycle e state machines.

Princípio:

> **The domain should support the product vision without exposing its complexity directly to the user.**

