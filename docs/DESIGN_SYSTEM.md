# Demandas Populares — Design system

Versão 0.1.0 | 2026-12-01 | Proposta visual para validação; não constitui identidade aprovada ou protótipo implementado. Referência: [PRD](PRD.md), [ANALYTICS](ANALYTICS.md).

## 1. Direção visual

Uma marca nacional, cívica e independente, com três experiências: portal público (editorial e acessível), Admin (denso e operacional) e Gov (atendimento e indicadores). Evitar aparência de site oficial da prefeitura; selo institucional identifica autoria e não propriedade do portal. Tema municipal pode configurar imagem de capa, nome e cor de destaque dentro de paleta aprovada; não clonar componentes nem alterar identidade por cidade. Linguagem simples, contraste, hierarquia, fontes legíveis e foco mobile. Sem brasão como logotipo da plataforma; uso de marcas oficiais precisa de autorização/justificativa.

Marca proposta: Demandas Populares; assinatura “Informação, transparência e voz para o cidadão.” Produtos: Demandas Populares, Demandas Populares Admin e Demandas Populares Gov. Analytics transversal. Logotipo a desenhar posteriormente; não usar brasões ou símbolos partidários.

## 2. Tokens

| Token | Claro | Escuro (futuro) | Uso |
|---|---|---|---|
| brand-primary | #14634F | #6DD4B2 | Ações e identidade |
| brand-deep | #123B32 | #123B32 | Cabeçalho e fundo institucional |
| surface | #FFFFFF | #111827 | Cards e conteúdo |
| canvas | #F6F8FA | #0B1220 | Fundo |
| text | #172B32 | #F3F4F6 | Texto principal |
| text-muted | #52616C | #A9B6C2 | Metadados |
| border | #D9E2E7 | #374151 | Separadores |
| info | #1D5D9C | #93C5FD | Em atendimento |
| success | #14634F | #86EFAC | Resolvida confirmada |
| warning | #865305 | #FCD34D | Pendente/atenção |
| danger | #B42318 | #FCA5A5 | Erro/risco |

Paleta de gráficos proposta: #2674A6, #17856A, #9B6D24, #8056A5, #B34B5C, #637587. Usar cor por série estável, não por ranking variável. Testar contraste WCAG 2.2 AA (texto comum 4,5:1, grande 3:1, componentes conforme aplicável); tokens ainda não homologados em todos os pares. Status nunca depende só de cor; ícone/label. Escuro P1, se houver demanda; não bloquear MVP.

Tipografia proposta: Inter ou fonte sans-serif de sistema com fallback; verificar licença e carregamento. Corpo 16 px / line-height 1,5, metadados 13–14 px, h1 28–36 px, h2 22–26 px, h3 18–20 px; números tabulares e formatação pt-BR. Escala de espaçamento 4, 8, 12, 16, 24, 32, 48, 64 px; raios 6/10/14 px; sombras discretas. Layout 12 colunas desktop, 4 mobile, max-width portal ~1200 px. Breakpoints propostos 640/768/1024/1280 px, testar 320 px sem overflow. Alvos de toque confortáveis ~44 px; foco visível.

## 3. Componentes reutilizáveis

Pacotes `packages/ui` (tokens e primitivas React), `packages/charts` (visualizações e estados), `packages/contracts` (DTO). Tailwind/shadcn como propostas. Componentes não dependem de município específico. Documentar estados, props, acessibilidade e exemplos; Storybook opcional após avaliar custo.

| Componente | Contrato e comportamento |
|---|---|
| MunicipalitySelector | Busca por nome/UF, município ativo; preserva rota equivalente se existir, não concede permissão |
| ScopeSelector | Contexto de vínculo institucional autorizado, órgão e M; troca limpa cache restrito |
| AppShell / Navigation | Portal header, admin/gov sidebar colapsável; breadcrumbs, busca e navegação teclado |
| MetricCard | label, value, unit, referencePeriod, coverage, asOf, tooltip; NULL mostra indisponível |
| ChartPanel | título, pergunta respondida, filtros, legenda, tabela alternativa, fonte, export autorizado |
| DataTable | ordenação/filtragem servidor, paginação, estados, seleção quando permitida, colunas responsivas |
| SourceBadge / CoverageNotice | fonte, referência, última atualização, cobertura, link de metodologia |
| DemandCard | código público, título, categoria, localidade segura, apoio, comentários, status separado |
| DemandTimeline | eventos visíveis, data, ator institucional, evidência; não misturar status |
| InstitutionBadge | selo verificado somente com vínculo ativo, texto acessível |
| ArticleCard | título, categoria, data, imagem opcional licenciada, tipo editorial/institucional/publicidade |
| FormField / FileUpload | rótulo, erro associado, progresso, scan, revisão de privacidade, limites claros |
| ConfirmDialog | ação, consequência, motivo quando requerido, foco e retorno; sem confirmação de rotina desnecessária |
| EmptyState / ErrorState / Skeleton | distinguir ausência, filtros vazios, parcial, desatualizado, falha, acesso negado |
| ModerationQueue / ReviewPanel | evidências, versões, decisão motivada, histórico, privacidade |

