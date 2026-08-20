# Definição Oficial do Produto — v0.1

## 1. Visão do produto

Construir um **copiloto inteligente e colaborativo de viagens** que transforme uma intenção de viagem em um roteiro completo, realista e utilizável, ajudando os viajantes a planejar, decidir, organizar, adaptar e acompanhar a viagem antes e durante sua execução.

O produto deve reduzir drasticamente a necessidade de combinar diversas ferramentas como planilhas, anotações, Google Maps, mensagens, links soltos e conversas isoladas com ferramentas de IA.

A aplicação não deve apenas armazenar um roteiro: ela deve compreender o contexto da viagem e ajudar ativamente o viajante a tomar melhores decisões.

---

## 2. Problema principal

Planejar uma viagem, principalmente uma viagem complexa, geralmente exige combinar:

- destinos;
- hospedagens;
- voos;
- transportes;
- atrações;
- restaurantes;
- horários;
- reservas;
- orçamento;
- mapas;
- deslocamentos;
- preferências pessoais;
- preferências do grupo;
- informações espalhadas por links;
- conversas em aplicativos de mensagem;
- alterações durante a própria viagem.

As ferramentas existentes frequentemente resolvem apenas partes isoladas do problema.

O produto deve centralizar essas informações e, principalmente, **usar o contexto completo para construir e otimizar um roteiro realmente viável**.

---

## 3. Proposta principal de valor

> **Transformar uma ideia de viagem em um roteiro completo, realista e otimizado, permitindo que todos os participantes planejem juntos com o mínimo possível de atrito.**

A promessa principal é gerar rapidamente uma base de viagem suficientemente boa para que o usuário não precise começar de uma tela vazia.

A partir disso, o usuário pode editar, colaborar, adicionar compromissos reais e continuar refinando a viagem com auxílio do copiloto.

---

## 4. Público-alvo

Produto B2C destinado a viajantes em geral.

A experiência deve ser especialmente adequada para:

- casais;
- famílias;
- pequenos grupos de amigos;
- viajantes individuais;
- pessoas planejando viagens com múltiplas cidades;
- viagens com diversos compromissos, reservas e deslocamentos.

A arquitetura deve permitir viagens com um ou vários participantes desde o início.

Quando decisões de produto conflitarem, casais e pequenos grupos devem ser considerados os principais cenários de referência.

---

## 5. Posicionamento

O produto não deve ser percebido apenas como:

- gerenciador de viagens;
- agenda de roteiro;
- gerador de itinerários;
- chatbot de viagem.

Seu posicionamento deve ser:

> **Copiloto de viagem.**

O copiloto participa ativamente do planejamento sem retirar do viajante o controle da viagem.

---

# 6. Pilares do produto

## 6.1 Planejamento inteligente

O sistema deve conseguir transformar informações relativamente simples em uma primeira versão utilizável de uma viagem.

Exemplo:

> "Tenho 12 dias na Itália com minha esposa. Queremos conhecer Roma, Florença e Veneza. Gostamos de gastronomia e história e temos orçamento de aproximadamente €3.000."

O produto deve ser capaz de transformar essa intenção em uma proposta estruturada.

O princípio é:

> **Começar com um resultado bom é melhor do que começar com uma tela vazia.**

---

## 6.2 Otimização contextual

O roteiro não deve ser otimizado apenas por distância ou quantidade de atividades.

O sistema deve considerar, quando disponível:

- localização;
- deslocamento;
- horários;
- reservas;
- datas;
- orçamento;
- transporte;
- ritmo da viagem;
- prioridades;
- preferências;
- composição do grupo;
- descanso;
- clima;
- compromissos existentes.

O objetivo não é colocar o maior número possível de atividades em um dia.

O objetivo é criar **uma boa experiência de viagem**.

---

## 6.3 Colaboração sem fricção

Participantes não devem ser obrigados a criar uma conta para acessar uma viagem.

Uma viagem poderá ser compartilhada por:

- link;
- código;
- futuramente QR Code.

O proprietário poderá determinar o nível de acesso concedido.

Os níveis conceituais são:

1. visualizar;
2. participar;
3. editar.

Participantes poderão entrar:

- com conta;
- sem conta.

Convidados sem cadastro deverão informar apenas um nome ou apelido para serem identificados durante a colaboração.

---

## 6.4 Copiloto de IA

A IA deverá estar integrada à experiência do produto e não confinada a um chatbot.

O produto deverá combinar:

- interface visual;
- edição manual;
- copiloto conversacional;
- sugestões contextuais;
- automações;
- otimizações.

A IA é uma capacidade transversal do produto.

Ela não deve substituir a interface.

---

# 7. Princípio de autoridade da IA

A regra central será:

> **A IA propõe; o viajante decide.**

