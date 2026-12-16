# Enciclopédia do Nexus

## Objetivo e escopo

Disponibilizar aos jogadores um hub de consulta no Nexus, acessível pela navegação principal, com subabas por categoria, busca dentro da categoria e apresentação resumida com expansão dos detalhes.

Base de referência: `a244943bac0fdd484ca8fc49bf5a25970e6e4854`.

Usar exclusivamente dados existentes no banco. A consulta é independente de campanha e ficha, inclui conteúdos oficiais e homebrews do próprio usuário e preserva restrições de privacidade e ocultação pela revisão. Não importar nem completar conteúdos ausentes.

## US01 — Acessar a enciclopédia

**Ator:** jogador do Nexus.

**Necessidade:** acessar a enciclopédia pela navegação principal, sem selecionar campanha ou ficha.

**Valor:** consultar informações do sistema em um único lugar.

**Critérios verificáveis:**

1. A navegação lateral apresenta a entrada “Enciclopédia”, com indicação quando estiver ativa.
2. O acesso também está disponível na navegação móvel, sem sobreposição ou perda dos demais destinos.
3. Um usuário sem campanhas ou fichas consegue acessar o hub e consultar conteúdos permitidos.
4. O hub oferece subabas de Armas, Rituais, Origens, Trilhas, Classes, Melhorias, Poderes, Equipamentos, Itens Amaldiçoados e Regras.
5. Há um atalho identificado para o Bestiário existente, sem duplicar sua listagem ou seus detalhes.

## US02 — Encontrar conteúdos por categoria

**Ator:** jogador consultando uma categoria.

**Necessidade:** buscar entidades e distinguir conteúdos oficiais dos próprios homebrews.

**Valor:** encontrar opções relevantes sem misturar categorias.

**Critérios verificáveis:**

1. Cada subaba lista somente entidades da categoria correspondente.
2. A busca por nome atua exclusivamente na subaba selecionada; não existe busca global nesta versão.
3. O filtro de procedência oferece Todos, Oficial e Meus homebrews, combinado com a busca.
4. Cada resultado identifica sua procedência; “Origem” como entidade do sistema não se confunde com procedência oficial/homebrew.
5. Todos os resultados autorizados podem ser alcançados, inclusive quando excederem o limite de uma resposta; não há corte silencioso nos primeiros 300 registros.
6. Categorias sem dados e buscas sem correspondência apresentam mensagens distintas, permitindo limpar a busca e os filtros.

## US03 — Consultar resumos e detalhes

**Ator:** jogador que encontrou uma entidade.

**Necessidade:** ler um resumo e expandir as informações disponíveis.

**Valor:** comparar opções rapidamente e aprofundar a consulta quando necessário.

**Critérios verificáveis:**

1. Cada resultado apresenta nome, procedência, resumo disponível e atributos essenciais de sua categoria.
2. Uma ação identificável abre ou expande os detalhes completos cadastrados da entidade.
3. Ao fechar os detalhes, o usuário mantém a categoria, a busca e os filtros da listagem.
4. Armas apresentam características cadastradas de dano, crítico, alcance e regras especiais; equipamentos e itens amaldiçoados apresentam categoria, espaços, efeitos e restrições disponíveis.
5. Rituais apresentam características de execução, alcance, alvo/área, duração, resistência e versões cadastradas, incluindo custos e requisitos disponíveis.
6. Poderes e melhorias apresentam efeitos, pré-requisitos e aplicabilidade cadastrados. Regras apresentam o texto disponível e a indicação de regra opcional quando existente.
7. Referências de suplemento e página são apresentadas quando cadastradas.
8. Campos ausentes não são inventados nem convertidos em valores enganosos; a ausência de informação é comunicada quando necessária à compreensão.

## US04 — Entender habilidades e progressão

**Ator:** jogador consultando classes, trilhas ou origens.

**Necessidade:** visualizar habilidades vinculadas e a progressão cadastrada.

**Valor:** compreender o que cada opção oferece sem abrir uma ficha.

**Critérios verificáveis:**

1. Os detalhes de classes, trilhas e origens incluem suas habilidades vinculadas, com nome, descrição/efeito e requisitos disponíveis.
2. Marcos de progressão são apresentados em ordem crescente, com sua unidade identificada conforme os dados do sistema.
3. São exibidos todos os marcos autorizados, independentemente de NEX, nível, classe ou trilha de qualquer personagem.
4. Quando não houver habilidades ou progressão cadastradas, a interface informa essa condição sem criar vínculos ou marcos presumidos.
5. Habilidades ocultas ou privadas não são expostas por meio das relações com outras entidades.

