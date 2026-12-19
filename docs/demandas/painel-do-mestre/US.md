# Painel do Mestre · Histórias de usuário

**Objetivo** — Conduzir um combate presencial de Ordem Paranormal com dados físicos. O mestre precisa localizar quem age, consultar a ação, aplicar o resultado ao alvo certo e continuar narrando sem refazer a conta.

**Escopo** — MVP exclusivo do mestre, em português. Cenário habitual de 5 ou 6 jogadores e 6 a 10 ameaças. A faixa orienta a avaliação da interface, sem impor um limite de participantes.

**Base de referência** — [Relatório consolidado](../../painel-do-mestre.md), [produto](../../../PRODUCT.md), [direção visual](../../../DESIGN.md) e árvore local do Nexus em `main`, HEAD `890d49b`, consultada em 19/12/2026. Os critérios traduzem as decisões da mesa. As escolhas de engenharia e os padrões propostos para exceções estão no [plano](PLAN.md).

## US01 — Entrar na mesa e começar uma cena rápida

**Ator** — Mestre de uma campanha de Ordem.

**Necessidade** — Abrir o painel pela campanha e improvisar um encontro.

**Valor** — Começar a luta sem cadastrar um roteiro ou perder a partida em andamento.

**Critérios verificáveis**

1. O detalhe da campanha oferece **Abrir painel do mestre**. O painel identifica campanha e sistema e oferece **Cena rápida** quando não há combate ativo.
2. O mestre escolhe os participantes vinculados e as ameaças. O elenco da campanha não muda com a seleção. Uma lista vazia indica como adicionar o primeiro participante.
3. Ao iniciar, a cena fica ativa, com horário inicial, participantes, recursos de entrada e ordem. Um segundo comando de início não cria uma cena concorrente para o mesmo mestre.
4. Com cena ativa, a página inicial identifica campanha e combate. Visitar outra ficha não substitui esse destino. Se a cena for de outra campanha, mostrar qual está aberta e permitir voltar a ela.
5. Não há botão de pausa. Só **Encerrar combate** conclui a cena. O painel não exige resumo, documentos, investigação ou mapa.

## US02 — Montar o encontro sem alterar o Bestiário

**Ator** — Mestre que conduz grupos com criaturas repetidas.

**Necessidade** — Buscar ameaças, distinguir cada unidade e consultar suas habilidades.

**Valor** — Aplicar dano e efeitos à criatura certa durante uma luta longa.

**Critérios verificáveis**

1. A busca distingue catálogo carregando, catálogo vazio, filtro sem resultados e falha recuperável. É possível escolher quantidade e apelidos.
2. Cada unidade possui identidade, posição, PV e efeitos próprios. Alterar a segunda de três cópias preserva as outras e o cadastro de origem.
3. A ficha expõe as ações, habilidades e defesas disponíveis. Quando faltar um dado, mostrar “Não informado” e permitir preencher o necessário para aquela cena. Ausência de PV não equivale a zero.
4. A seleção de um agente, NPC ou ameaça não cria outra ficha de jogador. Um NPC improvisado pode participar com identificação e valores informados pelo mestre.

## US03 — Controlar iniciativa, vez e rodada

**Ator** — Mestre que recebe resultados físicos de iniciativa.

**Necessidade** — Organizar e corrigir a ordem manualmente.

**Valor** — Manter o controle das exceções sem o sistema decidir quem perde a vez.

**Critérios verificáveis**

1. O mestre digita as iniciativas, desempata e reorganiza as linhas por arraste ou comandos equivalentes. Criaturas idênticas agem separadamente.
2. A lista exibe iniciativa, nome, PV e indicação textual de quem age. A ficha consultada, o autor de uma reação e o alvo podem diferir do participante da vez.
3. Arrastar, atacar, conjurar, ajustar recursos ou adicionar reforços preserva a vez. O mestre pode realizar várias ações antes de avançar.
4. O avanço manual após o último participante abre a próxima rodada. Selecionar outra pessoa para corrigir a vez não desconta duração nem desfaz ações por conta própria.
5. O reforço aparece mesmo que sua posição já tenha passado. A linha de quem saiu pode ser mantida. Cabe ao mestre escolher a próxima vez, inclusive se o participante atual sair.

