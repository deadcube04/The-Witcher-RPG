# Criação guiada de personagem

A rota `/characters/new` usa o assistente. As rotas de edição continuam usando o formulário existente.

## API

- `POST /api/v1/character-sheets/creation-context`: contexto parcial no formato de CharacterInput. Nome e escolhas futuras podem ficar ausentes. Retorna `options`, `items`, `rituals`, `powers` e `resources` (nulo enquanto não for possível calcular). A consulta não cria ficha.
- `POST /api/v1/character-sheets/creation`: `{ creationId, input, skills, powers, rituals, items }`. `input` é CharacterInput; skills usa SkillUpdate; powers e rituals são arrays de UUID; items contém `{id, quantity}`. Resposta: Character. O identificador deve permanecer igual em novas tentativas da mesma criação.

A transação externa abrange a ficha, as escolhas opcionais e o registro de idempotência. As operações existentes recebem o mesmo banco transacional, inclusive suas transações aninhadas. A chave primária `(owner_user_id, creation_id)` e o advisory lock serializam tentativas concorrentes da mesma criação.

Aplicar `202612220001_character_creation.sql` pelo procedimento normal de migrations antes de usar o novo endpoint. Nenhuma migration é aplicada pelo startup.

## Fluxo e rascunho

O assistente tem cinco fases com identificadores estáveis. O campo `phase` identifica a fase atual, `completed` registra as fases confirmadas e `skipped` registra as escolhas opcionais adiadas. As pendências são recalculadas a partir da entrada atual.

| Fase | Identificador | Índices da versão anterior |
| --- | --- | --- |
| Identidade | `identity` | 0, 1, 2, 11 |
| Classe e origem | `class` | 3, 4, 5 |
| Atributos e perícias | `attributes` | 6, 7 |
| Arsenal | `arsenal` | 8, 9, 10 |
| Revisão | `review` | 12 |

A chave é `nexus:<usuário>:character-creation:v2:<sistema>:<campanha|standalone>`. Quando não existe uma cópia v2, o assistente lê o rascunho v1 do mesmo escopo, preserva `creationId`, dados e seleções, e só apaga a cópia anterior após gravar a conversão. O nome e os textos podem estar incompletos ou longos demais no rascunho. A validação definitiva é aplicada antes do envio.

O salvamento usa TanStack Pacer com intervalo de 400 ms. A saída da página e o evento `pagehide` gravam alterações pendentes. Concluir ou reiniciar a criação remove o rascunho desse escopo. Uma falha de armazenamento gera um aviso.

A prévia usa os dados locais e o contexto permitido pelo servidor. A chave da consulta exclui retrato, nome e narrativa. Uma troca de campanha, suplemento ou regras exige novo contexto. A arte da classe é apenas uma alternativa visual ao retrato. A criação definitiva ocorre na confirmação da revisão.

## Verificação manual da reestruturação

- Interface autenticada com Keycloak e PostgreSQL isolados, usando o esquema local já migrado. Conferência a 1440, 1280, 1024, 768, 390 e 320 px, em temas claro e escuro, incluindo teclado e movimento reduzido.
- Criações concluídas com NEX tradicional, nível separado, patente, Sobrevivente e campanha restrita. Os valores de recursos da prévia corresponderam aos retornados na criação.
- Uma repetição com o mesmo identificador devolveu a ficha existente. Um item inexistente após um item válido provocou reversão da transação, sem personagem parcial.
- Recuperação das cinco famílias de índices v1, preservação de textos acima do limite, reenvio após falha de contexto e navegação pelos atalhos da ficha.
- `bun run typecheck`, `bun run lint` e `bun run build` concluídos. O Vite ainda avisa sobre o tamanho do pacote principal. Nenhum teste automatizado foi criado.
- `bun audit` com o certificado raiz local em `NODE_EXTRA_CA_CERTS` não encontrou vulnerabilidades. A consulta de versões ao serviço de advisories em lote do npm retornou `{}` para React 19.2.8, Motion 13.1.1, React Icons 5.7.0, Ant Design 6.6.1, TanStack Form 1.33.5, Pacer 0.23.0, Query 5.102.0, Router 1.171.0 e Zod 4.6.6. Nenhuma dependência foi adicionada.
