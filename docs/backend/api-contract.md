# Contratos HTTP da API local

Entre pelo [frontend local](http://localhost:5173/login) com uma conta ADMIN antes de abrir o [Swagger UI](http://localhost:8080/swagger/) ou a [OpenAPI servida](http://localhost:8080/openapi.yaml). Mantenha o host `localhost` para compartilhar a sessão entre as portas. As escritas no Swagger alteram o ambiente em execução.

Ao alterar uma rota, atualize a [OpenAPI versionada](../../backend/internal/httpserver/openapi.yaml) e rode `just test`. `TestOpenAPICoversRoutes` compara métodos e caminhos com o Gin. Verifique também campos, respostas e permissões em testes de comportamento. Recompile o backend para servir a especificação alterada.

## Convenções

- No navegador use `/api/v1` na origem da aplicação. O Vite encaminha as chamadas ao backend. `/api/health` e `/api/ready` são públicos. A prontidão consulta o PostgreSQL.
- O servidor identifica o usuário pela sessão Keycloak gerenciada pelo backend. As rotas administrativas exigem `ADMIN`. Consulte as [permissões](../../backend/internal/access/repository.go) e o [registro HTTP](../../backend/internal/httpserver/access.go).
- Para escritas da aplicação, o servidor exige uma origem permitida e `X-Nexus: 1`. O [cliente HTTP](../../frontend/src/shared/api/client.ts) envia o cookie na mesma origem e inclui `X-Nexus-User` para conferir a identidade esperada. Esse cabeçalho não autentica o usuário.
- O formato padrão é JSON. Campos desconhecidos são rejeitados. O envio de imagens usa `multipart/form-data` e o fluxo de revisões de combate usa `text/event-stream`. Respostas `204` não têm corpo.
- Os erros seguem `{"error":{"code":"INVALID_REQUEST","message":"..."}}`. Se a importação detectar problemas em registros do lote, a resposta `409` traz o resultado com `issues` por item. Use o cabeçalho `X-Request-ID` para localizar uma requisição nos logs.

## Contextos de ficha

[registerSheet](../../backend/internal/httpserver/access.go) registra os caminhos abaixo para as operações compartilhadas. O servidor valida o acesso ao recurso em cada pedido.

| Contexto | Caminho relativo a `/api/v1` | Operações |
| --- | --- | --- |
| Pessoal | `/character-sheets/:id` | Leitura, edição e exclusão conforme autorização |
| Campanha | `/campaigns/:id/character-sheets/:characterId` | Leitura e edição autorizadas, inclusive remoção de entradas. A exclusão da ficha inteira fica fora desse contexto |
| Administração | `/admin/users/:id/character-sheets/:characterId` | Apenas GET |

Use [sheet-path.ts](../../frontend/src/shared/api/sheet-path.ts) para preservar o contexto ao navegar ou salvar. A [criação guiada](../character-creation.md) tem endpoints próprios.

## Fichas, catálogos e importação

Consulte os [schemas do cliente](../../frontend/src/shared/contracts/) e os [módulos da API](../../frontend/src/shared/api/). `GET /ordem/character-options` fornece classes, origens, atributos, recursos, 28 perícias, NEX e níveis de treinamento. Uma ficha de Ordem com progressão por NEX requer `systemData.kind = ordem-paranormal`, `classId` válido e NEX do catálogo. O recurso inclui `current`, `temporary`, `baseMaximum`, `maxAdjustment` e `maximum`; o servidor calcula os dois máximos e `peLimit`. `GET /character-sheets/:id/attacks` inclui `test` calculado para ataques com perícia conhecida. Detalhes oficiais ausentes aparecem como `null`.

Ao remover um item que origina ataques, `attackPolicy=detach` mantém os ataques e desfaz o vínculo. `attackPolicy=remove` exclui os ataques vinculados. Os catálogos aceitam `query` (até 100 caracteres); inventário aceita `kind` (até 30), rituais aceitam `element` (até 30) e ataques aceitam `source` com os valores `all`, `official`, `homebrew`, `linked` e `independent`, além do valor vazio. Criações devolvem 201, exclusões 204. Consulte a [importação de dados legados](mock-import.md) para limites, ordem das dependências e tratamento de conflitos.
