# Demandas Populares — Arquitetura técnica

| Versão | Data | Status | Referência |
|---|---|---|---|
| 0.1.0 | 2026-12-01 | Proposta para validação | [PRD](PRD.md), v0.1.0 |

## 1. Decisões e limites

A stack confirmada é React, Node.js, PostgreSQL e Prisma ORM; TypeScript é o padrão proposto. Adotar monorepo, backend modular, três interfaces e analytics transversal. Não criar aplicação, schema, banco, pasta, deploy ou regra condicional por cidade. Bom Jesus da Lapa e Amargosa são os pilotos, não casos especiais no código. Um município adicional com fontes suportadas entra por configuração. Novos formatos de fonte podem exigir adaptador e deploy geral.

| ADR inicial | Decisão proposta | Alternativa / condição de revisão |
|---|---|---|
| ADR-001 | Monólito modular NestJS + REST/OpenAPI | Separar serviços apenas com evidência de carga ou isolamento |
| ADR-002 | PostgreSQL compartilhado, município como escopo territorial | Sharding ou instâncias segregadas após avaliação de risco e volume |
| ADR-003 | Next.js no portal, React/Vite nos painéis | Unificar frameworks se custo de manutenção superar benefício de SEO |
| ADR-004 | Prisma para transações; SQL parametrizado para analytics | Warehouse externo quando SLA/custo exigirem |
| ADR-005 | Redis/BullMQ, outbox e workers | Introduzir broker dedicado se escala justificar |
| ADR-006 | Python para adaptadores/transformação via contrato explícito | Node para fontes simples quando vantajoso |
| ADR-007 | Tailwind, shadcn/ui, ECharts, pnpm/Turborepo | Confirmar compatibilidade, manutenção e licenças antes de instalar |
| ADR-008 | Sessão opaca via cookie seguro com BFF/proxy same-origin, MFA privilegiado | Provedor OIDC gerenciado ou tokens rotativos após ADR de autenticação |

ADR-008 é uma proposta de implementação, não escolha já aprovada. Registrar ADRs individuais quando validados; versões das dependências devem ser fixadas após verificação de documentação oficial. Não instalar toda a stack no primeiro commit.

## 2. Visão de componentes

```mermaid
flowchart TD
  WEB[Portal Next.js] --> API[API Node / NestJS]
  ADMIN[Admin React] --> API
  GOV[Institucional React] --> API
  API --> DB[(PostgreSQL)]
  API --> OBJ[(Storage privado)]
  DB --> OUT[Despachante outbox]
  OUT --> Q[Redis / BullMQ]
  Q --> DATA[Worker de coleta Node]
  DATA --> PY[Runner Python isolado]
  PY --> SRC[Fontes autorizadas]
  PY --> OBJ
  PY --> DB
  Q --> ED[Worker IA]
  Q --> SOCIAL[Worker social]
  Q --> NOTIF[Worker notificações]
  DB --> ANA[Views / Gold / métricas]
  ANA --> API
  ED --> LLM[Provedor de IA]
  SOCIAL --> EXT[APIs sociais oficiais]
```

Diagrama conceitual: acessos de DB separados por identidade e grants. Redis não é fonte de verdade. Workers de IA/social não recebem acesso irrestrito ao banco; consomem projeções autorizadas e registram resultados pela API interna ou papel restrito. Coleta Python recebe configuração validada e lease de job; não manipula estruturas internas BullMQ. No MVP pode ser processo CLI isolado invocado pelo worker Node, sem shell interpolation, com timeout, contrato JSON versionado, saída limitada e artefatos em storage. Evoluir para HTTP interno autenticado quando necessário.

## 3. Organização do repositório

```text
apps/
  web/src/app/[uf]/[municipio]/
  admin/src/features/
  institutional/src/features/
  api/src/modules/
    auth/ municipalities/ institutions/ demands/ moderation/
    transparency/ editorial/ analytics/ automation/ notifications/ audit/
packages/
  database/prisma/
  contracts/
  permissions/
  ui/
  charts/
  config/
services/
  data-engineering/adapters/
  data-engineering/pipelines/
  data-engineering/tests/fixtures/
  ai-worker/
  social-worker/
  notification-worker/
infrastructure/
docs/adr/
AGENTS.md
```

