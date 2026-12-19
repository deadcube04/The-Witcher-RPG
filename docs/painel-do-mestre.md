# Painel do Mestre do Nexus

**Revisão de 19 de dezembro de 2026 · Guia da primeira versão**

A primeira versão atende ao mestre de uma mesa presencial. A prioridade é conduzir o combate com dados físicos, acompanhar os participantes e conferir cada conta sem perder a vez. O mestre alterna entre notebook e tablet na mesma rede, usando um aparelho por vez.

**Escopo consolidado.** O fluxo de combate está definido. As decisões de mesa e os exemplos permanecem neste guia. A implementação está organizada em dois documentos complementares.

- [Histórias de usuário e critérios de aceite](demandas/painel-do-mestre/US.md) — o que o mestre precisa conseguir fazer.
- [Plano detalhado de implementação](demandas/painel-do-mestre/PLAN.md) — dados, contratos, tarefas, dependências e verificações.

## 1. Parecer atualizado

O objetivo é **reduzir o trabalho entre a rolagem física e a próxima decisão do mestre**. Nesse intervalo, hoje você precisa conferir uma habilidade, lembrar quem atacou quem, calcular o dano, atualizar a vida certa e ainda conduzir a narração.

### O episódio que orienta o projeto

Em um encontro com cinco monstros fracos, cada um com ataques e habilidades diferentes, você precisou parar para fazer contas, controlar os PV e reconstituir os ataques. O número de decisões simultâneas sobrecarregou a condução do combate. Em lutas longas com mais de cinco inimigos, consultar habilidades e manter a vida de cada criatura em dia são as maiores dificuldades.

Eu usaria esse encontro de cinco monstros para avaliar o ritmo da interface e uma mesa de **6 agentes e 10 ameaças** para avaliar a legibilidade. Como a lista pode rolar, o mais importante é continuar vendo quem age, qual alvo foi selecionado e qual conta será aplicada.

**Critério de sucesso definido por você** — Conseguir jogar e narrar um combate mais rápido e dinâmico, sem se perder nas contas nem terminar a cena sobrecarregado.

## 2. Decisões para a primeira versão

### Mesa e iniciativa

| Tema | Comportamento confirmado |
| --- | --- |
| Público e escala | Uso exclusivo do mestre. Habitualmente, 5 ou 6 jogadores e 6 a 10 ameaças. |
| Dispositivos | Notebook e tablet na mesma rede. Um aparelho em uso por vez. A ficha e o painel devem refletir o mesmo estado atualizado. |
| Tela principal | Iniciativa, PV atuais e participante da vez visíveis sem abrir uma ficha. A lista pode rolar. Alterar PV diretamente na linha. |
| Ficha expandida | Abrir sem sair da mesa nem encobrir o grupo. Nas abas **Estatísticas gerais**, **Ataques** e **Rituais**, somente as barras de atributos e recursos são editáveis. Os demais dados ficam disponíveis para consulta. Ícones próprios iniciam ataques e conjurações. |
| Ordem | Digitar a iniciativa física, desempatar manualmente e arrastar as linhas. Reordenar a lista preserva quem está na vez. Cada criatura age separadamente, mesmo quando há várias do mesmo tipo. |
| Turno | Só avança por comando do mestre. Permitir várias ações e rolagens antes de avançar. A quantidade de dados é editável. |
| Reforços e saídas | Exibir reforços normalmente. O mestre resolve as exceções da rodada, inclusive se a posição de quem entrou já passou. A linha de quem saiu pode permanecer na lista. A saída de quem está na vez não avança o turno automaticamente. |
| Efeitos | O mestre adiciona efeitos positivos ou negativos manualmente. Exibir nome, rodadas restantes e descrição curta do banco de dados. Esses lembretes não alteram os cálculos, a iniciativa ou as ações disponíveis. |

### Ataques e cálculo