## US04 — Consultar uma ficha e agir sem perder a lista

**Ator** — Mestre que alterna entre tablet e notebook.

**Necessidade** — Conferir estatísticas, atacar e conjurar no contexto do combate.

**Valor** — Reduzir as trocas de tela e evitar alterações acidentais de cadastro.

**Critérios verificáveis**

1. Abrir o detalhe preserva lista, seleção, alvo e vez. A lista admite rolagem e a ficha não cobre os demais participantes. O mestre pode voltar ao ponto anterior.
2. **Estatísticas gerais**, **Ataques** e **Rituais** são abas distintas. Só as barras de recursos são editáveis na ficha expandida. PV atuais também admitem ajuste pela linha. Usar PV, PE e SAN ou PV e PD conforme a ficha.
3. O ícone de ataque abre a ação da arma selecionada. O ícone de conjuração abre o ritual e suas versões disponíveis. Executar uma ação preserva a definição de origem.
4. Consulta a habilidade e retorno ao cartão preservam os campos em digitação. Falha ao carregar uma aba permite tentar novamente sem inutilizar a iniciativa.
5. No cenário de 16 participantes, turno, alvo e ação em curso continuam identificáveis no tablet e no notebook. Teclado e toque permitem completar o fluxo, inclusive acessar descrições e reordenar. Estado e foco são reconhecíveis sem depender só de cor.

## US05 — Ajustar recursos e preservar PV acima do máximo

**Ator** — Mestre que administra recursos de agentes e ameaças.

**Necessidade** — Distinguir concessão manual, cura e dano.

**Valor** — Ver o valor real da vida na mesa e na ficha.

**Critérios verificáveis**

1. Em Ordem, os PV usam um único valor atual. Somente o ajuste manual pode transformar 20/20 em **23/20**. O máximo fica em 20. Não existe uma segunda barra de PV temporários.
2. Curar 6 em 17/20 resulta em 20/20, com recuperação efetiva de 3. Curar em 23/20 não concede mais PV nem apaga os 3 extras. O encerramento não decide o destino do excedente pelo mestre.
3. Dano de 5 em 23/20 deixa 18/20. Dano de 8 em 3/18 deixa 0/18. O histórico distingue dano efetivo de 8, perda de 3 e excedente de 5.
4. A alteração confirmada em agente atualiza a ficha vinculada e o painel. Salvar outro campo, reabrir a ficha ou trocar de aparelho preserva o valor. A mudança de PV não redefine os limites de PE, SAN ou PD.
5. Alterações avulsas são identificadas como ajustes, sem criar ataques fictícios. O histórico diferencia autor, alvo, recurso e valores anterior e posterior.

## US06 — Informar ataque físico e reconhecer o crítico

**Ator** — Mestre que resolve ataques com dados na mesa.

**Necessidade** — Informar o resultado uma vez e conferir a conta antes de aplicá-la.

**Valor** — Evitar erros ao alternar entre armas, habilidades e tipos de dano.

**Critérios verificáveis**

1. A arma sugere atributo, perícia, bônus e margem próprios. Respeitar Luta ou Pontaria e ajustes da ficha. Usar Força e Luta como padrão sem configuração. A quantidade de dados pode ser corrigida para a ação.
2. O mestre informa a rolagem física e marca **Acertou** ou **Erro**. O erro registra a tentativa e o alvo sem descontar PV. A decisão do mestre prevalece.
3. Com margem 19, um 15 natural + 5 não é crítico. Um 19 natural em um acerto ativa o multiplicador da arma sobre todos os tipos. O painel exibe o cálculo.
4. Para cada tipo, aceitar dados individuais ou o total dos dados, com o bônus separado. Para 3 e 4 em 2d6, ou total 7, com bônus 2, o resultado é 9 no comum e 16 no crítico ×2.
5. Um 7 em 1d6 ou 13 em 2d6 gera aviso sem bloquear. Conferir a faixa antes dos multiplicadores. Se faltar fórmula confiável, permitir entrada manual e identificar essa origem.
6. A prévia mostra autor, alvo, parcelas, defesas editáveis e PV projetados. Só a confirmação grava a mudança. Cancelar mantém o estado anterior.

