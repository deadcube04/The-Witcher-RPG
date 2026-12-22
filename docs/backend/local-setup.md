# Configuração do Nexus com Keycloak

## Preparação

Use Go da série 1.26 na versão indicada por `backend/go.mod`, Bun, Docker Compose, PostgreSQL com as ferramentas de cliente, PowerShell e just. Para executar as ferramentas do Vite com Node, use Node 24 no PATH. Instale as dependências com `bun install --frozen-lockfile` em `frontend`. O banco da aplicação é externo ao Compose e deve conter os dados anteriores do Nexus. A migração pressupõe as duas contas do projeto.

Copie `backend/.env.example` para `backend/.env` só em instalações novas. As variáveis já exportadas no shell prevalecem para os comandos Go. Confira o destino antes de migrar. Guarde os segredos fora do Git e restrinja os arquivos ao operador.

| Variável | Uso |
|---|---|
| `DATABASE_URL` | Conexão da aplicação com PostgreSQL |
| `HTTP_ADDR` | `127.0.0.1:8080` |
| `NEXUS_ORIGIN` | `http://localhost:5173` sem barra final |
| `KC_ORIGIN` | `http://localhost:8180`, acessível ao navegador e ao Go |
| `CORS_ALLOWED_ORIGINS` | Origens exatas separadas por vírgulas, incluindo a do Nexus |
| `SESSION_KEY` | 32 bytes aleatórios em 64 caracteres hexadecimais, iguais nas instâncias da API |
| `OIDC_SECRET` e `MANAGEMENT_SECRET` | Segredos independentes dos clientes `rpg-manager-api` e `nexus-provision`. Gere pelo menos 32 bytes aleatórios para cada um |
| `KC_DB_PASSWORD` e `KC_BOOTSTRAP_ADMIN_PASSWORD` | Senhas independentes do banco do provedor e da conta inicial `bootstrap` do realm `master` |
| `S3_*` | Preserve as chaves e o bucket já existentes. A URL gravada é uma referência ao objeto privado |
| `BACKCHANNEL_URL` | Destino do logout assinado. No Docker Desktop o padrão é `http://host.docker.internal:8080/api/v1/auth/backchannel-logout` |

O frontend só precisa de `VITE_MEDIA_PUBLIC_URL` se usar outro prefixo de mídia. Nunca coloque segredos no bundle. O navegador usa a mesma origem para a aplicação e a API. O cookie seguro funciona na exceção local de `localhost`. O callback registrado é exatamente `NEXUS_ORIGIN/api/v1/auth/callback`.

## Migração

1. Interrompa as escritas. Crie uma pasta privada fora do controle de versão. No Windows restrinja a ACL ao operador antes de gravar credenciais. Configure a conexão do cliente PostgreSQL com variáveis `PG*` e um arquivo protegido de senhas. Salve também os objetos do MinIO, a configuração anterior e, se já existir, o banco do Keycloak.
2. Faça o backup e restaure em um banco vazio separado. Compare os UUIDs, nomes, roles, vínculos, fichas, preferências e campanhas com a origem. A seguir, `$privado` representa o caminho absoluto da pasta restrita.

```powershell
pg_dump -Fc -d rpg-manager -f "$privado/nexus.dump"
createdb nexus_restore
pg_restore --exit-on-error --single-transaction -d nexus_restore "$privado/nexus.dump"
```

3. A partir da raiz, aplique as migrations Goose separadamente e inicie o ambiente. O Compose importa `infra/keycloak/rpg-manager-realm.json` apenas quando o realm está ausente. Aguarde a descoberta OIDC responder antes do provisionamento.

```powershell
Push-Location backend
go run ./cmd/migrate up
go run ./cmd/migrate check
Pop-Location
just up
Invoke-RestMethod http://localhost:8180/realms/rpg-manager/.well-known/openid-configuration | Select-Object issuer
Push-Location backend
go run ./cmd/provision $privado
Pop-Location
```

