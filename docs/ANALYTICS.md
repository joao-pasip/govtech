# Demandas Populares — Analytics e catálogo de métricas

Versão 0.1.0 | 2026-12-01 | Proposta. Referências: [PRD](PRD.md) §9, [DATABASE](DATABASE.md), [DATA_ENGINEERING](DATA_ENGINEERING.md).

## 1. Princípios

Analytics é requisito transversal dos três ambientes. PostgreSQL Gold dimensional, views/materializações e API de métricas centralizada; React/ECharts renderiza, não decide fórmula crítica. Uma definição serve dashboard, export e IA. Grão explícito, filtros compatíveis, contagens distintas, cobertura e período. Nunca somar valores de fases financeiras diferentes, somar snapshots diários de backlog ou somar distintos de partições sobrepostas. Comparação exige mesma metodologia, fase, moeda, período e cobertura; per capita com população de referência indicada. Falta de dado != zero.

## 2. Modelo dimensional

Dimensões: tempo (papéis abertura, evento, competência, data de corte), município, órgão/instituição, categoria, localidade, status, fornecedor, fonte e indicador. SCD2 quando necessário para hierarquia ou classificação histórica; não reatribuir retroativamente sem regra versionada. Dimensão desconhecida explícita, não inventar bairro. Fatos conforme DATABASE: demandas (uma por demanda), eventos (uma por evento), snapshot (demanda/data), receita (lançamento), despesa (evento/estágio), licitações (processo), contratos (contrato), aditivos (aditivo), obras (obra), indicadores (M/indicador/período/fonte-versão), engajamento (evento), coletas (run), publicações (canal/versão). Separar fatos privados e projeções públicas. Datas do período no timezone municipal, limites `[inicio, fim_exclusivo)`; instantes armazenados UTC.

## 3. Catálogo inicial — métricas versionadas

IDs canônicos abaixo, versão inicial 1; filtros só quando dimensão existe no grão. Propostas a validar com dados e produto. Para público, elegibilidade = demanda publicada e publicável na data de consulta/corte, sem teste, spam ou duplicata invalidada; institucional inclui demandas autorizadas e elegíveis, não confundir com público. Excluir relatos privados de datasets públicos. Definir coorte, corte e política histórica de restrição; privacidade atual prevalece sobre reprodução pública histórica.

| ID | Fórmula / grão / corte | Observações |
|---|---|---|
| demandas_registradas | COUNT DISTINCT demanda_id com abertura no período | Coorte; N elegível |
| cidadaos_participantes | COUNT DISTINCT usuario_id com evento elegível no período | Abertura, apoio ativo no evento, comentário válido; agregado protegido |
| apoios_ativos | COUNT de pares demanda/usuário ativos no corte | Não equivale a cidadãos distintos |
| backlog | COUNT DISTINCT demanda_id em estado não terminal no corte | Inclui CONCLUSAO_INFORMADA sem confirmação e REABERTA; não soma snapshots |
| conclusoes_informadas | COUNT DISTINCT demanda_id com evento CONCLUSAO_INFORMADA no período | Pode ocorrer várias vezes por ciclo; não é confirmação |
| resolucao_coorte | Confirmadas no corte entre demandas abertas no período / total elegível da coorte | Denom zero → NULL; reabertas não confirmadas no corte |
| resolucoes_no_periodo | COUNT DISTINCT demanda_id com evento RESOLVIDA_CONFIRMADA no período | Fluxo, inclui demandas antigas; não usar como numerador da coorte |
| primeira_resposta | Primeira resposta humana institucional válida − abertura | Horas corridas; mediana, P90, N respondidas e % sem resposta |
| primeira_resposta_recebimento | Primeira resposta válida − recebimento confirmado | Métrica separada; somente recebimentos comprovados |
| tempo_resolucao | Última confirmação vigente no corte − abertura original | Mediana, P90, N confirmadas; não imputar abertas; ciclo separado P1 |
| taxa_reabertura | Demandas com reabertura até corte / demandas com conclusão informada da coorte elegível | Janela explícita, N; não somar ciclos |
| sla_interno | Casos avaliáveis dentro da meta configurada / casos avaliáveis | P1; calendário/pausas versionados; não confundir prazo legal |
| satisfacao | AVG nota válida mais recente por ciclo elegível | Escala 1–5 proposta, N, taxa de resposta; sem zero para ausentes |
| receita_realizada | SUM valor assinado dos lançamentos de receita canônicos elegíveis | BRL, competência e fonte; estornos preservados |
| receita_prevista | Valor previsto no demonstrativo da referência selecionada | Não somar snapshots ou previsões original/atualizada |
| despesa_empenhada/liquidada/paga | SUM valor assinado de eventos na fase selecionada | Três métricas separadas; não somar fases |
| execucao_orcamentaria | Despesa na fase selecionada / dotação atualizada no mesmo escopo/período | Dotação no corte, não soma de snapshots; denom zero → NULL |
| despesa_per_capita | Despesa da fase/período / população de referência | Informar ano, fonte, cobertura; não anualizar implicitamente |
| licitacoes_distintas | COUNT DISTINCT processo_id canônico | Filtro por data de publicação/abertura explicitado |
| contratos_distintos | COUNT DISTINCT contrato_id canônico | Data de assinatura ou vigência conforme visual |
| valor_contratado | SUM valor contratual original dos contratos elegíveis | Atualizado separado, aditivos não somados novamente |
| valor_contratado_atualizado | SUM valor vigente comprovado por contrato no corte | Não equivale a pago; NULL sem regra de atualização |
| concentracao_fornecedores | Valor contratual elegível do fornecedor / total elegível | Mesmo conjunto e regra de cofornecedores; não duplicar valores |
| sucesso_coleta | Runs SUCCEEDED / runs finalizados avaliáveis | PARTIAL separado; cancelados excluídos com N informado |
| freshness_horas | Corte de consulta − último sucesso do dataset | Referência do dado distinta da coleta |
| taxa_rejeicao_registros | Registros rejeitados / registros avaliados no run | Denominador e contagem de duplicatas separados |
| usuarios_ativos | COUNT DISTINCT usuário com interação válida no período | Não confundir visitante anônimo e cadastrado |
| materias_publicadas | COUNT DISTINCT matéria com primeira publicação no período | Revisões separadas |
| aprovacao_ia | Rascunhos IA aprovados / rascunhos IA decididos | Revisões e pendências separadas |
| custo_ia_por_materia | Custo de execuções atribuíveis / matérias IA publicadas elegíveis | Moeda/conversão/estimativa e período explicitados |

