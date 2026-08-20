# AMBLA V1 — Product Definition

## 1. Objetivo da V1

A V1 deve ser considerada funcional quando uma pessoa conseguir:

> criar uma viagem, adicionar o que já sabe e o que já reservou, convidar outras pessoas, organizar prioridades, pedir ajuda à Ambla para montar ou revisar o roteiro, editar tudo manualmente, visualizar tempo + espaço e realmente usar o resultado durante a viagem.

E, no caso de deslocamento de carro:

> planejar o trecho, obter Smart Stops relevantes ao longo da rota e adaptar o percurso quando necessário.

---

## 2. Fluxo principal — Criar uma viagem

A entrada da AMBLA deve oferecer três caminhos conceituais:

```text
Create a trip

[ Plan with Ambla ]

[ Build it myself ]

[ Start from what I already have ]
```

Não precisam necessariamente ser três páginas ou três sistemas diferentes.

São três intenções iniciais.

### Plan with Ambla

Exemplo:

> “10 dias na Itália em abril com minha esposa. Queremos Roma, Florença e Veneza e gostamos muito de gastronomia e história.”

Ambla extrai:

- destinos;
- duração;
- viajantes;
- interesses;
- ritmo quando informado;
- outras restrições.

Se algo importante estiver faltando, pergunta apenas o necessário.

Depois cria a estrutura inicial.

### Build it myself

Usuário entra diretamente no workspace e começa por:

- destino;
- datas;
- lugar;
- hospedagem;
- atividade;
- reserva;
- Trip Inbox.

Ambla continua disponível, mas não é obrigatória.

### Start from what I already have

Esse é particularmente importante.

Usuário pode começar com:

- voo;
- hotel;
- Airbnb;
- ticket;
- restaurante;
- trem;
- lugares salvos.

Depois:

> **Build the trip around what we already have.**

Esse é um dos hero flows da V1.

---

## 3. Fluxo — Estruturar a viagem

A AMBLA precisa suportar:

```text
Trip
│
├── Destination
│   ├── Day
│   │   ├── Trip Item
│   │   └── Trip Item
│   └── Day
│
├── Destination
│
├── Travel Leg
│
├── Ideas
│
├── Inbox
│
└── Bookings
```

Não significa que essa hierarquia inteira fique exposta visualmente.

Uma viagem para um único destino deve continuar parecendo simples.

---

## 4. Fluxo — Adicionar informação

Na V1 o usuário deve conseguir adicionar algo de quatro maneiras principais:

### Manual

> Add place  
> Add booking  
> Add activity

### Busca

> “Colosseum”

Seleciona resultado e adiciona.

### URL

Cola uma URL.

AMBLA tenta obter:

- nome;
- endereço;
- coordenadas;
- origem;
- informações disponíveis.

Se falhar:

> mantém o link e permite preenchimento manual.

### Trip Inbox

Usuário pode simplesmente jogar:

> “https://...”

ou:

> “Restaurante que a Ana mandou”

sem decidir imediatamente em qual dia vai entrar.

---

## 5. Fixed × Flexible

A V1 precisa tratar isso como regra estrutural, não apenas decoração visual.

Um item pode possuir:

```text
Place       Fixed
Date        Fixed
Time        Flexible
Duration    Flexible
```

Outro:

```text
Place       Fixed
Date        Flexible
Time        Flexible
```

Ambla deve compreender essas diferenças.

### Regra obrigatória

> Uma reorganização genérica nunca pode alterar uma propriedade fixed sem consentimento explícito.

Exemplo:

> “Make Friday better.”

não dá permissão para mover um voo confirmado.

---

## 6. Ideas → Itinerary

Itens não precisam nascer programados.

Exemplo:

```text
IDEAS

Roscioli
Borghese Gallery
Giolitti
Villa Borghese
```

Usuário pode:

- arrastar para um dia;
- pedir à Ambla para encaixar;
- remover;
- manter sem data.

Ambla também pode dizer:

> “I couldn’t fit two of your saved places without making the itinerary too packed.”

Isso é comportamento correto.

---

## 7. Map + Timeline

O roteiro principal precisa conectar **tempo e geografia**.

### Timeline

Exemplo:

```text
TUESDAY · ROME

09:30
● Breakfast

   12 min walk

11:00
● Colosseum
  ❤️ Must-see

   18 min

13:30
● Lunch
```

### Map

Precisa representar:

- itens daquele dia;
- ordem;
- localização;
- sequência;
- rota/deslocamento;
- itens selecionados.