| Etapa | Decisão |
| --- | --- |
| Selecionar a arma | O ícone de ataque da arma abre um cartão compacto com o atributo, a perícia, a fórmula e os campos de entrada. Usar a configuração da arma, com **Força e Luta** como padrão. Considerar Pontaria e variações de trilha quando aplicáveis. |
| Declarar o resultado | O mestre informa a rolagem física e usa **Acertou** ou **Erro**. Guardar o valor mesmo em caso de erro, sem aplicar dano. |
| Verificar crítico | Comparar **o valor natural do dado** com a margem da arma. O bônus da perícia afeta o teste, mas não transforma uma rolagem abaixo da margem em crítico. |
| Digitar o dano | Escolher entre lançar os resultados de cada dado ou informar o total de cada tipo, por exemplo, corte 9 e Sangue 6. Manter os bônus separados. A entrada permanece igual no crítico. |
| Crítico e vulnerabilidade | Aplicar o multiplicador de crítico a todos os tipos de dano. Em cada tipo vulnerável, dobrar o multiplicador aplicável. Somar os bônus fixos após a multiplicação. |
| Defesas | Preencher os ajustes automaticamente e permitir edição. Aplicar a resistência pela metade antes da redução fixa. Arredondar sempre para baixo e limitar cada parcela ao mínimo de zero. Imunidade zera o tipo correspondente. |
| Alertar | Um resultado fora da faixa possível gera aviso e permite continuar. Conferir os dados digitados antes de aplicar o multiplicador. |
| Reação | Criar ataque manual, marcar **Reação** e identificar quem reagiu sem transferir o turno. |
| Área | Usar um cartão para a rolagem ou o dano total. Selecionar agentes e ameaças e definir o resultado de cada alvo individualmente, com dano integral, metade ou zero. |
| Histórico | Registrar ações, participantes, armas, alvos, cálculos e correções. Poder consultar e filtrar quem atacou quem. Deixar as médias para uma etapa futura. |

### Pontos de vida, queda e morte

- **Um único valor atual de PV em Ordem.** Uma concessão manual de 3 PV sobre 20/20 resulta em **23/20**. O máximo continua 20. O combate não terá uma reserva separada de PV temporários.
- **Cura comum.** Somar a cura até o máximo. Acima do máximo, só por concessão manual. Uma cura que parte de 17/20 e vale 6 termina em 20/20, com 3 de recuperação efetiva. Se o personagem já está em 23/20, a cura mantém 23/20. O mestre administra o excedente manualmente, inclusive ao encerrar.
- **Dano.** Subtrair dos PV atuais, incluindo o excedente. O mínimo é zero. Guardar o dano que ultrapassou zero para consulta posterior.
- **Queda.** Registrar a passagem de PV positivos para zero e quem causou a queda. Somente personagens de jogadores recebem o destaque **Morrendo** e os três marcadores de falha. NPCs e ameaças não fazem testes de morte.
- **Teste de morte.** O mestre marca **Sucesso** ou **Falha** manualmente. O painel não rola dados nem pede o número do d20. Uma falha preenche um marcador. Um sucesso preserva todas as falhas anteriores e o estado Morrendo. A terceira falha acumulada marca a morte.
- **Recuperação.** Uma cura ou aumento de vida que tire o jogador de zero antes da morte zera as falhas e remove o estado Morrendo. O histórico das tentativas anteriores permanece disponível.
- **Abate.** Creditar o abate ao último atacante que acertou o personagem que morreu. Registrar a queda separadamente para as estatísticas, inclusive se a vítima sobreviver.

### Cena rápida e continuidade

1. **Cena rápida** abre a montagem de um combate. Só pode existir uma cena em andamento por vez.
2. Depois de iniciada, a cena permanece **ativa até o encerramento explícito**. Não há botão nem estado de pausa. Fechar o navegador, trocar de aparelho ou ficar sem conexão não encerra o combate.
3. Ao abrir uma cena ativa, recuperar o último estado confirmado, incluindo ordem, rodada, vez, PV, efeitos, testes de morte e histórico.
4. **Encerrar combate** registra o horário de fim e os estados finais. A cena seguinte começa com um registro próprio. Preservar as informações de abertura, as ações e o encerramento da anterior.

### Adiado

