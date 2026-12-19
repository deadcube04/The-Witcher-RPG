# Painel do Mestre do Nexus — Plano de implementação

> **Para quem for executar** — Usar a skill `superpowers:executing-plans` para percorrer as tarefas em ordem. Marcar cada passo com `[x]` somente após conferir o resultado. Este documento não inicia a implementação.

**Objetivo** — Permitir que um mestre conduza, registre e encerre uma luta de Ordem com dados físicos, sem perder a vez, o alvo ou os recursos ao alternar entre notebook e tablet.

**Arquitetura** — Uma cena ativa por mestre, com estado atual e histórico de ações no PostgreSQL. A API calcula a prévia, revalida o comando e grava cada ação com todas as consequências. A interface mantém apenas seleção e rascunhos locais, apresenta a resposta confirmada e atualiza as fichas relacionadas.

**Tecnologias** — Go, Gin, GORM, PostgreSQL e Goose no backend. React, TypeScript estrito, Vite, TanStack Router, Query e Form, Zod, componentes Nexus, Tailwind e Motion no frontend.

**Especificação** — [US01 a US12](US.md) e [guia do mestre com exemplos numéricos](../../painel-do-mestre.md).

**Base consultada** — Árvore local de `C:\rpg-project`, branch `main`, HEAD `890d49b`, 19/12/2026. Os caminhos abaixo são relativos à raiz. O diagnóstico é estático. Nenhum banco ou ambiente em execução foi inspecionado.

**Status** — Pronto para iniciar a implementação. As regras de mesa estão consolidadas. Os nomes, interfaces, valores operacionais e medidas de compatibilidade deste plano são propostas técnicas. Nenhuma tarefa foi executada.

## Restrições globais

- Ler [AGENTS.md](../../../AGENTS.md) e as regras [React](../../../.AGENTS/rules/React-write-rule.md) e [Go](../../../.AGENTS/rules/Go-write-rule.md) antes de trabalhar nas respectivas stacks. Respeitar as preferências locais de Git, Markdown e verificação.
- O escopo atual não inclui testes automatizados nem operações de escrita no Git. As verificações abaixo são inspeções, compilação, análise estática e percursos manuais para a futura implementação.
- Primeira versão exclusiva do mestre, um aparelho em uso por vez, mesma rede, uma cena ativa até o encerramento. Sem pausa, investigação, mapa, documentos, estatísticas visuais ou automação de condições.
- A ficha do agente é a fonte dos seus recursos. Ameaças e NPCs têm unidades independentes. Nenhuma ação de combate altera um registro de catálogo.
- O mestre decide acerto, erro, teste de morte, exceções de turno e valores físicos fora da faixa. Os limites de autorização, integridade e consistência continuam obrigatórios.
- Reaproveitar dependências e componentes existentes. Antes de qualquer import externo novo, seguir o processo de manifesto, lockfile, auditoria e consulta previsto nas regras. Não há pacote novo previsto.

## Focos de revisão

| Risco para a mesa | Resultado exigido | Conferir em |
| --- | --- | --- |
| Editor antigo reenvia a ficha inteira após um golpe | Conflito explícito, rascunho preservado e PV recentes intactos | T01, T02, T17 |
| Um pedido se repete após a resposta se perder | Mesmo recibo e um único efeito, inclusive em área e no encerramento | T05, T09, T18 |
| Duas ameaças iguais trocam de posição | A unidade certa mantém danos, efeitos e alvo | T06, T13 |
| Uma correção afeta uma cura ou queda posterior | Prévia mostra o impacto e a correção conserva a cronologia | T10, T15 |
| Troca de aparelho durante a virada de rodada | Uma única redução de duração, mesmas falhas e mesmo participante ativo | T06, T16, T17 |

## 1. Pontos de integração existentes

| Evidência no projeto | Implicação |
| --- | --- |
| `frontend/src/features/home/HomePage.tsx`, `shared/lib/recent-access.ts` sob `frontend/src` e `features/campaigns/CampaignDetailPage.tsx` | A página inicial usa o último acesso. Separar a cena ativa de “Última ficha ou campanha”. Reusar o vínculo da campanha para escolher o elenco. |
| `backend/internal/characters/character.go`, `storage_character.go` e `frontend/src/components/data-display/RpgResourceBar.tsx` | O cálculo limita o atual ao máximo. A barra converte excesso em temporário. Mudar um lado só perde 23/20. O repositório reescreve recursos ao salvar a ficha. |
| `backend/internal/httpserver/character.go` e `frontend/src/features/characters/EditableCharacterSheet.tsx` | O PATCH aceita `systemData` amplo e o editor envia um rascunho com atraso. Verificar versão também nas gravações fora do painel. |
| `backend/internal/characters/storage_attack_entry.go`, `frontend/src/shared/contracts/ordem-attack.ts`, `ordem-ritual.ts` e `bestiary.ts` | Reutilizar perícia vinculada e versões de ritual. Alguns críticos e danos são textos ou nulos. Não inferir zero nem avaliar texto como código. |
| `backend/cmd/api/main.go`, `backend/internal/httpserver/router.go`, `frontend/src/shared/api/client.ts` | A escuta e a validação de host e origem são locais. A URL do cliente pode derivar da origem da página. O tablet precisa de acesso próprio ao mesmo servidor. O servidor atual limita escritas HTTP a 30 segundos. |
| `backend/cmd/migrate/main.go`, `backend/migrations/embed.go` e `dumps/rpg-manager-backup-shema.sql` | O comando disponível aplica migrações com `up`. O dump é referência histórica. Conferir restrições reais em uma cópia do banco antes de alterar recursos. |

