# Operar a mesa privada no Windows

A mesa serve até seis pessoas, contando o anfitrião. Ela depende do PC acordado, internet, Docker Desktop em modo Linux e Tailscale conectado. Não habilite Funnel nem encaminhe portas no roteador. A mesa usa apenas loopback 13000 e HTTPS 443 da rede privada. Acesso administrativo ao Windows ou ao Docker continua dando controle dos dois ambientes.

## Da main para a production

Desenvolva e teste na `main` em `C:\rpg-project`. Use `just up` para desenvolvimento. O checkout da mesa é `C:\rpg-project\local\worktrees\nexus-host`, na branch `production`. Cada ambiente mantém seu banco, mídia, identidade e configuração. Um push em main não muda a versão em execução.

Para promover uma versão, confirme que a main desejada foi testada, commitada e enviada a origin/main. Execute cada passo abaixo separadamente na pasta da mesa. Pare em caso de erro. A promoção exige que as duas branches locais coincidam com os respectivos remotos antes de começar.

```powershell
Set-Location C:\rpg-project\local\worktrees\nexus-host
just host-promote
git diff HEAD^1 HEAD --stat
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/test-production.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/test-host.ps1
```

O primeiro comando do just faz um merge explícito de main e preserva o histórico da production. Resolva conflitos nesta pasta e confira o resultado antes do push. Execute também as verificações de aplicação descritas no plano. Depois da revisão, publique a branch e prepare a instalação.

```powershell
git push origin production
just host-sync
just host-build
just host-update
just host-status
```

`host-sync` instala o operador local sem iniciar contêineres. O build, a instalação e a atualização exigem o HEAD limpo de production, confirmado pelo remoto. Se informar um SHA, ele deve coincidir com esse HEAD. A atualização gera backup e interrompe a mesa. Para liberar a candidata, use `just host-up`. Para voltar antes de abrir o acesso, use `just host-rollback`.

Para apenas religar uma versão já instalada, use `just host-up` no checkout limpo de production. O operador verifica a versão no histórico de primeiro pai de production e da referência local origin/production. Isso permite reiniciar sem consultar o servidor Git e rejeita commits exclusivos da main. As consultas de status e a parada permanecem disponíveis para emergência. Os controles valem para os comandos do projeto. Quem administra Windows, Docker e Tailscale ainda pode operar esses serviços por fora do projeto.

## Preparação

