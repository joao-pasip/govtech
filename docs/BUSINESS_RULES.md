# Demandas Populares — Regras de negócio

Versão 0.1.0 | 2026-12-01 | Proposta. Escopo: [PRD](PRD.md) §§3–7, 10–11; autorização: [RBAC](RBAC.md).

## 1. Municípios e instituições

**RN-MUN-01** Município identificado por código IBGE e slug único na UF. Criação em RASCUNHO; ativação após prévia, teste de rotas, módulos e qualidade. Suspensão desativa novas operações e jobs conforme política, preserva histórico e URLs com mensagem apropriada. Não excluir cidade com registros dependentes.

**RN-MUN-02** Cada instituição mantém hierarquia real e verificação independente; Câmara não recebe ordens da prefeitura por configuração implícita. Categoria global mapeada a órgão(s) local(is) com prioridade; ambiguidade vai à triagem, nunca inventar destinatário. Categoria sem órgão é permitida.

**RN-MUN-03** Portal permanece ativo sem adesão institucional. Fonte indisponível ou recurso desativado deve mostrar lacuna; não preencher com dado fictício. Cadastro novo sem código quando adaptador existente. Alterações de configuração auditadas e reversíveis.

## 2. Cadastro e publicação de demandas

**RN-DEM-01** Usuário autenticado e ativo seleciona M, categoria, título, descrição, localidade opcional e anexos. Validar campos, rate limit, MIME real, tamanho e scan. Limites propostos para teste: título 120 caracteres, descrição 5.000, 5 anexos de até 10 MB; ajustar acessibilidade/custo. Remover EXIF de imagens publicáveis e revisar dados de terceiros. Identificador da plataforma não é protocolo oficial.

**RN-DEM-02** Nasce `PENDENTE_MODERACAO / NAO_ENCAMINHADA / ABERTA`. Moderação pode publicar, restringir, rejeitar ou arquivar, registrando motivo e recurso. Conteúdo com dados de saúde, menores, endereços residenciais, risco ou acusações pessoais não é publicação automática. Orientar canal apropriado; não oferecer emergência ou canal sigiloso oficial sem capacidade. Evitar coletar dados desnecessários.

O registro textual inicial verifica sessão, município ativo e categoria ativa. A chave de registro pertence ao autor e ao município. Repetir o mesmo conteúdo recupera o identificador da plataforma e reutilizar a chave com conteúdo diferente gera conflito. O evento de abertura é persistido na mesma transação e carrega somente os identificadores do envelope. O envio de relatos reais, os anexos e o acesso de moderadores pelo login seguem pendentes.

O acompanhamento do autor consulta a demanda usando sessão, município e identificador da plataforma. O histórico privado do autor expõe o recebimento e as decisões de moderação com data e motivo público. A lista da conta mostra avisos não lidos e o detalhe permite marcá-los como lidos. A prévia usa a mesma projeção para a conta sintética.

O detalhe público exibe data e tipo dos últimos 50 eventos de publicação de uma demanda atualmente publicada em município ativo. Identidade do moderador, identificador da requisição e outros dados da auditoria ficam na trilha privada.

**RN-DEM-03** Sugestão de duplicidade por categoria/localidade e similaridade; cidadão pode apoiar demanda existente. Não fundir automaticamente. Moderador vincula duplicata, preserva histórico e motivo; métricas excluem duplicata invalidada segundo catálogo. Alteração do relato após publicação cria versão/correção; instituição nunca edita relato original.

**RN-DEM-04** Apoio único por usuário/demanda, reversível e idempotente. Comentários em demanda ou matéria publicada, com denúncia, moderação e status. Não transferir comentários automaticamente às redes sociais. Contadores incluem somente interações válidas; excluir spam, teste e ações revogadas conforme definição. Não exibir identidade privada.

O apoio exige demanda publicada de município ativo e conta ativa e verificada. A operação define o estado desejado, de modo que repetir apoiar ou desfazer conserva o resultado. O detalhe mostra apenas o total de apoios ativos de contas ativas e verificadas. A escrita pela interface está disponível na demonstração com uma conta sintética isolada.

O comentário inicial aceita até mil caracteres e nasce pendente. A chave de envio é escopada por município, demanda e autor. O evento de criação é gravado sem o texto na mesma transação. O detalhe expõe só comentários publicados, com texto e data, enquanto a demanda e o município estiverem públicos. A demonstração aceita somente o texto sintético predefinido.

O portal encaminha o cookie de sessão à API de participação pelo servidor, usando `CIDADAO_API_URL`. API e portal usam o mesmo `PORTAL_ORIGIN` para as operações de escrita. Visitantes sem sessão podem consultar os comentários publicados e a contagem pública de apoios.

