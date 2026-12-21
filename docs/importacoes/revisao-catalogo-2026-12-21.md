# Revisão do catálogo de Ordem Paranormal

Em 21 de dezembro de 2026, a revisão do PostgreSQL local `rpg-manager` atualizou **2.200 registros** e incluiu **242 registros vinculados a ameaças** em **60 tabelas**, em uma única transação. Nenhum registro foi excluído. As inclusões completam fichas existentes. Foram mantidos os identificadores dos registros anteriores.

## Fontes e leitura

A revisão usou [Ordem Paranormal v1.1](../data/Ordem%20Paranormal%20v1.1.pdf) e [Sobrevivendo ao Horror v1](../data/Ordem%20Paranormal%20RPG%20-%20Sobrevivendo%20ao%20Horror%20v1.pdf). As referências ao livro usam a página impressa. No suplemento, a página é a do arquivo PDF, conforme `core.supplement_page.pdf_page`. A wiki bloqueou a consulta. Nenhum dado externo entrou no catálogo.

O texto foi recomposto em ordem de leitura, com títulos nos campos de nome e parágrafos separados das listas. A limpeza retirou cabeçalhos alheios, texto de outras colunas, palavras repetidas por engano, hifens de quebra de linha e trechos técnicos da importação. Símbolos da fonte de dados d20 seguem a legenda da p. 11 do livro. As páginas brutas e o histórico dos problemas de importação foram preservados.

## O que foi conferido

As quantidades abaixo descrevem o conteúdo final. Uma mesma entrada pode ter mais de uma função.

| Grupo | Conteúdo verificado | Localização principal |
| --- | --- | --- |
| Armas | 47 fichas e 47 ataques. O Arcabuz dos Moretti também é um item amaldiçoado. | `ordem.weapon`, `ordem.attack_definition` |
| Rituais | 101 rituais, 216 versões do livro e 45 do suplemento. Alcance, execução, alvo, área, duração, resistência e custo foram confrontados com os cabeçalhos e as versões. | `ordem.ritual`, `ordem.ritual_tier`, `ordem.supplement_ritual_version` |
| Origens | 46 origens, 46 vínculos de poder e 91 concessões ou escolhas de perícia. | `core.origin_definition`, `core.origin_ability`, `ordem.origin_skill_grant` |
| Trilhas | 24 trilhas com 96 vínculos por NEX e 3 trilhas de Sobrevivente com 6 habilidades. | `core.archetype_definition`, `core.archetype_ability_unlock`, `ordem.supplement_survivor_trail` |
| Classes | Combatente, Especialista, Ocultista e Sobrevivente. Foram conferidos os 135 vínculos de classe, as proficiências, os 5 estágios e as 3 transições. | `core.class_definition`, `core.class_ability_unlock`, `ordem.class_rule`, `ordem.supplement_survivor_class` |
| Melhorias | 28 modificações e 35 maldições, com seus efeitos e aplicações. | `ordem.item_modification`, `ordem.curse_definition` |
| Poderes | 73 de classe, 3 compartilhados, 34 gerais e 30 paranormais, além dos poderes de origem e das habilidades de trilha. | `core.ability_definition`, `ordem.paranormal_power`, `ordem.supplement_ability_detail` |
| Ameaças | 95 fichas, 336 ações e 134 habilidades. O modelo Espectro Inesquecido e seu exemplo de VD 220 permanecem separados. | `core.rpg_character` somente para ameaças, `ordem.threat` e suas tabelas relacionadas |
| Equipamentos | 179 itens com descrição e regra de inventário, dos quais 52 tinham a descrição vazia. Os espaços fracionários estão em `exact_spaces`. | `core.item_definition`, `ordem.item_rule`, `ordem.supplement_item_detail` |
| Itens amaldiçoados | 45 itens especiais com descrição física e efeito em campos separados. | `core.item_definition`, `ordem.special_cursed_item` |
| Regras | 36 condições, 19 ações, 6 manobras, 3 reações, 14 situações de combate, movimento, interlúdios, 28 perícias, 20 patamares de NEX, 5 patentes e 21 regras do suplemento. | Tabelas de regras em `ordem` e definições em `core` |

As 242 inclusões no bestiário correspondem a 64 habilidades, 17 ações, 40 perícias, 26 características defensivas, 71 descritores e 24 vínculos com Medo. A conferência visual dos cabeçalhos recuperou o símbolo de Medo, inclusive como elemento principal da Degolificada. As duas ocorrências de Arma Sangrenta em O Diabo representam alcances diferentes.

## Decisões e divergências

