# Hospedagem local com Tailscale — Plano de implementação

> Para execução por agentes, usar `superpowers:executing-plans` ou `superpowers:subagent-driven-development` por tarefa. Marcar cada caixa depois de verificar o resultado.

**Objetivo** — Rodar uma versão estável do Nexus no PC Windows de desenvolvimento, acessível apenas aos convidados.

**Arquitetura proposta** — Tailscale Serve termina HTTPS no Windows e encaminha para o Caddy em loopback. Um segundo projeto Docker Compose contém o frontend compilado, a API, o Keycloak, dois PostgreSQL e o MinIO. Tudo que sustenta a mesa vem de uma versão identificada por commit e de armazenamento exclusivo.

**Stack** — PowerShell, just, Docker Desktop, Caddy, Tailscale, Go, React/Vite, Bun, PostgreSQL, Keycloak e MinIO.

**Especificação** — [Histórias e critérios de aceite](US.md). **Status** — Implementação local instalada. Homologação remota pendente.

## 1. Base e restrições globais

Leitura estática do repositório em `c88fb10`. A separação e o Tailscale são requisitos do usuário. Nomes, portas, instalação limpa e política de backup são propostas.

| Recurso | Desenvolvimento existente | Mesa proposta |
| --- | --- | --- |
| Operação | `just up/down`, `scripts/dev.ps1` | `just host-*`, operador instalado fora do checkout |
| Compose | `rpg-dev` explícito no script, embora o YAML declare `rpg-media` | `-p rpg-host -f compose.host.yaml`, arquivo independente |
| Código | Go e Vite no Windows, arquivos locais montados no Keycloak | Imagens imutáveis, sem montar fontes, temas ou arquivos de dev |
| Acesso | localhost nas portas 5173, 8080, 8180, 19000 e 19001 | Apenas `127.0.0.1:13000` no Windows e HTTPS 443 na rede Tailscale |
| Persistência | PostgreSQL externo e volumes locais atuais | Volumes exclusivos para app, SSO e objetos, sem portas de banco no host |
| Configuração | `backend/.env`, `local/dev/` | `%LOCALAPPDATA%\NexusHost\` com configuração, versões, estado e logs privados |

- Preservar o fluxo dev, inclusive `just migrate`. Nunca usar essa receita para a mesa. Não combinar os dois Compose por sobreposição.
- Mesmo PC e mesmo Docker implicam recursos e administrador compartilhados. O isolamento protege contra mistura operacional de dados. Falha de disco, suspensão e reinício do Docker afetam ambos.
- Sem Funnel, abertura de portas no roteador, servidor Vite na mesa ou acesso remoto à administração de infraestrutura. Sem deploy automático a cada commit.

## 2. Pontos de revisão

| Falha provável | Resultado esperado | Etapa |
| --- | --- | --- |
| Shell herda URL de banco dev | Recusa antes da escrita | T01 |
| Banco vazio ou catálogo incompleto | Bloquear ativação e apontar pré-requisito | T03 |
| Provedor anuncia localhost ou host incorreto | Login falha de forma controlada | T04 |
| Regra ampla de rede continua ativa | Impedir convite até restringir o acesso | T06 |
| Migração irreversível ou backup incompleto | Manter versão anterior recuperável | T07–T08 |

## 3. Contratos de integração

Definir `H` como o nome DNS completo e estável do PC no Tailscale e `O` como `https://H`, sem barra final. Registrar o valor real antes de criar identidades. Mudar H muda o emissor das identidades gravadas, portanto recusar mudança silenciosa.

| Caminho ou variável | Destino ou contrato |
| --- | --- |
| `NEXUS_ORIGIN`, `CORS_ALLOWED_ORIGINS`, `KC_ORIGIN`, `KC_HOSTNAME` | O, com Keycloak e Nexus na mesma origem e rotas distintas |
| `/api/*` | `api:8080`, preservando o caminho e o Host externo validado, inclusive imagens e SSE |
| `/api/v1/auth/callback` | Redirecionamento OIDC exato em O |
| `/realms/rpg-manager/*`, `/resources/*` | Apenas endpoints de navegador necessários ao login, ações obrigatórias, logout e tema do Keycloak |
| `KC_INTERNAL_ORIGIN` nova | `http://keycloak:8080` apenas na rede Compose privada para chamadas servidor a servidor |
| `BACKCHANNEL_URL` | `http://api:8080/api/v1/auth/backchannel-logout`, bloquear essa rota na borda |
| Demais rotas | Arquivos de `frontend/dist` e fallback SPA em navegações válidas. Preservar `/admin` do Nexus com autorização da API. Nunca encaminhar Admin REST ou console do Keycloak à rede dos jogadores |