O sistema pode:

- detectar problemas;
- alertar;
- simular alternativas;
- reorganizar propostas;
- sugerir mudanças;
- explicar decisões.

Entretanto, modificações relevantes não devem ser aplicadas silenciosamente no roteiro oficial.

---

# 8. Compromissos e âncoras da viagem

O usuário pode chegar ao produto com partes da viagem já definidas.

Exemplos:

- Airbnb reservado;
- hotel reservado;
- passagem aérea comprada;
- trem comprado;
- ingresso comprado;
- restaurante reservado;
- evento com horário;
- passeio previamente contratado.

Essas informações devem funcionar como **âncoras da viagem**.

O copiloto deverá planejar o restante da viagem respeitando essas âncoras.

Princípio:

> **O copiloto adapta o roteiro à realidade do viajante; não força o viajante a adaptar sua viagem ao roteiro gerado pelo sistema.**

---

# 9. Flexibilidade dos itens

Um item não será simplesmente "fixo" ou "não fixo".

Propriedades específicas poderão possuir diferentes níveis de flexibilidade.

Exemplo:

**Coliseu**

- Data: 🔒 14/04
- Horário: 🔓 flexível
- Local: 🔒 Coliseu
- Duração: 🔓 flexível

Isso permitirá que o motor de planejamento reorganize apenas aquilo que realmente pode ser alterado.

---

# 10. Estados conceituais de um item

Um local, atividade ou compromisso poderá estar em estados como:

- sugestão;
- salvo;
- planejado;
- confirmado/reservado;
- realizado.

Também deverá ser possível possuir itens sem data definida.

Exemplo:

> "Quero conhecer essa praia durante a viagem."

O copiloto poderá posteriormente encontrar o melhor momento para encaixá-la.

---

# 11. Tipos de itens

O produto deve possuir um conceito genérico de item da viagem, que poderá representar diferentes categorias.

Exemplos:

- hospedagem;
- restaurante;
- atração;
- praia;
- passeio;
- transporte;
- evento;
- compras;
- atividade personalizada.

A definição técnica definitiva desse modelo ocorrerá durante a etapa de domain modeling.

---

# 12. Importação e links externos

O usuário deverá poder adicionar URLs relacionadas a itens.

Exemplos:

- Airbnb;
- Booking;
- Google Maps;
- site de restaurante;
- site de atração;
- TripAdvisor;
- GetYourGuide;
- Instagram;
- páginas comuns da web.

Quando tecnicamente possível, o sistema deverá tentar enriquecer automaticamente o item com informações como:

- nome;
- endereço;
- imagens;
- localização;
- descrição;
- datas;
- outros metadados relevantes.

O usuário sempre deverá poder corrigir ou completar manualmente os dados.

O item deverá manter referência para sua fonte original.

Exemplo:

> 🔗 Abrir no Airbnb

ou:

> 🔗 Ver no Google Maps

A capacidade técnica de extração de cada provedor será definida posteriormente.

---

# 13. Hierarquia do motor de planejamento

As decisões do copiloto deverão respeitar aproximadamente esta hierarquia:

## 1. Compromissos reais
**Respeitar**

Ex.:

- voo;
- hospedagem;
- ingresso;
- reservas.

## 2. Restrições
**Respeitar**

Ex.:

- datas;
- orçamento;
- mobilidade;
- horários.

## 3. Prioridades
**Maximizar**

Ex.:

- atrações imperdíveis.

## 4. Preferências
**Otimizar**

Ex.:

- ritmo;
- gastronomia;
- transporte;
- estilo de viagem.

## 5. Oportunidades
**Sugerir**

Ex.:

- atividades encontradas pelo copiloto;
- lugares próximos;
- alternativas.

---

# 14. Prioridades individuais e do grupo

Os participantes poderão indicar seu interesse em itens.

Conceitualmente:

- ❤️ Imperdível
- 👍 Quero conhecer
- 🤔 Se der tempo

Essas prioridades poderão ser individuais.

O sistema poderá interpretar a prioridade geral do grupo a partir delas.

---

# 15. Tomada de decisão coletiva

O produto não deve simplesmente decidir quem "ganhou" quando existem preferências conflitantes.

O copiloto deve atuar como mediador.

Quando houver conflito:

1. identifica o conflito;
2. apresenta alternativas;
3. explica os trade-offs;
4. permite ao grupo decidir.

Votação poderá fazer parte desse processo.

---

# 16. Estrutura de propriedade da viagem

Toda viagem deverá possuir um responsável principal.

Conceitualmente:

- Owner;
- Admin;
- Member;
- Guest;
- Viewer.

O proprietário poderá delegar determinados poderes administrativos.

A definição técnica das permissões ocorrerá posteriormente.

---

# 17. Conversão de convidado em usuário