Investigação terá uma tela própria. Documentos, resumo de sessão inclusive por IA, mapa interativo e apresentação de estatísticas ficam para depois. **A coleta dos dados de combate já faz parte da primeira versão.**

## 3. O que o Nexus já oferece e onde precisa mudar

O diagnóstico vem da leitura do código, dos contratos e das migrações. Não houve execução da aplicação, consulta ao banco local ou avaliação de uma partida real.

| Área | O que existe | Consequência para o painel |
| --- | --- | --- |
| Campanha e retomada | Campanhas de Ordem têm elenco, regras e suplemento. “Retomar sessão” abre a última campanha ou ficha visitada. | Vincular o combate à campanha e guardar a cena separadamente do último acesso. |
| Fichas | A ficha tem salvamento automático e ainda guarda valores temporários separados. A apresentação varia conforme as regras de Ordem. | Usar os recursos ativos da ficha. Preservar as combinações de PV, PE e SAN ou PV e PD. Ao alternar de aparelho, evitar que um rascunho antigo substitua os dados atuais. |
| Limites de PV | O cálculo atual rejeita valores negativos e reduz os PV atuais ao máximo se forem maiores. | O valor 23/20 precisa sobreviver à gravação e à reabertura da ficha. A mudança envolve o cálculo de Ordem, os dados existentes e a interface. |
| Ataques de agentes | A definição aceita margem e multiplicador de crítico. Quando há uma perícia vinculada, a API pode fornecer quantidade de dados, seleção do maior ou menor e bônus. | Reaproveitar esses dados. Conferir a origem dos ajustes de trilha e tratar ataques sem perícia ou crítico cadastrado. |
| Bestiário | Ações, crítico, expressões, resistências e outras defesas podem vir como textos ou campos vazios. | Criar unidades independentes para o encontro. Automatizar as parcelas identificadas e permitir completar as demais. Distinguir “sem resistência” de “informação ausente”. |
| Rolagens e regras | Há rolagens digitais simples, testes de Ordem e consulta de condições e manobras na Enciclopédia. | A entrada física precisa separar bônus de ataque e dano. Verificar quais condições cadastradas já têm descrição curta. Guardar separadamente a aplicação de cada efeito a um participante e sua duração. |
| Conexão | O backend usa um usuário local e restringe o endereço do servidor e as origens aceitas a `localhost` e `127.0.0.1`. | O acesso direto pelo tablet exige uma forma de conexão autorizada ao mesmo servidor. Uma comunicação só entre abas não cobre dois aparelhos. |

Nas rotas e migrações examinadas, não encontrei um registro próprio da cena ativa, dos turnos ou dos ataques realizados na partida. O histórico precisa preservar os valores usados na época, mesmo que uma ficha ou uma arma mude depois.

## 4. Como o combate funcionaria

### Exemplo de referência · Espada aprimorada com Sangue

A arma causa **1d10 de corte + 1d6 de Sangue**, com crítico **19/×2**. O mestre confirma o acerto. O alvo começa com **21/20 PV** e tem redução fixa de **3 a corte**. Os dois cenários abaixo são independentes e começam com os mesmos PV.

| Parcela | Acerto comum · d20 natural 15 | Crítico · d20 natural 19 |
| --- | --- | --- |
| Dados físicos | Corte 5 e Sangue 2 | Corte 5 e Sangue 2 |
| Corte | 5 × 1 − 3 = **2** | 5 × 2 − 3 = **7** |
| Sangue | 2 × 1 − 0 = **2** | 2 × 2 − 0 = **4** |
| Dano antes da redução | 7 | 14 |
| Dano aplicado | 2 + 2 = **4** | 7 + 4 = **11** |
| PV finais | 21 − 4 = **17/20** | 21 − 11 = **10/20** |

**Equação do crítico** — `21 − ((5 × 2 − 3) + (2 × 2 − 0)) = 10`

O mestre digita **5 e 2** nos dois casos. O painel calcula o multiplicador. Se o d20 natural for 15 e a perícia somar 5, o teste chega a 20, mas o golpe continua abaixo da margem natural de 19.