**Convenções do plano** — `B/` representa `backend/internal/`, `F/` representa `frontend/src/`, `C/` representa o novo diretório `backend/internal/combat/` e `M/` representa o novo diretório `frontend/src/features/combat/`. Cada tarefa indica arquivos novos e existentes. Manter um único responsável por vez pelos arquivos compartilhados de rotas, contratos, composição e consultas.

## 2. Contratos propostos antes da implementação

### 2.1. Estado persistente

Usar migrações SQL versionadas em `backend/migrations/`, com identificadores livres posteriores a `202610010002`, seguindo o padrão do projeto. Usar UUID para identidades e horários do servidor em UTC. Não executar migrações no início da API.

| Estrutura proposta | Campos essenciais e integridade |
| --- | --- |
| `core.character_sheet` existente | Acrescentar `revision bigint` não nula, inicial 1. Incrementar nas gravações da ficha e dos recursos pelo combate. Manter as relações com proprietário e personagem. |
| `core.combat_scene` | ID, proprietário, campanha, sistema, nome, `active/ended`, revisão, rodada a partir de 1, participante atual, início e fim. Índice único parcial por proprietário enquanto ativa. Fim obrigatório só em cena encerrada. |
| `core.combat_participant` | ID próprio, cena, tipo `agent/threat/npc`, referência à ficha ou ameaça, apelido, iniciativa, posição, presença na ordem, estado de vida, falhas de 0 a 3, último atacante e origem da queda. PV próprios apenas para unidades locais. Uma ficha não entra duas vezes na mesma cena. |
| `core.combat_effect` | ID da aplicação, participante, referência à definição, nome e descrição curta, natureza, rodada inicial e rodada de expiração exclusiva. Duas unidades da mesma criatura têm aplicações distintas. |
| `core.combat_event` | ID, cena, sequência crescente, rodada, instante, autor, tipo, origem, versão do formato, dados da ação, correção de evento anterior e chave do comando. Preservar o original. Índices por cena e sequência e por cena e autor. |
| `core.combat_event_target` | Evento, participante, valores brutos, multiplicadores, bônus, defesas, aplicação, perdas e estados antes e depois. Unicidade por evento e alvo. Índice por participante e evento para filtro. |
| `core.combat_command` | Chave única por proprietário e `commandId`, operação, conteúdo normalizado, cena, revisão produzida e recibo. Evitar reaplicar a mesma confirmação mesmo depois de encerrada a cena. |
| `core.combat_snapshot` | Cena, marco de abertura ou encerramento, horário e cópia versionada dos participantes e recursos. Para reforços, guardar os valores de entrada no evento de inclusão. |

Garantir que participante ativo, autor e alvos pertençam à mesma cena mediante chaves compostas ou validação transacional equivalente. As referências históricas guardam nomes, identidade original e valores independentemente da existência futura da definição. Não apagar em cascata o histórico ao excluir uma ficha. Rejeitar remoção ou desvinculação durante uso ativo com `CONTENT_IN_USE`. Preservar os dados históricos de cenas encerradas e as regras atuais de preservação de fichas avulsas.

**Condições** — Consultar `core.condition_definition` e as referências de `B/encyclopedia/rules.go`. Reusar o texto curto cadastrado quando suficiente. Se faltar, complementar com tabela de apresentação de Ordem vinculada à definição e migração de dados para Atordoado, Abalado e Cego. Não transformar a descrição em modificadores de combate.

### 2.2. Rotas e dados

Todas as rotas abaixo são propostas sob `/api/v1`. O servidor identifica o proprietário a partir do contexto configurado. Nunca aceitar `ownerId` como autorização enviada pelo navegador.

| Método e caminho | Entrada e retorno |
| --- | --- |
| `GET /combats/active` | Retorna `{scene: CombatView}` ou `{scene: null}`. Incluir campanha para identificar uma partida aberta em outro contexto. |
| `GET /campaigns/:id/combats` | Histórico por campanha, mais recentes primeiro. Lista vazia válida. |
| `POST /campaigns/:id/combats` | `commandId, name, participants[]`. Cada entrada indica tipo, referência quando existir, apelido, iniciativa, posição e PV preenchidos quando ausentes. Retorna 201 com recibo e visão atual. |
| `GET /combats/:id` | `CombatView` da cena ativa ou encerrada. Detalhes extensos de fichas, rituais e Bestiário são carregados sob demanda pelas consultas existentes. |
| `POST /combats/:id/preview` | Recebe intenção de ação ou correção e revisões esperadas. Retorna parcelas, avisos e estados projetados sem alterar o banco. |
| `POST /combats/:id/commands` | Recebe um comando discriminado. Retorna 200 com recibo, cena atual e identificadores das fichas afetadas. Encerramento também é um comando. |
| `GET /combats/:id/events` | `authorId?`, `targetId?`, `beforeSequence?`, `limit?`. Padrão 30, máximo 100. Ordem decrescente, sem duplicar um ataque com vários alvos. Retornar `items, nextCursor`. |
| `GET /combats/:id/effects` | Lista de definições disponíveis para aplicar na cena, com nome, natureza e descrição breve. |
| `GET /combats/:id/changes` | Notificações de revisão para a mesa e a ficha, com retomada por leitura do estado atual. Sem conteúdo privado nas notificações. |

**Projeções e comandos**