Frontend não importa Prisma ou segredos. API importa contratos e camada de persistência; módulos comunicam por interfaces/eventos, não por acesso direto a repositórios alheios. Pacotes de UI não conhecem banco. Compartilhar schemas de entrada e tipos de DTO, não modelos internos com campos privados. Workers podem ser entrypoints do mesmo workspace até justificativa para deploy separado. `docs/` e `AGENTS.md` são referência de produto e engenharia.

## 4. Tenancy e resolução de escopo

`municipio_id` UUID estável em dados municipais; `(uf, slug)` resolve rota, IBGE identifica território externo. Usuário global, vínculo institucional por município, instituição/órgão e papel; Câmara não é subordinada à prefeitura por padrão. Configuração municipal com feature flags, status, fuso, categorias/roteamento e contas sociais. Nunca obter autorização do parâmetro de URL ou do seletor visual.

1. Resolver município existente e estado do módulo; público só enxerga município ativo e recurso publicado.
2. Autenticar quando necessário; carregar vínculo ativo, verificar instituição e permissão específica.
3. Validar escopo e relação recurso–município–órgão, incluindo ações em lote.
4. Executar operação em transação com contexto local de RLS nas tabelas cobertas; usar projeção/DTO seguro.
5. Gravar evento/auditoria/outbox na mesma transação em mutações relevantes.

Publicação de outro município é leitura pública legítima, não autorização para operar nele. Admin global requer grant global explícito. Chaves de cache incluem audiência (`public`, `institutional`, `admin`), tenant, escopo de órgão quando necessário, versão de métrica, filtros e versão de dados; caches de conteúdo privado não compartilhados entre usuários de escopos diferentes. Objetos privados têm identificadores não previsíveis, autorização antes da URL assinada e expiração curta. Não usar CDN pública para anexos privados. Filas carregam IDs e escopo, nunca credenciais; worker revalida estado e configuração a cada execução.

## 5. Contratos e comunicação

REST `/v1`; exemplos canônicos no PRD §3.4. DTOs com allowlist de filtros/sort, validação de paginação e tamanho; cursor estável `(criado_em,id)` para listas grandes. Erros `{code,message,requestId,fieldErrors?}` sem dados sensíveis. `401` não autenticado, `403` ação proibida, `404` recurso oculto/inexistente (evitar enumeração), `409` conflito de versão/estado, `422` regra de negócio, `429` limite. Mutação sensível recebe `Idempotency-Key` quando aplicável, escopada por ator/operação/município, com hash da solicitação e resultado; reuso com payload divergente é conflito. Usar versão de registro para concorrência otimista. API não expõe SQL arbitrário.

| Domínio | Endpoint representativo | Controle |
|---|---|---|
| Público | GET /v1/municipios/:municipioId/demandas | Projeção publicada |
| Cidadão | POST /v1/municipios/:municipioId/demandas | Conta ativa, rate limit, moderação |
| Institucional | POST /v1/institucional/municipios/:municipioId/demandas/:id/respostas | Vínculo + atribuição + visibilidade |
| Analytics | GET /v1/municipios/:municipioId/analytics/demandas | Métrica e filtros permitidos |
| Admin | POST /v1/admin/municipios | Permissão global específica |
| Coleta | POST /v1/admin/fontes/:id/testes | Operador autorizado, egress controlado |

Rotas privadas específicas de analytics devem ter prefixo institucional/admin e grants próprios; endpoints públicos nunca retornam dados privados pela simples presença de sessão. OpenAPI é contrato publicado em CI. Resposta de analytics inclui período, unidade, versão, cobertura, asOf e data de atualização. Valores monetários via decimal string na API, não ponto flutuante para cálculo.

## 6. Persistência, eventos e consistência

