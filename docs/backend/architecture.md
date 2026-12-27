# Arquitetura do backend

O frontend React consome a [API HTTP](api-contract.md) por meio de [clientes tipados](../../frontend/src/shared/api/). PostgreSQL guarda os dados de domínio, Keycloak autentica os usuários e MinIO armazena mídia privada.

## Camadas

1. [cmd/api](../../backend/cmd/api/) carrega a configuração, abre o pool, compõe dependências e gerencia o ciclo de vida do servidor. Veja a [configuração local](local-setup.md) para o listener opcional de mesa.
2. [router.go](../../backend/internal/httpserver/router.go) configura Gin, CORS, recuperação de falhas e logs. O limite padrão é 1 MiB. O upload de imagens tem limite próprio. [access.go](../../backend/internal/httpserver/access.go) resolve a sessão e o contexto de acesso.
3. Os handlers em `internal/httpserver` validam entradas e traduzem resultados em HTTP. Confira [domain](../../backend/internal/domain/), `apperr` e `httpcommon` ao mudar contratos ou erros públicos.
4. Os serviços coordenam regras e transações. Os repositórios fazem as consultas GORM. Siga o [mapa por funcionalidade](../README.md) para localizar o pacote responsável. Em `localimport`, a prévia e a aplicação coordenam vários repositórios na mesma transação.
5. As [migrações SQL](migrations.md) são executadas separadamente da API. `just up` verifica se há pendências.

## Decisões de domínio

- Campanha pertence ao usuário e a um sistema. Ficha pode ser avulsa ou associada a uma campanha do mesmo sistema. Excluir campanha desvincula suas fichas.
- As ameaças já existentes permanecem em `core.rpg_character` e não são tratadas como fichas do usuário.
- As definições oficiais usam os catálogos existentes; homebrew recebe proprietário e metadados próprios. Ataques oficiais são derivados das armas cadastradas.
- A migração dos ataques oficiais usa limiar crítico 20 e multiplicador 2 como valores padrão quando o texto da arma não contém esses números no formato reconhecido. Esta é uma limitação da implementação atual em relação à decisão histórica de deixar formatos desconhecidos indisponíveis.
- A [criação de ficha](../character-creation.md) considera o modo de progressão, a classe e as opções permitidas pela campanha. O serviço calcula máximos de PV, PE e SAN, limite de PE, perícias e parâmetros do teste de ataque. O navegador executa as rolagens.
- `current`, `temporary`, `baseMaximum`, `maxAdjustment` e `maximum` são campos distintos. Ajustes positivos ou negativos do máximo são armazenados; aumento do máximo aumenta o valor atual quando o usuário ainda estava no valor anterior, e redução limita o valor atual ao novo máximo.
- Efeitos oficiais não registrados no banco permanecem ausentes. Homebrew exige preenchimento completo dos campos do formulário.
- A importação local usa uma transação e um mapa de IDs de origem para destino. A prévia executa as mesmas operações dentro de transação revertida. Os dados locais permanecem no navegador depois da aplicação.

Ver também [especificação aprovada](implementation-spec.md), [contratos HTTP](api-contract.md) e [glossário](../../CONTEXT.md).