- `CombatView` contém `id, campaignId, campaignName, systemId, name, status, revision, round, currentParticipantId, startedAt, endedAt, participants[]`. Cada participante tem ID da unidade, tipo, referência, apelido, posição, iniciativa, barras visíveis, revisão da ficha quando aplicável, estado de vida, falhas e efeitos. Para ameaças importadas respeitar `bestiaryIdSchema`.
- `Command` contém `commandId, expectedRevision, expectedSheets[], kind, payload`. Cada item de `expectedSheets` identifica ficha e revisão. A prévia usa a mesma intenção sem consumir `commandId`. Gerar a chave uma vez por confirmação. Ao editar a intenção após um conflito, criar outra chave.
- Ordem e ciclo usam `addParticipant, withdraw, reorder, selectTurn, advance, end`. Recursos e estados usam `adjustResource, heal, deathResult, applyEffect, changeEffect, removeEffect`. Ações usam `resolveAction` e `correctEvent`.
- `resolveAction` contém autor, tipo de ação, referência opcional à arma, habilidade ou ritual, versão do ritual, reação, resultado declarado, valores físicos e parcelas por tipo. Cada parcela admite **ou** lista de dados **ou** total, bônus separado e referência à fórmula. Cada alvo declara participante, resultado de área e ajustes por tipo. Rejeitar alvos repetidos.
- Resposta da prévia traz resultados por alvo, campos sugeridos e alterados, avisos, recursos antes e depois e revisões utilizadas. O servidor calcula novamente ao confirmar. Valor físico improvável gera aviso. Identidade inválida, alvo incompatível ou soma fora dos limites de armazenamento impedem a gravação.
- Padrão de erro existente `{error:{code,message}}`. Usar 400 `INVALID_REQUEST`, 403 `FORBIDDEN`, 404 `COMBAT_NOT_FOUND` para cena ausente ou de outro proprietário, 409 `CONFLICT` para versão, duplicação incompatível ou cena encerrada e 409 `CONTENT_IN_USE` para vínculos ativos. Incluir o novo código nos dois lados. Não retornar mensagens de infraestrutura.

### 2.3. Ordem de gravação e recuperação

1. Validar DTO, identidade e escopo. Iniciar transação e reservar a chave do comando. Para chave já confirmada com o mesmo conteúdo e proprietário, devolver o recibo original e o estado atual, sem reaplicar nem regredir o cache. Conteúdo diferente com a mesma chave gera conflito.
2. Bloquear a cena e as fichas envolvidas em ordem estável. Verificar revisões, fase da cena e pertencimento dos alvos. O início usa a restrição de cena ativa para resolver duas criações simultâneas.
3. Resolver a ação com as mesmas funções puras da prévia. Persistir recursos, estados, efeitos, eventos e revisões na mesma transação. Uma falha em qualquer alvo desfaz todo o conjunto.
4. Confirmar o recibo e só depois avisar os clientes. A perda de uma notificação se resolve consultando a revisão. Em perda da resposta, reutilizar a chave. Nunca restaurar automaticamente um rascunho antigo sobre a resposta mais recente.
5. Na ficha comum, exigir a revisão lida para atualizar. Se houver alteração de recursos de um agente em cena, encaminhar o ajuste pelo mesmo serviço do combate para registrar o evento. Salvar apenas narrativa não deve regravar os PV da cópia antiga.

### 2.4. Cálculo e casos de borda

- Prévia e confirmação usam o mesmo cálculo em Go. O navegador envia entradas, exibe a decomposição e não decide o saldo persistido.
- Para cada tipo, aplicar o fator crítico a todos os dados, dobrá-lo se vulnerável, somar o bônus fixo uma vez, dividir pela metade se resistente, arredondar para baixo e deduzir a redução fixa com piso zero. Imunidade zera a parcela. Somar os tipos. Proposta para área combinada com defesas — aplicar o resultado individual integral, metade com piso ou zero sobre o total líquido do alvo e exibir essa etapa.
- Em texto não interpretável, mostrar a fonte e aceitar parcelas manuais. Se houver vários d20 físicos, destacar o natural escolhido para determinar o crítico. O mestre declara acerto ou erro. Um erro não muda PV nem o último atacante que acertou.
- Cura comum acrescenta no máximo a capacidade disponível e não reduz excedente. Dano nunca cria PV negativos. O valor perdido, o excedente e o dano após defesas são campos distintos. Um resultado de sucesso em zero PV mantém a contagem e Morrendo.
- Para rituais, preservar versão e texto. Permitir registrar conjuração sem dano. Custo sugerido a partir da ficha, com alteração de recursos por comando explícito do mestre. Não deduzir automaticamente PE e PD ao mesmo tempo.
- Correção referencia o original. Se houve ações posteriores no mesmo alvo, recalcular a sequência afetada com os valores históricos, conservar ajustes independentes e apresentar as diferenças. Se a sequência ficar incompatível, exigir revisão do trecho antes de confirmar. Preservar fatos antigos e acrescentar a retificação. Não voltar o turno.

### 2.5. Organização da tela e do acesso local

**Uso em mesa** — A referência é a partida com 16 participantes. No notebook, lista de iniciativa à esquerda e detalhe à direita. No tablet estreito, lista rolável e detalhe no fluxo da página, com vez, alvo e confirmação identificáveis. O detalhe não cobre a lista. Manter a seleção do menu na campanha, os temas, os separadores finos e o movimento reduzido de [DESIGN.md](../../../DESIGN.md).