**Exemplo de registro com nomes ilustrativos**

> Rodada 2 · Lia → Criatura B · Espada aprimorada com Sangue · Acertou · d20 natural 19 · Crítico ×2 · Corte 10 − 3 · Sangue 4 · Dano 11 · PV 21/20 → 10/20

### Dois modos de digitação

Para uma parcela de `2d6 + 2`, um resultado de 3 e 4 equivale a informar o total 7. O bônus fixo de 2 entra uma vez, após a multiplicação.

| Modo | Entrada | Acerto comum | Crítico ×2 |
| --- | --- | --- | --- |
| Por dado | 3 e 4, bônus 2 | (3 + 4) + 2 = 9 | (3 + 4) × 2 + 2 = 16 |
| Total por tipo | 7, bônus 2 | 7 + 2 = 9 | 7 × 2 + 2 = 16 |

Sugiro chamar o campo de **Total dos dados, sem bônus**. Um 7 em 1d6 ou um total de 13 em 2d6 gera aviso sem bloquear. Um resultado final de 16 após o crítico é válido neste exemplo.

### Ordem do cálculo por tipo de dano

1. Separar as parcelas por tipo. Para cada uma, partir do valor informado pelo mestre.
2. Usar o multiplicador da arma em caso de crítico e ×1 no acerto comum. Se o alvo for vulnerável ao tipo, dobrar esse multiplicador. Aplicar o resultado aos dados e depois somar o bônus fixo da parcela.
3. Havendo resistência, dividir por dois e arredondar para baixo. Em seguida, subtrair a redução fixa. Uma parcela nunca fica negativa. Imunidade resulta em zero para o tipo correspondente.
4. Somar os resultados dos tipos e mostrar a alteração de PV antes de confirmar. Para ações em área, exibir uma prévia por alvo.

| Situação | Conta exibida | Dano |
| --- | --- | --- |
| Resistência e redução fixa de 3 sobre 9 | 9 ÷ 2 = 4,5 → 4 − 3 | **1** |
| Crítico ×2 e vulnerabilidade, dados 5 e bônus 2 | 5 × (2 × 2) + 2 | **22** |
| Corte 2 com redução 3, mais Sangue 4 | Corte limitado a 0, mais 4 | **4** |
| Imunidade a corte, mais Sangue 4 | Corte 0, mais 4 | **4** |

Na segunda linha, o bônus entra uma única vez. A vulnerabilidade dobra o multiplicador apenas do tipo vulnerável. As condições manuais, como Abalado, não mudam essa conta.

### Esboço da tela de combate

Recorte ilustrativo no notebook. O cartão está aberto na aba Ataques, depois de o mestre marcar o acerto e antes de confirmar o dano.

```text
Túnel · Rodada 2       Vez de Lia       [Histórico] [Encerrar combate]

INICIATIVA       PV       LIA    [Estatísticas gerais] [Ataques] [Rituais]
  24 Iara       20/20     ⚔ Espada aprimorada com Sangue → Criatura B
› 22 Lia        18/22     Força · Luta      d20 [19]      Crítico 19/×2
  21 Criatura A 13/20     [Acertou ✓] [Erro]     [ ] Reação      [Área]
  20 Criatura B 21/20     Alvo · Criatura B
  19 Caio        0/18     [Por dado] [Total por tipo]
     Morrendo   ● ○ ○     Corte    [5] × 2 − [3] = 7
  18 Criatura C 16/16     Sangue   [2] × 2 − [0] = 4
     Cego · 2 rodadas     11 de dano · PV 21/20 → 10/20
                          [Aplicar em Criatura B]

[Ajustar PV]  [Efeitos]                        [Próximo · Criatura A]
```

