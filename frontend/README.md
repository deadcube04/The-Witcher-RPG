# Frontend do Nexus

React e TypeScript com Vite. Para o primeiro acesso, siga a [configuração local](../docs/backend/local-setup.md). Instale as dependências com `bun install --frozen-lockfile` nesta pasta. Em desenvolvimento, rode `just up` na raiz para subir o ambiente completo. Abra [localhost:5173/login](http://localhost:5173/login). O Vite encaminha `/api` para o Go e o navegador mantém a sessão na origem da aplicação.

## Da tela à API

- [Router](src/app/router/router.tsx) define a navegação. Procure a página e a lógica do fluxo em [features](src/features/).
- [Componentes](src/components/) concentram a apresentação reutilizável. Confira os [tokens e temas](src/shared/theme/) e o [guia visual](../DESIGN.md) antes de criar variantes.
- [queries.ts](src/shared/api/queries.ts) reúne chaves, consultas e mutações compartilhadas. Consulte também os módulos específicos de [combate](src/shared/api/combat.ts), [enciclopédia](src/shared/api/encyclopedia.ts), [mídia](src/shared/api/media.ts) e [acesso](src/shared/api/access.ts).
- [domains.ts](src/shared/api/domains.ts) agrupa chamadas por domínio. [client.ts](src/shared/api/client.ts) adiciona a base `/api/v1`, envia a sessão e valida respostas com os [schemas Zod](src/shared/contracts/). Ao mudar um campo, confira a diferença entre ausência, `null`, zero e valor padrão.

## Antes de integrar

Siga a [regra de frontend](../.AGENTS/rules/React-write-rule.md). Use imports locais com `@/`. Separe apresentação e orquestração, encapsule Ant Design nos componentes do projeto e use Tailwind para estilos e Motion para transições. Use TanStack Router para URL, Query para dados remotos e Form para formulários.

Execute em `frontend/` com as dependências instaladas.

```powershell
bun run typecheck
bun run lint
bun run build
```

O [manifesto](package.json) não define script de testes. Confira os estados de carregamento, vazio, erro, sucesso e desabilitado, além de teclado, foco, tela estreita e movimento reduzido. Em telas de edição, salve, navegue e recarregue para comparar o estado exibido com o retornado pela API.

Para mudanças de ficha, preserve a referência de [sheet-path.ts](src/shared/api/sheet-path.ts) nas consultas e gravações adiadas. Uma troca de página não deve redirecionar uma gravação para outra ficha ou campanha. Consulte os [escopos da API](../docs/backend/api-contract.md).