A denúncia de conteúdo recebe um motivo de catálogo. Cada cidadão pode ter uma denúncia pendente por alvo. A fila exige concessão municipal e MFA recente, preserva a identidade do denunciante e apresenta o conteúdo alvo. Procedência e arquivamento encerram a triagem com auditoria. Restrição de conteúdo segue o fluxo de moderação correspondente.

## 3. Três eixos independentes de estado

| Eixo | Estados |
|---|---|
| Visibilidade | PENDENTE_MODERACAO, PUBLICADA, RESTRITA, REJEITADA, ARQUIVADA |
| Encaminhamento | NAO_ENCAMINHADA, ENCAMINHADA, RECEBIMENTO_CONFIRMADO, PROTOCOLO_OFICIAL_REGISTRADO, FALHA_ENCAMINHAMENTO |
| Atendimento | ABERTA, EM_TRIAGEM, ATRIBUIDA, EM_ATENDIMENTO, AGUARDANDO_INFORMACAO, CONCLUSAO_INFORMADA, RESOLVIDA_CONFIRMADA, REABERTA, ENCERRADA_SEM_RESOLUCAO |

Cada transição tem ator, timestamp, motivo quando necessário, versão e evento. Não deduzir protocolo pelo atendimento nem resolução pela publicação. Atualizar estado + evento + outbox em transação; usar versão otimista e idempotência.

### 3.1 Visibilidade

| De | Para | Ator/condição |
|---|---|---|
| PENDENTE_MODERACAO | PUBLICADA / RESTRITA / REJEITADA | Moderador, política e evidência |
| PUBLICADA | RESTRITA / ARQUIVADA | Moderador, motivo legítimo, preservar trilha |
| RESTRITA / REJEITADA / ARQUIVADA | PENDENTE_MODERACAO | Recurso aceito ou nova revisão autorizada |

A instituição pode denunciar conteúdo, não retirá-lo. Arquivar não equivale a resolver. Restrição remove acesso público a anexos, busca, caches e exports; alertar editorial caso publicação anterior tenha conteúdo afetado. Recurso analisado por revisor distinto quando possível.

### 3.2 Encaminhamento

| De | Para | Condição |
|---|---|---|
| NAO_ENCAMINHADA / FALHA_ENCAMINHAMENTO | ENCAMINHADA | Envio comprovado a canal/órgão, autorização quando necessária |
| NAO_ENCAMINHADA / ENCAMINHADA | FALHA_ENCAMINHAMENTO | Falha registrada, não simular recebimento |
| ENCAMINHADA | RECEBIMENTO_CONFIRMADO | Confirmação institucional/canal registrada |
| ENCAMINHADA / RECEBIMENTO_CONFIRMADO | PROTOCOLO_OFICIAL_REGISTRADO | Identificador oficial + canal + evidência |

Registro de protocolo não pode ser apagado por reencaminhamento; manter tentativas e protocolos históricos, estado atual derivado. Recepção direta no painel pode registrar envio e recebimento na mesma transação com eventos distintos. Prazos internos são metas; prazo legal depende de protocolo/canal/regime e deve ser validado juridicamente. Não iniciar relógio legal só pela postagem.

### 3.3 Atendimento

| De | Para | Ator/condição |
|---|---|---|
| ABERTA / REABERTA | EM_TRIAGEM | Ouvidor/coordenador autorizado |
| EM_TRIAGEM | ATRIBUIDA | Órgão/responsável válido no M, categoria e escopo |
| ATRIBUIDA | EM_ATENDIMENTO | Atendente autorizado |
| EM_ATENDIMENTO | AGUARDANDO_INFORMACAO | Solicitação clara e destinatário autorizado |
| AGUARDANDO_INFORMACAO | EM_ATENDIMENTO | Informação recebida ou retomada motivada |
| ATRIBUIDA / EM_ATENDIMENTO / AGUARDANDO_INFORMACAO | CONCLUSAO_INFORMADA | Instituição descreve providência, evidência quando aplicável |
| CONCLUSAO_INFORMADA | RESOLVIDA_CONFIRMADA | Autor confirma; não atribuir confirmação ao órgão |
| CONCLUSAO_INFORMADA / RESOLVIDA_CONFIRMADA | REABERTA | Autor contesta, motivo, novo ciclo após triagem |
| ABERTA / EM_TRIAGEM / ATRIBUIDA / EM_ATENDIMENTO / AGUARDANDO_INFORMACAO / CONCLUSAO_INFORMADA / REABERTA | ENCERRADA_SEM_RESOLUCAO | Gestor autorizado, justificativa, notificação; não conta como confirmada |
| ENCERRADA_SEM_RESOLUCAO | REABERTA | Reavaliação autorizada com justificativa |

