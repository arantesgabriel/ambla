# AMBLA — Product Evolution Roadmap

## 1. Objetivo

Este roadmap organiza a evolução do produto após a definição da AMBLA V1.

Ele não representa datas ou sprints.

Representa a **ordem lógica de evolução do produto**, respeitando dependências funcionais, técnicas e de aprendizado com usuários reais.

A progressão oficial é:

```text
V1
↓
V1+
↓
V1.x
↓
Later
```

A regra principal é:

> A AMBLA deve aprofundar primeiro sua proposta central antes de expandir para novas categorias de produto.

---

# 2. Princípios de evolução

## 2.1 Core before breadth

Antes de adicionar novas áreas, a AMBLA deve provar que consegue fazer muito bem:

- planejamento;
- colaboração;
- inteligência contextual;
- uso durante a viagem;
- road journey.

## 2.2 Real behavior before learned behavior

Recursos de aprendizado automático devem vir depois de observar uso real.

Não devemos tentar adivinhar padrões antes de termos dados suficientes.

## 2.3 Structured context before automation

Automação só deve crescer depois que o produto possui contexto estruturado confiável.

Exemplo:

```text
Trip Items
+
Bookings
+
Fixed / Flexible
+
Preferences
+
Priorities
↓
Automation
```

## 2.4 Explain before automate

Primeiro:

> Ambla recomenda e explica.

Depois:

> Ambla pode agir mais proativamente.

Nunca inverter essa ordem.

## 2.5 Private utility before public network

Viagens privadas e colaboração precisam funcionar muito bem antes de:

- roteiros públicos;
- creators;
- descoberta social;
- follows;
- likes.

## 2.6 Travel better, not faster

A evolução do produto não deve transformar AMBLA em uma ferramenta de produtividade para férias.

A qualidade da viagem continua acima da quantidade de atividades.

---

# 3. V1 — Core Product

## Objetivo

Provar a proposta central:

> Pessoas conseguem transformar informações fragmentadas em uma viagem colaborativa, realista, editável e utilizável na prática com apoio contextual da Ambla.

## Pilares

### 1. Trip Workspace

- Trips
- Destinations
- Days
- Trip Items
- Ideas
- Trip Inbox
- Bookings
- Travel Legs
- Upcoming / Active / Past
- Fixed × Flexible
- estados básicos
- preço e moeda
- origem e confiança da informação
- notas e links

### 2. Map + Timeline

- timeline diária
- mapa
- sequência
- deslocamentos
- horários
- duração
- edição manual
- mover entre dias
- Map + Timeline responsivo

### 3. Collaborative Planning

- share link
- código
- guest sem conta
- nickname
- View / Participate / Edit
- prioridades
- sugestões
- Trip Inbox compartilhado
- preferências dos participantes
- guest identity persistence
- guest → registered account

### 4. Ambla Intelligence

Operações principais:

- Build
- Review
- Change
- Explain

Ambla considera:

- bookings
- fixed / flexible
- priorities
- preferences
- people
- geography
- timing
- logistics

Inclui:

- Ask Ambla contextual
- Before × After
- Apply
- Undo
- Preserve what matters
- conflict detection
- incerteza explícita

### 5. Active Trip / Today

- Today
- Now
- Next
- timeline do dia
- booking access
- addresses
- Directions
- Ask Ambla

### 6. Journey / Road Trip

- Travel Legs
- road route
- distância
- driving time
- expected arrival
- drivers
- vehicle context
- Road Preferences
- Route Map + Timeline
- Smart Stops
- café / almoço / jantar
- combustível
- descanso
- detour awareness
- time-aware stops
- stops ahead
- combine needs
- route anchors
- custo básico
- consumo do veículo
- estimativa de combustível
- manual replan

## Critério para sair da V1

A AMBLA só deve avançar quando:

1. viagens puderem ser criadas e editadas sem IA;
2. Ambla utilizar contexto estruturado de verdade;
3. recomendações importantes forem explicáveis e reversíveis;
4. colaboração sem cadastro funcionar de ponta a ponta;
5. Today for útil em uma viagem ativa;
6. Smart Stops funcionarem em uma road trip real;
7. as oito jornadas de aceitação da Product Definition estiverem funcionais.

---

# 4. V1+ — Deepen the Travel Companion

## Objetivo

Transformar a AMBLA de um excelente planejador inteligente em um **Travel Companion mais presente antes e durante a viagem**.

Essa onda deve aprofundar as áreas já existentes em vez de abrir novos produtos.

---

## 4.1 Road Journey v1+

### Overnight Journey Planning

