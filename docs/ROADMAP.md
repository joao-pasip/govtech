# Demandas Populares — Roadmap e backlog inicial

Versão 0.1.0 | 2026-12-01 | Proposta sem datas fixas. Referência: [PRD](PRD.md) §§2, 15–18 e documentos técnicos. P0 = MVP integrado, P1 = primeira evolução, P2 = expansão. IDs de tarefas abaixo são rastreadores propostos, não issues já criadas.

## 1. Estratégia de entrega

Entregar em fatias verticais testáveis, não construir todos os backends antes de telas. Começar por fundação multi-tenant e um fluxo completo de demanda; dados podem avançar em paralelo após contratos. Instrumentação analítica desde o primeiro evento. Só anunciar dados reais após homologação. Nenhuma adesão de prefeitura é pré-requisito para portal; integração oficial/social é condicionada à autorização. Priorizar execução individual/pequena equipe; estimar esforço após aprovação, sem calendário artificial.

## 2. Fases, dependências e gates

| Fase | Entregas | Dependência | Gate de saída |
|---|---|---|---|
| 0 Produto | PRD, documentação, ADRs, escopo e política | — | Responsável valida decisões pendentes e MVP |
| 1 Fundação | Monorepo, auth, municípios, órgãos, RBAC, audit | 0 | Testes de isolamento e terceiro M sem deploy |
| 2 Participação | Admin de municípios, portal, demandas/moderação/eventos | 1 | Cadastro→publicação→apoio→comentário com trilha |
| 3 Institucional | Verificação, triagem, atribuição, respostas, contestação | 2 | Fluxo completo, M não aderente funcional |
| 4 Dados | Homologação, adaptadores, jobs, Bronze/Silver/Gold | 1 (paralelo 2–3) | Dados reais rastreáveis, replay idempotente |
| 5 Analytics | Catálogo, views, dashboards públicos/Gov/Admin | 2–4 conforme dataset | SQL/UI/export conciliados, cobertura e escopo |
| 6 Editorial/social | Rascunho, revisão, publicação, canal autorizado | 4–5 (editor manual pode iniciar antes) | Evidência e versão, replay social seguro/fallback |
| 7 Piloto | Segurança, LGPD, acessibilidade, backup, operação | 1–6 | Checklist de lançamento e lacunas aprovadas |
| 8 Expansão | Novos municípios/fontes, enquetes, mapas, IA analítica, comercial | Piloto | Uso/custo/qualidade justificam evolução |

## 3. Backlog P0 priorizado

| ID | História / entrega | PRD | Aceite objetivo |
|---|---|---|---|
| FND-01 | Workspace pnpm, TS, apps mínimos, Docker Compose, CI | NFR-10 | lint/typecheck/test/build passam em ambiente limpo |
| FND-02 | PostgreSQL + Prisma migrations, core e seeds | ADM-02, NFR-08 | Pilotos pelo IBGE, sem pasta municipal |
| FND-03 | Identidade, sessão, MFA/convite e revogação | GOV-01, PUB-07 | Login, expiração, revogação, grants verificados |
| FND-04 | RBAC, RLS e constraints | NFR-01 | Testes negativos M/órgão/pool/cache |
| FND-05 | Auditoria, outbox e idempotência | NFR-07 | Evento e mutação atômicos, replay não duplica |
| ADM-01A | Wizard municipal, flags e prévia | ADM-02/03/10 | Terceiro M ativo com adaptador suportado sem deploy |
| ADM-02A | Cadastro de órgãos/localidades/categorias/vínculos | ADM-03/04 | Hierarquia e roteamento válidos, verificação |
| PUB-01A | Portal dinâmico, seletor, home, SEO | PUB-01/02/12 | Rotas dos pilotos, canonical, noindex privado |
| DEM-01 | Registro e anexos seguros | PUB-08 | Demanda nasce pendente, upload escaneado |
| DEM-02 | Moderação, denúncia, recurso e privacidade | ADM-05, PUB-09 | Publicação/restrição com motivo e trilha |
| DEM-03 | Lista, detalhe, apoio, comentários | PUB-09/10 | Apoio único reversível; visibilidade correta |
| DEM-04 | Minha conta, notificações | PUB-07, GOV-07 | Autor acompanha resposta sem exposição |
| GOV-01A | Caixa de entrada, filtros e triagem | GOV-03/04 | Escopo e atribuição sem duplicidade |
| GOV-02A | Resposta, transferência e progresso | GOV-04/05 | Eventos atômicos, notas privadas não públicas |
| GOV-03A | Conclusão, confirmação, contestação e avaliação | GOV-06 | Não confundir conclusão com resolução |
| GOV-04A | Perfil verificado, comunicado | PUB-11, GOV-08 | Selo válido, autoria distinta |
| DAT-01 | Inventário/homologação das fontes piloto | ADM-06, PUB-04/05 | Registro de acesso, formato, grão, cobertura |
| DAT-02 | Runner, scheduler, Bronze, qualidade | ADM-06/07 | Job idempotente, falhas e egress seguro |
| DAT-03 | Diário Oficial por adaptador homologado | PUB-04 | Ato, data, origem, texto e busca |
| DAT-04 | PNCP e fontes fiscais homologadas | PUB-05 | Chaves canônicas, fases separadas e reconciliação |
| DAT-05 | Silver, Gold, cobertura e reprocessamento | NFR-09 | Replay sem duplicata; última versão válida |
| ANA-01 | Catálogo de métricas e API | PUB-06, GOV-02 | Fórmulas versionadas e filtros tipados |
| ANA-02 | Dashboard demandas público | PUB-06 | Cards, série, categoria, coorte e N distinto |
| ANA-03 | Dashboard institucional | GOV-02 | Backlog, resposta, confirmação, escopo |
| ANA-04 | Dashboard operação admin | ADM-07/11 | Freshness, runs, falhas e qualidade |
| ANA-05 | Fiscal/contratos e comparador básico | PUB-05/06 | Dados homologados, equivalência e lacunas |
| ED-01A | CRUD editorial, versões, fontes e revisão | ED-01/03/04/05 | Aprovação exata, correção, tipos de conteúdo |
| ED-02A | Rascunho IA assistido e validação | ED-02 | Claims rastreáveis, gate humano |
| SOC-01 | Templates, fila e conta social autorizada | ADM-09, PUB-12 | Replay seguro, preview, fallback manual |
| REL-01 | Segurança, acessibilidade e restore | NFR-01–12 | Testes, restore real em staging, revisão jurídica |
| REL-02 | Piloto e runbook operacional | PRD §16 | Gates MVP e lacunas documentadas |