## US07 — Calcular dano por tipo e por alvo

**Ator** — Mestre que combina defesas e fraquezas diferentes.

**Necessidade** — Conferir a ordem das operações e corrigir a defesa sugerida.

**Valor** — Aplicar a regra da mesa sem perder o detalhe da conta.

**Critérios verificáveis**

1. Multiplicar os dados de cada tipo pelo crítico aplicável. Vulnerabilidade dobra esse multiplicador no tipo afetado. Somar o bônus fixo uma vez depois. Com 5, crítico ×2, vulnerabilidade e bônus 2, o resultado é 22.
2. Aplicar resistência pela metade, arredondar para baixo e depois subtrair a redução fixa. Com 9 e redução 3 após resistência, o resultado é 1. Imunidade zera o tipo. Nenhuma parcela negativa reduz o dano de outra.
3. Espada de Sangue 19/×2, corte 5, Sangue 2, redução fixa de corte 3, alvo 21/20. No acerto comum entram 4 e restam **17/20**. No crítico entram 7 de corte e 4 de Sangue, restando **10/20**.
4. A prévia diferencia valores sugeridos de ajustes manuais. Confirmar uma exceção não altera a arma, o catálogo ou a defesa padrão para o ataque seguinte.

## US08 — Resolver reações, rituais e área

**Ator** — Mestre que coordena ações com alvos e resultados distintos.

**Necessidade** — Registrar uma ação fora da vez ou com vários afetados.

**Valor** — Manter autoria e contagem corretas sem repetir a rolagem.

**Critérios verificáveis**

1. Um ataque manual marcado **Reação** registra o autor efetivo e deixa a vez original intacta, mesmo em caso de erro.
2. A conjuração registra ritual, versão disponível escolhida, autor e afetados. Permite consultar o texto e registrar uma ação sem dano. Quando houver dano ou cura, usa a mesma prévia.
3. O cartão de área aceita dados ou total por tipo, agentes e ameaças na mesma seleção e resultado individual integral, metade ou zero. Sem outras defesas, 8 de dano gera 8, 4 e 0 em três alvos.
4. O mestre confere todas as linhas antes de aplicar. A confirmação registra uma ação e um resultado por alvo, sem descontar o dano duas vezes do mesmo participante. Se uma linha ficar desatualizada, nenhuma é gravada até rever a prévia.

## US09 — Acompanhar quedas, mortes e recuperação

**Ator** — Mestre que acompanha personagens de jogadores com zero PV.

**Necessidade** — Marcar decisões da mesa sem precisar informar um dado de morte no site.

**Valor** — Saber quem corre risco, quem derrubou o personagem e quem recebeu o abate.

**Critérios verificáveis**

1. A passagem de PV positivos para zero registra uma queda com autoria quando houver. Um novo golpe em zero não registra outra queda. Somente jogadores recebem **Morrendo** e três marcadores. NPCs e ameaças não têm testes de morte.
2. O mestre marca **Sucesso** ou **Falha**, sem valor de d20 no site. Falha acrescenta um marcador. Sucesso com 0 PV não levanta o personagem. Com duas falhas, um sucesso mantém as duas falhas e o estado Morrendo. Uma nova falha completa as três.
3. Antes da morte, uma recuperação para PV positivos limpa os marcadores e remove Morrendo. O histórico dos resultados permanece.
4. A terceira falha acumulada confirma a morte. Se A causou a queda e B foi o último atacante a acertar antes da morte, a queda pertence a A e o abate a B. Uma tentativa que errou não muda o crédito.
5. Um ajuste sem atacante conhecido não inventa autoria. O mestre pode corrigir o registro e consultar o estado anterior.

## US10 — Acompanhar efeitos por rodada

**Ator** — Mestre que aplica manualmente efeitos positivos e negativos.

**Necessidade** — Consultar a duração e o significado de cada condição.

**Valor** — Não esquecer um efeito nem deixar o sistema agir pelo mestre.

**Critérios verificáveis**