- **Notebook.** Manter lista e ficha lado a lado. Consultar outra ficha não deve mudar a vez nem substituir o alvo selecionado.
- **Tablet.** Manter vez, alvo e prévia acessíveis enquanto a lista rola. Usar uma alça para arrastar linhas e oferecer também ações de subir e descer.
- **Ações da ficha.** O ícone de ataque abre o cartão da arma. O de ritual inicia a conjuração. Dar a cada ícone um nome acessível, como “Atacar com espada” ou “Conjurar ritual”. A execução da ação não edita o cadastro da arma ou do ritual.
- **Efeitos e testes.** A linha de Caio mostra uma falha em três. Selecioná-la dá acesso a **Sucesso** e **Falha**. A Criatura C está com **Cego** por duas rodadas. Um toque no tablet ou o foco pelo teclado deve mostrar a mesma descrição disponível ao passar o mouse.

### Outros exemplos de mesa

**Chegar a zero.** Caio está com 3/18 e sofre 8 de dano efetivo. Registrar 3 PV perdidos, 5 de excedente e 0/18 na ficha. Creditar a queda a quem causou o dano e destacar **Morrendo**. Se Caio receber 2 de cura antes da terceira falha, volta a 2/18, zera os marcadores e sai desse estado.

**Dano em área.** Uma ação de 8 de dano sem outras defesas atinge três alvos. Um recebe 8, outro recebe metade, 4, e o terceiro recebe zero. É uma ação com três resultados. Essa distinção permite calcular médias por ataque e por alvo depois.

**Reação e erro.** Durante a vez de Lia, a Criatura A reage e erra. O mestre informa a rolagem, marca **Reação** e escolhe **Erro**. O histórico registra a criatura como atacante, o alvo e o valor informado. Ninguém perde PV e a vez continua com Lia.
## 5. Testes de morte, efeitos e ficha expandida

### Testes de morte e autoria da queda

O teste é resolvido na mesa. A interface registra somente a decisão do mestre, vinculada ao jogador e à rodada. Um sucesso evita uma nova falha. Só a recuperação de vida antes da morte limpa os marcadores.

| Acontecimento | PV de Caio | Falhas | Registro |
| --- | --- | --- | --- |
| A Criatura A derruba Caio | 0/18 | ○ ○ ○ | Queda atribuída à Criatura A |
| O mestre marca Falha | 0/18 | ● ○ ○ | Primeira falha |
| O mestre marca outra Falha | 0/18 | ● ● ○ | Segunda falha |
| O mestre marca Sucesso | 0/18 | ● ● ○ | Continua Morrendo, com as duas falhas |
| Caio recebe 2 PV de cura | 2/18 | ○ ○ ○ | Recuperação, sem abate |

Se, em outra sequência, a Criatura A causar a queda e a Criatura B for a última a acertar Caio antes da terceira falha, **a queda pertence à A e o abate à B**. A terceira falha é o evento que confirma a morte. Não atribuir nova queda a cada golpe recebido enquanto o personagem já estiver com zero PV.

**Se a próxima marcação fosse Falha antes da cura**, Caio morreria. O sucesso entre a segunda e a terceira falha não reinicia a contagem.

### Efeitos como lembretes de mesa

O mestre escolhe o participante, seleciona o efeito e informa quantas rodadas ele dura. A linha exibe o efeito e o tempo restante. A descrição curta fica salva no banco e aparece em uma dica de contexto acessível por mouse, teclado e toque.

| Efeito informado | Descrição breve | O que o painel faz |
| --- | --- | --- |
| Atordoado | Não age. | Mostra o lembrete. O mestre decide quando avançar o turno. |
| Abalado | Penalidade em testes. | Exibe a descrição e a duração. Preserva os valores dos testes. |
| Cego | Penalidade em testes. | Exibe a descrição e a duração. Mantém ataques e rituais disponíveis. |

A mesma apresentação vale para efeitos positivos. O contador controla só a duração do lembrete. O painel não bloqueia ações, pula turnos ou modifica dados, bônus e defesas por causa desses efeitos.

**Virada da rodada.** Cego por duas rodadas aplicado no meio da rodada 3 mostra 2 na entrada, 1 no início da rodada 4 e expira no início da 5. Consultar a ficha, mover uma linha ou trocar de aparelho preserva o contador. O mestre pode corrigir a duração ou retirar o efeito manualmente. O histórico deve conservar o momento da aplicação e do término, mesmo depois que o lembrete sair da lista.

