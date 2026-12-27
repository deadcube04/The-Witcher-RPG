# Nexus RPG no Windows

Use [Configuração, migração e recuperação](docs/backend/local-setup.md) antes da primeira execução. São necessários PowerShell, just, Go, Bun, Docker Compose, PostgreSQL local e os segredos em `backend/.env`.

Com o banco migrado e as dependências instaladas, execute `just up` e abra [Entrar no Nexus](http://localhost:5173/login). Use o host `localhost` em todo o fluxo de autenticação. O Vite encaminha `/api` ao servidor Go.

O projeto Compose `rpg-dev` mantém o Keycloak, seu PostgreSQL e o MinIO privado. O comando `just down` encerra os serviços e preserva os volumes. Os logs locais ficam em `local/dev/`.

A [prontidão da API](http://localhost:8080/api/ready) é pública. O [Swagger](http://localhost:8080/swagger/) e a [especificação OpenAPI](http://localhost:8080/openapi.yaml) exigem uma sessão ADMIN. As escritas no Swagger alteram o ambiente em execução.

## Desenvolvimento

Comece pelo [mapa de manutenção](docs/README.md) para localizar a tela, o contrato, a regra de negócio e os testes de cada fluxo. Consulte o [glossário](CONTEXT.md) para distinguir proprietário, mestre e administrador.

- [Frontend](frontend/README.md) · componentes, rotas, cache e validação.
- [Backend](docs/backend/architecture.md) · [contratos HTTP](docs/backend/api-contract.md) · [testes](backend/TESTING.md).
- [Migrações](docs/backend/migrations.md) · `just up` verifica pendências. Use `just migrate` somente após confirmar o banco e fazer backup.
