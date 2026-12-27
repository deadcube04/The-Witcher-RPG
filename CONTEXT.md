# Vocabulário do Nexus

Consulte o [mapa de manutenção](docs/README.md) para localizar cada fluxo no código.

- **Sistema de RPG:** conjunto de catálogos e regras identificado por `rpg_system_id`. A seleção ativa do usuário muda o contexto da interface; não altera dados já criados.
- **Sistema em preview:** sistema visível e selecionável para exploração, sem criação de campanhas ou fichas nesta entrega. D&D e The Witcher estão nessa condição.
- **Ordem Paranormal 1.1:** único sistema com campanhas, fichas editáveis e cálculos de regras nesta entrega.
- **Usuário local** é o registro em `public.users` vinculado à identidade do Keycloak. A sessão identifica o usuário e o servidor verifica papel, permissões e acesso ao recurso.
- **Preferências** incluem sistema ativo, tema e estado da barra lateral da conta.
- **Campanha** reúne fichas de um único sistema. O proprietário da campanha e o proprietário de uma ficha vinculada podem ser pessoas diferentes.
- **Mestre** é quem conduz a campanha. O acesso às fichas pelo contexto da campanha depende da permissão e do vínculo. O convite permite vincular uma ficha à campanha.
- **Administrador** tem o papel `ADMIN`. A consulta de fichas pelo contexto administrativo de outro usuário é somente leitura.
- **Ficha** é um personagem `PLAYER` com vínculo em `core.character_sheet` e proprietário. Ameaças e NPCs não são fichas do usuário.
- **Ficha avulsa:** ficha sem campanha.
- **NEX** é um valor de progressão de Ordem em `ordem.nex_rule`. Quando a progressão usa NEX, a ficha exige um valor cadastrado. A criação também contempla progressão por nível e regras de sobrevivente.
- **Recurso:** PV, PE ou SAN. Possui valor atual, valor temporário, máximo base calculado, ajuste manual e máximo efetivo.
- **Perícia:** definição do catálogo do sistema. A ficha escolhe treinamento, atributo modificador e bônus adicional; o bônus final é calculado.
- **Catálogo oficial:** conteúdo existente no PostgreSQL sem proprietário individual. Dados não cadastrados permanecem ausentes na API e na interface.
- **Homebrew:** definição criada pelo usuário local. Só seu proprietário pode alterar ou remover essa definição.
- **Entrada de ficha:** vínculo de uma ficha a uma definição de inventário, ritual ou ataque. Tem identidade própria e pode guardar quantidade, estado ou notas conforme o tipo.
- **Ataque derivado:** definição de ataque criada a partir de uma arma oficial, ligada à definição do item de origem.
- **Importação do mock** é a [API de migração de dados legados](docs/backend/mock-import.md), com prévia e aplicação atômica.