Cada registro no catálogo inclui owner, descrição, SQL/versão, unidade, dimensões permitidas, fonte, elegibilidade, denominador, política de NULL, timezone, atualização, sensibilidade, testes e vigência. Financeiro deve validar granularidade e natureza com dicionários oficiais antes de ativar.

## 4. Dashboards — campos e visuais

O indicador `demandas_publicadas_catalogo` v1 é um retrato do catálogo público. A API contabiliza uma linha por demanda atualmente publicada no município ativo, agrupada por categoria, e devolve o instante de apuração. O valor zero indica catálogo acessível sem relatos publicados. Uma consulta indisponível permanece sem valor. O cálculo por coorte de `demandas_registradas` usa metodologia própria.

O recorte opcional por data de registro aceita `inicio` e `fim` no formato YYYY-MM-DD, ambos incluídos, em até 366 dias. O SQL converte datas locais para o intervalo fechado na abertura e aberto no dia seguinte ao fim, usando o fuso do cadastro municipal. A visibilidade continua referida ao instante da consulta.

Os nomes de fields são contratos conceituais a materializar. Filtros globais M, período e apenas dimensões suportadas; tooltip mostra fonte, referência, N e unidade. P0 prioritário; P1 aprofundamentos.

| ID / dashboard | Visual | Campos (eixo / valor / séries / tooltip) | Filtros | Prioridade |
|---|---|---|---|---|
| PUB-A01 Visão municipal | Cards, linhas | `populacao`, `receita_realizada`, `despesa_paga`, `demandas_registradas`; `mes` × valores separados; `cobertura`, `ano_populacao` | M, ano | P0 |
| PUB-A02 Orçamento | Linha/barras agrupadas | `mes` × `receita_prevista`/`receita_realizada` apenas se períodos equivalentes; `funcao` × `despesa_empenhada`,`despesa_liquidada`,`despesa_paga`; `dotacao_atualizada`, `%execucao` | M, exercício, órgão, função, fase | P0 conforme fonte |
| PUB-A03 Contratações | Cards, barras e tabela | `modalidade` × `licitacoes_distintas`, `fornecedor` × `valor_contratado`; tooltip `contratos_distintos`, `licitacoes_distintas` quando relação válida, `valor_contratado_atualizado`; tabela `objeto`, `orgao`, `vigencia_inicio/fim`, `fonte_url` | M, período, órgão, modalidade, fornecedor | P0 |
| PUB-A04 Demandas | Cards, série, barras | `mes_abertura` × `demandas_registradas`; `categoria` × demandas; `status_atendimento` × `demandas_no_corte`; tooltip `cidadaos_participantes`, `apoios_ativos`, N elegível; `resolucao_coorte` | M, período, categoria, bairro agregado, status | P0 |
| PUB-A05 Comparador | Barras agrupadas/tabela | `municipio` × `despesa_per_capita` ou métrica comparável; tooltip `populacao`, `ano_populacao`, fase, cobertura; `resolucao_coorte` somente coorte equivalente | 2+ M, período, métrica | P0 básico |
| GOV-A01 Atendimento | Cards, linha, barras | `backlog`, `conclusoes_informadas`, `resolucao_coorte`, `primeira_resposta_mediana_h`, `tempo_resolucao_mediana_h`, `satisfacao`; `data_corte` × backlog; `orgao` × demandas/confirmadas; tooltip N, P90, participantes distintos | M, órgão autorizado, categoria, período | P0 |
| GOV-A02 Produtividade | Distribuição e tabela | `equipe` × `demandas_atribuidas`, `resolucoes_no_periodo`, `sla_interno`; `faixa_idade` × backlog; tooltip N, mediana, P90, taxa de reabertura | M, órgão/equipe permitidos, período | P1 |
| GOV-A03 Território | Mapa agregado | `localidade_id`, `geometria_publicavel`, `demandas_registradas`, `demandas_por_mil` quando população territorial disponível; tooltip N, cobertura | M, categoria, período | P1 |
| ADM-A01 Operação | Cards, linha, tabela | `fonte` × `sucesso_coleta`, `run_status`, `freshness_horas`, `registros_aceitos`, `registros_rejeitados`, `duplicatas`, `duracao_ms`, `ultima_coleta`, `run_id` | M, fonte, dataset, período | P0 |
| ADM-A02 Audiência/editorial | Série, ranking | `dia` × `usuarios_ativos`,`visualizacoes`,`materias_publicadas`; `categoria` × `interacoes`; tooltip usuários distintos, posts, comentários/apoios separados | M, período, canal, categoria | P0/P1 |
| ADM-A03 IA/social | Cards, série/tabela | `modelo`, `tokens`, `custo`, `aprovacao_ia`, `custo_ia_por_materia`, `canal`, `publicacoes_sucesso/falha`, `alcance` quando fornecido | M, período, modelo/canal | P1 |
| ADM-A04 Comercial | Cards, séries | `MRR`, `receita_reconhecida`, `assinantes_ativos`, `churn` com definições futuras | M, plano, mês | P2 |

