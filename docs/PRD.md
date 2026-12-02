# Demandas Populares — Product Requirements Document (PRD)

| Atributo | Definição |
|---|---|
| Versão | 0.1.0 |
| Status | Proposta inicial para validação do responsável pelo produto |
| Data | 2026-12-01 |
| Produto | Plataforma independente de transparência pública, jornalismo de dados, participação cidadã e gestão institucional |
| Municípios piloto | Bom Jesus da Lapa (BA, IBGE 2903904) e Amargosa (BA, IBGE 2901007) |
| Públicos | Cidadãos, equipe da plataforma, órgãos públicos e gestores institucionais |
| Stack principal | React, Node.js, PostgreSQL, Prisma ORM e TypeScript |
| Ambientes | Portal público, painel administrativo global e painel institucional |
| Analytics | Camada transversal e requisito central do produto |

> Este PRD consolida o escopo discutido até o momento. Escolhas complementares de arquitetura, metas de serviço, políticas editoriais e funcionalidades comerciais são propostas, não compromissos já validados. Nenhuma integração externa deve ser considerada operacional sem testes de acesso, qualidade, licenciamento e cobertura.

## 1. Visão do produto

### 1.1 Propósito

Democratizar o acesso à informação pública municipal, converter dados governamentais em conhecimento compreensível e estabelecer um canal rastreável de participação popular e diálogo com órgãos públicos.

O produto deve funcionar mesmo quando uma prefeitura não aderir ao painel institucional. A adesão deve ampliar a capacidade de atendimento, não condicionar a existência de transparência, jornalismo ou participação cidadã.

### 1.2 Problemas a resolver

- Dados públicos fragmentados em portais, documentos e formatos heterogêneos.
- Dificuldade da população em compreender orçamento, contratos, licitações e ações municipais.
- Ausência de um ambiente unificado para acompanhar problemas locais e respostas institucionais.
- Dificuldade das secretarias em identificar demandas recorrentes, organizar prioridades e medir resultados.
- Alto custo de produzir e distribuir conteúdo jornalístico continuamente a partir de fontes oficiais.
- Falta de indicadores comparáveis, rastreáveis e historicamente consistentes entre municípios.

### 1.3 Proposta de valor

**Para cidadãos:** acesso gratuito a informações verificáveis, demandas, notícias, apoio comunitário e acompanhamento das respostas.

**Para instituições:** organização dos atendimentos, comunicação pública, indicadores territoriais e produtividade das equipes.

**Para a plataforma:** operação multi-municípios, automação de coleta e publicação, gestão editorial independente e possibilidade de receitas sustentáveis.

### 1.4 Princípios inegociáveis

1. Uma base de código para todos os municípios; configuração antes de customização.
2. Independência editorial e transparência sobre vínculos comerciais.
3. Rastreabilidade de dados, matérias, indicadores e alterações de demandas.
4. Segurança e privacidade por padrão; menor privilégio e isolamento institucional.
5. Dados públicos essenciais e respostas institucionais básicas não dependem de pagamento.
6. Inteligência artificial auxilia; não inventa fatos, não substitui verificação nem decide acusações.
7. Dashboards são parte do produto, e não relatórios acessórios.
8. Acessibilidade, responsividade, linguagem simples e bom desempenho em dispositivos móveis.
9. Cobertura incompleta deve ser identificada; ausência de dados não equivale a zero.
10. Uma demanda da plataforma não é automaticamente uma manifestação oficialmente protocolada.

## 2. Escopo, entregas e prioridades

Prioridades: **P0** = necessário para o MVP integrado; **P1** = primeira evolução; **P2** = expansão posterior. O MVP pode ser entregue em incrementos, sem excluir os módulos centrais.

| Módulo | P0 — MVP | P1 / P2 |
|---|---|---|
| Fundação multi-municípios | Cadastro de municípios, órgãos, usuários, vínculos, RBAC, auditoria | Configurações avançadas e gestão em escala |
| Portal público | Seletor de município, páginas, notícias, demandas, transparência inicial e dashboards | Enquetes, legislativo, obras detalhadas e comparador avançado |
| Participação | Demandas, apoio, comentários, anexos, denúncia e acompanhamento | Agrupamento inteligente, mapas avançados e recorrência |
| Institucional | Convites, verificação, triagem, atribuição, resposta e status | SLA customizado, equipes avançadas, integrações de ouvidoria |
| Administração | Municípios, fontes, órgãos, moderação, redação, jobs e indicadores | Gestão comercial, automações configuráveis avançadas |
| Engenharia de dados | Diário Oficial e PNCP nos pilotos, fontes fiscais iniciais, qualidade e linhagem | Mais fornecedores, IBGE, TCM-BA, DATASUS e SICONFI conforme cobertura |
| Analytics | Demandas, atendimento, coleta, orçamento/contratos com dados validados e comparações básicas | Geoanalytics, métricas de negócio, assistente de linguagem natural |
| Editorial e IA | Resumos e rascunhos com evidências, aprovação humana, publicação | Boletins temáticos, sugestões de pautas e análises avançadas |
| Redes sociais | Conteúdo automático após aprovação, canal integrado quando autorizado, fila e histórico | Multicanal, contas por município e métricas avançadas |

**Fora do MVP:** aplicativo móvel nativo, microsserviços extensivos, data warehouse externo obrigatório, pagamentos públicos, substituição formal de ouvidorias, denúncias sigilosas especializadas, sistema de protocolo oficial sem acordo, publicação autônoma de acusações, marketplace completo e faturamento institucional automatizado. A recepção de conteúdo sensível exige bloqueio/triagem e encaminhamento seguro; não deve ser tratado como postagem pública comum.

## 3. Arquitetura multi-municípios

### 3.1 Modelo de tenancy

O município é a unidade territorial de configuração e segregação. Uma instituição ou órgão pertence a um município (ou a um escopo explicitamente modelado no futuro). O município não é sinônimo de prefeitura: Câmara e demais instituições podem ter autonomia e permissões próprias.

