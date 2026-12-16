# Implementação e validação da Enciclopédia

Entrega em 15/12/2026, usando `US.md` e `PLAN.md`. Dois agentes implementaram backend e frontend em caminhos separados; a integração revisou os contratos e as entregas. Nenhum commit, merge ou deploy foi realizado.

## Entrega

- Página `/encyclopedia` independente de ficha e campanha, com dez categorias, busca local à categoria, procedência, paginação e detalhes expandidos na própria lista.
- Navegação principal desktop e móvel, com sete destinos móveis em duas linhas e atalho para o Bestiário existente.
- `GET /api/v1/ordem/encyclopedia/:category` e `GET /api/v1/ordem/encyclopedia/:category/:id`, mantendo os endpoints e os envelopes definidos no plano.
- Contratos Zod discriminados, Query por identidade, cancelamento de consultas, filtros na URL e leitura de detalhe a cada abertura.
- Autorização no backend, ocultação por revisão, transações somente leitura com isolamento repetível, cursor vinculado à identidade e aos filtros e prazo de dez segundos por operação.
- Referências cadastradas, versões de ritual com custos distintos, habilidades e progressão de NEX/Estágio, aplicabilidade de melhorias e regras estruturadas com rótulos funcionais. Conteúdo vem exclusivamente do banco.

A seção de criação de testes do plano foi substituída pela instrução obrigatória de [no-tests](../../../.AGENTS/skills/no-tests/SKILL.md): “crie arquivos de teste” consta entre as ações proibidas. Nenhum teste, fixture, mock, harness ou infraestrutura de testes foi criado ou alterado. A validação usou comandos, análise estática, consultas somente leitura e inspeção manual do app.

## Verificações finais

| Verificação | Resultado |
| --- | --- |
| `go build ./...` | Exit 0 |
| `go vet ./...` | Exit 0 |
| `goimports -l` nos arquivos Go tocados | Exit 0, sem arquivos pendentes |
| Staticcheck 0.8.2 | Exit 0 |
| Govulncheck 1.10.0 | Exit 0, nenhuma vulnerabilidade encontrada |
| `bun install --frozen-lockfile` | Exit 0 |
| `bun run typecheck` | Exit 0 |
| `bun run lint` | Exit 0 |
| `bun run build` | Exit 0 |
| `bun audit --json` | Exit 0, `{}` |
| Impeccable `detect --json` nos alvos de UI alterados | Exit 0, `[]` |
| `git diff --check` | Exit 0 |

O build do frontend mantém o aviso de tamanho de chunks da aplicação existente. As consultas de documentação Context7 confirmaram os contratos de Query/Router e o uso de `WithContext`, `Transaction`, `Raw` e `Scan` de GORM 1.31.2.