1. O mestre escolhe participante, efeito e duração em rodadas. A linha exibe nome e tempo restante. A descrição curta vem do banco e pode ser lida por foco, toque e mouse.
2. Atordoado lembra “Não age”. Abalado e Cego lembram “Penalidade em testes”. Nenhum deles bloqueia ações, avança a vez ou muda bônus e dados automaticamente.
3. Um efeito de duas rodadas aplicado durante a rodada 3 mostra 2, passa a 1 na virada para a 4 e sai no início da 5. Reordenar, recarregar, corrigir a vez ou trocar de aparelho não gasta duração.
4. O mestre pode retirar ou ajustar um lembrete. O histórico preserva inclusão, alteração e término. Cópias de uma ameaça têm efeitos independentes.

## US11 — Conferir e corrigir o histórico

**Ator** — Mestre que precisa reconstruir uma ação anterior.

**Necessidade** — Identificar quem fez o quê, com qual arma, em qual alvo e com qual resultado.

**Valor** — Corrigir o combate e preservar os fatos necessários para análises futuras.

**Critérios verificáveis**

1. A lista permite filtrar por autor e por alvo, distinguindo tentativa, acerto, reação, ritual, ajuste e correção. Resultados incluem rodada, horário, arma ou habilidade, valores digitados, bônus, defesas, dano aplicado e recursos antes e depois, conforme a ação.
2. Um ataque em área aparece uma vez, com os resultados por participante. Um filtro sem correspondência oferece limpar filtros. Uma cena sem eventos de jogo explica como registrar a primeira ação.
3. A correção aponta para o registro original. A prévia identifica alterações posteriores relevantes. Corrigir o alvo não restaura cegamente um valor antigo, apaga uma cura ou muda o turno.
4. A consulta de cenas encerradas preserva nomes, cálculos e fatos de cada ação, mesmo se o catálogo mudar. Ficam disponíveis os dados para médias futuras por participante, arma, ataque e alvo.

## US12 — Continuar em outro aparelho e encerrar a cena

**Ator** — Mestre que alterna entre notebook e tablet na mesma rede, um de cada vez.

**Necessidade** — Encontrar o último estado salvo e reconhecer uma operação pendente.

**Valor** — Continuar a partida sem duplicar dano, perder o turno ou sobrescrever uma ficha.

**Critérios verificáveis**

1. Os dois aparelhos autorizados consultam a mesma partida. A ficha e a mesa refletem os valores confirmados em tempo real. Um dispositivo sem acesso não vê dados do mestre.
2. Fechar a página ou perder conexão mantém a cena ativa. Ao abrir novamente, recuperar ordem, rodada, turno, PV, efeitos, marcadores e histórico. Uma tela com dados antigos não sobrescreve o estado mais recente.
3. “Salvando”, “Salvo”, falha e conflito são distinguíveis. Uma falha preserva os dados em edição na tela. Repetir a mesma confirmação após resposta perdida não aplica a ação outra vez.
4. Encerrar exige ação explícita do mestre e preserva horários de início e fim, participantes, recursos iniciais e finais, quedas, mortes e ações. As mudanças nas fichas permanecem. O combate encerrado é consultável e não recebe novos comandos de jogo.
5. Iniciar o próximo confronto não reabre nem apaga o anterior. Uma tentativa de excluir um vínculo em uso não pode deixar a partida ativa sem acesso à ficha.

## Regras transversais e limites

- **Fonte de verdade** — A ficha vinculada guarda os recursos do agente. A unidade do encontro guarda os da ameaça ou NPC. O histórico documenta os valores efetivamente usados.
- **Autoridade do mestre** — Os avisos sobre dados físicos são orientativos. Ações inválidas, alvos inconsistentes e gravações desatualizadas exigem correção antes de salvar.
- **Dependências** — Campanha e fichas de Ordem, conteúdo disponível para o sistema, usuário local, banco e acesso dos dois aparelhos ao mesmo servidor. Falta de imagem ou detalhe opcional não impede a iniciativa.
- **Exclusões** — Tela de investigação, documentos, mapa, resumo por IA, relatórios estatísticos, controle pelos jogadores, edição simultânea entre mestres, jogo desconectado, automação dos efeitos e motor completo de regras de rituais.
- **Encaminhamento** — Critérios consolidados e prontos para planejamento técnico, sem decisão funcional bloqueante identificada. Ver [tarefas, contratos e matriz de cobertura](PLAN.md).