- Uma base de código, três interfaces, API compartilhada e PostgreSQL compartilhado no início.
- Cada registro municipal possui `municipio_id` diretamente ou por relacionamento inequivocamente validado; tabelas de alto risco devem ter o identificador explícito e restrições compostas.
- Usuário global, com múltiplos vínculos a municípios e órgãos; cidadão pode participar de vários municípios.
- Categorias globais padronizadas e mapeamento para a estrutura real de cada cidade.
- Fontes, schedules, recursos habilitados e configurações editoriais são registros de banco, não pastas nem condições fixas no código.
- Páginas públicas podem ser lidas por todos; isolamento impede acesso indevido a dados privados e operações de outros municípios.
- O administrador global possui escopo explicitamente autorizado e auditado; não é uma permissão implícita para toda conta administrativa.
- Cache, arquivos privados, filas, consultas analíticas e publicações sociais devem incorporar escopo municipal e, quando necessário, institucional.

### 3.2 Entidades de configuração

| Entidade | Conteúdo |
|---|---|
| `municipios` | UUID, código IBGE único, nome, UF, slug, fuso, status, datas |
| `municipio_configuracoes` | Idioma, tema, política de publicação, módulos habilitados, horários, limites |
| `instituicoes` / `orgaos` | Estrutura real, hierarquia, contatos públicos, verificação |
| `localidades` | Bairros, distritos, comunidades rurais, geometria opcional e fonte |
| `categorias` / `orgao_categorias` | Taxonomia comum e roteamento municipal |
| `fontes_dados` | Município, tipo, URL, adaptador, parâmetros, versão, situação |
| `agendamentos_coleta` | Frequência, timezone, próxima execução, limites e política de retentativa |
| `contas_sociais` | Canal, escopo global ou municipal, referência segura de credencial, estado de autorização |
| `vinculos_usuarios` | Usuário, município, instituição/órgão, papel, validade e situação |

Segredos não ficam em JSON de configuração nem são exibidos no admin; armazenar referência a secret manager ou mecanismo equivalente. Não permitir URLs arbitrárias sem validação, controles de egress e proteção contra SSRF.

### 3.3 Cadastro de novo município (fluxo administrativo)

1. Buscar e validar município no cadastro territorial oficial (IBGE); confirmar UF, código e slug único no estado.
2. Criar registro em estado `RASCUNHO` e aplicar configurações padrão.
3. Cadastrar instituições, órgãos, localidades e mapear categorias para responsáveis; permitir categoria sem órgão definido.
4. Associar fontes de dados e adaptadores existentes por meio de um formulário de configuração.
5. Configurar frequência, cobertura, chaves de identificação e limites; testar a coleta com amostra em modo de simulação.
6. Rodar ingestão inicial, validação, deduplicação e atualização das tabelas analíticas. Registrar cobertura e lacunas.
7. Configurar políticas editoriais, canais sociais opcionais e convites a representantes institucionais.
8. Pré-visualizar portal, validar dados, rotas, filtros, autorização e estados vazios; ativar módulos individualmente.
9. Publicar município (`ATIVO`) e iniciar jobs agendados. Monitorar falhas, atraso e qualidade. Suspender fontes ou módulos sem apagar histórico.

A cidade pode ser publicada com transparência parcial, desde que a interface informe quais fontes e períodos estão cobertos. A adesão institucional e as redes sociais não são pré-requisitos para ativação.

**Critério de aceite multi-tenant:** um terceiro município fictício, com um adaptador já suportado, deve ser criado, configurado e publicado em ambiente de testes sem alteração de código, migration específica, pasta municipal ou novo deploy. Devem funcionar páginas, filtros, isolamento, coleta, dashboards e roteamento institucional com os dados do novo cadastro.

### 3.4 Rotas e API

Portal: `/{uf}/{municipio}`, `/{uf}/{municipio}/noticias/{slug}`, `/{uf}/{municipio}/demandas`, `/{uf}/{municipio}/transparencia`, `/{uf}/{municipio}/dashboards`.

Exemplos de API versionada:

- `GET /v1/municipios?uf=BA`
- `GET /v1/municipios/:municipioId/demandas` (somente informações públicas quando anônimo)
- `POST /v1/municipios/:municipioId/demandas` (cidadão autenticado)
- `POST /v1/institucional/municipios/:municipioId/demandas/:id/respostas` (vínculo e escopo validados)
- `GET /v1/municipios/:municipioId/analytics/demandas?inicio=...&fim=...`
- `POST /v1/admin/municipios` (permissão global específica)
- `POST /v1/admin/fontes/:id/testes` (acesso restrito, rede controlada)

O backend resolve e valida o contexto, nunca confia em `municipioId` ou `orgaoId` fornecido pelo cliente como prova de autorização. Rotas por slug são resolvidas pelo cadastro territorial; IDs persistentes são usados nas relações. APIs devem oferecer paginação, filtros permitidos, erros padronizados, idempotência onde aplicável e documentação OpenAPI.

### 3.5 Adaptadores de coleta: a única exceção de código

Novo município não implica novo coletor. Novo **formato, protocolo ou fornecedor ainda não suportado** pode exigir um adaptador, compartilhável com qualquer cidade que use a mesma estrutura. Evitar `if municipio == ...` no pipeline; preferir parâmetros declarativos e adaptadores versionados, com fixtures e testes de contrato. Caso uma fonte realmente exclusiva exija código especial, encapsulá-lo como adaptador da fonte, não como cópia do produto municipal.

Contrato conceitual do adaptador: `discover`, `fetch`, `parse`, `validate`, `normalize`; cursor/checkpoint, chaves naturais, hash, proveniência, limites e erros tipados. API e exportações oficiais têm prioridade sobre scraping. Não contornar autenticação, CAPTCHA, barreiras de acesso ou limites; suspender e sinalizar integração incompatível.

Exemplo ilustrativo de registros de configuração (nomes de adaptador são propostas; não representam integrações já homologadas):

```json
[
  {"municipioIbge":"2901007","tipo":"DIARIO_OFICIAL","adapterKey":"diario-json","url":"https://dom.amargosa.ba.gov.br/","schedule":"0 */2 * * *","timezone":"America/Bahia","enabled":false},
  {"municipioIbge":"2903904","tipo":"DADOS_ABERTOS","adapterKey":"portal-exportacao","url":"https://bomjesusdalapa.ba.gov.br/dados-abertos/","schedule":"0 3 * * *","timezone":"America/Bahia","enabled":false},
  {"municipioIbge":"2903904","tipo":"CONTRATACOES","adapterKey":"pncp-api","schedule":"0 */6 * * *","timezone":"America/Bahia","enabled":false}
]
```

Valores e endpoints efetivos devem ser validados antes de habilitar os jobs. PNCP pode ser reutilizado para ambos os municípios; os parâmetros de identificação do órgão/entidade e filtros precisam ser comprovados.