1. Use um PowerShell novo, sem variáveis de banco, Compose, Docker remoto, SSO ou mídia de desenvolvimento. Confira `docker info`, `docker compose version`, `git --version`, `just --version`, `curl.exe --version` e `tar.exe --version`. Reserve espaço para imagens, volumes de dois ambientes e restauração.
2. Entre no Tailscale com conta pessoal. Habilite MagicDNS e certificados HTTPS no painel. Confira `tailscale status` e `tailscale serve status`. Mantenha o nome DNS da máquina estável, pois ele identifica o emissor OIDC. Deixe a porta 443 livre. Se alterar o nome depois, será necessário migrar as identidades.
3. Antes de convidar alguém, revise a [política de acesso](https://tailscale.com/docs/features/access-control/grants/grants-explained). Use um grupo de jogadores com permissão apenas para TCP 443 do nó da mesa. Remova permissões cumulativas excessivas, preservando as regras legítimas do operador. Não configure o PC como roteador. O operador local não consegue auditar a política da conta.
4. Use uma revisão confiável desta branch que contenha a infraestrutura completa. Na raiz, confira o arquivo local ignorado `dumps/rpg-manager-data-backup.sql` na cópia de trabalho ou na raiz Git original. A seleção é limitada por SHA-256 e lista de tabelas. Não troque por um dump de uso diário.

## Primeira instalação

```powershell
$sha = git rev-parse HEAD
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/test-host.ps1
just host-init
just host-build $sha
just host-install $sha
just host-status
```

O primeiro comando de instalação cria `%LOCALAPPDATA%\NexusHost` privado e instala o operador. Repita `host-init` para atualizar os scripts a partir de uma revisão confiável. O build arquiva apenas os caminhos previstos no commit, independente de mudanças locais. A instalação inicia uma mesa limpa, aplica Goose, cria armazenamento privado, prepara o SSO e deixa o Serve desligado. A conta inicial é `nexusadmin`. Leia a senha temporária em `first-admin.key` nessa pasta somente no PC do operador. Não envie o arquivo. Se houver erro, consulte a etapa indicada antes de repetir a instalação. Não exclua volumes.

Com a rede restrita inicialmente ao anfitrião, execute `just host-up` e acesse a URL indicada em `just host-status`. Faça a troca de senha, configure TOTP e retire a credencial temporária depois de confirmar novo login. Cadastre cada jogador no Nexus como USER. Convide para o Tailscale somente após verificar a política. Cada pessoa usa o cliente Tailscale conectado e a própria conta do Nexus.

## Rotina e manutenção

| Ação | Comando |
| --- | --- |
| Iniciar a versão ativa e publicar de forma privada | `just host-up` |
| Conferir SHA, URL, serviços, publicação e backup | `just host-status` |
| Desligar o encaminhamento da mesa e parar seus serviços | `just host-down` |
| Trabalhar no ambiente local em paralelo | `just up` e `just down` no checkout de desenvolvimento |
| Gerar backup com a mesa parada ao fim | `just host-backup` |
| Restaurar em outro projeto sem porta publicada | `just host-restore <id>` |
| Preparar uma atualização | `just host-build <sha-completo>` e `just host-update <sha-completo>` |
| Voltar antes de liberar a atualização | `just host-rollback` |

Depois de reiniciar o PC, confirme Docker e VPN, confira o status e inicie a mesa. Se a VPN cair, a indisponibilidade externa não apaga os volumes. Quando voltar, confira também a regra Serve antes de reabrir. Fora da production, consulte o estado com o operador instalado.

```powershell
$base = Join-Path $env:LOCALAPPDATA NexusHost
$op = Join-Path $base (Get-Content (Join-Path $base operator))
powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $op host.ps1) status
```

## Backup e restauração

Use [age e age-keygen](https://github.com/FiloSottile/age) no PATH. Gere a chave uma vez em armazenamento protegido separado do destino. Guarde uma cópia de recuperação em segurança. O exemplo pressupõe que os discos e diretórios existam.

```powershell
age-keygen -o F:\Chaves\mesa.key
$pub = age-keygen -y F:\Chaves\mesa.key
@{recipient=$pub;identity='F:\Chaves\mesa.key';destination='E:\BackupsNexus'} |
  ConvertTo-Json | Set-Content "$env:LOCALAPPDATA\NexusHost\backup.json" -Encoding ascii
just host-backup
```

O operador interrompe escritas, gera dois dumps e um arquivo do volume MinIO, inclui o ambiente e o manifesto, cifra e compara os hashes das cópias. A chave privada é necessária para restaurar ou atualizar. O destino externo deve ser outro dispositivo. A comparação não detecta discos fisicamente compartilhados. Em caso de falta de espaço verifique os arquivos de transferência privados e a cópia anterior. O backup deixa a mesa parada. Use `host-up` para retomar.

Faça uma cópia ao final de cada sessão e pelo menos semanalmente. Mantenha quatro semanais e a última cópia anterior à atualização. Agendamento e retenção são manuais. Verifique periodicamente a restauração por ID, contagens, permissões, imagens e emissão OIDC. O ensaio cria outro projeto com volumes novos e sem web. Confira seu nome antes de parar os contêineres de ensaio. A restauração não promove dados automaticamente.

Em outro PC, recupere a mesma identidade DNS com exclusividade, instale o operador, recupere `host.env` do pacote com age e tar em pasta privada antes da instalação da mesa e configure `backup.json`. Preserve também o diretório da release e suas imagens Docker. O build só aceita a versão publicada atual. Execute `host-restore` para ensaio. Não substitua uma instalação existente. A promoção após desastre exige conferência manual do operador e dos dados.

## Atualização

Reserve uma janela de manutenção. O comando de atualização cria backup, preserva o projeto antigo, restaura em projeto novo, aplica migrations e verifica prontidão antes de mudar o apontamento. A nova versão fica local até `host-up`. Em falha, consulte `host-status` e mantenha o acesso restrito. Use rollback somente enquanto a candidata não recebeu escritas de jogadores. Depois da publicação, preserve os dois conjuntos de dados e reconcilie escritas antes de voltar. Não execute `just migrate` na mesa.

## Aceite antes de jogar

- Conecte um celular pela rede móvel. Verifique login, TOTP do administrador, acesso USER, recusa de administração, logout, suspensão e certificado. Confira a URL final sem localhost.
- Teste campanha, imagem, ficha, evento SSE e reconexão com até seis usuários. Observe memória, erros e respostas 429. Os limitadores de requisição permanecem compartilhados.
- Confirme que o jogador não alcança dev, bancos, MinIO ou administração do provedor e perde acesso fora da VPN. O painel administrativo do próprio Nexus mantém autorização da API.
- Inicie e pare o dev durante o ensaio. Verifique versão, isolamento de contas e persistência da ficha. Não migre dados reais para testar.
- Valide backup externo, recuperação e retorno à versão anterior. O ambiente privado não foi homologado para internet pública.
