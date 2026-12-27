# Mapa de manutenção do Nexus

Para executar o projeto, comece pela [configuração local](backend/local-setup.md). Para entender uma alteração, identifique o usuário, o sistema de RPG, a campanha e a operação que reproduzem o comportamento. Consulte as [instruções do projeto](../AGENTS.md) antes de analisar ou alterar código.

## Onde investigar

Os caminhos da interface partem de [frontend/src/features](../frontend/src/features). Os do servidor partem de [backend/internal](../backend/internal). Para seguir a chamada entre os dois, consulte o [guia do frontend](../frontend/README.md) e o [contrato HTTP](backend/api-contract.md).

| Fluxo | Interface | Servidor | Referência |
| --- | --- | --- | --- |
| Login, sessão e permissões | `access`, `admin`, `settings` | `httpserver/access.go`, `access`, `account` | [Keycloak e recuperação](backend/local-setup.md) |
| Campanha e convite | `campaigns`, `characters` | `httpserver/campaign_invite.go`, `campaigns` | [Convites](campaign-invites.md) |
| Criação de ficha | `characters/creation` | `httpserver/character_creation.go`, `characters` | [Rascunho e idempotência](character-creation.md) |
| Defesa, resistências e equipamento | `characters/ordem`, `characters/ordem/content` | `characters/defense.go`, `equipment`, `characters` | [Glossário](../CONTEXT.md) |
| Ataques, inventário, rituais e poderes | `characters/ordem/content`, `dice` | `characters`, `content`, `supplements` | [Contratos de ficha](backend/api-contract.md) |
| Combate e sincronização | `combat` | `httpserver/combat_changes.go`, `combat` | [Painel do mestre](painel-do-mestre.md) |
| Bestiário, enciclopédia e imagens | `bestiary`, `encyclopedia`, `media` | `bestiary`, `bestiaryimport`, `encyclopedia`, `media` | [Registros de importação](importacoes/) |
| Importação do antigo mock | Sem painel na interface atual | `httpserver/local_import.go`, `localimport` | [Prévia e aplicação](backend/mock-import.md) |

## Como verificar uma mudança

1. **Reproduza o problema.** Registre rota, perfil, passos, resultado esperado e observado. Para erros HTTP, anote método, status, código público e `X-Request-ID`. Omita cookies, tokens e dados pessoais.
2. **Siga o dado.** Compare o JSON recebido com o schema do cliente e com a resposta do handler. Se o valor estiver correto na resposta e desatualizado na tela, confira a chave da consulta e as invalidações após salvar. Se persistir incorreto após recarregar, confira o serviço, a transação e a leitura no repositório.
3. **Verifique a regressão.** Para alterações de API, revise [OpenAPI](../backend/internal/httpserver/openapi.yaml), DTOs e schemas Zod juntos. Rode `just test` na raiz. Se houver SQL ou persistência, use também `just test-integration` em [banco de teste preparado](../backend/TESTING.md). Para telas, execute as [verificações do frontend](../frontend/README.md).
4. **Atualize a referência afetada.** Mudanças de acesso ou configuração pertencem ao guia local. Mudanças de fluxo pertencem ao guia da funcionalidade. Vincule novos guias na tabela acima.

### Exemplo de regressão na ficha

Ao mudar a remoção de uma arma, confira os dois valores de `attackPolicy`. Com `detach`, o ataque deve permanecer sem o vínculo. Com `remove`, o ataque vinculado deve desaparecer. Reabra a ficha e confira inventário e ataques. Repita no contexto de campanha com permissão de edição e confira a leitura administrativa. Uma falha na operação deve preservar os vínculos anteriores.

## Produto e histórico

[Produto](../PRODUCT.md), [design](../DESIGN.md) e [domínio](../.AGENTS/domain.md) descrevem objetivos e convenções. O [glossário](../CONTEXT.md) resume os termos usados hoje.

[Planos](../plans/), [demandas](demandas/), [redesign](redesign/) e a [especificação inicial](backend/implementation-spec.md) registram decisões de cada etapa. Antes de reutilizar um comando ou assumir que uma proposta foi entregue, confira o [justfile](../justfile), as [migrações](backend/migrations.md) e as rotas registradas no [servidor](../backend/internal/httpserver/).