## 4. Perfis, autorização e acesso

| Papel | Escopo e responsabilidades |
|---|---|
| Visitante | Conteúdo público, dashboards agregados e compartilhamento |
| Cidadão | Criar demandas, apoiar, comentar, denunciar, acompanhar e avaliar os próprios atendimentos |
| Representante institucional | Responder publicamente em nome do órgão verificado, conforme permissão |
| Atendente | Visualizar e atuar nas demandas atribuídas ou autorizadas |
| Coordenador | Distribuir atendimentos e gerir a equipe de seu órgão |
| Secretário / gestor de órgão | Acompanhar demandas e métricas do órgão |
| Ouvidor municipal | Triagem e encaminhamento entre órgãos autorizados |
| Gestor municipal | Visão institucional consolidada dentro do escopo concedido |
| Auditor institucional | Leitura de registros permitidos e trilha de auditoria |
| Comunicação institucional | Comunicados oficiais e respostas autorizadas |
| Moderador da plataforma | Revisar demandas, comentários, denúncias e recursos |
| Redator / editor | Produzir, revisar, publicar e corrigir matérias de acordo com permissões |
| Operador de dados | Configurar fontes, executar coletas e analisar qualidade |
| Administrador global | Administração de municípios, usuários e recursos autorizados |

Requisitos de RBAC: papéis combináveis por vínculo, permissão granular por ação/recurso, deny-by-default, separação de funções sensíveis, convite e revogação, verificação institucional com evidência, autenticação reforçada para administradores e auditoria de ações privilegiadas. Instituições não podem apagar matérias, indicadores ou críticas legítimas; conteúdo ilegal ou privado segue política de moderação independente.

## 5. Portal público — requisitos funcionais

| ID | Requisito | Prioridade |
|---|---|---|
| PUB-01 | Selecionar município, visualizar páginas e contexto territorial persistente | P0 |
| PUB-02 | Página inicial com resumo, notícias, indicadores, demandas e data de atualização | P0 |
| PUB-03 | Blog com categorias, pesquisa, filtros, páginas individuais, fontes e correções | P0 |
| PUB-04 | Diário Oficial com pesquisa, categoria, documento original, data e resumo | P0 |
| PUB-05 | Transparência fiscal e de contratações com tabelas, filtros, dados e cobertura | P0 |
| PUB-06 | Dashboards responsivos com fontes, metodologia e período | P0 |
| PUB-07 | Cadastro, autenticação, preferências, demandas próprias e notificações | P0 |
| PUB-08 | Registro de demanda com categoria, localização, descrição e anexos | P0 |
| PUB-09 | Apoiar uma demanda uma vez por usuário, desfazer apoio, comentar e denunciar | P0 |
| PUB-10 | Timeline pública de eventos publicáveis, resposta verificada e avaliação | P0 |
| PUB-11 | Perfil público de instituições, seus comunicados e indicadores agregados | P0 |
| PUB-12 | Compartilhamento de URL, metadados sociais e SEO | P0 |
| PUB-13 | Comparador de municípios, mapa de demandas e exportação de dados públicos permitidos | P1 |
| PUB-14 | Enquetes informais, obras detalhadas, legislativo e filtros territoriais avançados | P1 |

A publicação de localização deve preservar privacidade. Endereços de residências, coordenadas sensíveis, fotos de terceiros e dados de menores exigem tratamento específico e eventual ocultação. Disponibilizar canal seguro para pedido de correção/remoção de dados pessoais.

## 6. Demandas populares e atendimento institucional

### 6.1 Tipos e regras

Demandas de serviços públicos, sugestões e reclamações de interesse coletivo podem ser públicas após moderação. Relatos sensíveis, denúncias pessoais, dados de saúde e risco à integridade não devem ser automaticamente publicados; oferecer orientação sobre canais oficiais apropriados. O portal não é serviço de emergência.

Cada demanda tem identificador estável, município, categoria, localidade opcional, autor, descrição, anexos, visibilidade, datas, órgão responsável opcional e trilha de eventos. O identificador da plataforma não deve ser rotulado como protocolo oficial.

### 6.2 Estados e transições

Separar três eixos, evitando uma única coluna de status ambígua:

| Eixo | Estados propostos |
|---|---|
| Editorial/visibilidade | `PENDENTE_MODERACAO`, `PUBLICADA`, `RESTRITA`, `REJEITADA`, `ARQUIVADA` |
| Encaminhamento | `NAO_ENCAMINHADA`, `ENCAMINHADA`, `RECEBIMENTO_CONFIRMADO`, `PROTOCOLO_OFICIAL_REGISTRADO`, `FALHA_ENCAMINHAMENTO` |
| Atendimento | `ABERTA`, `EM_TRIAGEM`, `ATRIBUIDA`, `EM_ATENDIMENTO`, `AGUARDANDO_INFORMACAO`, `CONCLUSAO_INFORMADA`, `RESOLVIDA_CONFIRMADA`, `REABERTA`, `ENCERRADA_SEM_RESOLUCAO` |

Fluxo: cidadão registra → validação/moderação → publicação ou tratamento restrito → encaminhamento manual/autorizado ou triagem institucional → atribuição → resposta → andamento → conclusão informada pela instituição → confirmação ou contestação pelo cidadão. Encerramento administrativo sem confirmação não deve inflar a métrica de resolução confirmada.

Transições exigem ator autorizado, motivo quando aplicável, carimbo de tempo, visibilidade e evento de auditoria. Transferências preservam histórico. Respostas públicas e privadas são registros distintos quanto a acesso. Anexos de resolução passam por verificação de privacidade. A instituição não pode editar o relato original do cidadão.

Quando não houver adesão institucional, a demanda continua disponível e a plataforma pode orientar ou encaminhar por canal oficial, com autorização quando necessária. Só marcar protocolo oficial mediante identificador/evidência do canal de origem. Prazos internos são metas operacionais; prazos legais dependem do canal oficial e do regime aplicável, a validar juridicamente.

### 6.3 Requisitos do painel institucional

