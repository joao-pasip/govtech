# Demandas Populares — RBAC e autorização

Versão 0.1.0 | 2026-12-01 | Proposta. Referências: [PRD](PRD.md) §4, [DATABASE](DATABASE.md), [BUSINESS_RULES](BUSINESS_RULES.md).

## 1. Modelo

RBAC define ações; regras de escopo e atributo restringem recursos (ABAC). Negar por padrão. Um usuário possui identidade global e pode ser cidadão em qualquer município e representante em vários, mediante vínculos separados. Um papel não concede acesso a outro município, órgão, instituição ou dados privados automaticamente. O escopo efetivo é interseção entre vínculo válido, permissão, instituição verificada, município, recurso e estado. Não somar ações de vínculos distintos para criar um privilégio inexistente. Grants globais explícitos, temporários quando possível. Não existe conta compartilhada de secretaria.

Escopos: PÚBLICO (projeção publicada), PRÓPRIO (autor/solicitante), ATRIBUÍDO (demanda e atendente autorizados), ÓRGÃO (inclui subórgãos só se declarado), INSTITUIÇÃO (não inclui Câmara por padrão), MUNICÍPIO (autorização específica e limites entre instituições), GLOBAL (equipe plataforma). A leitura de uma página pública em outro município é permitida a todos; acesso privado e mutação exigem autorização específica.

## 2. Catálogo de papéis

| Papel | Escopo normal | Responsabilidade |
|---|---|---|
| VISITANTE | Público | Navegar, pesquisar, compartilhar |
| CIDADAO | Próprio + público | Criar, apoiar, comentar, denunciar, acompanhar, avaliar |
| REPRESENTANTE | Órgão | Responder publicamente em nome do órgão verificado |
| ATENDENTE | Atribuído | Responder, registrar andamento e evidência |
| COORDENADOR | Órgão | Distribuir, acompanhar, transferir conforme autorização |
| GESTOR_ORGAO | Órgão | Indicadores e gestão dos atendimentos |
| OUVIDOR | Instituição/municipal autorizado | Triagem e roteamento entre órgãos habilitados |
| GESTOR_MUNICIPAL | Município autorizado | Indicadores consolidados; não dá acesso irrestrito a relatos privados |
| AUDITOR_INSTITUCIONAL | Instituição/órgão | Consulta de auditoria e dados permitidos, sem mutação |
| COMUNICACAO_INSTITUCIONAL | Instituição/órgão | Comunicados e respostas públicas autorizadas |
| MODERADOR | Municípios atribuídos/global explícito | Conteúdo, denúncias, recursos, proteção de privacidade |
| REDATOR | Municípios atribuídos | Rascunhos, evidências, sugestões |
| EDITOR | Municípios atribuídos/global explícito | Revisar, aprovar, publicar, corrigir |
| OPERADOR_DADOS | Fontes/municípios atribuídos | Configuração, coleta, qualidade e reprocessamento |
| ADMIN_GLOBAL | Global explícito | Configuração, vínculos, verificação, operação; não herda automaticamente editor/moderador |
| AUDITOR_PLATAFORMA | Global explícito | Ler trilhas autorizadas, sem mutação |

Papéis adicionais são propostas a validar. Atribuir por menor privilégio. Em equipes pequenas a mesma pessoa pode acumular papéis explicitamente, mas aprovação independente é necessária para conteúdo de alto risco, concessão de privilégios globais e exceções sensíveis.

## 3. Matriz de permissões

`✓` somente no escopo do papel; `—` não concedido. As regras de negócio e verificações de recurso continuam obrigatórias. Papéis omitidos não recebem permissão por inferência.