## US05 — Consultar conteúdos com independência e privacidade

**Ator:** usuário do Nexus.

**Necessidade:** consultar conteúdos gerais e próprios sem depender das configurações de campanha.

**Valor:** estudar opções mantendo a privacidade dos demais usuários.

**Critérios verificáveis:**

1. A consulta inclui suplementos cadastrados e visíveis mesmo que não estejam habilitados em nenhuma campanha ou ficha do usuário.
2. Listagens, buscas e detalhes permitem conteúdos oficiais e homebrews pertencentes ao usuário atual; homebrews de outros usuários não são retornados.
3. A autorização é aplicada no backend, inclusive em solicitações diretas de detalhes por identificador.
4. Conteúdos ocultos pela revisão permanecem indisponíveis nas listas e detalhes, incluindo informações relacionadas.
5. Nenhuma consulta exige identificador de campanha, ficha ou item de inventário.
6. Consultar uma entidade não a adiciona à ficha, não habilita suplementos e não modifica permissões ou regras de campanha.

## US06 — Consultar com clareza em diferentes dispositivos

**Ator:** jogador usando computador, celular ou navegação por teclado.

**Necessidade:** navegar pelas categorias e ler detalhes com estados claros.

**Valor:** conseguir consultar o conteúdo mesmo em telas pequenas ou diante de falhas temporárias.

**Critérios verificáveis:**

1. Carregamento, sucesso, ausência de conteúdo, ausência de resultados e erro possuem apresentações distintas.
2. Falhas de carregamento oferecem nova tentativa sem perder a categoria e os filtros ativos.
3. Subabas, filtros e expansão de detalhes são operáveis por teclado, com foco visível e nomes acessíveis.
4. Caso os detalhes utilizem modal ou painel sobreposto, o foco entra nele e retorna ao acionador ao fechar.
5. Textos extensos e todas as subabas permanecem acessíveis em telas pequenas, sem corte de conteúdo.

## Regras e exceções

- A fonte de verdade é o banco; arquivos estáticos ou documentação do repositório não servem para preencher conteúdos ausentes.
- O código consultado concentra os catálogos em Ordem Paranormal. Esta entrega não inclui adaptar regras ou criar catálogos de outros sistemas.
- “Melhorias” corresponde às modificações de itens cadastradas; a enciclopédia descreve sua aplicabilidade sem aplicá-las a um item.
- Armas são definições de armas; ataques personalizados independentes não se tornam armas automaticamente.
- Categorias sem homebrews suportados ou cadastrados continuam disponíveis e apresentam estado vazio ao filtrar por Meus homebrews.
- A classificação deve evitar repetir uma mesma entidade na mesma listagem; variantes cadastradas com identidade própria continuam distinguíveis.
- Conteúdo removido ou cujo acesso foi revogado deve apresentar indisponibilidade ao tentar abrir os detalhes.
- Os mecanismos existentes de restrição para uso em fichas e campanhas continuam funcionando; independência de consulta não concede autorização de uso.

## Dependências

- Disponibilidade do banco e das entidades, relações e identificadores já cadastrados. A exploração do commit verificou o código, não a população efetiva do banco.
- Identidade do usuário para autorizar homebrews e aplicar regras de visibilidade.
- Consultas de leitura independentes de ficha: os fluxos atuais de suplementos, poderes, melhorias e referências possuem dependências de personagem que não atendem diretamente à enciclopédia.
- Contratos entre backend e frontend para categorias, procedência, resumo, detalhes, vínculos, progressão e navegação de resultados, a definir no plano.
- Integração com a navegação e com o Bestiário existentes.
- Refinamento de interface com Impeccable na etapa de planejamento, incluindo navegação móvel e apresentação dos detalhes.

## Exclusões

- Criação, edição, exclusão, compartilhamento ou importação de homebrews.
- Adição de entidades à ficha, seleção de poderes, aplicação de melhorias ou habilitação de suplementos.
- Busca global, favoritos, comparação lado a lado e novos catálogos de criaturas.
- Novos conteúdos, correções editoriais, preenchimento de lacunas ou novas regras de progressão.
- Alterações de políticas do projeto, merge ou deploy.

## Encaminhamento

Especificação pronta para planejamento e aprovação pela esteira. O formato visual dos detalhes — expansão, painel ou modal — fica para o refinamento de UI, respeitando os critérios acima. Nenhum arquivo foi alterado nesta entrevista.