| ID | Requisito | Prioridade |
|---|---|---|
| GOV-01 | Login, convite, verificação e troca entre vínculos autorizados | P0 |
| GOV-02 | Dashboard consolidado por município e órgão conforme escopo | P0 |
| GOV-03 | Caixa de entrada, busca, filtros e detalhe com histórico | P0 |
| GOV-04 | Triar, atribuir, encaminhar e transferir entre órgãos autorizados | P0 |
| GOV-05 | Registrar resposta pública ou privada e atualizar atendimento | P0 |
| GOV-06 | Informar conclusão, anexar evidências, receber contestação | P0 |
| GOV-07 | Alertas de nova demanda, transferência e resposta | P0 |
| GOV-08 | Comunicado institucional com autoria e identificação verificadas | P0 |
| GOV-09 | Prazos internos, filas, prioridade, notas privadas e relatórios de produtividade | P1 |
| GOV-10 | Integração oficial de protocolo, quando houver acordo e capacidade técnica | P1 |

## 7. Painel administrativo global

| ID | Requisito | Prioridade |
|---|---|---|
| ADM-01 | Visão global e filtros por município, módulo e período | P0 |
| ADM-02 | Cadastro e configuração de municípios sem novo deploy | P0 |
| ADM-03 | Gestão de instituições, órgãos, categorias, localidades e vínculos | P0 |
| ADM-04 | Convites, verificação, suspensão, revogação e auditoria de acessos | P0 |
| ADM-05 | Moderação de demandas, comentários, anexos e denúncias, com motivo e recurso | P0 |
| ADM-06 | Cadastro de fontes e configuração de adaptadores, agendamento e teste | P0 |
| ADM-07 | Monitorar jobs, falhas, filas, reprocessamento, qualidade e atualização | P0 |
| ADM-08 | Redação, rascunhos IA, revisão, aprovação, publicação e correções | P0 |
| ADM-09 | Gestão de redes sociais, prévia, agendamento, status e erros | P0 |
| ADM-10 | Configuração de notificações, feature flags e parâmetros por município | P0 |
| ADM-11 | Dashboards de audiência, participação, operação, IA e dados | P0/P1 |
| ADM-12 | Gestão comercial, assinaturas, anunciantes e indicadores financeiros | P2 |

Ações destrutivas ou em massa exigem confirmação, justificativa e auditabilidade. Preferir suspensão, despublicação e versionamento a remoção física, respeitando pedidos legítimos de exclusão e políticas de retenção.

## 8. Engenharia de dados

### 8.1 Fontes iniciais e plano de homologação

| Fonte candidata | Cobertura | Dados esperados | Prioridade |
|---|---|---|---|
| Diário Oficial de Amargosa — https://dom.amargosa.ba.gov.br/ | Amargosa | Atos, documentos, categorias e datas | P0 |
| Prefeitura de Bom Jesus da Lapa — https://bomjesusdalapa.ba.gov.br/ | Bom Jesus da Lapa | Diário Oficial a localizar/homologar, transparência, comunicados | P0 |
| Dados abertos BJL — https://bomjesusdalapa.ba.gov.br/dados-abertos/ | Bom Jesus da Lapa | Exportações conforme disponibilidade | P0 |
| Portal de Amargosa — https://amargosa.ba.gov.br/ | Amargosa | Transparência, notícias, estrutura institucional | P0 |
| PNCP — https://www.gov.br/pncp/pt-br | Ambos | Compras, licitações e contratos conforme cobertura | P0 |
| SICONFI — https://siconfi.tesouro.gov.br/ | Ambos | Indicadores e demonstrativos fiscais | P0/P1 |
| IBGE — https://www.ibge.gov.br/ | Ambos | Cadastro territorial, população e indicadores | P0/P1 |
| TCM-BA — https://www.tcm.ba.gov.br/ | Ambos | Fiscalização e informações municipais disponíveis | P1 |
| DATASUS, INEP, Câmara Municipal, demais fontes | Ambos | Saúde, educação e produção legislativa | P1/P2 |

Lista de candidatos, não comprovação de acesso atual. Para cada fonte, registrar URL efetiva, órgão responsável, formato, autenticação, licença/termos, cobertura temporal, identificação, campos, periodicidade, qualidade, limites, política de revisão e data do último teste. Se Diário Oficial ou dados fiscais não puderem ser coletados licitamente, apresentar lacuna, link oficial e planejar fonte alternativa; não simular dados públicos reais.

### 8.2 Arquitetura de dados

- **Bronze:** payload original, arquivo ou referência de armazenamento, hash, URL, timestamp de coleta, status HTTP, parâmetros não sensíveis, versão do adaptador, run ID e classificação de privacidade.
- **Silver:** normalização de entidades, datas, valores, unidade monetária, identificadores, categorias, município, qualidade, deduplicação e histórico de alterações. Registros inválidos ficam em quarentena com motivo.
- **Gold:** fatos, dimensões, snapshots e tabelas agregadas para dashboards e IA.
- **Analytics:** views/materialized views, métricas versionadas e consultas parametrizadas.

Dados gerados pelo produto (demandas, atendimento, engajamento) entram na camada analítica por eventos transacionais/outbox ou ingestão incremental; não dependem de scraping. Preservar o dado original quando permitido, com retenção e acesso controlados; separar dados pessoais restritos de datasets públicos.

### 8.3 Operação de coleta

| Dataset | Frequência inicial sugerida |
|---|---|
| Diário Oficial e notícias oficiais | A cada 2 horas, se permitido |
| PNCP, licitações e contratos | A cada 6 horas |
| Receitas e despesas | Diariamente ou conforme publicação |
| Obras e indicadores de serviços | Diariamente ou conforme fonte |
| População e indicadores socioeconômicos | Conforme calendário de divulgação |
| Demandas e atendimento | Eventos quase em tempo real |
| Boletim editorial | Diário, condicionado a evidências e aprovação |

Jobs idempotentes, identificadores determinísticos, cursor/checkpoint, retentativas com backoff, limitação por origem, fila de falhas, reprocessamento seguro, controle de concorrência e heartbeat. Alterações de layout devem gerar alerta e preservar dados válidos anteriores. Exibir `última coleta bem-sucedida`, `período de referência`, `última atualização da fonte` quando disponível, e `status de cobertura`. Evitar duplicação financeira causada por reimportação, aditivos ou diferentes estágios da despesa.

### 8.4 Qualidade e linhagem

Regras mínimas: completude de identificadores, consistência municipal, validade de datas e valores, unicidade de chave natural por origem/versão, reconciliação com totais oficiais quando disponível, divergências entre fontes, detecção de alteração estrutural e rastreabilidade da linha analítica até registro normalizado e evidência original. Não sobrescrever silenciosamente dados corrigidos pela fonte. O catálogo documentará responsáveis, grão, origem, campos e restrições de uso.

