# Testes do backend

Execute `just test` para testes unitários sem serviços externos e
`just test-integration` para a suíte completa com PostgreSQL. Sem `just`, use
`powershell -NoProfile -File scripts/test-backend.ps1 -Integration` na raiz.
O script devolve um código diferente de zero quando algum teste falha.

Para apontar a integração a outro banco, configure `SERVICE_TEST_DATABASE_URL`.
Na ausência dessa variável, o script usa apenas `DATABASE_URL` de `backend/.env`.
O banco deve possuir o schema do projeto, migrations e catálogos de referência
(sistemas, classes, origens, perícias, bestiário e suplementos).

Cada cenário cria seu próprio usuário e seus próprios registros numa transação
revertida ao terminar. Não usa fichas pessoais como fixtures. Os testes de mídia
usam um servidor HTTP temporário, sem MinIO ou uploads externos. Não execute
testes de integração em produção.

A suíte cobre os services de conta, sistemas, campanhas, personagens, perícias,
inventário, rituais, ataques, catálogo, homebrew, bestiário, enciclopédia,
importação local, suplementos, observabilidade e armazenamento de mídia.
Inclui normalização, validações, persistência de zero e NULL, isolamento por
usuário, paginação, importação idempotente, preview e rollback de importações.

Os cenários HTTP exercitam o router e os middlewares reais com `httptest`,
incluindo rejeição de JSON inválido, isolamento entre usuários, respostas sem
detalhes internos, permissões administrativas e configuração de retenção.
A integração também cobre importação de uma ficha completa com remapeamento
de vínculos, referências oficiais, progressão por nível/NEX, patente e
sobrevivente, além de seleção de poderes e auditoria de correções de suplementos.

O relatório agregado é gerado em `.cache/backend-coverage.out`.
Para visualizar: `go tool cover -html=../.cache/backend-coverage.out` no backend.
Use `-Race` no script para o detector de concorrência (requer CGO e compilador C).
Se o Windows bloquear a remoção de um executável de teste e o Go reportar
`unlinkat ... The process cannot access the file`, acrescente `-KeepWork` ao
script. Essa opção passa `-work` ao Go e preserva os temporários de compilação;
o caminho é mostrado na saída. Falhas de testes continuam retornando erro.
`go test ./...` executado diretamente pula a integração quando
`SERVICE_TEST_DATABASE_URL` não está definida; use o comando de integração para
verificar os caminhos de persistência antes de integrar mudanças.

Testes reduzem regressões; a existência de um teste por service não significa
cobertura de todos os caminhos. Novas regras e correções precisam acrescentar
cenários que observem seus resultados e efeitos persistidos.