- detectar quando dividir viagem pode fazer sentido;
- sugerir região/cidade adequada para pernoite;
- dividir jornada entre dias;
- continuar viagem no dia seguinte;
- comparar drive-through × overnight.

### Hotels along route

- hospedagens próximas da rota;
- custo quando disponível;
- desvio;
- check-in;
- adequação ao ponto de parada.

### Route Cost Awareness ampliado

- preço de combustível quando disponível;
- pedágios;
- faixa de restaurantes;
- hospedagem;
- custo estimado total da road trip.

### Road adaptation

- `I'm running late`;
- posição atual quando autorizada;
- recalcular paradas;
- trocar parada que deixou de fazer sentido;
- adaptar previsão de chegada.

### Dependências

- routing confiável;
- places search;
- detour calculation;
- Trip Item model;
- Travel Leg;
- Smart Stops da V1.

---

# 5. Active Trip v1+

## Objetivo

Tornar a experiência durante a viagem mais contextual.

### Funcionalidades

- I'm running late
- Catch me up
- localização contextual
- clima
- closures
- transport delays quando disponíveis
- smart notifications
- departure reminders
- replanejamento do restante do dia
- alternativas próximas
- morning summary
- group day summary

### Regra de produto

> Be proactive when inaction has meaningful consequences.

A AMBLA não deve gerar notificações para manter engajamento artificial.

### Dependências

- Today
- Ambla context
- itinerary state
- current time
- trusted external data
- notification infrastructure

---

# 6. Collaboration v1+

## Objetivo

Aprofundar tomada de decisão coletiva sem transformar AMBLA em mensageiro.

### Funcionalidades

- comentários contextuais;
- votações;
- Activity Feed;
- change history;
- presença leve;
- notificações colaborativas;
- sugestões mais estruturadas.

### O que continua fora

- chat completo;
- cursores estilo Google Docs;
- social feed.

### Dependências

- Participant / Guest;
- permissions;
- priorities;
- suggestions;
- change model.

---

# 7. Trip Organization v1+

## Objetivo

Responder:

> O que já organizei e o que ainda falta?

### Budget

- orçamento;
- categorias;
- planned × actual;
- confirmed × estimated;
- múltiplas moedas;
- custo por participante;
- divisão simples.

### Preparation

- checklist manual;
- checklist contextual;
- prazos;
- responsáveis;
- trip readiness por áreas.

### Trip Essentials

- bookings importantes;
- endereço do hotel;
- seguro;
- contatos;
- confirmation numbers;
- notas críticas;
- acesso offline quando possível.

### What am I missing?

Ambla revisa:

- bookings;
- itinerary;
- transport;
- preparation;
- missing links;
- gaps.

### Dependências

- bookings estruturados;
- Trip Items;
- prices;
- participants;
- Ambla context.

---

# 8. Personalization v1+

## Objetivo

Começar a criar continuidade entre viagens sem ainda depender de aprendizado automático complexo.

### Global Traveler Profile

- default pace;
- walking;
- interests;
- transport preferences;
- budget sensitivity;
- planning style.

### Saved Places global

- salvar fora de uma Trip;
- organizar por destino;
- adicionar posteriormente a uma viagem.

### Trip override

```text
Global preference
↓
Trip preference
```

Trip preference continua vencendo.

### Controle do usuário

Preferências precisam ser:

- visíveis;
- editáveis;
- removíveis.

### Dependências

- Trip Profile da V1;
- user account;
- structured preferences.

---

# 9. V1.x — Expansion Through Context

V1.x representa o período em que o core já foi validado e podemos começar a ampliar a experiência ao redor dele.

Não precisa existir um único release chamado literalmente `V1.x`.

É uma família de evoluções.

---

# 10. Import & Ingestion v1.x

## Objetivo

Reduzir drasticamente o trabalho de trazer informações para a AMBLA.

### Funcionalidades

- screenshot → Trip Item;
- PDF → booking;
- import existing itinerary;
- text / notes → structured trip;
- conversations → structured context;
- mobile share extension;
- richer URL enrichment.

### Email import

Pode entrar no final dessa onda ou em Later dependendo de:

- permissões;
- privacidade;
- parsing;
- manutenção.

### Princípio

> Start from what you already have.

### Dependências

- robust Trip Item model;
- source / confidence;
- review-before-confirmation;
- Ambla extraction.

---

# 11. Advanced Group Decisions v1.x

### Change proposals

Exemplo:

```text
Replace Florence
with Bologna
```

AMBLA mostra impacto.

### Plan comparison

- Plan A × Plan B;
- custo;
- deslocamento;
- prioridades;
- ritmo;
- bookings afetados.

### Group-aware trade-offs

AMBLA ajuda grupos a tomar decisões mais difíceis.