| Permissão | Papéis autorizados / condição |
|---|---|
| public.read | Todos; projeção publicada |
| demand.create | CIDADAO autenticado |
| demand.read_own | CIDADAO autor |
| demand.support / comment.create / content.report | CIDADAO; alvo publicado, conta ativa |
| demand.edit_own | CIDADAO autor; versão pré-publicação ou solicitação de correção |
| demand.confirm / demand.contest / demand.rate | CIDADAO autor; ciclo elegível |
| demand.read_private | Autor; ATENDENTE atribuído; COORDENADOR/GESTOR_ORGAO/OUVIDOR no escopo necessário; MODERADOR para revisão autorizada |
| demand.triage | OUVIDOR, COORDENADOR no escopo |
| demand.assign | COORDENADOR, OUVIDOR no escopo |
| demand.transfer | OUVIDOR, COORDENADOR com destino autorizado |
| demand.reply_public | REPRESENTANTE, ATENDENTE atribuído, COORDENADOR, GESTOR_ORGAO, OUVIDOR, COMUNICACAO_INSTITUCIONAL; vínculo verificado |
| demand.reply_private | ATENDENTE atribuído, COORDENADOR, OUVIDOR autorizados; destinatário definido |
| demand.progress / demand.report_completion | ATENDENTE atribuído, COORDENADOR, GESTOR_ORGAO, OUVIDOR no escopo |
| demand.close_without_resolution | OUVIDOR/COORDENADOR autorizado, justificativa e notificação |
| protocol.register | OUVIDOR ou operador da plataforma com grant específico; evidência obrigatória |
| institutional.announcement.write | COMUNICACAO_INSTITUCIONAL, GESTOR_ORGAO autorizado |
| institutional.analytics.read | COORDENADOR, GESTOR_ORGAO, OUVIDOR, GESTOR_MUNICIPAL, AUDITOR_INSTITUCIONAL; dados agregados no escopo |
| institutional.audit.read | AUDITOR_INSTITUCIONAL; somente registros permitidos e redigidos |
| institutional.invite | GESTOR_ORGAO/OUVIDOR se delegação explícita; ADMIN_GLOBAL para onboarding |
| moderation.review / moderation.resolve_report | MODERADOR; decisão motivada |
| moderation.appeal_review | MODERADOR distinto do revisor original quando possível |
| editorial.draft | REDATOR, EDITOR |
| editorial.approve / publish / correct | EDITOR; versão exata, evidência, regra de revisão independente |
| social.approve_distribution | EDITOR; somente conteúdo publicado/aprovado |
| source.configure / source.test / source.retry | OPERADOR_DADOS; fontes autorizadas, parâmetros validados |
| analytics.admin.read | OPERADOR_DADOS (dados operacionais), EDITOR (editorial) ou grant global granular |
| municipality.manage / institution.verify / membership.revoke | ADMIN_GLOBAL com grants respectivos |
| roles.grant_global | Grant especial de segurança, aprovação independente e MFA |
| audit.global.read | AUDITOR_PLATAFORMA ou grant específico |

Instituições jamais recebem `moderation.review`, `editorial.publish` ou alteração de métricas por vínculo institucional. Usuário com outro papel editorial precisa agir em contexto separado, declarar conflito e cumprir revisão independente. Admin comercial não controla moderação. Exportação exige permissão adicional de export e mesmos filtros/grants; acesso a anexos deriva do recurso e finalidade.

A autorização de `moderation.review` exige uma concessão municipal explícita e vigente, conta ativa e verificada e MFA registrado nos últimos 15 minutos na sessão. A checagem e a decisão ocorrem na mesma transação. A escolha de 15 minutos vale para esta operação e deve ser validada com o fluxo de login. A rota administrativa exige `ADMIN_ORIGIN`, valida a origem do POST e aceita a sessão pelo cookie `__Host-demandas-sessao`. A emissão desse cookie após login e MFA e o gerenciamento das concessões permanecem pendentes.

A fila administrativa usa a mesma verificação de sessão, MFA e concessão municipal antes de retornar relatos pendentes. A consulta usa paginação e `Cache-Control: no-store`. O estado da sessão apresenta somente os municípios com concessão vigente enquanto o MFA estiver recente.

