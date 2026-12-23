# Convites de campanha

Cada campanha recebe `invite_code` no PostgreSQL ao ser criada. O código é um UUID completo em Base64 URL-safe sem padding (22 caracteres), com constraint de unicidade. A migração `202612220002_campaign_invites.sql` também gera códigos para campanhas existentes.

Em Personagens, Nova ficha abre um modal: o código é validado ao sair do campo; o nome da campanha confirma o destino e habilita Criar ficha. Editar o código descarta a validação anterior. Criar ficha avulsa abre o fluxo sem campanha. Entradas diretas em `/characters/new` também passam pelo modal.

Nos detalhes da campanha o código começa oculto. Revelar/Ocultar controla sua exibição; Copiar código funciona sem revelar. Ocultar é uma preferência visual, não uma barreira de autorização.

## Contrato e acesso

- `POST /api/v1/campaign-invites/resolve`, corpo `{ "code": "..." }`: exige permissão `linked`, valida uma campanha ativa e registra acesso à criação de fichas próprias. Retorna a campanha, sem conceder acesso de mestre.
- `GET /api/v1/character-campaigns`: exige `linked`; retorna campanhas ativas próprias ou autorizadas por convite, com as regras necessárias ao editor.
- A autorização do convite persiste em `core.campaign_invite_access`; validar novamente é idempotente. Arquivar impede novos convites e novas fichas. Excluir a campanha elimina suas autorizações por cascade.
- Fichas vinculadas exigem `linked`, fichas avulsas exigem `sheets`. A gestão da campanha continua exigindo suas permissões e propriedade. A ficha pertence ao jogador e segue as regras da campanha.

## Ativação

A migração foi validada em cópia descartável do banco. O banco em uso não foi alterado. Faça backup, execute `just migrate` e reinicie os serviços locais para usar o backend atualizado.

## Verificação desta alteração

- `go test ./...` passou, incluindo integração contra cópia descartável do PostgreSQL local, já migrada. Os testes cobrem convites inválidos, desconhecidos, JSON desconhecido, repetição, isolamento entre donos, perfil sem gestão de campanhas, criação completa e idempotente, ficha avulsa proibida, acesso do mestre e bloqueio após arquivamento.
- `go vet ./...`, `staticcheck ./...`, `govulncheck ./...`: passaram; nenhuma vulnerabilidade Go encontrada.
- Frontend: typecheck, lint e build Vite. O build mantém o aviso de tamanho do bundle principal existente.
- `bun audit --json` com `NODE_USE_SYSTEM_CA=1`: `{}`. Pacotes usados mantidos nas versões resolvidas: React/React DOM 19.2.8, TanStack Form 1.33.5, Query 5.102.0, Router 1.171.0, Zod 4.6.6, Ant Design 6.6.1. Nenhuma dependência adicionada. Fonte atual de advisories consultada: https://github.com/TanStack/router/security/advisories (as faixas encontradas não abrangem o uso desta alteração).
- Capturas isoladas em 1440×900 e 390×844, com os componentes reais e tema Nexus, em `.impeccable/review/invites/`. Detector Impeccable sem achados nos componentes novos.
- Limite: o navegador retornou falha de captura pela automação. Interações de teclado, clipboard e navegação final não foram verificadas em navegador autenticado; os fluxos HTTP foram exercitados pela integração.

Revisão Impeccable: aprovada com o limite de verificação interativa acima documentado. A validação preserva o resultado válido ao desfocar novamente o mesmo código, e o modal direciona o foco ao primeiro campo depois de abrir.