- A lista mostra posição, iniciativa, nome, PV, vez e os estados que exigem ação. Diferenciar foco, participante da vez, autor e alvo. Controles de correção e histórico ficam subordinados à ação principal.
- Separar os comandos “Aplicar em …” e “Próximo”. Ao concluir ou cancelar, devolver foco ao controle de origem. Arrastar por alça, oferecer subir e descer por teclado e evitar capturar a rolagem por toque.
- A tela apresenta carregamento, ausência de partida, catálogo vazio, busca sem resultados, detalhe parcial, conflito de gravação e reconexão. Uma falha lateral não remove a lista. Uma falha na confirmação conserva a intenção para revisão.
- Acesso sugerido para o tablet — modo de mesa optativo no notebook, com origem HTTPS única para a aplicação compilada e a API autorizada. O modo local atual permanece padrão. Não publicar o Vite de desenvolvimento, o console MinIO ou a administração na rede. A T16 detalha a fronteira.

## 3. Sequência de implementação

Cada tarefa termina com uma conferência própria. Começar pela integridade da ficha, entregar o percurso de combate local e fechar com a troca de aparelho. Os caminhos criados em uma tarefa podem ser ampliados nas seguintes.

### T01 — Preservar a vida real na gravação da ficha

**Atende** US05/1–4 e US12/2. **Dependência** nenhuma.

**Arquivos** — Nova migração `backend/migrations/<v1>_ordem_health_revision.sql`. Alterar `B/domain/character.go`, `B/characters/{character,storage_character}.go`, `B/httpserver/character.go` e `B/localimport/`.

- [ ] Conferir o esquema real de `core.character_resource` e os recursos de Ordem em cópia do banco. Acrescentar revisão à ficha. Converter uma única vez o saldo antigo de PV em atual + temporário e zerar o temporário de vida. Restringir a operação ao sistema, recurso e fichas corretos. Não apagar dados.
- [ ] Separar o cálculo de vida de `calculateResource` para preservar o atual acima do máximo. Manter criação inicial, base e ajuste de máximo, demais recursos e regras de Determinação. Tratar a entrada antiga no importador sem converter o saldo duas vezes.
- [ ] Devolver `revision` no detalhe e na lista. No PATCH, receber `expectedRevision`, comparar dentro da transação e incrementar na escrita. Evitar salvar o objeto se nenhuma linha corresponder. Preparar a atualização do cliente na T02 antes de disponibilizar a mudança.
- [ ] **Conferir** em cópia descartável que 20 + 3 antigos resultam em 23/20, salvar uma nota conserva 23 e uma segunda gravação com a revisão anterior recebe 409. Conferir PE, SAN e PD sem mudanças.

### T02 — Corrigir as barras e os dois caminhos de edição

**Atende** US04/2, US05/1–4 e US12/2–3. **Depende de** T01.

**Arquivos** — `F/shared/contracts/character-sheet.ts`, `F/shared/api/domains.ts`, `F/components/data-display/RpgResourceBar.tsx`, `F/features/characters/{EditableCharacterSheet,CharacterEditorPage,CharacterList}.tsx` e `F/features/characters/ordem/{OrdemView,OrdemResources}.tsx`.

- [ ] Levar a revisão recebida para o formulário e o salvamento automático. Atualizar a revisão após a confirmação de cada item da fila. Não substituir um rascunho sujo silenciosamente ao receber dados externos.
- [ ] Criar uma variante de vida que exiba 23/20 e limite apenas o preenchimento visual a 100%. Retirar o campo temporário de PV e diferenciar ajuste manual de cura. Manter a configuração dos outros recursos.
- [ ] **Conferir** pelos dois editores, na listagem e na reabertura. Simular uma aba antiga e observar o conflito com opção de recarregar sem perder o texto pendente.

### T03 — Criar armazenamento do encontro e histórico

**Atende** US01/2–5, US02/2, US10/1, US11/1–4 e US12/4–5. **Depende de** T01.

**Arquivos novos** — `backend/migrations/<v2>_combat.sql`, `backend/migrations/<v3>_combat_effects.sql` se necessário e `C/{model,repository}.go`.

- [ ] Materializar a seção 2.1. Definir índices para cena ativa, ordem, evento e filtro por alvo. Garantir que uma referência de catálogo não funcione como identidade da unidade.
- [ ] Conferir as descrições do catálogo de condições e preencher somente lacunas. Guardar nos eventos o texto usado na partida. Para cada migração, definir a recuperação sem descarte silencioso de histórico.
- [ ] **Conferir** estrutura, índices e três descrições em cópia do banco. Verificar que as duas cópias da mesma ameaça cabem na cena e a mesma ficha não entra duas vezes.

### T04 — Disponibilizar contexto da mesa e rotas de leitura

**Atende** US01/1–4, US02/1–4, US04/2–4 e US12/1. **Depende de** T03.

**Arquivos novos** — `C/{types,service,read}.go`, `B/httpserver/combat.go`. **Alterar** `B/httpserver/{router,core}.go`, `B/httpcommon/errors.go` e `backend/cmd/api/main.go`.

- [ ] Injetar o serviço em `httpserver.Dependencies`. Definir `Active(ctx)`, `Get(ctx, sceneID)` e `List(ctx, campaignID, cursor, limit)`. Registrar rotas de leitura e erros da seção 2.2. Para lista por campanha, usar cursor por data de início e ID, padrão 30 e máximo 100.
- [ ] Consultar participantes, efeitos e recursos em lotes. Reusar os serviços de ficha, Bestiário e suplemento para os detalhes, preservando o escopo de proprietário e sistema. Não carregar todos os ataques e rituais das 16 unidades ao abrir.
- [ ] **Conferir** ausência de cena, campanha vazia, ID inválido e registro de outro proprietário. Distinguir 200 sem cena, 400 e 404 sem detalhes internos.

### T05 — Abrir, gravar e encerrar atomicamente

**Atende** US01/2–5, US02/2–4 e US12/2–5. **Depende de** T04.