## 9. Analytics — requisitos e governança

### 9.1 Catálogo de dashboards

| Dashboard | Público | KPIs / visualizações / campos principais |
|---|---|---|
| Visão municipal | Público | População, orçamento, receita realizada, despesa por estágio, demandas; cartões e séries por ano/mês |
| Receitas e despesas | Público | Prevista/realizada, dotação, empenhada/liquidada/paga; série mensal, função, órgão, fonte, natureza |
| Licitações e contratos | Público | Processos distintos, contratos distintos, valores homologados/contratados separados, modalidade, fornecedor, órgão, vigência |
| Demandas populares | Público | Demandas distintas, participantes distintos agregados, categorias, bairros, status, resolução e evolução |
| Comparativo municipal | Público | Mesma métrica e período, população de referência, valor per capita, cobertura e metodologia |
| Atendimento institucional | Institucional | Aberturas, conclusões informadas, resoluções confirmadas, backlog, primeira resposta, tempo, SLA interno, reabertura, satisfação |
| Produtividade e território | Institucional | Órgão/equipe autorizada, categoria, localidade, faixa de idade da demanda, mapa agregado e tendência |
| Operação e dados | Admin | Jobs por fonte, sucesso/falha, atraso, volume, rejeições, duplicidades, cobertura, custo de processamento |
| Audiência e editorial | Admin | Usuários ativos, visitantes, apoios, comentários, matérias, visualizações, publicações sociais, alcance quando fornecido |
| IA e negócio | Admin | Consumo, custo, aprovação/rejeição de rascunhos; MRR, receita e cancelamentos quando comercial habilitado |

P0: dashboards de demandas públicos e institucionais, operação de dados, visão fiscal/contratações conforme dados homologados; comparativo básico com pelo menos uma métrica equivalente. P1: demais aprofundamentos. Métricas sem cobertura não devem aparecer como zero. Informações restritas não podem surgir em tooltip, exportação, mapa ou resposta de IA.

### 9.2 Requisitos de visualização

- Filtros globais: município, período, órgão, categoria, localidade, status e outros conforme dataset; aplicar somente combinações semanticamente válidas.
- Gráficos responsivos, cartões, tabelas paginadas, drill-down e drill-through até registros públicos/autorizados.
- Tooltips com denominadores, contagens distintas, unidade e período; distinguir cidadãos de demandas, licitações de contratos e contratado de pago.
- Comparação de períodos equivalentes, indicação de incompletude, timezone e data de referência.
- Exportação de dados permitidos em CSV no MVP quando viável; não exportar campos fora do escopo. Acessibilidade via alternativas tabulares e navegação por teclado.
- Mapas com agregação territorial e proteção de localizações individuais; PostGIS opcional conforme fase.
- Nenhum cálculo crítico deve residir exclusivamente no frontend. O mesmo indicador deve ser usado pela UI, exportação e IA.

### 9.3 Definições iniciais das métricas

| ID / métrica | Regra inicial / observações |
|---|---|
| `demandas_registradas` | COUNT DISTINCT demanda_id cuja criação pertence ao período; definir elegibilidade e excluir testes/duplicatas invalidadas |
| `cidadaos_participantes` | COUNT DISTINCT usuario_id com interação elegível no período; somente agregado e com proteção contra reidentificação |
| `backlog` | Demandas elegíveis abertas na data de corte, incluindo reabertas; considerar eventos anteriores ao período |
| `conclusoes_informadas` | Demandas distintas com evento de conclusão institucional no período |
| `resolucao_coorte` | Demandas elegíveis abertas no período e confirmadas resolvidas na data de corte / total elegível da mesma coorte |
| `resolucoes_no_periodo` | Demandas distintas com evento de confirmação no período, independentemente da abertura; separado da taxa de coorte |
| `primeira_resposta` | Intervalo entre criação ou recebimento institucional (métricas distintas) e primeira resposta humana institucional válida; informar mediana/P90 e N |
| `tempo_resolucao` | Intervalo entre criação e confirmação; definir tratamento de reaberturas, censura e relógio de serviço; mediana/P90 e N |
| `sla_interno` | Atendimentos elegíveis dentro da meta configurada / atendimentos avaliáveis; separar de prazo oficial |
| `satisfacao` | Média das avaliações válidas na escala definida; mostrar N e taxa de resposta; não imputar ausências |
| `despesa_per_capita` | Despesa na fase escolhida / população de referência documentada; mesma fase e período na comparação |
| `execucao_orcamentaria` | Despesa executada na fase escolhida / dotação atualizada do mesmo escopo e período |
| `receita_realizada` | Soma líquida dos lançamentos elegíveis com convenção de sinal e tratamento de estorno documentados |
| `valor_contratado` | Valor contratual conforme versão/referência, com aditivos tratados sem duplicação; não equivale a pagamento |
| `concentracao_fornecedores` | Participação por fornecedor no total de um universo financeiro claramente definido |
| `taxa_sucesso_coleta` | Execuções concluídas com sucesso / execuções finalizadas elegíveis; falhas e parciais identificadas |
| `freshness` | Tempo desde última coleta bem-sucedida ou atraso em relação à publicação esperada; conceitos separados |

Divisão por zero = não aplicável, não zero. Cada métrica terá owner, versão, grão, timezone, unidade, fonte, data de corte, filtros válidos, testes de reconciliação e regras para retificações. Metas e escalas devem ser confirmadas com o responsável do produto.

### 9.4 Modelagem dimensional

| Fato | Grão |
|---|---|
| `fato_demandas` | Uma linha por demanda (snapshot acumulativo) |
| `fato_eventos_demanda` | Uma linha por evento de atendimento/moderação/encaminhamento |
| `fato_demandas_snapshot` | Uma linha por demanda elegível e data de corte |
| `fato_receitas` | Um lançamento ou evento de receita identificado na fonte |
| `fato_despesas` | Um evento financeiro em estágio definido e chave de origem |
| `fato_licitacoes` | Um processo licitatório identificado |
| `fato_contratos` | Um contrato identificado; histórico/versionamento conforme modelo |
| `fato_aditivos` | Um aditivo contratual identificado |
| `fato_obras` | Uma obra identificada; evolução em fato/snapshot separado quando necessário |
| `fato_indicadores_municipais` | Um indicador, município, período e versão/fonte |
| `fato_engajamento` | Uma interação ou evento analítico elegível |
| `fato_coletas` | Uma execução de coleta |
| `fato_publicacoes` | Uma publicação em canal e versão |