Um participante que entrou como convidado deverá posteriormente poder criar uma conta sem perder sua participação.

Exemplo:

Guest "Gabriel"

↓

cria conta

↓

atividades anteriores são associadas ao novo usuário.

Isso inclui potencialmente:

- votos;
- comentários;
- sugestões;
- itens adicionados;
- preferências.

---

# 18. Private-first

As viagens serão privadas por padrão.

Inicialmente, o acesso ocorrerá por:

- proprietário;
- membros;
- convites.

Como visão futura, usuários poderão optar por tornar determinados roteiros públicos.

Isso poderá possibilitar funcionalidades como:

> "14 dias pela Europa Central"

e:

> "Usar este roteiro como base."

Entretanto, comunidade e descoberta pública não fazem parte do núcleo inicial do produto.

---

# 19. Perfil do viajante

O produto deverá permitir preferências globais.

Exemplo:

- ritmo equilibrado;
- gosta de caminhar;
- gosta de gastronomia;
- prefere clima frio;
- orçamento moderado.

Cada viagem poderá sobrescrever essas preferências.

Exemplo:

**Perfil geral**

Ritmo equilibrado.

**Viagem atual**

Ritmo intenso.

No longo prazo, o produto poderá aprender preferências através do comportamento do usuário.

---

# 20. Contexto de grupo

As preferências de uma pessoa podem mudar dependendo de com quem ela está viajando.

Portanto, futuramente o sistema poderá distinguir contextos como:

- viajando sozinho;
- viajando com parceiro;
- viajando com família;
- viajando com amigos.

Isso faz parte da visão de longo prazo e não necessariamente do MVP.

---

# 21. Tempo livre é parte do roteiro

O copiloto não deverá interpretar todo espaço vazio como um problema.

Tempo destinado a:

- descanso;
- exploração livre;
- café;
- caminhada;
- ausência deliberada de programação

deve ser considerado uma parte válida da experiência.

---

# 22. Detecção de conflitos

O produto deverá detectar situações potencialmente inviáveis.

Exemplo:

- atividade termina às 17:00;
- reserva seguinte começa às 17:15;
- deslocamento estimado é de 50 minutos.

O sistema não precisa impedir o usuário de manter a decisão.

Deve:

1. alertar;
2. explicar;
3. oferecer alternativas.

---

# 23. Realismo do roteiro

Quando o usuário adicionar atividades demais, o sistema não deverá simplesmente tentar encaixá-las.

O copiloto deverá avisar que o dia provavelmente está sobrecarregado e sugerir quais itens poderiam ser removidos ou reposicionados.

Critérios poderão incluir:

- prioridade;
- distância;
- logística;
- interesse do grupo;
- flexibilidade;
- ritmo escolhido.

Princípio:

> **Não criar roteiros bonitos no papel que sejam ruins na vida real.**

---

# 24. Experiência durante a viagem

O produto deverá continuar sendo útil depois que a viagem começar.

Durante a viagem, o copiloto poderá identificar mudanças relevantes.

Exemplos:

- chuva;
- atrasos;
- mudanças de horário;
- fechamento de atrações;
- deslocamentos maiores que o esperado.

O sistema poderá apresentar uma nova proposta para o restante do dia.

Essa proposta precisará ser aprovada antes de substituir o roteiro oficial.

---

# 25. Grau de personalização

O comportamento do copiloto poderá considerar:

## Perfil geral

- ritmo;
- orçamento;
- interesses;
- preferências de transporte;
- tolerância a caminhadas.

## Configuração específica da viagem

Exemplo:

- ritmo mais intenso;
- orçamento econômico;
- priorizar história;
- evitar longos deslocamentos.

---

# 26. Result-first

Quando houver informações suficientes, o produto deverá priorizar entregar uma proposta utilizável ao invés de submeter o usuário a longos formulários.

O copiloto deverá perguntar apenas quando a resposta tiver impacto significativo sobre o resultado.

Princípio:

> **Perguntar quando a resposta muda a decisão. Assumir quando a decisão é barata e facilmente reversível.**

Suposições relevantes deverão permanecer transparentes.

---

# 27. Explicabilidade

A IA não precisa justificar cada decisão.

Entretanto, alterações e recomendações importantes deverão possuir explicações curtas.

Exemplo:

> **Mover Coliseu para 09:00**
>
> Reduz deslocamentos e mantém Fórum Romano na mesma região do roteiro.

O objetivo é gerar confiança sem criar excesso de informação.

---

# 28. Confiabilidade das informações

O produto deve distinguir claramente a origem e o nível de certeza das informações.

Conceitualmente:

- 🔒 confirmado pelo usuário;
- ✓ obtido de uma fonte;
- ≈ estimativa;
- ✨ sugestão da IA.