#### Mobile

Timeline é mais importante.

Mapa pode entrar como:

> View map

ou bottom sheet/layout adaptativo.

#### Desktop

Map + Timeline lado a lado é uma forte opção.

---

## 8. Edição manual

O usuário precisa manter controle total.

Na V1:

- mover item;
- mover entre dias;
- alterar horário;
- alterar duração;
- mudar estado;
- editar detalhes;
- fixar/desafixar;
- mandar para Ideas;
- excluir;
- reorganizar;
- desfazer mudança importante.

AMBLA não deve exigir que o usuário “converse com IA” para editar sua própria viagem.

---

## 9. Colaboração — fluxo obrigatório

Owner:

> Share trip

gera:

- link;
- código;
- nível de acesso.

Participante abre:

```text
Join Italy 2027

[ Continue as guest ]
[ Sign in ]
```

Guest:

> What should we call you?

e entra.

---

## 10. Permissões da V1

Três níveis são suficientes:

### View

Pode visualizar.

### Participate

Pode:

- marcar prioridades;
- adicionar ao Inbox;
- sugerir itens;
- registrar preferências.

### Edit

Pode modificar o roteiro diretamente.

Owner continua podendo:

- revogar;
- mudar permissões;
- remover participante.

---

## 11. Prioridades

Cada participante pode marcar:

> ❤️ Must-see  
> 👍 Interested  
> 🤔 If there’s time

A AMBLA precisa armazenar **quem marcou o quê**.

Não apenas gerar uma pontuação agregada.

Exemplo:

```text
Colosseum

Gabriel   ❤️
Ana       ❤️

Food Tour

Gabriel   👍
Ana       ❤️
```

Isso alimenta a inteligência.

---

## 12. Preferências da viagem

Na V1, o Trip Profile deve ser relativamente simples.

Por participante quando fizer sentido:

### Pace

- Relaxed
- Balanced
- Full

### Walking

- Low
- Moderate
- High

### Interests

- Food
- History
- Nature
- Shopping
- Nightlife
- Culture
- etc.

### Budget sensitivity

- Low
- Moderate
- High

Não precisa ser um questionário obrigatório.

Pode ser preenchido progressivamente.

---

## 13. Ambla — operação Build

Uma operação central da V1:

> **Build the trip around what we already have.**

Input:

```text
Destinations
+
Dates
+
Bookings
+
Ideas
+
Priorities
+
Preferences
+
Constraints
```

Ambla deve produzir:

- distribuição por dias;
- sequência;
- horários aproximados;
- espaços livres;
- deslocamentos;
- itens não utilizados;
- justificativas importantes.

---

## 14. Ambla — operação Review

Usuário pode pedir:

> Review this trip.

Ou:

> Review Friday.

Ambla procura no mínimo:

- overlaps;
- deslocamento impossível;
- pouco intervalo;
- horários incompatíveis;
- conflito com item confirmado;
- zig-zag significativo;
- dia muito carregado;
- lugares fechados quando houver dado confiável.

Resultado não deve ser uma redação gigante.

Exemplo:

```text
3 things worth checking

! Thursday has too much travel
! Museum timing may be tight
✓ No confirmed bookings are affected
```

---

## 15. Ambla — operação Change

Precisa compreender linguagem natural como:

> Make Tuesday more relaxed.

> Reduce walking.

> Keep the afternoon free.

> Fit Roscioli somewhere.

> Don’t change any bookings.

> Prioritize Ana’s must-sees.

Ambla produz uma **proposta estruturada**.

---

## 16. Before × After

Mudanças relevantes devem ser verificáveis.

Exemplo:

```text
CURRENT

Colosseum
↓ 35 min
Trevi
↓ 42 min
Lunch


SUGGESTED

Colosseum
↓ 15 min
Lunch
↓ 12 min
Trevi
```

Resultado:

> ~50 min less travel  
> Same must-see places  
> Confirmed dinner unchanged

CTA:

> Apply changes

---

## 17. Preserve what matters

Toda reorganização relevante deve destacar:

### Kept

- confirmed bookings;
- fixed items;
- important priorities.

### Changed

- ordem;
- horário;
- item removido;
- dia alterado.

### Impact

- deslocamento;
- tempo livre;
- prioridades preservadas.

Essa capability é parte da confiança da AMBLA.

---

## 18. Undo

Mudanças aplicadas pela Ambla devem poder ser revertidas.

Na V1 não precisamos criar um sistema visual complexo de versionamento.

Mas:

> Apply → Undo