### Ficha expandida e exceções da rodada

| Aba | Uso durante o combate |
| --- | --- |
| Estatísticas gerais | Editar as barras de atributos e recursos. Consultar os demais valores sem alterar o cadastro. |
| Ataques | Conferir armas e habilidades. Usar o ícone de ataque para informar os resultados físicos e resolver a ação. |
| Rituais | Consultar o ritual e usar o ícone de conjuração. Manter os dados do ritual em modo de consulta. |

Se um reforço de iniciativa 18 entrar quando a vez estiver em 12, mostrar a linha na posição correspondente e manter o turno atual. O mestre pode selecionar o reforço ou esperar a próxima rodada. Se o participante ativo sair, manter a indicação da vez até o mestre escolher o próximo.

## 6. Parecer para implementação

**Não há decisão de produto bloqueante identificada.** A primeira entrega deve provar que o mestre consegue montar o encontro, preservar a iniciativa e salvar o estado sem perder PV. A segunda parte resolve as ações e seus efeitos no histórico. A verificação final deve reproduzir o encontro de cinco monstros com habilidades distintas e a troca de aparelho em uma cena com 16 participantes.

| Atenção | Sinal de que a solução funciona |
| --- | --- |
| Excedente de vida | Uma concessão manual de 3 em 20/20 continua em 23/20 após salvar outro campo, fechar a página e consultar a ficha no tablet. |
| Falha de conexão | Reenviar um crítico após perder a resposta resulta em um único desconto de 11 PV e um único ataque no histórico. |
| Controle do mestre | A reação, a troca de alvo e a condição Atordoado mantêm o turno até comando explícito. |
| Histórico | É possível explicar cada conta, distinguir queda de abate e consultar ações depois do encerramento. |

O [plano](demandas/painel-do-mestre/PLAN.md) detalha como alterar o cálculo atual, proteger a ficha contra um salvamento antigo e atender o tablet na rede local. O descarte de fichas antigas foi permitido caso necessário. A abordagem proposta preserva os registros existentes.

## 7. Onde conferir o diagnóstico no projeto

| Assunto | Arquivos de referência |
| --- | --- |
| Prioridade de uso, linguagem visual e vocabulário | [Produto](../PRODUCT.md), [design](../DESIGN.md) e [contexto](../CONTEXT.md) |
| Navegação e retomada | [Rotas](../frontend/src/app/router/router.tsx), [início](../frontend/src/features/home/HomePage.tsx) e [acesso recente](../frontend/src/shared/lib/recent-access.ts) |
| Campanha e elenco | [Detalhe da campanha](../frontend/src/features/campaigns/CampaignDetailPage.tsx), [regras da campanha](../backend/internal/campaigns/service.go) e [persistência e exclusão](../backend/internal/campaigns/repository.go) |
| Ficha e recursos | [Editor](../frontend/src/features/characters/EditableCharacterSheet.tsx), [visão de Ordem](../frontend/src/features/characters/ordem/OrdemView.tsx), [atualização HTTP](../backend/internal/httpserver/character.go) e [cálculo de recursos](../backend/internal/characters/character.go) |
| Ataques e perícias | [Contrato do ataque](../frontend/src/shared/contracts/ordem-attack.ts) e [vínculo do teste com a perícia](../backend/internal/characters/storage_attack_entry.go) |
| Rolagens e consultas | [Dados](../frontend/src/features/dice/roll.ts), [regras da Enciclopédia](../backend/internal/encyclopedia/rules.go) e [contrato do Bestiário](../frontend/src/shared/contracts/bestiary.ts) |
| Visibilidade de ameaças | [Busca geral](../backend/internal/bestiary/repository.go), [referência do suplemento](../backend/internal/supplements/reference.go) e [detalhes da ameaça](../frontend/src/features/bestiary/BestiaryDetailSections.tsx) |
| API e registros de erro | [Operações existentes](../backend/internal/httpserver/core.go), [roteador HTTP](../backend/internal/httpserver/router.go) e [tratamento dos dados registrados](../backend/internal/httpserver/request_capture.go) |
