# Nexus em casa pelo Tailscale

## Objetivo e escopo

Hospedar uma mesa privada para até seis pessoas, incluindo o anfitrião, no mesmo PC Windows usado para desenvolver o Nexus. A mesa deve continuar na versão escolhida enquanto o código local muda.

Base consultada em `c88fb10`, especialmente `scripts/dev.ps1`, `compose.yaml` e `docs/backend/local-setup.md`. Os critérios abaixo descrevem o resultado esperado.

## US01 — Desenvolver sem alterar a mesa

**Ator** — Desenvolvedor e anfitrião.

**Necessidade** — Rodar os dois ambientes ao mesmo tempo e controlar cada um separadamente.

**Valor** — Experimentar mudanças sem interromper partidas ou alterar dados dos jogadores.

**Critérios verificáveis**

1. Iniciar e parar cada ambiente em qualquer ordem mantém o outro acessível e preserva seus dados.
2. Uma conta, uma sessão, uma ficha e uma imagem criadas em um ambiente não aparecem nem dão acesso no outro. A mesa começa com catálogo de jogo e administrador próprios, sem dados pessoais de desenvolvimento.
3. Editar código, trocar de branch, recompilar ou migrar desenvolvimento não altera a versão nem o esquema da mesa.
4. Uma configuração ambígua ou que aponte para desenvolvimento interrompe a operação antes de qualquer escrita.

## US02 — Entrar e jogar de outra rede

**Ator** — Jogador convidado.

**Necessidade** — Entrar pelo navegador com o Tailscale conectado e usar sua conta Nexus.

**Valor** — Jogar de casa sem tornar o computador do anfitrião acessível ao público.

**Critérios verificáveis**

1. Pelo celular em rede móvel, o convidado abre o endereço HTTPS estável, entra, troca a senha inicial e retorna à aplicação sem avisos de certificado ou redirecionamento para localhost.
2. Com até seis pessoas conectadas é possível abrir e salvar uma ficha, recuperar sua imagem, receber um evento da mesa sem recarregar e retomar a conexão após uma queda breve.
3. Sem convite de rede não há acesso. Com convite, só a entrada HTTPS da mesa fica disponível no PC. Desenvolvimento, bancos, armazenamento e console de identidade ficam inacessíveis.
4. O acesso à rede preserva os papéis do Nexus. Um jogador não consegue administrar usuários nem alterar ficha alheia sem permissão. Logout e suspensão invalidam o acesso correspondente.

## US03 — Operar e recuperar a mesa

**Ator** — Anfitrião.

**Necessidade** — Verificar disponibilidade, publicar uma versão escolhida e recuperar uma partida.

**Valor** — Saber quando convidar o grupo e como voltar à última versão utilizável.

**Critérios verificáveis**

1. O estado mostra versão, URL e falhas por serviço, sem segredos. Se o Tailscale cair, a mesa informa indisponibilidade remota e mantém os dados locais.
2. Uma atualização exige versão explícita e backup íntegro. Se falhar, o anfitrião consegue voltar à versão compatível com os dados anteriores.
3. Uma cópia fora do PC permite restaurar contas, permissões, campanhas, fichas e imagens em destino isolado. Restaurar não sobrescreve desenvolvimento nem a mesa ativa.
4. Parar a mesa retira o acesso remoto. Reiniciar preserva a versão e os dados, sem publicar alterações locais.

## Regras, dependências e exclusões

O PC precisa estar ligado, acordado e conectado. O acesso é privado, com uma identidade de rede por pessoa e uma conta Nexus própria. Não há disponibilidade durante suspensão ou queda de energia. Ficam fora publicação pública, nuvem, replicação contínua e transferência automática de campanhas existentes.

## Encaminhamento

Pronto para implementação conforme as propostas do [plano](PLAN.md). A instalação limpa é a premissa inicial. Se houver campanhas reais a preservar, mantê-las intactas e planejar a transferência seletiva antes da estreia.