O produto nunca deve transformar uma estimativa em informação confirmada.

---

# 29. IA não é dependência para acesso à viagem

O produto deverá continuar sendo útil caso recursos de IA estejam temporariamente indisponíveis.

Sem IA, o usuário ainda deverá conseguir:

- visualizar a viagem;
- consultar informações;
- editar o roteiro;
- mover atividades;
- adicionar itens;
- acessar reservas;
- colaborar.

Recursos inteligentes poderão ficar indisponíveis sem comprometer os dados principais.

---

# 30. Relação com reservas e compras

O produto não será inicialmente uma agência nem uma OTA.

Inicialmente deverá:

- organizar reservas;
- guardar referências;
- ajudar na descoberta;
- eventualmente direcionar o usuário para provedores externos.

No futuro, poderão existir:

- afiliados;
- parceiros;
- discovery;
- links comerciais;
- integrações de reserva.

Um marketplace próprio não é prioridade inicial.

---

# 31. Modelo comercial conceitual

A visão inicial é **freemium**.

Entretanto, monetização não precisa existir na primeira versão.

Conceitualmente, no futuro poderão existir:

## Free

- criação de viagens;
- roteiro;
- colaboração;
- recursos essenciais.

## Premium

Possibilidades:

- uso avançado do copiloto;
- mais otimizações;
- importações avançadas;
- recursos offline;
- inteligência de grupo;
- recursos adicionais de IA.

A definição comercial ocorrerá posteriormente.

---

# 32. Ciclo de vida da viagem

A visão de longo prazo acompanha todo o ciclo:

**Desejo de viajar**

↓

**Planejamento**

↓

**Preparação**

↓

**Viagem**

↓

**Histórico**

↓

**Aprendizado**

↓

**Próxima viagem**

O foco funcional inicial será principalmente:

> antes + durante a viagem.

---

# 33. North Star conceitual

A principal evidência de valor não deve ser simplesmente:

- roteiro gerado;
- quantidade de itens;
- quantidade de prompts de IA.

O resultado desejado é:

> **O usuário chegou a um roteiro viável e utilizável no qual realmente confiaria para realizar sua viagem.**

Uma evolução dessa métrica será:

> **O produto continuou sendo suficientemente útil para permanecer em uso durante a própria viagem.**

---

# 34. Momento mágico

O principal "momento mágico" do produto deverá ocorrer quando o usuário percebe:

> **"Ele pegou minha intenção, minhas restrições e o que já tenho reservado e transformou isso rapidamente em uma viagem que realmente faz sentido."**

Esse momento deve acontecer o mais cedo possível na jornada.

---

# 35. Diferencial competitivo

O principal diferencial não é simplesmente utilizar IA.

O diferencial é:

> **Um copiloto contextual que entende a realidade específica daquela viagem.**

Ele conhece, quando disponível:

- compromissos;
- flexibilidade;
- prioridades;
- viajantes;
- preferências;
- restrições;
- localização;
- logística;
- orçamento;
- contexto atual.

A qualidade das decisões deve vir dessa combinação.

---

# 36. Anti-objetivos

## Não ser uma agência de viagens

O produto ajuda a decidir, planejar e organizar.

Não precisa vender a viagem.

## Não ser uma rede social

Recursos sociais existem em função da viagem.

## Não ser apenas um chatbot

A experiência deve ser visual, estruturada e persistente.

## Não transformar férias em agenda corporativa

Eficiência não é o único objetivo.

O produto deve otimizar a experiência do viajante.

---

# 37. Princípios oficiais do produto

1. **Resultado antes de tela vazia.**
2. **A IA propõe; o viajante decide.**
3. **Compromissos reais têm prioridade sobre sugestões.**
4. **O roteiro se adapta à viagem, não a viagem ao roteiro.**
5. **Boa experiência é mais importante que quantidade de atividades.**
6. **Colaboração deve exigir o mínimo possível de atrito.**
7. **Informação confirmada não é igual a estimativa.**
8. **O produto deve continuar funcional sem IA.**
9. **O contexto da viagem é mais importante que um prompt isolado.**
10. **Tempo livre também pode ser planejamento.**
11. **Conflitos devem ser explicados, não escondidos.**
12. **O usuário deve manter controle sobre decisões importantes.**

---

# 38. Definição resumida oficial

> **Um copiloto inteligente e colaborativo de viagens que transforma intenções, preferências, compromissos e restrições reais em roteiros completos, viáveis e adaptáveis, permitindo que todos os participantes planejem juntos mesmo sem precisar criar uma conta.**

---

## Status

**Etapa 1 — Visão e Posicionamento: FECHADA**

Versão do documento: **v0.1**

As decisões deste documento deverão ser consideradas fonte de verdade para as próximas etapas do produto.