é obrigatório para mudanças relevantes.

---

## 19. Ask Ambla

A inteligência deve ser contextual.

Usuário pode abrir Ambla estando em:

### Trip

> “O que está faltando?”

### Day

> “Esse dia está corrido?”

### Place

> “Onde encaixa melhor?”

### Booking

> “Isso entra em conflito com alguma coisa?”

O contexto da tela acompanha a interação.

---

## 20. Today — viagem ativa

Quando a data atual estiver dentro da viagem, o comportamento muda.

Tela principal:

```text
ROME · DAY 3

NOW

Colosseum
10:00–12:00

NEXT

Lunch
13:00

12 min walk

[ Directions ]
[ Booking ]
[ Ask Ambla ]
```

Depois:

> rest of the day.

---

## 21. Today precisa funcionar sem IA

Mesmo que Ambla esteja indisponível, o usuário precisa conseguir:

- ver roteiro;
- ver endereço;
- consultar booking;
- ver próximo item;
- abrir navegação;
- editar.

Isso é um critério técnico importante para a V1.

---

## 22. Directions

AMBLA não precisa fazer turn-by-turn navigation.

A ação:

> Directions

abre:

- Google Maps;
- Apple Maps;
- outro app suportado.

Nosso produto continua responsável por:

> **qual é o próximo destino e por que você está indo até ele.**

O aplicativo de mapas cuida da navegação.

---

## 23. Road Journey — criar um Travel Leg

Exemplo:

```text
Add travel

Uberlândia
↓
São Paulo

Car

Departure
06:00
```

A V1 calcula/obtém:

- distância;
- driving time;
- arrival estimate;
- rota.

Pode perguntar adicionalmente:

> How many drivers?

e ter Road Preferences.

---

## 24. Road Preferences

Começaria simples:

### Stops

- Few
- Balanced
- Frequent

### Detours

- Minimal
- Balanced
- Worth it

### Night driving

- Avoid
- Okay

### Interesting stops

- Include
- Don’t prioritize

Defaults devem existir.

Não obrigar o usuário a configurar tudo.

---

## 25. Smart Stops — geração inicial

AMBLA recebe:

```text
Route
Departure
Expected duration
Time of day
Preferences
```

e propõe:

```text
06:00
Departure

08:20
Coffee
+4 min detour

11:45
Lunch
+7 min detour

15:00
Fuel + rest
+2 min detour

18:30
Arrival
```

Esses horários devem ser tratados como estimativas/janelas.

Não compromissos rígidos.

---

## 26. Smart Stop card

Um resultado deveria priorizar algo como:

```text
Café da Serra

Good stop in ~32 min

+4 min detour
$$
Open now

Coffee · Bathroom · Fuel nearby
```

Muito mais útil que:

```text
4.8 stars
2,493 reviews
```

Rating pode existir, mas não dominar a decisão.

---

## 27. “Ahead”

A consulta precisa ser orientada à rota.

Exemplos V1:

> Find coffee ahead.

> Find lunch ahead.

> Find fuel ahead.

> We need a break.

Resposta deve considerar:

> onde o usuário estará futuramente seguindo a rota.

Isso é uma assinatura funcional importante.

---

## 28. Combine stops

AMBLA deve tentar evitar:

```text
Fuel
↓
15 min
Coffee
↓
20 min
Bathroom
```

quando existe:

```text
Fuel + Coffee + Bathroom
```

em uma boa parada.

Não precisa ser um algoritmo perfeito inicialmente.

Mas a preferência por **combinar necessidades** deve existir.

---

## 29. Custos da rota

Quando houver dados:

### Restaurante

> $$

ou faixa indicativa.

### Combustível

> R$ X,XX/L

quando disponível.

### Travel Leg

Com consumo conhecido:

```text
Distance
620 km

Consumption
11 km/L

Estimated fuel
~56 L

Estimated cost
~R$ 350
```

Sempre marcado como estimado.

---

## 30. Replanejamento de estrada

Se o usuário alterar:

> Departure: 06:00 → 07:20

AMBLA deve conseguir:

> Replan stops

e recalcular:

- café;
- almoço;
- descanso;
- previsão de chegada.

Na primeira versão isso pode ser explicitamente acionado.

Não precisamos de tracking contínuo sofisticado.

---

## 31. O que NÃO entra na conclusão funcional da V1

A V1 pode ser considerada pronta mesmo sem:

- Overnight Journey Planning;
- hotel durante percurso;
- comentários;
- votação formal;
- Activity Feed completo;
- Global Traveler Profile;
- aprendizado automático;
- Budget detalhado;
- Splitwise;
- packing;
- documentos;
- public itineraries;
- social;
- importação automática de Gmail;
- realtime sofisticado;
- clima proativo;
- price tracking.

Isso é importante porque cria uma definição objetiva de **done**.

---

# 32. V1 — principais jornadas end-to-end obrigatórias

A V1 deve suportar **8 jornadas de aceitação de produto**.

## Journey 1 — Solo planning

> Usuário cria viagem → adiciona destinos → adiciona lugares → organiza dias → visualiza mapa/timeline → edita.

**Precisa funcionar sem Ambla.**

## Journey 2 — Start from bookings

> Usuário cria viagem a partir de reservas existentes → marca compromissos fixed → adiciona ideias → Ambla constrói o restante ao redor delas.

**Hero Journey.**

## Journey 3 — Collaborative trip

> Owner cria viagem → envia link → guest entra sem conta → marca prioridades → adiciona sugestão → Ambla usa preferências dos dois.

**Hero Journey.**

## Journey 4 — Review & improve

> Existe roteiro → Ambla detecta problema → explica → mostra alternativa → usuário compara → aplica → consegue desfazer.

**Hero Journey.**

## Journey 5 — Active trip

> Viagem começa → Today aparece → usuário vê Now/Next → acessa booking → abre Directions → consulta Ambla.

## Journey 6 — Road trip creation

> Usuário cria trecho de carro → informa saída → AMBLA mostra rota, distância e duração → gera Smart Stops.

**Hero Journey de Road Trip.**

## Journey 7 — Road trip adjustment

> Saída muda → usuário pede replanejamento → horários das paradas são atualizados → rota continua coerente.

## Journey 8 — Guest conversion

> Guest participa → cria conta depois → mantém prioridades/sugestões/contribuições.

Importante para a proposta de colaboração sem barreira.

---

# 33. Critérios de conclusão da V1

## A. Useful without AI

> O roteiro continua totalmente utilizável sem geração de IA.

Obrigatório.

## B. Context-aware intelligence

> Ambla efetivamente utiliza reservas, fixed/flexible, prioridades, preferências e logística.

Se estiver apenas gerando texto bonito:

> V1 não está pronta.

## C. Reversible intelligence

> Recomendações importantes são explicáveis e reversíveis.

## D. Collaboration without friction

> Outra pessoa consegue contribuir sem passar por cadastro obrigatório.

## E. Travel-ready

> O roteiro é útil fora da tela de planejamento: Today e Road Journey funcionam em cenário real.

---

# 34. Definição curta de “V1 Done”

> **AMBLA V1 is done when two travelers can take fragmented trip information, turn it into a realistic shared itinerary with Ambla, understand and control its recommendations, and confidently use that plan during the trip — including a road journey with contextual Smart Stops.**

Essa definição impede que a equipe considere a V1 pronta apenas por existir:

- chat;
- mapa;
- geração de roteiro.

A AMBLA precisa entregar o **ciclo completo**.

---

# 35. Escopo resumido da V1

A V1 é organizada em seis pilares:

1. **Trip Workspace**
2. **Map + Timeline**
3. **Collaborative Planning**
4. **Ambla Intelligence**
5. **Active Trip / Today**
6. **Journey / Road Trip**

Bookings, preferências de viagem, Fixed × Flexible, custos básicos e níveis de confiança atravessam esses pilares.

---

# 36. Fora da V1 / evolução posterior

## V1+

- Overnight Journey Planning;
- hotéis ao longo da rota;
- I’m running late;
- Catch me up;
- comentários;
- votações;
- Activity Feed;
- Budget completo;
- Trip Essentials;
- checklist contextual;
- What am I missing?;
- Global Traveler Profile;
- Saved Places global;
- clima e contexto realtime mais avançado.

## Later

- aprendizado automático;
- Group Profile histórico;
- public itineraries;
- Make it yours;
- descoberta ampla de destinos;
- importação automática de email;
- parsing avançado de PDFs e screenshots;
- packing inteligente;
- documentos e requisitos de entrada;
- price tracking;
- recursos sociais/creator;
- settlement financeiro;
- EV planning avançado.

---

# 37. Princípio geral da V1

> **AMBLA V1 ajuda pessoas a transformar informações fragmentadas em uma viagem colaborativa e viável, entende o que não pode mudar, ajuda a melhorar o roteiro e continua útil tanto durante o dia quanto em deslocamentos por estrada.**