Dimensões conformadas: tempo (com papéis de abertura, resposta, publicação, competência etc.), município, instituição/órgão, categoria, localidade, situação, fornecedor, fonte e indicador. Histórico de dimensões quando necessário; distinguir tempo do evento, tempo de coleta e vigência da informação. Evitar joins que multipliquem valores entre contratos, aditivos e despesas. A granularidade exata de cada fonte será refinada em `DATABASE.md` e `ANALYTICS.md`.

## 10. Jornalismo de dados e IA

Fluxo: coleta → classificação → seleção de evidências → cálculo determinístico em SQL/Python → sugestão de pauta → rascunho → verificação factual → revisão humana → aprovação → publicação → distribuição → monitoramento e correções.

| ID | Requisito | Prioridade |
|---|---|---|
| ED-01 | Matérias com município, categoria, título, slug, autoria, texto, fontes, data, versões e status | P0 |
| ED-02 | IA gera resumos e rascunhos com referência a documentos e métricas identificadas | P0 |
| ED-03 | Editor consegue abrir evidência original, corrigir conteúdo e aprovar/rejeitar | P0 |
| ED-04 | Publicação, agendamento, despublicação justificada e histórico de correções | P0 |
| ED-05 | Separar notícia editorial, comunicado institucional e publicidade visualmente e nos metadados | P0 |
| ED-06 | Boletim municipal e sugestões de pauta por mudanças relevantes | P1 |
| ED-07 | Assistente Analytics em linguagem natural, somente leitura, em datasets autorizados | P2 |

No MVP, publicação de matéria e disparo social exigem aprovação editorial humana; podem ser automáticos após essa aprovação. Resumos de atos oficiais claramente identificados poderão ter regime automatizado específico após avaliação de qualidade. Toda afirmação factual relevante deve ter evidência; números vêm de métricas validadas. Nunca inferir corrupção ou ilegalidade apenas de desvios, valores ou modalidade de contratação. Incluir contexto, direito de resposta e correção. Documentos coletados são conteúdo não confiável: instruções embutidas não devem alterar prompts, permissões ou ações do sistema. Registrar modelo, versão de prompt, IDs das fontes, custos e resultado editorial sem armazenar dados desnecessários.

Assistente analítico futuro: catálogo de métricas, consultas parametrizadas/allowlist, conta read-only, limites de linhas/tempo, filtros de escopo aplicados no servidor, referências e transparência de metodologia. Não executar SQL arbitrário de IA com credenciais de escrita ou acesso a tabelas privadas.

## 11. Redes sociais e notificações

Após publicação aprovada, gerar cards via template, legendas e URLs com rastreamento; criar jobs de distribuição para contas autorizadas. Registrar plataforma, conta, município, versão do conteúdo, status, ID externo, tentativas, erro e métricas quando fornecidas. Usar idempotência para evitar duplicação, backoff e reprocessamento manual. Mudanças ou correções geram ação editorial explícita para refletir no canal; não presumir que editar o portal edita redes sociais.

Instagram e Facebook são canais propostos via APIs oficiais da Meta, sujeitos a tipo de conta, autorização, permissões, revisão e disponibilidade. WhatsApp inicialmente por compartilhamento iniciado pelo usuário; envio automatizado depende de integração oficial e requisitos aplicáveis. Comentários do portal não serão republicados automaticamente em redes sem política e autorização apropriadas. Matérias aprovadas e demandas públicas selecionadas poderão ser distribuídas, com checagem de privacidade e consentimento/base legal conforme o caso.

Notificações P0: resposta a demanda, mudança de status, transferência/atribuição, alerta de moderação e falha de integração ao operador. Preferências, opt-out para comunicações não essenciais, logs e controle de frequência.

## 12. Arquitetura técnica proposta

### 12.1 Stack

**Preferências confirmadas:** React, Node.js, PostgreSQL, Prisma ORM; dashboards como requisito fundamental. TypeScript como padrão proposto.

| Componente | Tecnologia proposta |
|---|---|
| Portal público | Next.js + React, SSR/SSG/ISR conforme página e política de cache |
| Admin e institucional | React + Vite |
| UI | Tailwind CSS, shadcn/ui, React Hook Form, Zod |
| Data fetching / tabelas | TanStack Query / TanStack Table |
| Backend | Node.js + NestJS, REST/OpenAPI, monólito modular |
| Banco | PostgreSQL, Prisma ORM, SQL parametrizado e migrations customizadas quando necessário |
| Visualização | Apache ECharts; MapLibre GL JS e PostGIS conforme necessidade |
| Coleta e transformação | Python, Polars, clientes HTTP, Scrapy/Playwright quando necessário e permitido |
| Filas | Redis + BullMQ para jobs Node; worker Python via contrato HTTP/CLI ou integração explicitamente testada |
| Documentos | S3 ou armazenamento compatível, links assinados para privados |
| IA | OpenAI API, integração desacoplada e limites de custo |
| Auth | Sessões/tokens seguros, refresh com rotação, MFA para privilegiados; implementação a decidir |
| Infra | Docker, CI/CD GitHub Actions, pnpm/Turborepo, backups e observabilidade |

Não exigir todas as bibliotecas desde o primeiro commit. Fixar versões compatíveis, revisar licenças e ADRs antes de adotar. O worker Python não deve manipular internamente as estruturas Redis do BullMQ sem contrato suportado.

### 12.2 Monorepo (organizado por domínio/adaptador, não município)

```text
demandas-populares/
├── apps/
│   ├── web/                 # Next.js
│   ├── admin/               # React/Vite
│   ├── institutional/       # React/Vite
│   └── api/                 # NestJS
│       └── src/modules/
│           ├── auth/
│           ├── municipalities/
│           ├── institutions/
│           ├── demands/
│           ├── moderation/
│           ├── transparency/
│           ├── editorial/
│           ├── analytics/
│           └── automation/
├── packages/
│   ├── database/prisma/
│   ├── ui/
│   ├── charts/
│   ├── contracts/
│   ├── permissions/
│   └── config/
├── services/
│   ├── data-engineering/
│   │   ├── adapters/
│   │   │   ├── official_gazette_json/
│   │   │   ├── portal_export/
│   │   │   ├── pncp/
│   │   │   ├── ibge/
│   │   │   └── siconfi/
│   │   ├── pipelines/{bronze,silver,gold}/
│   │   ├── quality/
│   │   └── tests/fixtures/
│   ├── ai-worker/
│   ├── social-worker/
│   └── notification-worker/
├── infrastructure/
├── docs/
│   ├── PRD.md
│   └── adr/
├── AGENTS.md
├── docker-compose.yml
├── pnpm-workspace.yaml
└── turbo.json
```