Ordem sugerida inicial: FND-01→02→03→04→05→ADM-01A→ADM-02A→PUB-01A→DEM-01/02/03. DAT-01 pode iniciar paralelamente após escopo; ANA-01 começa junto da instrumentação, sem aguardar todos os coletores. GOV e analytics de demandas não dependem de fonte externa. Fases não são datas de entrega.

## 4. Primeira sprint proposta (sem duração comprometida)

Objetivo: provar a fundação reutilizável e isolamento antes de construir módulos grandes. Entregáveis: estrutura monorepo, TS, CI local, Docker Compose Postgres/Redis quando necessário, Prisma com core municípios/órgãos, seeds idempotentes, API de lista/detalhe público, rota Next dinâmica, admin mínimo de cadastro em RASCUNHO, teste de terceiro M sintético. Autenticação/RBAC obrigatórios antes de expor mutações admin; se ainda não implementados, cadastro somente teste/seed interno e UI não operacional. Não adicionar IA, scraping real ou pagamentos neste recorte. Abrir ADRs de auth, versão de libs, estratégia de DB/roles, egress e configuração. Demonstrar em staging com dados sintéticos claramente rotulados.

## 5. Definition of Ready / Done

Ready: história ligada ao requisito, escopo, dados de entrada, permissão, caso de erro, aceite, dependência, risco e plano de teste; decisão pendente resolvida se bloquear implementação. Done: código revisado, lint/typecheck/test/build, migration testada, contrato atualizado, policy/tenant checks, acessibilidade/estados de UI, telemetria, docs e evidência de aceite; sem segredos, dados reais fictícios, TODO crítico ou regressão conhecida. Integração externa só Done operacional após homologação e autorização; caso contrário marcar bloqueio/fallback.

## 6. Checklist de lançamento

- Dois municípios ativos ou lacuna de transparência explicitamente aprovada; terceiro M sintético testado sem deploy.
- Fluxos público, admin e institucional completos, inclusive município não aderente; status/protocolo corretamente distintos.
- Cross-tenant API/DB/cache/arquivo/exports/IA, proteção CSRF/XSS/SSRF, uploads, MFA privilegiado, testes de carga e revisão de secrets.
- Fontes mínimas, reconciliação, histórico de correção, dados sem cobertura sinalizados; dashboards P0 com metodologia e N.
- Moderação, denúncia, direitos de dados, política editorial/privacidade, direito de resposta e revisão jurídica.
- Editor aprova versão, publicação social autorizada ou fallback manual; logs, alertas, backups, restore e responsáveis operacionais.
- Acessibilidade mobile/teclado, SEO, links, erros e estados vazios; metas de SLO medidas no cenário de carga acordado.

## 7. Evolução P1/P2 e decisões pendentes

P1: SLA interno e gestão de equipes, geoanalytics, obras detalhadas, legislativo/enquetes, mais fontes, boletim, agrupamento de demandas, métricas sociais, dashboards aprofundados e comparador avançado. P2: assistente analítico, monetização/planos, integrações oficiais, aplicativo nativo se necessário, warehouse externo se medição justificar. Decidir antes da produção: domínio/marca, hospedagem/orçamento, auth, consentimentos e retenção, cobertura e precedência de fontes, regras de moderação, revisão jurídica e SLO. Não assumir preço, volume de tráfego, acesso à API ou contratação. Métricas de sucesso: tempo onboarding, cobertura, usuários participantes distintos, resolução confirmada, tempo resposta, qualidade/coleta, audiência, custo por M/matéria. Definir metas após baseline piloto.

## 8. Processo de manutenção

Backlog no GitHub Issues/Projects ou ferramenta escolhida; cada PR referencia ID, critérios e teste, atualiza docs/ADR quando muda decisão. Revisão periódica de escopo e riscos; registrar status TODO, READY, IN_PROGRESS, REVIEW, BLOCKED, DONE. Nenhuma tarefa de implementação foi executada nesta entrega documental. Fundação começa após validação de escopo; revisão documental não exige construir a plataforma inteira antes da primeira fatia.
