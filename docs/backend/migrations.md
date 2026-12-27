# Migrações e preservação dos dados

O Nexus usa Goose com SQL versionado em [backend/migrations](../../backend/migrations/). O [comando do projeto](../../backend/cmd/migrate/main.go) incorpora os arquivos SQL e carrega `backend/.env` quando executado nessa pasta. Uma `DATABASE_URL` já definida no ambiente tem precedência.

## Atualizar um ambiente existente

1. Confirme o destino e os pré-requisitos da [configuração local](local-setup.md). O projeto depende de dados anteriores do Nexus. Um dump só de schema não contém os catálogos e contas necessários.
2. Na raiz, verifique pendências em modo de leitura.

```powershell
Push-Location backend
try { go run ./cmd/migrate check } finally { Pop-Location }
```

3. Se o comando indicar migrações pendentes, revise o histórico e os arquivos que serão aplicados. Uma falha de conexão ou configuração também encerra o comando com erro. Corrija a causa antes de prosseguir.
4. Faça um backup atualizado com `pg_dump` em formato customizado, valide o inventário com `pg_restore -l` e ensaie a restauração em outro banco. Guarde o dump fora do Git. Não presuma que um backup citado em documentação histórica existe na máquina atual.
5. Execute `just migrate` na raiz. Isso aplica **todas** as migrações pendentes. Repita a verificação do passo 2 antes de iniciar `just up`.

## Evoluir o schema

Crie um novo arquivo com versão numérica única, posterior às existentes, seguindo o padrão `AAAAMMDDNNNN_descricao.sql`. Preserve o histórico já aplicado. Revise as seções `-- +goose Up` e `-- +goose Down`, os dados preexistentes, as referências e os limites de reversão. Valide a atualização numa cópia representativa e rode os [testes de integração](../../backend/TESTING.md).

Consulte a pasta de migrações para a ordem completa. Para investigar uma mudança específica, veja também a [carga inicial do suplemento](sobrevivendo-ao-horror-operacao.md), a [criação de fichas](../character-creation.md) e os [convites](../campaign-invites.md).

## Recuperação

O comando do projeto aceita `check` e `up`. Uma reversão pelo Goose atua sobre a última versão aplicada. Confira o histórico real antes de planejar qualquer reversão. Se houver dados posteriores, preserve-os e avalie uma migração corretiva. Para restaurar um backup, siga o [procedimento de recuperação](local-setup.md), incluindo a reconciliação das contas do Keycloak.