Após a atualização de Router, Context7 foi consultado novamente para 1.171.0 e retornou documentação próxima de `router-core@1.171.39`, confirmando [validateSearch/useSearch](https://github.com/tanstack/router/blob/@tanstack/router-core@1.171.39/docs/router/guide/search-params.md), [useNavigate/search funcional](https://github.com/tanstack/router/blob/@tanstack/router-core@1.171.39/docs/router/how-to/navigate-with-search-params.md) e [Link](https://github.com/tanstack/router/blob/@tanstack/router-core@1.171.39/docs/router/guide/navigation.md). A compatibilidade foi confirmada pelo typecheck e pelo app renderizado com as versões resolvidas.

## Integração HTTP com o PostgreSQL local

Todas as páginas foram percorridas até `nextCursor: null`, sem IDs duplicados; todos os 757 detalhes foram lidos e validados contra os schemas reais do frontend.

| Categoria | Registros | Páginas com limite 50 |
| --- | ---: | ---: |
| Armas | 47 | 1 |
| Rituais | 101 | 3 |
| Origens | 46 | 1 |
| Trilhas | 27 | 1 |
| Classes | 4 | 1 |
| Melhorias | 25 | 1 |
| Poderes | 209 | 5 |
| Equipamentos | 88 | 2 |
| Itens Amaldiçoados | 45 | 1 |
| Regras | 165 | 4 |

Após os últimos ajustes de conteúdo, Regras, Classes e Trilhas foram revalidadas: 683 propriedades em regras, 140 habilidades em classes e 102 habilidades em trilhas. As origens entregam 46 habilidades vinculadas. As unidades de progressão disponíveis são `nex` e `stage`.

Também foram conferidos:

- Busca literal por `%`, `_` e barra invertida, sem transformação em curingas.
- `400 INVALID_REQUEST` para limites inválidos, parâmetros repetidos/desconhecidos, procedência inválida, query malformada, IDs malformados e cursores inválidos.
- Rejeição de cursor reaproveitado com outra categoria, busca ou limite, incluindo chave de ordenação com NUL.
- `404 CONTENT_NOT_FOUND` para UUID inexistente e para cada uma das três melhorias ocultas por revisão. Essas melhorias também não aparecem na lista.
- `Cache-Control: private, no-store` e `X-Request-ID` nas respostas conferidas.
- Ritual de suplemento com descrição integral de 1.347 caracteres e três versões; regra estruturada de movimento com valores cadastrados presentes.

## Inspeção de interface

Inspeção renderizada com dados reais em 1440, 390 e 320 px, temas claro/escuro, movimento reduzido e ampliação/refluxo de 200%. Foram conferidos abrir/recolher detalhes, busca por Enter, procedência combinada, limpeza, ativação manual de abas por setas/Home/End/Enter/Espaço e paginação Anterior/Próxima. Falha transitória de rede seguida de nova tentativa preservou a busca; o estado sem resultados foi conferido separadamente.

Em 320 px, documento e conteúdo mantiveram largura de 320 px. No fim da lista, a ação Próxima ficou acima da barra móvel. A inspeção de tema claro alterou somente o cache em memória do navegador, sem gravar preferências no servidor.

Capturas locais em `.impeccable/review/` na raiz:

- `1440x1000-full.png`, `390x844-full.png`, `320x780-full.png`.
- `detail-desktop.png`, `mobile-end.png`.
- `light-desktop.png`, `light-mobile-detail.png`.
- `zoom-200.png`, `zoom200-reflow.png`.
- `offline-error.png`, `no-results.png`.

O contexto visual foi carregado uma vez pelo Impeccable. O launcher informou problemas de setup existentes; não houve alteração do setup ou das políticas do projeto. O detector funcionou e não apontou problemas nos alvos examinados.

## Correções mínimas necessárias às análises

As primeiras análises encontraram avisos e vulnerabilidades anteriores à US. Foram corrigidos para concluir as verificações obrigatórias:

- Go 1.26.6 → 1.26.12 e `golang.org/x/net` 0.58.0 → 0.64.0, com os módulos transitivos exigidos: crypto 0.60.0, sync 0.25.0, sys 0.50.0 e text 0.44.0. Referências oficiais: [releases do Go](https://go.dev/doc/devel/release#go1.26.12) e [GO-2026-7051](https://pkg.go.dev/vuln/GO-2026-7051).
- Duas conversões equivalentes em `backend/internal/observability/repository.go`, resolvendo S1016 sem alterar comportamento.
- Frontend: Zod 4.6.6, Router 1.171.0, ESLint 10.17.0, typescript-eslint 8.76.0 e Vite 8.4.3. Overrides no mesmo major para cross-spawn 7.1.1, source-map-js 1.2.2 e Zod 4.6.6 corrigem resoluções transitivas de ferramentas.
- Versões e advisories do frontend foram consultados no registry oficial npm, no endpoint bulk de advisories e nas referências GitHub correspondentes. A correção inicial do Zod foi conferida em [GHSA-mrhx-c7xc-m3w5](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5). A auditoria final de toda a árvore retornou `{}`. A CA local existente foi usada para validar TLS, sem desabilitar a validação de certificados.
- Versões resolvidas das bibliotecas usadas na UI e nos contratos: React/React DOM 19.2.8, Query 5.102.0, Router 1.171.0, Form 1.33.5, Ant Design 6.6.1, Motion 13.1.1, react-icons 5.7.0 e Zod 4.6.6. Todas estão incluídas na auditoria final limpa.

Comando de auditoria executado no diretório `frontend`:

```powershell
$env:NODE_EXTRA_CA_CERTS = (Resolve-Path ../local/build-ca.pem).Path
bun audit --json
```

## Limites da evidência

O banco disponível não contém homebrews de itens ou habilidades. A restrição a conteúdo oficial/próprio e a supressão relacional foram revisadas no código, mas não houve comprovação manual com homebrews de duas identidades. Nenhuma categoria atual excede 300 registros; a navegação completa foi comprovada nos dados disponíveis, com paginação sem limite total fixo. Não houve execução com leitor de tela real, verificação de área segura em dispositivo físico nem alteração do banco para criar cenários sintéticos. O refluxo de 200% foi emulado com viewport de 720 px em tela de 1440 px.

As mudanças preexistentes em `AGENTS.md`, na skill `no-tests` e na documentação da demanda foram preservadas.