Estados comuns: idle, loading, success, empty, partial/stale, error, forbidden. Não mostrar valor zero durante loading ou ausência. Forms preservam entradas em erro recuperável, bloqueiam duplo envio, avisam alterações não salvas; erros próximos ao campo e resumo acessível. Tabelas em mobile podem virar cards ou rolar com cabeçalho identificável; não esconder dados essenciais. Feedback de mutações baseado em resposta real, não assumir sucesso.

## 4. Mapa de telas P0

| Ambiente / rota conceitual | Tela | Hierarquia de conteúdo |
|---|---|---|
| `/` / `/municipios` | Escolher cidade | Marca, busca, municípios ativos, explicação independente |
| `/{uf}/{municipio}` | Home municipal | Contexto, atualização/cobertura, indicadores, notícias, categorias, demandas, CTA |
| `.../noticias` e `/noticias/[slug]` | Blog | Filtros, artigo, fontes, correções, comentário, compartilhamento |
| `.../demandas` e `/demandas/[id]` | Participação | Busca, categoria, status, demanda, apoio, timeline, resposta, denúncia |
| `.../demandas/nova` | Formulário | Categoria, descrição, localidade segura, anexos, consentimentos/informações, revisão |
| `.../transparencia` / `/dashboards` | Dados | Filtros, KPIs, gráficos, tabela, origem, metodologia, cobertura |
| `.../diario-oficial` | Atos | Data, órgão, categoria, resumo identificado, documento |
| `.../orgaos` | Perfis | Instituições, verificação, comunicados, respostas públicas |
| `/minha-conta` | Cidadão | Demandas próprias, respostas privadas, notificações, privacidade |
| Admin `/municipios` | Cadastro/configuração | Lista, wizard, flags, órgãos, fontes, teste, prévia, ativação |
| Admin `/fontes` / `/coletas` | Operação | Status, última execução, qualidade, logs redigidos, retry |
| Admin `/moderacao` | Fila | Alvo, risco, evidência, decisão, recurso |
| Admin `/editorial` | Redação | Rascunhos, versões, fonte lado a lado, aprovação, correção |
| Admin `/redes-sociais` | Distribuição | Contas, autorização, preview, fila, falhas, reconciliação |
| Admin `/analytics` | Visão global | Municípios, usuários, coletas e editorial conforme grant |
| Gov `/dashboard` | Visão institucional | KPIs, backlog, tempo, filtros de escopo, atualização |
| Gov `/demandas` / `/demandas/:id` | Central de atendimento | Fila, triagem, histórico, resposta pública/privada, evidências |
| Gov `/comunicados` / `/equipe` | Comunicação e acesso | Comunicado identificado, convites/vínculos autorizados |

Rotas dos painéis podem usar subdomínios ou proxies separados; decisão em ARCHITECTURE. Telas privadas noindex; portal SSR/SEO, canonical, metadados de compartilhamento sem conteúdo privado.

## 5. Wireframes textuais

### Home pública

```text
[Marca]  [Município ▼]  [Busca]  [Entrar]
[Notícias] [Demandas] [Transparência] [Dashboards]
[Cidade + atualização + aviso de cobertura]
[Receita] [Despesa] [Demandas] [Resolução]
[Notícia principal]         [Últimas publicações]
[Categorias]                [Registrar demanda]
[Demandas recentes + status] [Explorar dados]
[Metodologia | fontes | independência | privacidade]
```

### Atendimento institucional

```text
[Sidebar] [Município/órgão autorizado ▼] [Notificações]
          [KPIs] [Período ▼] [Categoria ▼]
          [Fila: novas / atribuídas / aguardando]
          [Lista de demandas] [Detalhe + timeline]
                              [Resposta pública/privada]
                              [Atualizar status / evidência]
```

### Editor e dados

```text
[Sidebar] [Contexto global ou município] [Alertas]
[Rascunhos] [Editor de versão] [Evidências / métricas]
[Validação de afirmações] [Revisar / devolver / aprovar]
[Preview portal] [Preview social] [Histórico]
```

## 6. Acessibilidade, conteúdo e aceite

Linguagem direta: “Conclusão informada pela secretaria” diferente de “Resolução confirmada pelo cidadão”; “Identificador da plataforma” diferente de “Protocolo oficial”. BRL, data dd/mm/aaaa, timezone e unidades; gráficos com título informativo, N/denominador e fonte. Não usar cor partidária como associação de mérito. Evitar ranking enganoso de municípios; explicar cobertura. Imagens com alt apropriado e direitos de uso; não expor documentos/fotos sensíveis. Conteúdo institucional identificado sempre, publicidade separada.

Testes: navegação por teclado, foco/modal, leitor de tela, contrastes, zoom 200%, 320/768/1440 px, erro de rede, textos longos, ausência de fontes, tabela e gráfico, context switch, estado privado, localização protegida. Validar design com cidadãos e representantes dos pilotos. O sistema visual acima é proposta inicial, não arte final nem auditoria WCAG realizada.
