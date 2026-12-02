# Fundação do workspace

Status **proposta em validação**, 2026-12-01. Referências [FND-01 e FND-02](../ROADMAP.md) e [arquitetura](../ARCHITECTURE.md).

## FND-01

O portal usa Next.js para preparar a publicação de páginas municipais indexáveis. Os painéis usam React e Vite. A API começa com o servidor HTTP do Node.js e um endpoint de saúde. Reavaliar NestJS quando houver módulos de domínio, validação de contratos e OpenAPI. O workspace usa pnpm, TypeScript estrito e ESLint.

O Compose oferece PostgreSQL 17 para desenvolvimento, com porta restrita ao loopback e senha definida localmente. A hospedagem, a separação de papéis de banco e a estratégia de backup permanecem pendentes de decisão. O ambiente inicial resolveu as dependências com npm a partir do cache local. A CI importa o lockfile para pnpm e executa os checks com instalação congelada. Validar a importação e versionar o lockfile pnpm quando o gerenciador estiver disponível.

## FND-02

A primeira migration de `packages/database` cria municípios, configurações, instituições, órgãos e categorias globais no schema compartilhado `core`. O vínculo entre órgão e instituição usa chave estrangeira composta para manter o escopo municipal. O seed preserva registros existentes, cadastra os pilotos pelo IBGE e inclui o catálogo inicial de demandas. O terceiro município sintético existe apenas no teste de integração.

A CI usa PostgreSQL 17 para testar a aplicação da migration em base vazia, a repetição do seed e a rejeição de referências cruzadas entre municípios. Hierarquia de órgãos, verificação institucional e encaminhamento por categoria entram com o cadastro institucional. A decisão de autenticação segue pendente para FND-03. Expor mutações administrativas após os testes de autorização e isolamento de FND-04.