**Arquivos novos** — `C/{commands,lifecycle,transaction,events}.go`, `B/httpserver/combat_command.go`. **Alterar** `B/campaigns/repository.go`, `B/characters/storage_character.go` e o registro HTTP da T04.

- [ ] Definir `Start(ctx, input) → Receipt` e `Execute(ctx, sceneID, command) → Receipt`, com retorno de erro em Go. O serviço controla a unidade de trabalho e usa repositórios ligados à transação. Aplicar validação estrita por tipo e os passos da seção 2.3.
- [ ] Iniciar com elenco válido não vazio, rodada 1 e posição selecionada. Copiar os valores de entrada. Encerrar com horário e fotografia final em uma única confirmação. Proteger vínculos ativos de exclusão ou troca de campanha.
- [ ] **Conferir** uma abertura repetida com a mesma chave, outra com chave distinta e o encerramento repetido. Esperar uma única cena criada e um único encerramento. Verificar leitura posterior e rejeição de comandos novos.

### T06 — Conduzir a ordem e a duração dos efeitos

**Atende** US02/2, US03/1–5 e US10/1–4. **Depende de** T05.

**Arquivos novos** — `C/{turns,effects}.go`. **Alterar** `C/commands.go` e `B/httpserver/combat_command.go`.

- [ ] Validar ordem completa sem repetir IDs. Persistir posição e participante atual separadamente. Implementar reforço, saída, seleção e avanço explícitos. Tratar lista sem participante disponível com seleção manual ou encerramento.
- [ ] Gravar expiração como `rodada de aplicação + duração`. Calcular o restante pela diferença para a rodada atual. Encerrar a aplicação ao alcançar zero. Oferecer catálogo de efeitos em `GET /combats/:id/effects` e comandos de inclusão, ajuste e remoção.
- [ ] **Conferir** duas cópias reordenadas e um reforço. Aplicar Cego por 2 na rodada 3. Na 4 resta 1 e na 5 expira. Repetir um avanço com a mesma chave não consome outra rodada.

### T07 — Aplicar recursos, quedas e testes de morte

**Atende** US05/1–5 e US09/1–5. **Depende de** T02, T05 e T06.

**Arquivos novos** — `C/{resources,life}.go`, `B/characters/combat_resources.go`. **Alterar** `C/commands.go` e os caminhos de edição da T01.

- [ ] Definir `ApplyResource(current, maximum, operation, value) → delta` com valores antes, depois, perda, cura efetiva e excedente. Ajustar a linha correta em `core.character_resource` ou `ordem.character_determination`, com revisão, ou a unidade local da ameaça.
- [ ] Compartilhar a transição de vida entre ajuste, cura, ataque e edição externa que afete o combate. Para agente em cena, atualizar recursos pela mesma unidade de trabalho. Preservar demais campos do editor. Impedir alteração silenciosa de recursos por uma segunda via.
- [ ] Implementar `deathResult` apenas para jogador Morrendo. Sucesso conserva o número de falhas. A terceira falha confirma morte. Recuperação acima de zero antes da morte limpa os marcadores. Preservar autor da queda e último atacante válido em campos distintos.
- [ ] **Conferir** 3 PV menos 8, excedente 5. Duas falhas, sucesso, terceira falha resultam em morte. Em uma segunda passagem, curar antes da última falha remove Morrendo. Verificar que NPC não recebe marcadores.

### T08 — Produzir a prévia de cálculo

**Atende** US06/1–6, US07/1–4 e US08/2–4. **Depende de** T07.

**Arquivos novos** — `C/{action,damage,preview}.go`, `B/httpserver/combat_preview.go`. **Consultar** `B/characters/{storage_attack_entry,storage_ritual_entry}.go`, `B/bestiary/repository.go`.

- [ ] Normalizar a origem em atributo, perícia, dados, bônus, margem e parcelas. Resolver referências compatíveis com a ficha e permitir entrada manual quando faltar estrutura confiável. Limitar a leitura automática a expressões reconhecidas.
- [ ] Implementar `ResolveAction(input, participants) → Preview` determinístico. Usar aritmética de inteiros com limites verificados e discriminar aviso de faixa de erro de contrato. Tratar crítico, imunidade, redução, vulnerabilidade, cura e resultados por alvo.
- [ ] Registrar a rota de prévia sem persistência. **Conferir** os três exemplos da US07 e os dois modos da US06. Consultar o histórico antes e depois para comprovar ausência de gravação.

### T09 — Confirmar ataques, área, reações e conjurações

**Atende** US05/3–5, US06/2–6, US07/1–4, US08/1–4 e US09/4. **Depende de** T08.

**Arquivos novos** — `C/resolve.go`. **Alterar** `C/{commands,events}.go` e `B/httpserver/combat_command.go`.

- [ ] Executar a mesma resolução dentro da transação. Recarregar versões e valores de referência. Em mudança que altere a prévia, recusar a confirmação antiga e pedir nova conferência.
- [ ] Gravar uma ação, seus resultados e revisões. Reação usa autor real. Erro registra a tentativa. Ritual sem dano continua no histórico. Não avançar o turno na confirmação.
- [ ] **Conferir** 8, 4 e 0 em área. Desatualizar um alvo entre prévia e confirmação, observar conflito sem gravar os demais e reenviar depois de rever. Confirmar que a repetição gera um único evento.

### T10 — Consultar e corrigir o histórico

**Atende** US09/4–5, US11/1–4 e US12/4–5. **Depende de** T09.

**Arquivos novos** — `C/{history,corrections}.go`, `B/httpserver/combat_history.go`. **Alterar** `C/{preview,commands}.go`.

