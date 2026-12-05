# Checklist de desenvolvimento

Atualizado em 2026-12-03. Os IDs correspondem ao [roadmap](ROADMAP.md). Os itens marcados correspondem às entregas descritas em cada linha. Uma história pode ter uma parte implementada e outra em aberto.

## Fundação e acesso

- [x] **FND-01** Workspace TypeScript com portal, API, Admin e Institucional, Docker Compose e workflow de CI.
- [x] **FND-02** PostgreSQL 17 com Prisma, doze migrations e seed idempotente dos pilotos e das categorias iniciais. Os pilotos estão em rascunho na base principal. Um terceiro município sintético foi usado nos testes.
- [x] **FND-03, FND-04** Modelos de conta e identidade, sessões com expiração e revogação, vínculos de analytics, política por município e órgão e RLS inicial dos vínculos.
- [x] **FND-03, FND-04, DEM-02** Serviço interno para decidir moderação com concessão municipal vigente e MFA recente. O teste cobre ausência de concessão, MFA ausente ou antigo, tentativa entre municípios e revogação.
- [x] **FND-04, DEM-02** Rota administrativa protegida por origem e sessão, ativada somente com banco configurado e origem administrativa explícita.
- [x] **FND-03** Emissor interno de sessão de moderador por identidade vinculada e MFA recente. API de consulta e encerramento da sessão administrativa.
- [x] **FND-03** Admin consulta a sessão pela mesma origem, mostra validade e MFA e oferece encerramento para sessões ativas.
- [x] **DEM-02** Admin autenticado consulta a fila paginada de relatos pendentes nos municípios concedidos. O texto do relato fica disponível na consulta privada de revisão.
- [x] **DEM-02** O Admin envia decisões de publicação ou rejeição usando a versão exibida. Uma revisão atrasada exige atualizar a fila. Após uma decisão, a fila é consultada novamente.
- [x] **FND-05** Auditoria e outbox para a revogação de vínculos. Registro de demanda com idempotência. Reserva de eventos com expiração e retentativa.
- [ ] **FND-01, FND-02** Confirmar execução da CI no GitHub com pnpm em instalação limpa e acompanhar a evolução das migrations.
- [ ] **FND-03, FND-04** Integrar login, verificação de conta, recuperação, MFA, convites, cookies e permissões aos endpoints. Completar os papéis de banco e os testes de isolamento para consultas privadas, cache, arquivos e exports.
- [ ] **FND-05** Implementar o despachante contínuo, os consumidores idempotentes e o acompanhamento de falhas da fila.

## Portal, cadastro municipal e demandas

- [x] **PUB-01A** Portal com catálogo dinâmico, seletor de municípios, rotas municipais e navegação por assunto em transparência.
- [x] **ADM-01A, ADM-02A** Estrutura inicial de municípios, configurações, instituições, órgãos e categorias. O Admin em prévia exibe os dados territoriais dos pilotos.
- [x] **DEM-01, DEM-04** Registro textual transacional. Na demonstração, o formulário grava um relato fictício em moderação, retorna o identificador da plataforma e oferece acompanhamento no município correto.
- [x] **DEM-04** O acompanhamento de demonstração mostra o envio e as decisões de moderação com data e motivo público. A consulta autenticada de backend verifica a autoria e o município.
- [x] **DEM-04** Publicação ou rejeição gera um aviso para o autor na mesma transação. A prévia exibe o aviso e permite marcá-lo como lido.
- [x] **DEM-04** A prévia de Meus relatos lista os envios da conta sintética por município, com estado e avisos não lidos. O serviço autenticado de listagem restringe os resultados à autoria da sessão e ao município consultado.
- [x] **DEM-04** A conta consulta relatos e avisos pela API autenticada. O portal exibe avisos não lidos e permite marcá-los como lidos. A API tem testes com contas distintas e escopo municipal.
- [x] **DEM-04, PUB-10** O detalhe público exibe datas de publicação registradas na auditoria. O histórico do autor inclui recebimento e decisão de moderação em uma consulta privada.
- [x] **DEM-03** Lista e detalhe públicos com filtro por categoria e paginação. Demandas pendentes ficam fora das consultas públicas.
- [x] **DEM-03** Apoio único e reversível no banco, contagem no detalhe público e botões de apoio na prévia PostgreSQL.
- [x] **DEM-03** Comentários de demandas com envio idempotente e estado pendente. O detalhe consulta comentários publicados com paginação, e a prévia permite enviar texto sintético.
- [x] **DEM-03** API e formulários do portal para apoio reversível e envio de comentários por cidadãos autenticados. A API foi verificada no PostgreSQL e as ações do portal com sessão e respostas HTTP simuladas. A validação com login real depende do provedor de identidade.
- [x] **DEM-02, DEM-03** A prévia e o Admin autenticado oferecem fila de comentários pendentes. Publicação ou rejeição registra motivo e auditoria. A fila privada exige sessão com MFA recente e concessão de moderação no município.
- [x] **DEM-02, DEM-03** Portal autenticado envia denúncia de relato ou comentário publicado. A fila privada do Admin permite decidir procedência ou arquivamento com trilha de auditoria e sem exibir a identidade do denunciante.
- [ ] **PUB-01A** Metadados, URLs canônicas, sitemap, indexação de páginas públicas e verificações completas de acessibilidade.
- [ ] **ADM-01A, ADM-02A** Cadastro, edição, prévia e ativação municipal pelo Admin. Completar localidades, hierarquia institucional e encaminhamento por categoria. Validar a ativação de outro município pela interface.
- [ ] **DEM-01** Envio autenticado de relatos reais e anexos com validação, armazenamento e proteção de acesso.
- [x] **DEM-02** Fila de revisão na demonstração, publicação e rejeição com motivo, auditoria e atualização do acompanhamento. A aprovação atualiza a lista e o indicador do município correto.
- [x] **FND-03, PUB-07** Emissão interna de sessão de cidadão para identidade vinculada e saída da conta no portal, com revogação testada pelo HTTP.
- [x] **FND-03** Início e callback de login testados com adaptador simulado, com transação vinculada ao navegador, state, nonce, PKCE e exigência de MFA para emissão administrativa. Ativação depende do adaptador OIDC e da configuração do provedor.
- [ ] **DEM-02** Validar login de moderador com provedor real e implementar restrição, recursos e proteção de dados na publicação de relatos reais.
- [ ] **DEM-03, DEM-04** Validar apoio, comentários, denúncias e acompanhamento com login real. Integrar ao histórico e aos avisos os eventos institucionais quando o fluxo de atendimento estiver disponível.