O planejamento usa o [guia de configuração local](../../backend/local-setup.md), o parecer local de segurança em `docs/seguranca/avaliacao-2026-12-23.md` (não versionado na leitura), [Tailscale Serve](https://tailscale.com/docs/reference/tailscale-cli/serve), [grants](https://tailscale.com/docs/features/access-control/grants/grants-explained) e [proxy do Keycloak](https://www.keycloak.org/server/reverseproxy). A consulta ao Context7 sobre Keycloak confirmou as opções de proxy. Validar contra a versão efetivamente empacotada.

## 4. Sequência de implementação

Todos os caminhos abaixo partem da raiz. Os comandos `host-*` serão criados. Os testes destrutivos ou de falha usam apenas projetos descartáveis com dados sintéticos.

### T01 — Isolar a configuração e os comandos

**US01/1,4 · US03/1 · Sem dependências** — Novos `scripts/host.ps1`, `infra/host/host.env.example` e `scripts/test-host.ps1`. Estender `justfile` e `.gitignore`.

- [x] Começar com verificações de recusa para variável herdada de dev, segredo ausente, porta ocupada, projeto incorreto, volume alheio e caminho que sai da pasta de host.
- [x] Implementar `just host-init` idempotente. Verificar Docker, Compose, espaço disponível, Tailscale conectado e H. Criar pasta privada com ACL do operador, gerar segredos exclusivos conforme o guia local e preservar os existentes.
- [x] Executar Compose em processo com ambiente filtrado, arquivo, diretório e projeto explícitos. Derivar URLs internas de valores fixos. Rejeitar referências a dev, incluindo arquivos externos, e validar nomes, rótulos e destino antes de migrar, restaurar ou parar. Usar `config --quiet` sem imprimir segredos.
- [x] Instalar cópia versionada do operador fora do Git. As receitas delegam a ela. Documentar chamada direta para branches sem receitas. Manter estado de versão ativa separado do candidato.

**Conferência** — `powershell.exe -NoProfile -File scripts/test-host.ps1` deve detectar todos os destinos inválidos sem tocar nos serviços. Repetir init mantém segredos e versão.

### T02 — Empacotar uma versão reproduzível

**US01/1,3 · US03/4 · Depende de T01** — Novos `compose.host.yaml`, `infra/host/{api,web,keycloak}.Dockerfile` e `infra/host/Caddyfile`. Compartilha `scripts/host.ps1`.

- [x] Implementar `just host-build <sha>`. Resolver commit local completo e exportar somente arquivos versionados necessários para contexto temporário por lista permitida. Excluir dumps, arquivos de ambiente, logs e segredos. Fixar dependências, imagens por digest e registrar IDs, SHA e configuração de release.
- [x] Compilar API, migrate, provision e media-init com a versão de `backend/go.mod`. Empacotar Vite com lockfile congelado e copiar somente dist para o servidor web. Embutir realm, tema, fontes e arte indicados em `compose.yaml`. Usar processos sem privilégios e verificar compatibilidade de permissões.
- [ ] Criar serviços internos, redes por necessidade, verificações de prontidão e volumes persistentes exclusivos. Configurar API em `0.0.0.0:8080` dentro do contêiner, `TABLE_ENABLED=false`. Só Caddy publica a porta de loopback. Medir e limitar recursos para coexistir com dev.

**Conferência** — Construir A, alterar o checkout e verificar que os IDs e arquivos de A continuam iguais. Inspecionar mounts e portas. Nenhum processo ou volume de dev deve ser necessário.

### T03 — Inicializar dados sem copiar contas

**US01/2,4 · Depende de T02** — Novos `infra/host/bootstrap/` e `infra/host/minio-policy.json`. Reusar `backend/cmd/migrate`, `backend/migrations/`, `backend/cmd/media-init` e `backend/internal/media/storage.go`.

- [x] Em banco descartável reproduzir os pré-requisitos. A primeira migration já referencia `core.users`, `core.rpg_system` e `core.rpg_character`. Inventariar também extensão, catálogo e premissas de contas das migrations seguintes. O guia local pressupõe dados anteriores.
- [x] Preparar base versionada de esquema e catálogo permitidos. Se a cadeia histórica exigir registros pessoais, gerar uma base limpa na revisão atual com histórico Goose correspondente a migrations comprovadamente aplicadas em preparação isolada. Comparar esquema, funções, chaves, sequências, catálogo e versões. Nunca apenas marcar migrations como executadas. Bloquear se faltar fonte validada.
- [x] Inicializar apenas volumes vazios. Separar usuário de migração do usuário de execução. Criar bucket privado e credenciais distintas para administração, inicialização e API. Configurar `S3_ENDPOINT` interno e referências de mídia compatíveis com `S3_PUBLIC_URL`. Servir imagens por `/api/v1/media/images/`.
- [x] Executar o binário `migrate up` como etapa explícita e `migrate check`. Verificar também a versão final esperada. Repetir sem duplicar catálogo ou sobrescrever objetos.

**Conferência** — Dois ciclos em destino descartável produzem o mesmo catálogo, zero contas pessoais, sessões e campanhas importadas, nenhum objeto de dev e acesso anônimo ao bucket negado.

### T04 — Separar login externo e chamadas internas

**US01/2 · US02/1,4 · Depende de T03** — Alterar `backend/internal/access/{oidc,management}.go`, respectivos arquivos `_test.go`, `backend/cmd/provision/main.go`, `backend/internal/httpserver/router.go` e testes dessa área. Reusar `infra/keycloak/rpg-manager-realm.json`.

- [x] Escrever casos de regressão para o contrato da seção 3. Hoje `localRequest` recusa H, a gestão deriva URLs de `s.issuer` e o provisionador limita nomes legados. Demonstrar as falhas antes de alterar.
- [x] Em modo host aceitar somente H na borda da API e O nas origens de navegador. Preservar requisições legítimas sem Origin, controles de escrita e o modo local existente. Permitir Host interno apenas para prontidão e logout assinado nas rotas correspondentes. Restringir proxies confiáveis.
- [x] Separar transporte interno para descoberta, JWKS, troca e renovação de tokens, logout de servidor e Admin REST. Permitir apenas o destino interno definido no Compose. Sem a nova variável manter dev. Preservar autorização do navegador em O e validar emissor externo exato `O/realms/rpg-manager`, audiência, assinatura, estado, nonce e PKCE.
- [x] Configurar hostname HTTPS fixo, HTTP interno, cabeçalhos de proxy confiáveis e callback exato. Verificar clientes, logout e segredos no realm persistido. O import de inicialização só vale para realm ausente.
- [x] Criar modo explícito de primeiro ADMIN no provisionador usando `access.Service.Create`, restrito à mesa limpa, com bloqueio contra concorrência, senha temporária em destino privado e TOTP obrigatório. Recusar repetição. Manter fluxo legado separado. Criar jogadores USER por administração do Nexus.

**Conferência** — Falham emissor de dev, Host arbitrário e logout sem assinatura. Exercitar criação, troca de senha, TOTP, suspensão e revogação reais em T06. Confirmar que dev continua autenticando.

### T05 — Entregar o site e controlar seu ciclo de vida

**US01/1,3 · US02/1–3 · US03/1,4 · Depende de T04** — Completar `infra/host/Caddyfile`, `compose.host.yaml`, `scripts/host.ps1` e `justfile`.

- [x] Implementar as rotas da seção 3 em ordem, sem fallback para erros de API ou do provedor. Fixar cabeçalhos encaminhados para H, HTTPS e 443, descartando valores arbitrários. Configurar CSP compatível, HSTS e cookies seguros. Não registrar tokens, cookies, query de callback ou corpos. Verificar escopo dos cookies na origem compartilhada.
- [ ] Preservar streaming SSE sem buffering, reconexão e tamanho de uploads aceito pela API. Avaliar limites por usuário atrás do proxy, evitando tratar o grupo inteiro como um único jogador.
- [x] Criar `just host-install <sha>` para a primeira instalação, com T03 e T04, e `just host-up` para a release ativa sem build, migração ou atualização implícita. Esperar serviços saudáveis, `/api/ready`, emissor correto e frontend antes de encaminhar tráfego.
- [x] Implementar `just host-status` com SHA, URL, saúde, publicação e último backup. `just host-down` desativa somente o encaminhamento próprio e para somente `rpg-host`, sem apagar volumes. Se Tailscale estiver indisponível, parar a borda e conferir encaminhamentos na retomada.

**Conferência** — Com dev ativo, subir, parar e reiniciar a mesa e repetir na ordem inversa. A versão permanece fixa. Confirmar que URLs inexistentes da API não retornam HTML e que os logs não têm segredos.

### T06 — Restringir o acesso e validar fora de casa

**US02/1–4 · US03/1,4 · Depende de T05** — Integrar Tailscale no operador e documentar configuração manual em `docs/backend/host-tailscale.md` (novo).

- [ ] Instalar Tailscale no Windows e nos dispositivos de validação. Habilitar DNS e HTTPS da rede privada. Inspecionar `tailscale serve status`, regras existentes e listeners. Reservar 443 apenas se livre. Não substituir serviços ou redefinir toda a configuração.
- [ ] No painel, limitar o grupo da mesa ao dispositivo anfitrião em TCP 443. Revisar permissões cumulativas, inclusive regras abrangentes entre membros, preservando acessos legítimos do operador. Bloquear exposição pela LAN e conferir que o nó não anuncia serviços extras aos jogadores.
- [ ] Em `host-up`, após prontidão, configurar `tailscale serve --bg --https=443 http://127.0.0.1:13000`. Comparar URL emitida com O. Em `host-down`, usar `tailscale serve --https=443 off` somente após verificar que o destino continua sendo o da mesa.
- [ ] Convidar primeiro uma conta de validação. Com Wi-Fi desligado validar certificado, login, convite de campanha, imagem grande, reconexão SSE, logout, suspensão e bloqueio de funções ADMIN. Conferir negação ao desconectar a VPN e às portas de dev com VPN ativa. Repetir com até seis identidades e registrar consumo, erros e respostas 429.

**Conferência** — Só o site funciona para o convidado, sem redirecionar a localhost. Identidade de rede removida perde acesso. Um segundo dispositivo confirma indisponibilidade após parada. Adiar uso de dados reais até T07–T09.

### T07 — Recuperar uma cópia consistente

**US03/2–3 · Depende de T05** — Novo `scripts/host-backup.ps1`, integrado ao operador e ao guia.

- [x] Criar `just host-backup`. Abrir janela de manutenção, interromper escritores inclusive Keycloak e concluir uploads. Fazer dumps consistentes dos dois bancos, copiar objetos e metadados, registrar SHA, versões, digests, configuração e hashes. Guardar segredos cifrados e chave de recuperação separada.
- [ ] Validar integridade antes de marcar sucesso. Manter cópia criptografada em disco externo ou outro dispositivo. Propor periodicidade semanal, após sessões e antes de atualizar, mantendo quatro semanais e a última pré-atualização validada. Alertar sobre tarefa perdida ou disco cheio.
- [ ] Criar `just host-restore <id>` apenas para projeto novo de recuperação, sem Serve ou portas compartilhadas. Verificar manifesto, compatibilidade e espaço. Restaurar a release correspondente, bancos, segredos e objetos. Isolar a rede de ensaio e simular H com resolução privada e certificado confiável para validar login sem redirecionar à mesa ativa.

**Conferência** — Recusar pacote corrompido. Na restauração íntegra, verificar login, permissões, fichas, campanha, contagem e hashes de imagens. Invalidar sessões antigas antes de reabrir. Confirmar volumes originais intactos.

### T08 — Publicar e reverter deliberadamente

**US01/3–4 · US03/2,4 · Depende de T06 e T07** — `scripts/host.ps1`, `justfile` e guia.

- [x] Criar `just host-update <sha>`. Preparar candidato sem tocar na release ativa. Suspender escritas, obter backup validado e manter bloqueio até terminar. Ensaiar migração em volumes novos restaurados, com rede isolada. Bloquear ativação em qualquer divergência.
- [ ] Promover a pilha candidata com a antiga parada e preservada. Verificar saúde, autenticação, mídia e SSE antes de reabrir aos jogadores. Registrar SHA ativo e anterior. Evitar dois escritores sobre os mesmos volumes.
- [x] Criar `just host-rollback` para falha antes da reabertura, religando a pilha anterior com seus dados compatíveis. Após novas escritas, preservar ambas as versões e exigir reconciliação antes de voltar. Não aplicar downgrade cego, pois há migrations irreversíveis.

**Conferência** — Simular falha de migration, falha de prontidão e atualização bem-sucedida A → B. Nas falhas, A volta com a mesma ficha e imagem. Dev permanece acessível durante todo o processo.

### T09 — Ensaio final e entrega ao anfitrião

**US01–US03 · Depende de T08** — Atualizar `README.md` e concluir `docs/backend/host-tailscale.md`.

- [x] Registrar pré-requisitos, primeira instalação, criação de contas, rotina de partida, parada, recuperação, acesso local ao operador, falta de internet, suspensão e volta após reboot. Separar cada comando de desenvolvimento dos comandos de mesa.
- [ ] Executar a matriz abaixo em dados de ensaio. Registrar versão e resultados sem dados pessoais. Revisar S01–S06 e V01–V02 do parecer local quanto ao cenário privado, incluindo retenção de erros e duração de sessão ADMIN. Documentar riscos remanescentes. A validação privada não autoriza exposição pública.

**Conferência** — Um operador consegue partir do guia, iniciar uma sessão, identificar a versão, restaurar uma cópia e encerrar somente a mesa.

## 5. Rastreabilidade e aceite

| História e critérios | Tarefas | Evidência esperada |
| --- | --- | --- |
| US01/1,3 | T01, T02, T05, T08, T09 | Dev muda de branch, recebe migração e reinicia enquanto a ficha da mesa continua disponível na mesma versão |
| US01/2,4 | T01, T03, T04, T08, T09 | Marcadores distintos para conta, sessão, ficha e mídia nos dois sentidos. Destino dev recusado sem escrita |
| US02/1,4 | T04–T06, T09 | Login real, callback, TOTP, permissões, logout e suspensão verificados |
| US02/2,3 | T05, T06, T09 | Seis usuários, evento e imagem recebidos. Acesso indevido bloqueado |
| US03/1,4 | T01, T02, T05, T06, T08, T09 | Estado correto com VPN desligada, parada e reinício na versão fixada |
| US03/2,3 | T07–T09 | Backup externo restaurado, corrupção detectada e retorno à versão A ensaiado |

## 6. Verificação técnica futura

- Em `backend/`, aplicar gofmt e goimports nos arquivos alterados. Rodar `go vet ./...`, `staticcheck ./...`, `govulncheck ./...`, `go test ./...` e `go test -race ./...` com suporte à corrida e dependências de teste isoladas conforme `backend/TESTING.md`. Não apontar testes para a mesa.
- Em `frontend/`, rodar `bun install --frozen-lockfile`, `bun run typecheck`, `bun run lint` e `bun run build`. Verificar ausência de URLs locais ou segredos na configuração publicada.
- Na raiz, rodar a verificação de T01, validar Compose e repetir o ensaio T09. Falhas de isolamento, login, proteção de dados ou recuperação impedem a estreia.

## 7. Ordem de uso após implementação

1. Preparar a rede privada e restringir permissões conforme T06. Executar `just host-init`, `just host-build <sha>` e `just host-install <sha>`.
2. Para jogar, executar `just host-up` e `just host-status`. Compartilhar a URL apenas após as verificações. Para programar, continuar com `just up` em paralelo.
3. Ao terminar, executar `just host-backup` e `just host-down`. Usar `just down` apenas para desligar dev.
4. Publicar uma nova versão somente com `just host-update <sha>`.

## 8. Registro da instalação local em 26/12/2026

- A versão de aplicação `291f246` foi instalada em `rpg-host`. A configuração permaneceu idêntica após duas inicializações. A única publicação Docker é a entrada local em 127.0.0.1 na porta 13000.
- O catálogo contém 95 ameaças após as migrations, nenhuma campanha e apenas o administrador inicial. A prontidão e o formulário de login responderam HTTP 200. O redirecionamento e o emissor OIDC apontaram para o DNS do Tailscale. O proxy recusou a administração de infraestrutura e o logout interno.
- O ensaio de atualização em projetos descartáveis promoveu a candidata e retornou à versão anterior. A instalação real teve o backup cifrado copiado para outro disco e restaurado em projeto novo, com uma identidade recuperada, emissor confirmado e sem portas publicadas. A cópia de recuperação foi parada.
- Os dois discos pertencem ao mesmo PC. Guardar uma cópia protegida da chave em outro local. Agendamento e retenção seguem manuais.
- Antes da estreia, validar política de acesso e HTTPS, concluir primeiro login e TOTP, provar isolamento com os dois ambientes ativos e testar os fluxos de jogadores em rede externa. Sem esses ensaios, a homologação permanece aberta.