- [ ] Paginar eventos com filtros de autor e alvo. Buscar os resultados dos eventos da página em lote. Preservar os retratos da ação e os nomes usados na época.
- [ ] Implementar `correctEvent` com referência ao evento, motivo, alteração e projeção dos participantes afetados. Reaplicar os resultados e ajustes posteriores a partir do ponto anterior à mudança. Registrar diferenças em evento adicional e impedir correção sobre cena encerrada.
- [ ] **Conferir** ataque no alvo errado seguido de cura. O mestre vê o impacto antes de confirmar, a cura permanece válida e o registro original fica identificável. Verificar os filtros após a correção.

### T11 — Ligar contratos, navegação e estado remoto

**Atende** US01/1–5, US04/4 e US12/2–4. **Depende de** T04, T05 e T10.

**Arquivos novos** — `F/shared/contracts/combat.ts`, `F/shared/api/combat.ts`, `M/{queries,useCombatCommand}.ts` e `M/CombatPage.tsx`. **Alterar** `F/app/router/router.tsx`, `F/shared/contracts/api-error.ts`, `F/shared/api/client.ts`, `F/features/{home/HomePage,campaigns/CampaignDetailPage}.tsx`.

- [ ] Definir contratos estritos para visões, ações discriminadas, erros, recibos, prévias e histórico. Reusar `request` e chaves de `F/shared/api/queries.ts`. Separar consultas de cena ativa, cena por ID, lista por campanha e histórico filtrado.
- [ ] Registrar `/campaigns/$campaignId/master` com busca validada para `sceneId` e filtros. Verificar correspondência entre cena e campanha. Manter rascunhos e dados sensíveis fora da URL. Conservar o último acesso separado da partida ativa.
- [ ] Centralizar comando pendente, revisão, repetição com a mesma chave e recuperação após conflito. Atualizar cache com a versão mais nova e invalidar ficha, elenco, cena e histórico afetados. Não repetir automaticamente uma ação de resultado incerto com chave nova.
- [ ] **Conferir** entrada pela campanha, URL direta, troca para campanha diferente, ausência de cena e erro recuperável. Uma cena encerrada abre em modo consulta.

### T12 — Montar a cena rápida

**Atende** US01/1–4, US02/1–4 e US03/1. **Depende de** T11.

**Arquivos novos** — `M/{QuickSceneForm,ParticipantPicker,ThreatPicker,InitiativeEditor}.tsx`. **Reusar** `F/shared/contracts/bestiary.ts`, consultas existentes e controles de `F/components/primitives/RpgControls.tsx`.

- [ ] Separar seleção de presença de vínculo na campanha. Reutilizar busca e paginação do Bestiário. Oferecer quantidade, apelidos e preenchimento de campos ausentes por unidade. Criar NPC local sem cadastro de ficha.
- [ ] Usar TanStack Form para a montagem, iniciativa e ordem inicial. Ao receber conflito de cena já aberta, preservar a seleção e mostrar o caminho para o combate existente.
- [ ] **Conferir** campanha sem fichas, catálogo indisponível, filtro sem correspondência, ameaça sem PV, três cópias e grupo de 6 agentes com 10 ameaças.

### T13 — Compor iniciativa, ficha e barras

**Atende** US02/2–3, US03/1–5, US04/1–5 e US05/1–5. **Depende de** T02, T06, T07, T11 e T12.

**Arquivos novos** — `M/{TurnList,ParticipantRow,ParticipantDetail,ResourceEditor,CombatBoard}.tsx` e `M/useTurnOrder.ts`. **Reusar** `F/components/navigation/RpgSheetTabs.tsx`, `F/components/feedback/RemoteState.tsx` e a variante de barra da T02.

- [ ] Validar linha, controle de barras e abas isoladamente em estados padrão, erro, pendência e foco. Compor a lista sem duplicar o editor integral. Carregar conteúdo da ficha somente ao expandir.
- [ ] Implementar arraste por alça, comandos equivalentes de teclado e seleção explícita do participante ativo. Usar identidade estável nas linhas e conservar rolagem, foco, alvo e vez em reordenação e falha de gravação.
- [ ] Disponibilizar dano avulso, cura limitada e ajuste manual como intenções distintas. Destacar a mudança prevista e o estado de salvamento.
- [ ] **Conferir** o percurso da seção 2.5 com 16 participantes, rótulos longos, duas ameaças iguais, toque e teclado. Confirmar que abrir uma ficha não muda a vez.

### T14 — Resolver ações no cartão contextual

**Atende** US04/3–5, US06/1–6, US07/1–4 e US08/1–4. **Depende de** T09 e T13.

**Arquivos novos** — `M/{ActionComposer,AttackInput,RitualInput,DamageParts,TargetResults,ActionPreview}.tsx` e `M/useActionDraft.ts`. **Consultar** `F/features/characters/ordem/content/{AttackCard,RitualCard}.tsx`.

- [ ] Abrir o cartão pelo ícone de arma ou ritual. Preservar o autor numa reação. Aceitar resultado físico, crítico visível, erro, forma do ritual, modo por dado ou total e parcelas editáveis.
- [ ] Montar a grade de afetados com prévia por linha. Descartar resposta de prévia obsoleta após nova edição. Manter avisos não bloqueantes e exigir nova prévia quando mudar algo que afete a conta.
- [ ] Nomear a confirmação com alvo e valor ou quantidade de alvos. Impedir duplo envio e devolver foco após cancelamento ou sucesso. Manter “Próximo” como ação independente.
- [ ] **Conferir** acerto, erro, crítico, reação, ritual sem dano, área, fórmula ausente e digitação acima da faixa. Trocar de ficha e voltar sem perder o rascunho.