Schemas lógicos por domínio (ver DATABASE). OLTP e Gold inicialmente no mesmo cluster com papéis, limites de conexão e consultas distintos. Eventos de domínio persistidos antes de enfileirar; outbox com polling/lease, retries e consumidores idempotentes. Envelope `eventId`, `type`, `version`, `municipioId`, `aggregateId`, `occurredAt`, `correlationId`, payload mínimo. Exemplo `demand.created.v1`, `demand.status_changed.v1`, `editorial.published.v1`, `source.run_completed.v1`. Não colocar texto privado em eventos de analytics. Entrega ao menos uma vez; deduplicar por eventId no consumidor e efetuar efeitos de banco em transação. Ordem por agregado via versão; eventos atrasados exigem reprocessamento. Efeito externo incerto (post enviado sem confirmação) requer reconciliação antes de retry.

A primeira gravação transacional está em `registrarRevogacaoVinculoAnalytics`. A operação usa a transação do chamador autorizado, atualiza o vínculo somente uma vez e grava auditoria e outbox com o mesmo identificador de requisição. O evento contém apenas os identificadores do envelope.

O módulo `packages/database/src/outbox.ts` reserva eventos por município com `FOR UPDATE SKIP LOCKED`. Cada reserva dura 30 segundos e recebe um identificador próprio. Resultados de uma reserva vencida são descartados, o atraso de retentativa cresce exponencialmente e o evento termina em falha após cinco tentativas. A rotina de consumo, os papéis de persistência e o despacho para serviços externos permanecem pendentes.

## 7. Infraestrutura e implantação

- Local: Docker Compose para DB, Redis e storage compatível; apps via scripts workspace; fixtures sintéticas e seeds idempotentes sem senhas reais.
- CI: format/lint, typecheck, testes unitários, integração PostgreSQL real e Redis, build, migration em base vazia e atualização de versão anterior; testes de navegador e contrato; scan de dependências e secrets.
- Staging: ambiente e credenciais separados, dados sintéticos ou anonimizados; smoke dos três apps e restauração.
- Produção: TLS, proxy reverso, DB/Redis não públicos, storage privado, secrets em mecanismo seguro, workers com limites e egress restrito. Executar migrations uma vez com papel de migration; aplicar expand/contract e backup antes de alteração destrutiva. Rollback de aplicação compatível com schema; não reverter dados automaticamente.
- Backups automatizados criptografados (DB e storage), recuperação testada e monitoramento; meta provisória PRD RPO 24 h, RTO 8 h, disponibilidade 99,5% mensal. Avaliar PITR antes de dados reais sensíveis.

Variáveis conceituais: `DATABASE_URL`, `MIGRATION_DATABASE_URL`, `REDIS_URL`, `OBJECT_STORAGE_*`, `SESSION_SECRET`, `AI_PROVIDER_KEY`, referências a credenciais sociais. `.env.example` só placeholders. Não usar secrets em bundles React/Next.js públicos. Rotação/revogação, MFA privilegiado e proteção CSRF, XSS, SSRF, rate limit, sanitização de HTML, validação de upload e logs sem segredos. A origem de coleta só é habilitada após allowlist de host, validação de DNS/IP e redirects, bloqueio de redes internas e revisão de limites.

## 8. Observabilidade, desempenho e aceite

Logs estruturados com requestId/runId, tenant ID e código de erro (sem dados pessoais), tracing entre API/worker, métricas de latência, erro, backlog, freshness, uso de DB, custos de IA. Alertas para falhas repetidas, filas paradas, ausência de coleta e backups. Dashboard admin consulta dados de operação autorizados. Meta provisória p95 API comum 500 ms, dashboard cacheado 2 s em carga a definir; medir queries com EXPLAIN, limitar exportações e concorrência. CDN somente público; invalidação por publicação/alteração de fonte. Escalar replicas stateless e workers antes de fragmentar banco.

Aceite: cadastro de terceiro município via admin sem deploy; dois órgãos e municípios com tentativas cruzadas bloqueadas em API/DB/cache/arquivo/export; replay de evento sem efeito duplicado; falha de fonte preserva dataset anterior; deploy em staging com migration e restore; acesso público indexável e privado noindex; nenhuma integração externa presumida ativa. Ver [RBAC](RBAC.md), [DATABASE](DATABASE.md), [DATA_ENGINEERING](DATA_ENGINEERING.md), [ANALYTICS](ANALYTICS.md).