4. O comando cria vínculos por emissor e subject para `arygaellindosprasempre` (ADMIN) e `Aryelly` (USER). Preserva os UUIDs locais, pula contas vinculadas e recusa sobrescrever arquivos. Cada arquivo `<username>.key` contém uma senha temporária. Entregue cada uma separadamente por canal seguro e descarte a cópia após o uso. Se o processo for interrompido, confira o vínculo e o usuário do provedor antes de repetir. Recupere uma senha perdida com a ação administrativa de redefinição. Não recrie uma identidade já vinculada.
5. Os titulares devem trocar as senhas no primeiro acesso. O ADMIN também cadastra o aplicativo autenticador. Valide a restauração e o acesso em contas de teste. Em `backend`, execute `go run ./cmd/provision finalize`. Antes de apagar os hashes locais em uma transação, o comando verifica o emissor, subject, nome de usuário, status, presença da credencial no provedor, troca obrigatória ou login registrado e, para ADMIN, OTP configurado ou exigido. Os titulares devem confirmar o acesso aos dados originais após a troca de senha.
6. Substitua o acesso de bootstrap do Keycloak por uma conta de administração protegida com MFA e desative a conta inicial depois de validar o acesso alternativo. Mudanças de segredo, origem ou política em um realm existente precisam ser aplicadas também no Keycloak. Preserve o emissor dos vínculos.

## Operação

Contas USER entram apenas com senha. O segundo fator TOTP é obrigatório para ADMIN. Ao alterar uma conta de ADMIN para USER, a aplicação remove a ação de configurar TOTP e a credencial OTP anterior, preservando a senha e as demais ações pendentes. Uma promoção para ADMIN exige novamente o segundo fator.

`just up` verifica a versão do banco, prepara o bucket privado e inicia os processos. `just down` preserva os volumes. O projeto Compose usa `-p rpg-dev --env-file backend/.env --profile sso`. Evite iniciar outra cópia com outro projeto Compose. A prontidão em `/api/ready` confirma o banco, e a descoberta do provedor deve ser verificada separadamente.

O BFF usa Authorization Code com PKCE S256 e valida estado, nonce, emissor, assinatura e audiência. Os tokens ficam cifrados no PostgreSQL. O acesso dura cinco minutos. A sessão expira em 30 dias de inatividade ou 90 dias totais. A renovação bloqueia a linha da sessão e substitui o refresh token. A saída invalida a sessão local antes de chamar o provedor. Se o provedor falhar, encerre também a sessão SSO quando o serviço voltar. A troca da chave de sessão exige revogar as sessões antigas.

A autorização é reavaliada na API a cada requisição. A interface consulta a sessão ao navegar, ao retomar o foco e periodicamente. Somente o dono de uma campanha habilitado para o painel do mestre pode editar fichas de terceiros vinculadas à mesa. A consulta administrativa é auditada e aceita apenas leitura. O painel de permissões altera exclusivamente USER. As ações administrativas de alteração de role, suspensão e redefinição de senha encerram as sessões afetadas.

Em produção use HTTPS para a aplicação e o provedor, certificados confiáveis, origens explícitas, CSP e HSTS. O Compose é local. Para publicar, configure URLs próprias, banco e segredos protegidos, e encaminhe `/api` pela origem da aplicação, inclusive SSE sem buffering. Mantenha o MinIO privado. O listener `TABLE_ENABLED` requer certificado, chave e build do frontend. Verifique o callback e a entrega do logout interno no ambiente de destino. Não registre cookies, códigos OIDC, senhas, corpos de requisição ou tokens no proxy.

## Recuperação

Pare os serviços com `just down`, salve os dados posteriores ao corte e restaure o dump em outro banco vazio. Confira as contagens e UUIDs antes de trocar `DATABASE_URL`. Para voltar à versão anterior, recupere em conjunto o executável, o frontend, a configuração e os dados compatíveis. Mantenha a versão anterior isolada em loopback. Não reabra o bucket ao público. Preserve o volume do Keycloak e reconcilie vínculos antes de repetir o corte. Uma restauração perde edições posteriores ao dump sem essa reconciliação. O Down da migration exige hashes existentes e não recupera senhas apagadas.

## Verificação

Em `frontend`, execute `bun run typecheck`, `bun run lint`, `bun run build` e `bun audit`. Em `backend`, execute `go vet ./...`, `staticcheck ./...`, `govulncheck ./...`, `go test ./...` e `go test -race ./...`. O detector de corridas precisa de CGO e compilador C. Para os testes integrados use `SERVICE_TEST_DATABASE_URL` apenas com um banco descartável migrado.

Confira login, troca de senha, TOTP, renovação em várias abas, logout, indisponibilidade, revogação, isolamento de mídias, consultas administrativas, edição pela campanha e revisão concorrente. Valide as páginas em celular, tablet e desktop com teclado e movimento reduzido. Para auditar eventos consulte `public.audit_logs` sem exibir dados de sessão.