- **Morrendo.** Por orientação do solicitante, vale a regra de combate da p. 88. A morte ocorre ao iniciar o terceiro turno nessa condição na mesma cena, ainda que os turnos sejam intercalados. Recuperar ao menos 1 PV encerra a inconsciência. Para encerrar Morrendo, a regra exige Medicina DT 20 ou um efeito específico. O apêndice da p. 311 fala em terminar mais de três rodadas e em encerrar Morrendo com 1 PV. Essa segunda redação fica documentada aqui.
- **Discreta.** Por orientação do solicitante, a melhoria para armas corpo a corpo e de disparo apresenta as duas redações. A p. 60 indica +5 em Crime e um espaço a menos. A tabela da p. 61 indica +10 para ocultar. As duas redações ficam identificadas pelas páginas. Armas de fogo e proteções conservam seus registros próprios.
- **Agarrar e Agarrado.** A manobra da p. 85 indica –2 nos testes de ataque. A condição da p. 310 indica –1d20. Cada registro mantém a respectiva redação. O texto de Fraco conserva os atributos impressos na p. 311.
- **Tipos de ameaça.** O Diabo e o Anfitrião seguem o tipo Criatura impresso nas fichas das pp. 206 e 278. As fichas que indicam Relíquia mantêm esse tipo.
- **Rituais.** Em Fim Inevitável, Invólucro de Carne, Nuvem de Cinzas, Tecer Ilusão e Vomitar Pestes, o texto identificado como efeito está na versão normal, com o alvo em branco. Apagar as Luzes tem duração instantânea e Fedor Pútrido, sustentada, segundo as pp. 51 e 53 do suplemento.
- **Personagens.** Especialista Diletante exige NEX 30% segundo a p. 23 do suplemento. A descrição de Monstruoso inclui o quadro da p. 22. A classe Sobrevivente recebeu as colunas `description` e `creation_rule`. Suas trilhas receberam `description`. Essas colunas ficam nas tabelas já existentes do suplemento.
- **Equipamento.** A tabela de armas determina a classificação principal. O arremesso de Faca, Lança, Machadinha e Faca tática consta em `ordem.attack_definition.special`. Carregador Rápido e Bateria Potente seguem a regra de aumento de categoria das pp. 60 e 64 do livro e as seções das pp. 39 e 40 do suplemento.

## Limites documentais

Foram encerradas 71 das 75 ocorrências de `ordem.supplement_review_issue`. Permanecem abertas as quatro abaixo.

| PDF do suplemento | Registro | Motivo |
| --- | --- | --- |
| 46 | Lente de Revelação | O texto especifica a câmera de aura paranormal e omite o aumento de categoria. A coluna obrigatória conserva o valor anterior 1, sem validação. A pendência vinculada continua aberta e a consulta da enciclopédia filtra essa melhoria. |
| 144 | Quibungo | Investida Brutal traz `+1D`. |
| 157 | Amigo Imaginário | Frenesi de Sangue traz `5D+30`. |
| 162 | Religioso e Predador Sofisticado | A página mostra `❖+5`, `+❖` e `–1D`. Os símbolos foram mantidos conforme a impressão. |

Outros limites identificados durante a revisão dos registros existentes merecem atenção.

- Deflagração de Energia, p. 129 do livro, segue sem duração informada. A descrição do Medidor de Estabilidade da Membrana, p. 67, também não especifica categoria e espaços. Esses campos ficaram nulos.
- Implantar Confusão do Perturbado de Energia mantém `4d+10`, como na p. 268. Não foi atribuído um tamanho de dado.
- O suplemento fornece fichas de Gorila, Lobo e Touro nas pp. 165–166 sem narrativa própria. As estatísticas estão nas tabelas de ameaça e as três descrições ficaram nulas.
- A seção de tipo do Espectro Inesquecido tem uma lacuna após a palavra “criatura” na p. 132. O modelo preserva a parte legível. Os dados do exemplo das pp. 133–134 foram mantidos como publicados.
- O trabalho cobre o catálogo existente. Dedo Decepado e Selos Paranormais aparecem na p. 151 do livro, mas não tinham registros no catálogo. Não foram cadastrados como novos itens de elemento fixo.

## Verificação e recuperação

A transação foi aplicada, revertida e reaplicada em banco isolado. No banco principal, a comparação conferiu as **3.716 linhas das 85 tabelas** do catálogo contra o conjunto revisado. Os testes também verificaram vínculos, ordem das ações e habilidades, campos de busca, índices e restrições. Os 40 conjuntos preservados, incluindo fichas de jogadores, campanhas, combates e páginas brutas, apresentaram as mesmas contagens e assinaturas antes e depois. A comparação das fichas de ameaça desconsidera a data técnica de atualização mantida pelo PostgreSQL.

O backup completo imediatamente anterior à aplicação foi restaurado em outro banco local. A conferência recuperou as 3.474 linhas originais do catálogo e os mesmos 40 conjuntos protegidos. O SHA-256 desse arquivo é `1202B9201142D6CBAA5F6BF1D21461E33AA50A4D7D2650E7943392668EFAD011`.

Os arquivos de apoio ficam em `local/revisao-20261221/`, fora do Git. A pasta contém [o backup](../../local/revisao-20261221/antes-aplicacao.dump), [o índice por registro](../../local/revisao-20261221/referencias.md), [as diferenças por campo](../../local/revisao-20261221/alteracoes.json) e [as instruções de verificação e reversão](../../local/revisao-20261221/LEIA-ME.md). Os backups e as diferenças contêm dados locais e devem permanecer privados.

A revisão foi aplicada diretamente ao banco local. O aplicativo e suas migrações permanecem como estavam. As consultas atuais da enciclopédia retornam descrição nula para a classe Sobrevivente e suas trilhas e não leem os novos campos. A projeção de poderes também não lê a afinidade dos poderes básicos em `ordem.paranormal_power`. Os dados estão no banco. A validação não incluiu a apresentação nas telas.
