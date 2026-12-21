# Contratos HTTP da API local

O `just up` mostra o endereço do [Swagger UI](http://127.0.0.1:8080/swagger/) na porta do backend.
A [especificação OpenAPI 3.1](../../backend/internal/httpserver/openapi.yaml) descreve os métodos, caminhos, parâmetros, corpos e respostas da API. O backend também a serve em [`/openapi.yaml`](http://127.0.0.1:8080/openapi.yaml).
Ao alterar uma rota, atualize a especificação e rode `just test`. O teste `TestOpenAPICoversRoutes` compara os métodos e caminhos com o registro do Gin. Recompile o backend para servir as mudanças.

## Convenções

- A base padrão é `http://127.0.0.1:8080/api/v1`. As verificações de saúde ficam em `/api/health` e `/api/ready`.
- A API usa o perfil local configurado no backend. As rotas em `/api/v1/admin` exigem o papel `ADMIN`. O Swagger envia solicitações reais da mesma origem. Outras origens precisam estar em `CORS_ALLOWED_ORIGINS`.
- O formato padrão é JSON. Campos desconhecidos são rejeitados. O envio de imagens usa `multipart/form-data` e o fluxo de revisões de combate usa `text/event-stream`. Respostas `204` não têm corpo.
- Os erros seguem `{"error":{"code":"INVALID_REQUEST","message":"..."}}`. Se a importação detectar problemas em registros do lote, a resposta `409` traz o resultado com `issues` por item. Use o cabeçalho `X-Request-ID` para localizar uma requisição nos logs.

## Fichas, catálogos e importação

Os contratos exatos de campos e validação no cliente estão em `frontend/src/shared/contracts`; `frontend/src/shared/api/domains.ts` define as chamadas. `GET /ordem/character-options` fornece classes, origens, atributos, recursos, 28 perícias, NEX e níveis de treinamento. Uma ficha de Ordem com progressão por NEX requer `systemData.kind = ordem-paranormal`, `classId` válido e NEX do catálogo. O recurso inclui `current`, `temporary`, `baseMaximum`, `maxAdjustment` e `maximum`; o servidor calcula os dois máximos e `peLimit`. `GET /character-sheets/:id/attacks` inclui `test` calculado para ataques com perícia conhecida. Detalhes oficiais ausentes aparecem como `null`.

O parâmetro `attackPolicy=detach|remove` controla a remoção de item que origina ataques. Os catálogos aceitam `query` (até 100 caracteres); inventário aceita `kind` (até 30), rituais aceitam `element` (até 30) e ataques aceitam `source` com os valores `all`, `official`, `homebrew`, `linked` e `independent`, além do valor vazio. Criações devolvem 201, exclusões 204. A importação aceita no máximo 500 registros por requisição. A prévia retorna `total`, `ready`, `alreadyImported`, `issues` e `applied: false`; a aplicação confirma com `applied: true` somente quando todos os itens enviados puderem ser gravados. Dependências devem aparecer antes dos registros que as referenciam no lote.
