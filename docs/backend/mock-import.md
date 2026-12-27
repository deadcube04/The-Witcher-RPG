# Importação de dados do antigo mock

A interface atual não oferece um painel de importação nas configurações. O backend mantém os [endpoints de importação](../../backend/internal/httpserver/local_import.go) para dados legados. Eles exigem sessão e permissão `import`. Consulte o [contrato HTTP](api-contract.md) e o formato do lote na [OpenAPI](../../backend/internal/httpserver/openapi.yaml).

1. Monte `items` com até 500 registros. Use UUIDs válidos em `sourceId` e inclua as dependências antes dos registros que as referenciam.
2. Envie o lote a `POST /api/v1/local-import/preview`. Confira `ready`, `alreadyImported` e `issues`. A prévia reverte a transação.
3. Após revisar o resultado, envie o lote a `POST /api/v1/local-import/apply`. Se houver problemas por item, a API responde `409` com `issues` e reverte o lote. O mapa `public.local_import_map` evita duplicações ao reenviar os mesmos identificadores de origem.

Conteúdo oficial do mock é resolvido por nome no catálogo do banco. Se não houver correspondência única, a prévia informa `CONTENT_NOT_FOUND`; ajuste a seleção ou o conteúdo local antes de aplicar. Definições alteradas ou homebrew são importadas como conteúdo do usuário. Os IDs de dependências são remapeados ao criar entradas da ficha. As fichas trazem seus valores atuais e temporários de recurso, sujeitos aos máximos calculados pelo backend.

Para investigar divergências, consulte o [serviço de importação](../../backend/internal/localimport/) e os [testes de integração](../../backend/TESTING.md).