### Dependências

- change model;
- collaboration;
- priorities;
- Ambla explanations;
- Before × After.

---

# 12. Smart Preparation v1.x

### Context-aware packing

Gerado a partir de:

- clima;
- duração;
- atividades;
- destinos;
- estilo de viagem.

### Shared packing

- itens pessoais;
- itens compartilhados.

### Travel requirements

- documentos necessários;
- requisitos de entrada;
- avisos de validade;
- fontes oficiais.

### Regra

Informações legais/migratórias precisam sempre ter:

- fonte;
- data;
- aviso de possibilidade de mudança.

### Dependências

- destinations;
- nationality/origin context quando fornecido;
- trusted data providers;
- source confidence.

---

# 13. Journey Intelligence v1.x

Depois dos Smart Stops e Overnight:

- melhores paradas por múltiplos critérios;
- traffic-aware route adaptation;
- road condition context;
- richer fuel planning;
- better scenic-stop discovery;
- route alternatives;
- more advanced cost comparisons.

### EV support

Pode começar nesta onda se houver demanda suficiente:

- range;
- charging;
- charging time;
- charging + meal combination.

EV planning avançado continua podendo migrar para Later.

---

# 14. Later — Long-Term Product Expansion

Estas capacidades pertencem à visão, mas não devem ditar decisões prematuras.

---

# 15. Learned Traveler Intelligence

## Objetivo

AMBLA aprende com viagens reais.

Pode aprender:

- pace;
- walking tolerance;
- preferred starting times;
- interests;
- successful planning patterns.

Mas:

> inferência não vira preferência permanente sem transparência.

### What Ambla knows about you

Usuário pode:

- visualizar;
- confirmar;
- corrigir;
- remover;
- resetar.

### Dependências

- várias viagens;
- feedback suficiente;
- Traveler Profile;
- telemetry adequada;
- privacy controls.

---

# 16. Group Profile

A mesma pessoa pode viajar de maneira diferente dependendo do grupo.

AMBLA pode futuramente entender:

```text
Gabriel alone
≠
Gabriel + spouse
≠
Gabriel + friends
```

Group Profile deve nascer de comportamento real, não de inferências precoces.

---

# 17. Public Itineraries

Private-first continua sendo a regra.

Mais tarde:

- tornar roteiro público;
- compartilhar publicamente;
- descoberta;
- usar roteiro como inspiração.

Não publicar nada automaticamente.

---

# 18. Make It Yours

Usuário encontra um roteiro existente e escolhe:

> **Make it yours**

AMBLA adapta para:

- novas datas;
- novo hotel;
- novas preferências;
- novo grupo;
- ritmo;
- orçamento;
- compromissos.

É preferível a simplesmente copiar um template.

---

# 19. Destination Discovery

Suportar melhor:

> Where should I go?

Considerando:

- orçamento;
- clima;
- época;
- duração;
- origem;
- interesses;
- histórico.

Ainda assim, AMBLA não deve virar um portal genérico de inspiração.

---

# 20. Public / Creator Ecosystem

Somente se houver evidência real de valor.

Possibilidades:

- itinerários públicos;
- curadores;
- creators;
- collections;
- recommendations.

Evitar transformar o produto automaticamente em:

- Instagram;
- Pinterest;
- rede social.

---

# 21. Price Intelligence

Possíveis evoluções:

- acompanhamento de preços;
- voo;
- hotel;
- alertas;
- histórico;
- melhores janelas.

Essa área depende fortemente de fornecedores e estratégia comercial.

Não pertence à promessa central inicial.

---

# 22. Advanced Financial Features

Possíveis evoluções:

- split avançado;
- settlement;
- quem deve quem;
- integração financeira.

Só devem existir se houver forte demanda.

AMBLA não deve virar Splitwise por acidente.

---

# 23. Secure Document Vault

Somente se existir justificativa forte.

Pode incluir:

- passport;
- visa;
- sensitive documents.

Exige:

- segurança reforçada;
- encryption;
- access controls;
- privacy design;
- compliance.

Não deve surgir como extensão casual de upload de arquivos.

---

# 24. Advanced Realtime Automation

Futuramente:

- detectar atraso automaticamente;
- monitorar alterações relevantes;
- sugerir replan;
- context triggers;
- proactive assistance.

Mas a regra continua:

> Ambla never silently changes important commitments.

---

# 25. Explicitly Not Now

Itens deliberadamente fora do foco:

- OTA própria;
- emissão própria de passagens;
- agência de viagens;
- GPS turn-by-turn;
- sistema bancário;
- wallet financeira;
- rede social como core;
- chat substituindo WhatsApp;
- follower count;
- gamificação;
- productivity scores;
- armazenar documentos sensíveis sem necessidade;
- mudanças autônomas em reservas confirmadas;
- agentes de IA expostos como complexidade técnica ao usuário.

---

# 26. Dependency Map

Visão simplificada:

```text
TRIP WORKSPACE
      │
      ├───────────────┐
      ↓               ↓
MAP + TIMELINE    COLLABORATION
      │               │
      └───────┬───────┘
              ↓
       AMBLA INTELLIGENCE
              │
      ┌───────┴─────────┐
      ↓                 ↓
    TODAY          TRAVEL LEGS
                        │
                        ↓
                   SMART STOPS
                        │
                        ↓
              OVERNIGHT / ROAD+
```

E:

```text
TRIP PROFILE
     ↓
GLOBAL PROFILE
     ↓
LEARNED PROFILE
     ↓
GROUP INTELLIGENCE
```

E:

```text
TRIP ITEMS
    ↓
BOOKINGS
    ↓
BUDGET / PREPARATION
    ↓
WHAT AM I MISSING?
```

---

# 27. Recommended Evolution Sequence

A ordem recomendada é:

## Wave 1 — AMBLA V1

Provar:

- planning;
- collaboration;
- contextual intelligence;
- Today;
- road journey;
- Smart Stops.

## Wave 2 — Travel Companion Depth

Adicionar:

- Overnight;
- I'm running late;
- Catch me up;
- realtime context;
- collaboration depth.

## Wave 3 — Trip Organization

Adicionar:

- budget;
- preparation;
- essentials;
- What am I missing?;
- global profile.

## Wave 4 — Friction Reduction

Adicionar:

- richer imports;
- screenshots;
- PDFs;
- share extension;
- existing itinerary ingestion.

## Wave 5 — Advanced Decisions

Adicionar:

- proposal comparison;
- group trade-offs;
- advanced route intelligence;
- preparation intelligence.

## Wave 6 — Long-Term Intelligence

Adicionar:

- learned preferences;
- group profiles;
- cross-trip personalization.

## Wave 7 — Network / Marketplace Opportunities

Somente se validado:

- public itineraries;
- Make it yours;
- creators;
- discovery;
- affiliate/booking opportunities.

---

# 28. Rule for Moving Features Forward

Uma feature só deve subir de `Later` para `V1.x` ou de `V1+` para `V1` quando houver pelo menos um dos sinais:

1. bloqueia o hero journey;
2. usuários pedem repetidamente;
3. elimina uma fricção relevante;
4. aumenta confiança significativamente;
5. melhora retenção/uso durante viagem;
6. existe uma oportunidade real de validação imediata;
7. uma dependência técnica já construída torna o custo muito baixo.

Evitar promover features apenas porque:

- são interessantes;
- concorrentes possuem;
- parecem boas em demo;
- são fáceis de construir.

---

# 29. Rule for Cutting Scope

Uma feature deve ser adiada quando:

- adiciona um novo domínio complexo;
- exige fornecedor externo ainda não validado;
- aumenta muito responsabilidade de segurança;
- não fortalece nenhum dos seis pilares;
- só cria valor após escala;
- pode ser validada manualmente primeiro;
- compromete qualidade do core.

---

# 30. Product Evolution North Star

A evolução da AMBLA deve seguir o ciclo:

```text
DISCOVER
   ↓
PLAN
   ↓
PLAN TOGETHER
   ↓
TRAVEL
   ↓
ADAPT
   ↓
LEARN
   ↓
NEXT TRIP
```

O produto deve ficar progressivamente melhor em cada parte desse ciclo sem perder sua promessa principal:

> **Turn your travel ideas, bookings and preferences into a trip that actually works.**

E sua filosofia:

> **Travel better, not faster.**

---

# 31. Fase 4 — Status

## COMPLETE

A Fase 4 definiu:

- tese da V1;
- seis pilares;
- escopo V1 Core;
- V1+;
- V1.x;
- Later;
- Explicitly Not Now;
- jornadas de aceitação;
- Definition of Done;
- dependências;
- ordem de evolução;
- critérios para promoção e corte de features.

---

# 32. Próxima fase

> **Phase 5 — User Journey & UX**

Objetivo:

Transformar capacidades e regras em uma experiência navegável.

A Fase 5 deve responder:

- como o usuário entra na AMBLA;
- como cria a primeira viagem;
- como adiciona conteúdo;
- como colabora;
- como conversa com Ambla;
- como navega Map + Timeline;
- como Today muda a experiência;
- como Road Journey funciona;
- como desktop e mobile se comportam;
- quais são os principais estados, vazios e transições.