### T15 — Mostrar efeitos, morte, histórico e encerramento

**Atende** US04/5, US09/1–5, US10/1–4, US11/1–4 e US12/4–5. **Depende de** T10, T13 e T14.

**Arquivos novos** — `M/{EffectList,EffectEditor,DeathControls,CombatHistory,CorrectionPreview,EndCombat}.tsx`.

- [ ] Exibir descrições acessíveis e rodadas restantes por unidade. Para jogador Morrendo, renderizar três marcadores com contagem textual e botões Sucesso e Falha. Não pedir número do dado nem bloquear o avanço manual.
- [ ] Implementar filtros, paginação e acesso aos resultados por alvo. Na correção, destacar registros posteriores afetados. Abrir confirmação de encerramento com identificação da cena e impedir perda de operação pendente.
- [ ] **Conferir** falha, falha, sucesso e falha. Repetir com cura antes da última falha. Validar o contraste de Morrendo e o acesso ao tooltip no tablet. Encerrar sem resumo e abrir o histórico em consulta.

### T16 — Habilitar o tablet na rede local sem mudar o padrão local

**Atende** US12/1–3. **Depende de** T11 e T15.

**Arquivos novos** — `B/httpserver/{table_access,table_ui}.go` e `backend/cmd/api/table.go`. **Alterar** `backend/cmd/api/main.go`, `B/httpserver/router.go`, `backend/.env.example`, `F/shared/api/client.ts`, `B/httpserver/request_capture.go` e, se necessário, `scripts/dev.ps1`.

- [ ] Criar um modo de mesa explícito, desligado por padrão. Reusar os serviços e a identidade local, com escuta adicional apenas no endereço configurado da rede privada. Servir o build estático do frontend e a API na mesma origem HTTPS. Manter o endereço atual para o uso local.
- [ ] Proposta de acesso para um único mestre — exigir credencial própria no servidor de mesa sobre TLS e certificado confiável no tablet. Validar host e origem exatos, proteger também as leituras, rejeitar gravações de outra origem e não publicar administração, importação e manutenção. Falta de configuração mantém fechado o acesso de rede. Não registrar a credencial nem colocá-la no bundle.
- [ ] Garantir que o build de mesa use a origem da página. Tratar links de mídia locais com rota autorizada para imagens ou substituto visual quando indisponíveis. Não entregar URLs de loopback do notebook como destino para o tablet. Incluir encerramento ordenado do servidor adicional.
- [ ] **Conferir** notebook local com modo desligado. Depois conferir no tablet autorizado a navegação direta, API e atualização. Sem credencial, nenhuma informação de campanha. Nenhuma exposição de Vite, console de armazenamento, banco ou rotas administrativas.

### T17 — Sincronizar a ficha e a mesa após confirmação

**Atende** US05/4 e US12/1–3. **Depende de** T05, T11 e T16.

**Arquivos novos** — `C/notifications.go`, `B/httpserver/combat_changes.go`, `M/useCombatSync.ts`. **Alterar** `F/features/characters/EditableCharacterSheet.tsx`, `M/CombatPage.tsx`, `B/httpserver/router.go` e o registro de rotas.

- [ ] Implementar notificações SSE por proprietário e cena, com revisão e IDs das fichas alteradas. Publicar somente após confirmação. Cancelar a assinatura ao fechar a página ou o servidor. Não manter transações abertas no fluxo.
- [ ] Limitar cada conexão a uma janela de 20 segundos, inferior aos 30 segundos de escrita atuais, com renovação e recuperação por leitura da revisão. Conferir que o middleware de captura permite envio incremental e não acumula o fluxo. Se o canal estiver indisponível, revalidar ao recuperar foco e conexão.
- [ ] Atualizar a cena e invalidar apenas consultas afetadas. Reconciliar a versão antes de reenviar, sem destruir rascunho local. Dar indicação de dados desatualizados enquanto não houver confirmação.
- [ ] **Conferir** 23/20 ao alternar aparelhos, um ataque que passa de 21 para 10, alteração em aba antiga, expiração de uma conexão e retorno com a mesma rodada e efeitos.

### T18 — Verificar o percurso completo e preparar a entrega

**Atende** US01–US12. **Depende de** T01–T17.

**Áreas** — Aplicação integrada, banco de validação e dois aparelhos. Não criar arquivos de teste.

- [ ] Executar as verificações estáticas e os percursos da seção 5. Registrar resultados e divergências no acompanhamento da implementação. Resolver falhas na tarefa de origem.
- [ ] Repetir com nomes longos, efeitos simultâneos e pelo menos cinco inimigos de habilidades distintas. Observar se o mestre precisa sair do combate para conferir uma ação ou reconstruir o alvo.
- [ ] **Conferir** em uma cena encerrada a igualdade entre recursos finais, histórico e ficha atual naquele momento. Iniciar outra luta e verificar que a primeira continua consultável com seus valores originais.

## 4. Matriz de rastreabilidade