## Atendimento e indicadores

- [x] **GOV-01A, ANA-03** Painel institucional em prévia com seleção de município, caixa de entrada e indicadores em estado de indisponibilidade.
- [x] **ANA-01, ANA-02** Dashboard público consulta a API e o PostgreSQL na demonstração. Mostra o total de relatos atualmente publicados, a distribuição por categoria, o período selecionado e a origem da contagem.
- [ ] **GOV-01A a GOV-04A** Integrar caixa de entrada, triagem, atribuição, transferência, respostas, conclusão, confirmação e contestação. Completar perfis verificados e comunicados.
- [ ] **ANA-01 a ANA-05** Ampliar o catálogo de métricas e completar séries, coortes, dashboards operacionais e institucionais, indicadores fiscais e comparações com cobertura e metodologia verificadas.

## Fontes, editorial e lançamento

- [ ] **DAT-01** Homologar as fontes oficiais dos dois pilotos, com formatos, limites, licença e cobertura documentados.
- [ ] **DAT-02 a DAT-05** Implementar coleta agendada, Diário Oficial, PNCP, fontes fiscais, normalização, qualidade, linhagem e reprocessamento.
- [ ] **ED-01A, ED-02A** Implementar redação e revisão editorial com versão, fontes e aprovação humana. Integrar o apoio de IA e a validação de evidências.
- [ ] **SOC-01** Preparar distribuição e histórico, com canal autorizado ou fluxo manual.
- [ ] **REL-01, REL-02** Validar operação em staging, segurança, acessibilidade, privacidade, backup e restauração. Rodar o piloto e aprovar os critérios de lançamento do PRD.

## Próxima entrega

**FND-03 e DEM-02 — Login do cidadão e dos moderadores.** Escolher o provedor de teste, integrar a validação OIDC e ativar as rotas de login. Os testes com provedor simulado passam pelo callback HTTP, pela emissão no PostgreSQL e pelo encerramento das sessões. O fluxo administrativo comprova MFA recente e concessão municipal. A instalação de `openid-client` continua dependente de acesso ao registro npm.

## Verificações desta revisão

- [x] Lint, checagem de tipos, build da API e onze testes automatizados executados localmente.
- [x] Sete testes de integração executados com Prisma e PostgreSQL na base de testes, incluindo login com provedor simulado.
- [x] As três interfaces locais e as duas APIs responderam por HTTP.
- [x] A versão anterior deste ponto de retomada está na branch `main` do GitHub. O Git local lista apenas `.env.example` entre os arquivos de ambiente verificados.

## Retomar localmente

- **Ponto de retomada de 04/12/2026.** A meta dos itens 1 a 4 está bloqueada na ativação do login real. O callback, a emissão e a revogação de sessões passaram com provedor simulado e PostgreSQL. O ambiente consultado ainda não tinha configuração OIDC e o registro npm retornou `EACCES` ao consultar `openid-client`.
- **Primeira próxima etapa.** Confirmar o emissor OIDC de teste e a política de MFA dos moderadores, resolver o acesso à dependência, conectar o adaptador ao servidor e validar os logins de cidadão e moderador no navegador. Configurar credenciais somente no ambiente local.
- **Após o login.** Validar com sessões emitidas pelo provedor o apoio e sua reversão, comentário e moderação, denúncia e auditoria, histórico e avisos em Meus relatos. Conferir o isolamento entre contas e municípios e atualizar o aceite dos itens 1 a 4.
- **Etapa seguinte do roadmap.** Fluxo institucional, dashboards dos pilotos e validação integrada no navegador.
- Portal na porta `3000`, API de demonstração na `3001`, Admin na `5173` e Institucional na `5174`. A API adicional na porta `3002` consulta a base principal.
- `demandas_previa_test` é a base de demonstração. `demandas_integracao_test` é a base de testes. As credenciais ficam no `.env` local.
- Instruções de execução no [README](../README.md) e rotas públicas no [OpenAPI](openapi.yaml).