Drill-down M→órgão→categoria/localidade, quando dimensões compatíveis. Drill-through para demanda pública, contrato, ato ou execução autorizada, nunca para tabela privada bruta. Export CSV com mesmo escopo, filtros, versão e data de corte; proteção contra fórmulas em células de texto. Tooltip deve diferenciar pessoas distintas, demandas, contratos e processos. Mapa sem pontos residenciais; agregação e supressão de pequenos grupos (limiar inicial proposto N≥5, com teste de differencing; não é garantia de anonimato). Alternativa tabular e descrição dos gráficos.

## 5. Contrato da API e camada semântica

Exemplo de resposta conceitual (dados sintéticos):

```json
{"metricId":"resolucao_coorte","metricVersion":1,"municipioIbge":"2901007","period":{"start":"2026-01-01","endExclusive":"2026-02-01","timezone":"America/Bahia"},"asOf":"2026-02-15T03:00:00Z","value":0.6,"numerator":6,"denominator":10,"unit":"ratio","coverage":"COMPLETE","synthetic":true,"sourceIds":["fixture-demandas"],"updatedAt":"2026-02-15T03:00:00Z"}
```

Filtros tipados, metricId em allowlist, períodos e granularidades limitados; backend resolve escopo. Para moeda, decimal string; porcentagem no frontend apenas formatação. Resposta inclui status de cobertura e motivo de NULL. Consultas SQL revisadas, testes com fixtures e materialização quando custo justificar. Cache por audiência/M/escopo/filtros/versão/asOf; invalidar em atualização. Refresh de fatos de participação por eventos (meta quase em tempo real a medir); financeiro conforme fonte. Publicar somente versão consistente.

SQL conceitual da coorte (pressupõe snapshot elegível e único por demanda no corte, data de abertura local):

```sql
SELECT count(*) FILTER (WHERE atendimento = 'RESOLVIDA_CONFIRMADA') AS numerador,
       count(*) AS denominador,
       count(*) FILTER (WHERE atendimento = 'RESOLVIDA_CONFIRMADA')::numeric
         / nullif(count(*), 0) AS taxa
FROM analytics.demandas_coorte_autorizada
WHERE municipio_id = $1 AND data_abertura >= $2 AND data_abertura < $3
  AND data_corte = $4;
```

A view acima é proposta, não existente; aplicação/RLS impõem autorização e elegibilidade no corte. Não usar estado atual para reconstruir histórico. Definir calendário e data de corte da coorte de forma reproduzível.

## 6. Testes analíticos e aceite

Fixture: 10 demandas abertas no período, 6 confirmadas no corte, 1 conclusão sem confirmação, 2 abertas e 1 reaberta → taxa 60%, backlog 4 (se nenhuma encerrada sem resolução). Demanda antiga confirmada no período aumenta fluxo, não numerador da coorte. Um cidadão apoiando 3 demandas → 1 cidadão distinto e 3 apoios. Contrato com 2 aditivos permanece 1 contrato; gasto 100 empenhado, 80 liquidado, 60 pago não significa 240 de despesa. Estorno -10 na fase correta reduz total. Fonte parcial/denom zero → indicador indisponível com motivo. Testar reimportação, atualização histórica, timezone, múltiplos municípios, joins fan-out, limites de export e privacidade. Conciliar SQL com fonte e UI; comparar export/IA e dashboard mesma versão. Metas de latência do PRD são provisórias; medir p95, custo de consulta e refresh. Nenhum dado real foi calculado neste documento.