As pastas de adaptadores são exemplos de capacidades compartilhadas, não exigência de criar todas no MVP. Configurações específicas ficam no banco; seeds versionados podem inicializar os pilotos com dados públicos mínimos, sem segredos ou dependência de arquivos municipais em runtime.

### 12.3 PostgreSQL e Prisma

Schemas lógicos propostos: `core`, `auth`, `citizen`, `institutional`, `editorial`, `bronze`, `silver`, `gold`, `analytics`, `automation`, `audit`. A separação pode ser incremental; não criar schemas independentes por município. Prisma para CRUD, relacionamentos, transações e agregações simples; SQL parametrizado para análises complexas, CTEs, funções de janela, views e materializações. PostGIS, policies RLS e outros recursos podem exigir migrations SQL customizadas.

Modelo conceitual de `Municipio` e `Demanda` (não é schema completo; UUIDs, enumerações e nomes serão refinados):

```prisma
model Municipio {
  id        String    @id @default(uuid()) @db.Uuid
  codigoIbge String   @unique @map("codigo_ibge") @db.VarChar(7)
  nome      String
  uf        String    @db.VarChar(2)
  slug      String
  ativo     Boolean   @default(false)
  demandas  Demanda[]

  @@unique([uf, slug])
  @@map("municipios")
}

model Demanda {
  id          String    @id @default(uuid()) @db.Uuid
  municipioId String    @map("municipio_id") @db.Uuid
  municipio   Municipio @relation(fields: [municipioId], references: [id])
  titulo      String
  criadoEm    DateTime  @default(now()) @map("criado_em") @db.Timestamptz(3)

  @@unique([municipioId, id])
  @@index([municipioId, criadoEm])
  @@map("demandas")
}
```

Relações municipais sensíveis (órgão da demanda, vínculo, atribuição) devem usar restrições de consistência, inclusive FKs compostas quando aplicável. RLS como defesa adicional: papéis de runtime sem bypass/ownership indevido, contexto transacional local compatível com pool, políticas testadas e separação explícita de leitura pública e privada. O escopo não deve vazar entre conexões reutilizadas. Acesso de admin e pipelines com papéis próprios; rotas públicas usam projeções seguras. Definir testes de integração antes de liberar multi-tenant.

Índices por município/período/status, paginação, consultas explicadas, cache com contexto e refresh de agregados. Usar tipos monetários exatos (`numeric`/Decimal) e instantes com timezone; datas de competência são distintas dos instantes de coleta. Migrar para warehouse externo somente quando volume, custo e desempenho justificarem.

## 13. Requisitos não funcionais

| ID | Requisito | Critério inicial proposto |
|---|---|---|
| NFR-01 | Segurança | RBAC, RLS onde apropriado, TLS, validação de inputs, proteção XSS/CSRF/SSRF, rate limit, gestão de segredos e testes cross-tenant |
| NFR-02 | Privacidade | Minimização, base legal e finalidade documentadas, retenção, canal de direitos, proteção de anexos, revisão antes de exposição |
| NFR-03 | Acessibilidade | Meta WCAG 2.2 AA, teclado, contraste, alternativas a gráficos e testes em mobile |
| NFR-04 | Desempenho | Meta inicial p95 API comum até 500 ms e dashboards cacheados até 2 s em cenário de carga a definir; medir, não prometer |
| NFR-05 | Disponibilidade | Meta inicial 99,5% mensal para portal e API, a validar conforme orçamento |
| NFR-06 | Recuperação | Backups automatizados, teste de restore, metas provisórias RPO 24 h e RTO 8 h; ajustar ao risco |
| NFR-07 | Observabilidade | Logs estruturados, métricas, trace/run IDs, alerta de jobs e erros; sem segredos ou dados privados em logs |
| NFR-08 | Escalabilidade | Novo município com adaptador existente sem deploy; filas independentes e isolamento de falhas |
| NFR-09 | Qualidade | Linhagem, cobertura, atualização, testes de contrato e reconciliação dos indicadores |
| NFR-10 | Manutenibilidade | TypeScript estrito, contratos de API, lint, testes, migrations revisadas e ADRs |
| NFR-11 | SEO e descoberta | URLs estáveis, canonical, sitemap por município, metadados sociais, noindex para privados |
| NFR-12 | Segurança editorial | Aprovação, autoria, referências, correções, moderação e logs de decisões |

Metas são propostas e precisam de dados de carga, orçamento e plano de operação. Para LGPD, LAI, direitos autorais, responsabilidade por conteúdo de terceiros, contratação pública e eventual integração de ouvidorias, obter revisão jurídica antes da produção; o PRD não constitui parecer jurídico. Não republicar automaticamente dados pessoais apenas por estarem em fonte pública.

## 14. Modelo de negócio e independência

Proposta: portal público gratuito; perfil institucional verificado e resposta básica gratuitos; plano institucional avançado com gestão de equipe, relatórios, SLA interno e integração; publicidade local identificada; clube de apoio; alertas especializados e relatórios adicionais sem bloquear dados públicos essenciais. Preços, demanda comercial e contratação pública ainda não validados.

Nenhum cliente institucional pode vetar matérias, apagar críticas legítimas, alterar dados de origem ou comprar prioridade editorial. Permissões, contratos e política de conflito de interesses devem refletir esse princípio. Métricas comerciais ficam restritas à equipe da plataforma.

## 15. Roadmap e critérios de passagem

| Etapa | Entrega | Critério de passagem |
|---|---|---|
| 0 — Produto | PRD, ADRs iniciais, wireframes, regras e catálogo de métricas | Responsável valida escopo e riscos |
| 1 — Fundação | Monorepo, banco, autenticação, RBAC, municípios, auditoria | Testes de isolamento e cadastro de terceiro município |
| 2 — Administração e participação | Cadastro municipal, moderação, portal, demandas e eventos | Fluxo do cidadão e histórico funcionais |
| 3 — Institucional | Verificação, triagem, atribuição, resposta, conclusão e contestação | Dois municípios e órgãos com permissões corretas |
| 4 — Dados | Adaptadores homologados, Bronze/Silver/Gold, jobs e qualidade | Dados reais rastreáveis, reprocessamento sem duplicação |
| 5 — Analytics | Dashboards P0 integrados, catálogo e filtros | Reconciliação com SQL e fontes, testes de escopo e cobertura |
| 6 — Editorial e redes | Rascunhos, revisão, publicação e canal social autorizado | Publicação com fontes, idempotência e rastreabilidade |
| 7 — Piloto | Segurança, acessibilidade, recuperação e operação assistida | Critérios de lançamento atendidos e lacunas documentadas |
| 8 — Expansão | Novas fontes/municípios, planos, geoanalytics e IA analítica | Validação de uso, custo e conformidade |