| História e critérios | Tarefas principais | Evidência manual de aceite |
| --- | --- | --- |
| US01/1–5 | T03–T05, T11, T12, T15 | Abrir uma cena, impedir duplicação e recuperar pelo início. |
| US02/1–4 | T03–T05, T12, T13 | Buscar, duplicar, preencher PV ausente e preservar o catálogo. |
| US03/1–5 | T06, T12, T13 | Arrastar, selecionar, avançar e inserir reforços sem desviar a vez. |
| US04/1–5 | T02, T11, T13–T15 | Três abas, execução por ícone, foco e lista acessíveis. |
| US05/1–5 | T01, T02, T07, T09, T13, T17 | 23/20 persiste, cura limitada, dano excedente registrado. |
| US06/1–6 | T08, T09, T14 | Dado natural, alerta sem bloqueio, modos equivalentes e cancelamento. |
| US07/1–4 | T08, T09, T14 | Espada 17/20 ou 10/20, resistência antes da redução, vulnerabilidade ×2. |
| US08/1–4 | T08, T09, T14 | Reação sem avanço e uma ação de área com 8, 4 e 0. |
| US09/1–5 | T07, T09, T10, T15 | Duas falhas persistem após sucesso. Cura e terceira falha têm desfechos distintos. |
| US10/1–4 | T03, T06, T15, T17 | Rodadas 3, 4 e 5 mostram 2, 1 e expiração sem alterar o teste. |
| US11/1–4 | T03, T05, T10, T15 | Histórico filtrado e correção preservam eventos posteriores. |
| US12/1–5 | T04, T05, T11, T15–T17 | Continuidade local, conflito, perda de resposta e fechamento único. |

A T18 cruza todos os critérios. Marcar uma tarefa completa exige o resultado de sua conferência, não apenas a existência dos arquivos.

## 5. Verificação na futura implementação

### Preparação e análise estática

| Diretório | Comando ou operação | Resultado esperado |
| --- | --- | --- |
| `backend/` | Conferir o banco configurado, preparar cópia recuperável e executar `go run ./cmd/migrate up` apenas na cópia de validação. | Revisões e estruturas presentes. Quantidades de fichas e vínculos preservadas. |
| `backend/` | `gofmt -l cmd internal` e `goimports -l cmd internal` | Nenhum arquivo alterado fora de formato. Revisar ocorrências preexistentes separadamente. |
| `backend/` | `go build ./...`, `go vet ./...`, `staticcheck ./...` e `govulncheck ./...` | Compilação e análise sem falhas aplicáveis. Informar ferramentas ausentes ou achados pendentes. |
| `frontend/` | `bun run typecheck`, `bun run lint` e `bun run build` | Scripts existentes concluídos com sucesso e build disponível para a mesa. |
| Raiz | Inspecionar `git diff --check` e `git status --short`. | Sem erros de espaço ou arquivos inesperados. Preservar trabalho local anterior. |

### Ensaio de uma partida

1. Preparar uma campanha de validação, seis agentes, dez ameaças com cópias e um personagem com Determinação. Conferir a lista e a ficha nas duas orientações do tablet e no notebook. Conferir teclado, toque, foco, tema e movimento reduzido.
2. Ajustar uma unidade para 21/20 e usar a espada 19/×2 com 5 de corte, 2 de Sangue e redução fixa 3. Em dois cenários independentes, chegar a 17/20 e 10/20. Conferir a decomposição gravada.
3. Repetir uma confirmação após interromper a comunicação com o aparelho. Confirmar só um evento. Executar uma área com três alvos, uma reação, um erro e uma conjuração sem dano. Conferir turno e autoria.
4. Aplicar Cego na rodada 3 por duas rodadas. Abrir a cena no outro aparelho na rodada 4. Deve restar uma rodada. No início da 5, o lembrete desaparece. Reordenar no intervalo não altera a duração.
5. Derrubar um jogador, marcar duas falhas e um sucesso. Deve seguir com duas falhas e 0 PV. Em uma sequência recuperar PV e zerar falhas. Em outra chegar à terceira falha, conferindo queda e abate separados.
6. Corrigir o alvo de um ataque anterior a uma cura. Conferir o antes e depois. Encerrar e reabrir para consulta. Verificar horários, estados iniciais e finais, histórico e ausência de comandos de jogo.
7. Alternar novamente entre notebook e tablet após salvar outro campo de uma ficha com 23/20. O valor permanece 23/20. Conferir que o acesso local convencional continua funcional com a rede de mesa desligada.

## 6. Riscos, recuperação e entrega

- **Dados antigos** — O descarte foi permitido, mas a primeira escolha é preservar. Conferir recursos importados, restrições e contagens antes de migrar. Não aplicar conversão mais de uma vez. Manter cópia anterior para recuperação.
- **Versões incompatíveis** — Publicar as mudanças de contrato da ficha junto com o novo cliente. O comando de migração inspecionado só oferece `up`. Se for preciso reverter na validação, interromper gravações, preservar o estado novo e restaurar a cópia compatível antes de voltar ao binário anterior.
- **Rede e mídia** — Conferir endereço local, origem e certificado no equipamento real antes de depender do tablet em partida. Se a ativação local falhar, manter o modo padrão no notebook e apontar o motivo. A troca entre aparelhos permanece critério de aceite.
- **Qualidade do catálogo** — Cada campo sem dado confiável deve conservar a referência original e aceitar os valores necessários para a ação. Não automatizar a interpretação de descrições de poderes ou condições.
- **Referências consultadas** — [Guia do projeto](../../painel-do-mestre.md), [migrações](../../backend/migrations.md), [manifesto do frontend](../../../frontend/package.json), [composição da API](../../../backend/cmd/api/main.go) e [invalidação após mutações do TanStack Query](https://github.com/tanstack/query/blob/@tanstack/query-core@5.102.8/docs/framework/react/guides/invalidations-from-mutations.md), consultada via Context7 para a faixa `^5.102.0`.

**Primeiro passo executável** — T01, em cópia do banco. A entrega só está concluída após T18 e a conferência dos doze conjuntos de critérios. Não há decisão funcional bloqueante identificada nesta revisão.