Transferência entre órgãos preserva atribuições históricas, fecha anterior e cria nova em transação; volta a ATRIBUIDA se demanda estava em triagem/atendimento/aguardando. Proibir transferir demanda confirmada sem reabertura. Respostas públicas/privadas registradas separadamente por visibilidade; publicação pública exige representante verificado, sanitização e proteção de dados. Nota interna não equivale a resposta. A ausência de confirmação do autor mantém CONCLUSAO_INFORMADA; eventual encerramento motivado não é resolução confirmada. Política de janela de reabertura ainda a validar; no MVP permitir contestação com justificativa, sem expiração arbitrária.

## 4. Experiência do cidadão e atendimento

**RN-ATD-01** Timeline pública contém apenas eventos publicáveis e nomes institucionais autorizados. Privada mostra eventos e respostas que o autor pode ler; notas internas não aparecem. Cidadão acompanha suas demandas em todos os M, com escopo explícito. Notificar mudanças relevantes e respostas, não revelar conteúdo sensível na prévia.

**RN-ATD-02** Avaliação após conclusão/confirmacão por autor, uma válida por ciclo, escala proposta 1–5 e comentário opcional moderado. Pode atualizar avaliação com histórico; mostrar média, N e taxa de resposta. Reabertura cria ciclo novo. Não usar ausência de avaliação como zero.

**RN-ATD-03** Prioridade por urgência operacional e impacto, não pagamento ou apoio isolado; apoio não garante atendimento. IA pode sugerir categoria/duplicata, não rejeitar relato nem decretar urgência/resolução. SLA interno P1 configurável por órgão/categoria; relógio e pausas explícitos, não confundir com prazo legal. No MVP medir tempo corrido e informar referência.

## 5. Editorial, transparência e redes

**RN-ED-01** Rascunho → revisão → aprovação → publicação; rejeição devolve com motivo, edição de versão aprovada invalida aprovação. Matéria publicada imutável por versão; correção nova versão, link estável, nota pública, data e razão. Despublicar só mediante política justificada. Matéria independente, comunicado institucional e publicidade claramente distintos.

**RN-ED-02** Cada afirmação factual relevante tem fonte e versão; valores por SQL/métrica validada, não IA. Divergência entre fontes explicitada; desvios não implicam ilegalidade. Solicitar contraditório quando apropriado; revisão humana de conteúdo sensível e direito de resposta. Cliente público não controla redação nem moderação.

**RN-DAT-01** Coleta prioriza API/exportação oficial, escopo e licença homologados. Dados corrigidos geram versão, não sobrescrita silenciosa; falha preserva último dataset válido com aviso. Ausência != zero. Dashboards mostram período, fonte, metodologia, data de corte e cobertura.

**RN-SOC-01** Distribuição automática apenas após aprovação da versão/canais; posts de demandas selecionadas com privacidade validada. Comentários não são espelhados automaticamente. Um post por conteúdo/versão/conta/tipo; falha incerta exige reconciliação; correções nas redes têm ação editorial explícita. Conta desautorizada desativa fila, preserva histórico.

## 6. Privacidade, auditoria e notificações

**RN-SEC-01** Toda alteração privilegiada, moderação, resposta e operação de fonte relevante registra trilha com ator, escopo, ação e motivo. Dados privados minimizados; acesso por finalidade e retenção a validar. Atendimento de direitos, denúncia de conteúdo e correção disponíveis antes do piloto. Revisão jurídica da LAI, LGPD, contratação pública, responsabilidade editorial e políticas de ouvidoria é pendência de produção.

**RN-NOT-01** Notificação por evento/destinatário/canal com dedup e preferências; in-app P0, e-mail quando homologado. Mensagem genérica para evento sensível. Comunicações opcionais com opt-out. Retentativas limitadas e histórico, sem disparos em cascata.

## 7. Cenários de aceite

- Dada uma demanda publicada de Amargosa, quando secretaria de BJL tenta responder, então negar sem alteração.
- Dada uma prefeitura não aderente, quando cidadão publica demanda aprovada, então portal funciona e não indica protocolo oficial sem evidência.
- Dada conclusão institucional, quando autor não confirma, então métrica de resolução confirmada não aumenta. Quando contesta, gerar REABERTA e novo ciclo.
- Dada solicitação duplicada de apoio, então uma única linha ativa. Dada resposta concorrente com versão antiga, retornar conflito e permitir recarga.
- Dada demanda com foto sensível, então impedir exposição até revisão; URL privada não pode ser adivinhada ou compartilhada sem autorização.
- Dada matéria aprovada e depois editada, então versão alterada requer nova aprovação; replay da publicação social não gera duplicata.
- Dado job de fonte com erro, então dados válidos anteriores permanecem e dashboard marca desatualização.
