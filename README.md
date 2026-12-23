# Nexus RPG no Windows

Use [Configuração, migração e recuperação](docs/backend/local-setup.md) antes da primeira execução. São necessários PowerShell, just, Go, Bun, Docker Compose, PostgreSQL local e os segredos em `backend/.env`.

Com o banco migrado e as dependências instaladas, execute `just up` e abra [Entrar no Nexus](http://localhost:5173/login). Use o host `localhost` em todo o fluxo de autenticação. O Vite encaminha `/api` ao servidor Go.

O projeto Compose `rpg-dev` mantém o Keycloak, seu PostgreSQL e o MinIO privado. O comando `just down` encerra os serviços e preserva os volumes. Os logs locais ficam em `local/dev/`.

A [prontidão da API](http://localhost:8080/api/ready) é pública. O [Swagger](http://localhost:8080/swagger/) e a [especificação OpenAPI](http://localhost:8080/openapi.yaml) exigem uma sessão ADMIN. As escritas no Swagger alteram o ambiente em execução.

## Mesa privada

Para hospedar uma versão separada no mesmo PC, consulte [Hospedagem pelo Tailscale](docs/backend/host-tailscale.md). As receitas `host-*` usam configuração e volumes próprios.