## 4. Implementação de autorização

Guard autentica, resolve contexto municipal, valida vínculo ativo e verificado; policy service recebe ator, ação, recurso carregado e contexto. O repository sempre restringe por M e, quando privado, por órgão/autor/atribuição. Identificador do recurso não é segredo. Se usuário trocar o contexto de painel, renovar seleção e invalidar dados/cache de escopo anterior. Frontend oculta ações proibidas para UX, não como segurança.

Pseudocódigo:

```ts
const scope = await resolveAuthorizedScope(session, municipalityId, membershipId);
const demand = await demandRepo.findScoped(scope, demandId);
await policy.assert(scope, 'demand.reply_private', demand);
return txWithTenant(scope.municipalityId, async tx => {
  // Revalidar estado, vínculo e versão para evitar TOCTOU.
  // Persistir resposta, evento e outbox na mesma transação.
});
```

RLS por município é segunda camada, não substitui autorização por vínculo. Projeções públicas e papéis de DB separados; cache, exports, notificações, WebSocket futuro, arquivos, IA e jobs devem aplicar mesma fronteira. Consultas agregadas pequenas podem reidentificar; aplicar supressão e impedir differencing quando necessário (ANALYTICS). Não confiar em claims de papel sem validar validade/revogação; invalidar sessões/grants em alterações críticas.

A política de analytics agregado em `packages/permissions/analytics-institucional.ts` exige correspondência explícita de município e escopo de agregação. O serviço de banco `autorizarAnalyticsInstitucional` consulta a sessão, define o contexto local da transação e aplica a política ao vínculo persistido. A tabela de vínculos tem RLS para o papel restrito `demandas_analytics_leitura`. O endpoint HTTP, os papéis para consulta de sessões e os datasets privados permanecem pendentes.

## 5. Identidade e ciclo institucional

Cadastro e verificação de e-mail; sessão segura, revogável, MFA para privilégios administrativos/institucionais sensíveis. Convite contém escopo e papel, emissor autorizado, expiração curta, token armazenado como hash, uso único. Verificação institucional: comprovar autoridade por contato oficial/documento autorizado e confirmação independente; registrar decisão, validade e revisor; guardar evidência privada. Selo só para vínculo/instituição ativos. Revogar vínculo em desligamento, mudança de função, expiração ou suspeita; invalidar sessão/claims e acesso a arquivos. Nunca conceder papel por domínio de e-mail isoladamente. Rotina de revisão de privilégios e auditoria de concessões; sem admin padrão em produção. Recuperação de conta e MFA exigem processo seguro e auditado.

## 6. Testes obrigatórios

| Caso | Resultado esperado |
|---|---|
| Atendente de Amargosa muda URL para demanda privada de BJL | 403/404 sem vazamento |
| Dois órgãos do mesmo M tentam ler demanda restrita não atribuída | Negado |
| Usuário de dois vínculos combina ação de um com escopo do outro | Negado |
| Visitante consulta notícia pública dos dois municípios | Permitido |
| Instituição tenta excluir comentário crítico ou matéria | Negado, auditoria |
| Vínculo suspenso com sessão antiga | Negado imediatamente conforme política de revogação |
| Convite expirado/reutilizado ou papel acima do emissor | Negado |
| Export, cache, IA e URL de anexo acessados fora de escopo | Negado, nenhum dado exposto |
| RLS sem contexto ou após reutilização de conexão | Sem acesso privado indevido |
| Admin sem grant editorial tenta publicar | Negado |
| Worker recebe job com M incompatível com fonte | Rejeitado e sinalizado |

Teste automatizado unitário de policies e integração com PostgreSQL real para FKs/RLS; cobrir allow e deny, inclusive ações em lote. Auditar ator, ação, escopo, alvo, decisão e correlação sem armazenar tokens ou texto privado. Revisar matriz antes de piloto e após qualquer nova permissão.