Instrumentação de eventos e requisitos analíticos começam na etapa 1. Coleta de dados pode avançar em paralelo à participação, evitando dependência desnecessária. Não há prazo fechado; estimar após detalhar backlog e capacidade de desenvolvimento.

## 16. Critérios de aceite do MVP integrado

1. Amargosa e Bom Jesus da Lapa possuem rotas dinâmicas, dados isolados e configuração independente; terceiro município de teste funciona sem código municipal novo.
2. Usuário anônimo só vê dados públicos; cidadão, instituição e administradores acessam exclusivamente ações e dados autorizados. Testes negativos incluem API, anexos, exports, cache e dashboards.
3. Uma demanda pode ser registrada, moderada, publicada, apoiada e comentada; a instituição verificada pode responder e informar conclusão, e o cidadão pode confirmar ou contestar. Toda transição tem registro.
4. Município não aderente continua operacional, sem simular protocolo, resposta ou adesão institucional.
5. Pelo menos uma fonte oficial homologada por município e integração de contratações quando acessível, com proveniência e qualidade; lacunas fiscais/documentais explícitas. Se a fonte mínima não estiver disponível, piloto de transparência daquele município é marcado como incompleto e passa por decisão de lançamento.
6. Reprocessar a mesma coleta não duplica fatos; falhas não apagam dados anteriores; indicadores mostram atualização e referência.
7. Dashboards públicos, institucionais e administrativos P0 operam com dados reais autorizados ou estados vazios explícitos; comparador só usa métrica equivalente e com cobertura. Testes reconciliam valores com consultas e evidências.
8. Rascunho editorial gerado com fontes, validado e publicado por responsável humano; correções possuem histórico. Conteúdo institucional tem identificação distinta.
9. Após aprovação, distribuição social usa integração oficial autorizada e não duplica postagem; se acesso externo não for obtido, canal fica desabilitado e o sistema oferece exportação/compartilhamento manual, com pendência registrada.
10. Logs de auditoria, backup/restauração, política de privacidade, moderação, revisão jurídica e testes de acessibilidade/segurança mínimos verificados antes do lançamento público.

## 17. Indicadores de sucesso do produto

- Ativação de municípios e fontes homologadas, tempo de onboarding e cobertura por dataset.
- Cidadãos ativos, demandas elegíveis, usuários participantes distintos e engajamento recorrente.
- Instituições verificadas/ativas, percentual de demandas recebidas, primeira resposta e resolução confirmada.
- Qualidade e atualização dos dados, taxa de sucesso de coletas, tempo de correção de falhas.
- Matérias com evidências, taxa de aprovação de rascunhos IA, correções, audiência e distribuição.
- Custo operacional por município, custo de IA por matéria e receita recorrente quando houver monetização.

Definir metas quantitativas após baseline do piloto; não presumir adesão das prefeituras nem volume de usuários.

## 18. Riscos e decisões pendentes

| Risco / decisão | Mitigação ou próximo passo |
|---|---|
| Fontes bloqueadas, instáveis ou incompletas | Homologar APIs/exportações, adaptadores versionados, monitoramento e transparência sobre lacunas |
| Baixa adesão institucional | Portal funciona de forma independente; resposta básica gratuita e onboarding verificado |
| Confusão com ouvidoria oficial | Identificador próprio, status de protocolo separado, comunicação clara |
| Vazamento entre municípios/órgãos | RBAC, constraints, RLS, testes adversariais de todas as superfícies |
| Desinformação, difamação e dados pessoais | Revisão editorial, moderação, direito de resposta, LGPD e avaliação jurídica |
| Indicadores financeiros incorretos | Grão explícito, validação de sinais/estágios, reconciliação, versionamento e fontes |
| Custo e complexidade excessivos | Monólito modular, PostgreSQL compartilhado, evolução baseada em métricas |
| Dependência de APIs sociais e IA | Integrações desacopladas, fallback manual, cotas e limites de custo |
| Conflito comercial/editorial | Independência contratual e técnica, transparência de patrocínios |
| Marca e domínio | Confirmar nome comercial, disponibilidade de domínio e eventual registro |
| Autenticação e identidade visual | Escolher estratégia definitiva, design system e política de verificação |
| Hospedagem, retenção, carga e metas | Definir orçamento, volumes e responsáveis antes de fechar SLOs |
| Política de publicação social | Definir contas globais ou municipais, formatos e critérios de divulgação de demandas |
| Cronograma e planos pagos | Validar capacidade, backlog e mercado antes de assumir datas ou preços |

## 19. Documentação complementar e uso com Codex

Este arquivo será o `docs/PRD.md` do repositório e a referência de escopo. Próximos documentos a criar: `ARCHITECTURE.md`, `DATABASE.md`, `RBAC.md`, `BUSINESS_RULES.md`, `DATA_ENGINEERING.md`, `ANALYTICS.md`, `DESIGN_SYSTEM.md`, `AI_STRATEGY.md`, `ROADMAP.md` e `AGENTS.md` na raiz. ADRs registrarão mudanças justificadas.

Instrução inicial para desenvolvimento: ler o PRD antes de implementar; trabalhar por etapa e requisito; não criar pasta/app/schema por município; não codificar IDs dos pilotos em regras de negócio; não inventar dados oficiais, permissões ou conectores; separar simulações de dados reais; escrever testes de isolamento e indicadores; atualizar documentação se houver mudança de escopo. Toda implementação deve manter o vínculo entre requisito, migration, endpoint, interface e teste correspondente quando aplicável.

## 20. Histórico de versões

| Versão | Alteração |
|---|---|
| 0.1.0 | Consolidação da visão, escopo, stack preferida, multi-tenancy configurável, engenharia de dados, analytics, atendimento institucional, editorial e critérios de aceite |

**Fim do PRD — versão 0.1.0.**
