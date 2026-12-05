# Demandas Populares — Modelagem de dados

Versão 0.1.0 • 2026-12-01 • Modelo lógico proposto, não migration executada. Referência: [PRD](PRD.md) §§3, 6, 8, 9, 12 e [Arquitetura](ARCHITECTURE.md).

## 1. Convenções

PostgreSQL compartilhado, Prisma ORM para OLTP, SQL parametrizado para analytics. Nomes físicos em snake_case, modelos Prisma em PascalCase e campos camelCase com `@map`/`@@map`. Usar UUID para entidades operacionais e chaves substitutas nas dimensões quando útil; códigos IBGE como texto de sete caracteres. `timestamptz` para instantes em UTC, `date` para competência, fuso municipal para apresentação; `numeric(20,2)` para dinheiro BRL, precisão distinta para indicadores, nunca float para valores financeiros. `NULL` representa ausência/desconhecido, não zero. Enum ou tabela de domínio conforme necessidade de extensão. Metadados JSONB somente para configurações validadas, payloads e atributos variáveis, não para relações críticas.

Todos os registros municipais críticos têm `municipio_id NOT NULL`, FKs compostas para impedir relações cross-tenant, `criado_em`, `atualizado_em` quando mutável, versão otimista onde há concorrência. Usuários e taxonomias globais são exceções explícitas. Exclusão de entidades referenciadas via RESTRICT por padrão; anonimização/retenção conforme política, não cascata indiscriminada. Índices são orientados por filtros e planos reais.

## 2. Catálogo OLTP

PK padrão `id` UUID salvo indicação. `M` indica `municipio_id` obrigatório e único composto `(M,id)` para tabelas alvo de FKs municipais. Campos abaixo são mínimos; não constituem schema Prisma completo.

| Schema / tabela | Campos essenciais e relações | Unicidade / observações |
|---|---|---|
| core.municipios | codigo_ibge, nome, uf, slug, fuso, status | IBGE; uf+slug |
| core.municipio_configuracoes | M, módulos, tema, políticas, versão | M único; flags validadas |
| core.instituicoes | M, nome, tipo, identificador oficial opcional, status_verificacao | identificação por município quando comprovada |
| core.orgaos | M, instituicao_id, orgao_pai_id?, nome, status | FKs no mesmo M e instituição; hierarquia acíclica |
| core.localidades | M, pai_id?, tipo, nome, código externo?, geometria? | fonte e versão; não supor bairro oficial |
| core.categorias | slug, nome, categoria_pai_id?, ativo | slug global |
| core.orgao_categorias | M, orgao_id, categoria_id, prioridade, ativo | M+orgao+categoria; roteamento auditado |
| auth.usuarios | email_normalizado, nome_exibicao, status, verificado_em | email único; identidade global |
| auth.identidades | usuario_id, provedor, subject, credencial_hash? | provedor+subject; sem senha em claro |
| auth.sessoes | usuario_id, token_hash, criada_em, expira_em, revogada_em | token_hash único; expiração posterior à criação |
| auth.papeis / permissoes | chave, descrição, escopo | chave única por catálogo |
| auth.papel_permissoes | papel_id, permissao_id | PK composta |
| auth.vinculos_usuarios | M, usuario_id, instituicao_id?, orgao_id?, papel_id, status, validade | escopo coerente e vínculo ativo único por combinação |
| auth.vinculos_analytics_institucionais | M, usuario_id, instituicao_id?, orgao_id?, papel, verificado_em, expira_em, revogado_em | implementação inicial para analytics agregado, FKs compostas e unicidade por escopo enquanto não revogado |
| auth.grants_globais | usuario_id, papel_id, status, validade | grants globais explícitos, separados dos vínculos |
| auth.concessoes_moderacao_municipais | M, usuario_id, concedida_em, expira_em, revogada_em | concessão explícita de revisão por município; uma concessão não revogada por escopo |
| auth.convites | M, escopo, papel, destinatário, token_hash, expiração, emissor | token único, uso único |
| auth.verificacoes_institucionais | M, instituicao_id, evidência privada, revisor, status, datas | histórico, sem documento no DTO público |
| citizen.demandas | M, autor_id, categoria_id, localidade_id?, orgao_id?, titulo, descricao, codigo_publico, visibilidade, encaminhamento, atendimento, versao | M+codigo_publico; status em três eixos |
| citizen.demanda_localizacoes | M, demanda_id, geografia privada, precisão pública, referência | acesso restrito; projeção pública separada |
| citizen.apoios | M, demanda_id, usuario_id, ativo, datas | M+demanda+usuario; toggle idempotente |
| citizen.comentarios | M, demanda_id? ou materia_id?, autor_id, texto, status, pai_id? | exatamente um alvo; pai no mesmo alvo |
| citizen.anexos | M, object_key, autor_id, MIME, tamanho, hash, visibilidade, scan_status | object_key único; ligação por tabela de associação |
| citizen.demanda_anexos / comentario_anexos | M, recurso_id, anexo_id | FKs compostas; acesso deriva do recurso |
| citizen.denuncias_conteudo | M, demanda_id, comentario_id opcional, denunciante_id, motivo, estado | chaves compostas restringem o alvo ao município e à demanda. Índice único parcial mantém uma denúncia pendente por denunciante e alvo |
| citizen.decisoes_moderacao | M, alvo tipado, revisor_id, decisão, motivo, data, recurso_id? | append-only; projeção de decisão pública quando cabível |
| institutional.atribuicoes | M, demanda_id, orgao_id, responsavel_id?, início, fim, motivo | uma atribuição atual por demanda (índice parcial) |
| institutional.respostas | M, demanda_id, orgao_id, autor_id, corpo, visibilidade, versão, publicado_em | público só após verificações; privadas segregadas |
| institutional.protocolos | M, demanda_id, canal, identificador_oficial, órgão, evidência, data | unicidade por canal/órgão/identificador quando aplicável |
| institutional.eventos_demanda | M, demanda_id, sequencia, tipo, estados antes/depois, ator, motivo, visibilidade, ocorrido_em | M+demanda+sequencia; append-only |
| institutional.avaliacoes | M, demanda_id, ciclo_resolucao, autor_id, nota, texto?, data | uma avaliação válida por autor/ciclo; 1–5 proposta |
| institutional.notas_internas | M, demanda_id, orgao_id, autor_id, texto, data | P1, nunca público |
| institutional.comunicados | M, instituicao_id, órgão?, autor, versão, status, conteúdo | comunicado não é matéria independente |
| editorial.materias | M, slug, categoria, tipo, status, autor, versao_atual, publicado_em | M+slug; link estável |
| editorial.materia_versoes | M, materia_id, numero, titulo, corpo, resumo, editor, data | M+materia+numero; versão publicada imutável |
| editorial.materia_fontes | M, materia_versao_id, documento/registro/métrica, referência, trecho, hash | tipo de fonte validado e evidência versionada |
| editorial.revisoes | M, materia_versao_id, revisor_id, decisão, motivo, data | aprovação vinculada à versão exata |
| automation.fontes_dados | M, adapter_key, tipo, URL, config_json, config_version, status, secret_ref? | identidade estável; configs revisadas |
| automation.agendamentos_coleta | M, fonte_id, cron, timezone, próximo horário, ativo | fonte+dataset conforme contrato |
| automation.execucoes_coleta | M, fonte_id, run_key, versão, janela, cursor, status, contagens, timestamps | run_key único; lease e heartbeat |
| automation.outbox | M, event_id, aggregate_id, tipo, payload mínimo, status, tentativas, disponivel_em, reserva_id | event_id único; reserva temporária e retentativa no escopo municipal |
| automation.inbox_consumidores | consumer_key, event_id, processado_em | PK composta para dedup |
| automation.contas_sociais | M? (global explícito), canal, external_account_id, secret_ref, status | canal+external_account_id; autorização de escopo |
| automation.publicacoes_sociais | M, conta_id, materia_versao_id ou conteúdo aprovado, tipo, status, idempotency_key, external_id?, tentativas | chave idempotente única; conta autorizada |
| automation.notificacoes | M?, usuario_id, tipo, event_id, canal, status, criado_em, lido_em | dedup por evento/destinatário/canal |
| automation.notificacoes_demanda | M, demanda_id, autor_id, evento_id, resultado, criada_em, lida_em | primeiros avisos internos, um por evento e autor; FKs compostas de município e autoria |
| automation.execucoes_ia | M, finalidade, modelo, prompt_version, evidências, tokens, custo, status | sem segredos; retenção limitada |
| audit.eventos | M?, ator_id?, ação, recurso, resultado, motivo, request_id, instante, metadados redigidos | append-only, acesso auditado |

Alvos polimórficos devem ser modelados com FKs explícitas ou tabelas de associação por tipo, não `target_id` solto sem integridade. Instituições e órgãos usam FK composta também por `instituicao_id` quando necessário. `M?` aceita NULL apenas para eventos genuinamente globais com tipo de escopo explícito; não confundir NULL com acesso irrestrito. Status municipal: RASCUNHO, ATIVO, SUSPENSO (proposta). Ver regras de transição em [BUSINESS_RULES](BUSINESS_RULES.md).

## 3. Relacionamentos essenciais

```mermaid
erDiagram
 MUNICIPIOS ||--o{ INSTITUICOES : possui
 INSTITUICOES ||--o{ ORGAOS : organiza
 MUNICIPIOS ||--o{ DEMANDAS : possui
 USUARIOS ||--o{ DEMANDAS : registra
 USUARIOS ||--o{ VINCULOS_USUARIOS : recebe
 ORGAOS o|--o{ VINCULOS_USUARIOS : delimita
 ORGAOS o|--o{ DEMANDAS : responde
 DEMANDAS ||--o{ EVENTOS_DEMANDA : historico
 DEMANDAS ||--o{ RESPOSTAS : recebe
 DEMANDAS ||--o{ APOIOS : recebe
 DEMANDAS ||--o{ PROTOCOLOS : referencia
 MUNICIPIOS ||--o{ FONTES_DADOS : configura
 FONTES_DADOS ||--o{ EXECUCOES_COLETA : executa
 EXECUCOES_COLETA ||--o{ DOCUMENTOS_BRUTOS : produz
 MUNICIPIOS ||--o{ MATERIAS : publica
 MATERIAS ||--o{ MATERIA_VERSOES : versiona
 MATERIA_VERSOES ||--o{ MATERIA_FONTES : fundamenta
```

## 4. Prisma e restrições SQL

Fragmento conceitual de relação composta; integrar ao schema multi-schema validado e migrations. Não copiar como schema completo.

```prisma
model Orgao {
  id          String    @id @default(uuid()) @db.Uuid
  municipioId String    @map("municipio_id") @db.Uuid
  nome        String
  demandas    Demanda[]
  @@unique([municipioId, id])
  @@map("orgaos")
  @@schema("core")
}
model Demanda {
  id          String   @id @default(uuid()) @db.Uuid
  municipioId String   @map("municipio_id") @db.Uuid
  orgaoId     String?  @map("orgao_id") @db.Uuid
  orgao       Orgao?   @relation(fields: [municipioId, orgaoId], references: [municipioId, id])
  titulo      String
  versao      Int      @default(1)
  criadoEm    DateTime @default(now()) @map("criado_em") @db.Timestamptz(3)
  @@unique([municipioId, id])
  @@index([municipioId, criadoEm, id])
  @@map("demandas")
  @@schema("citizen")
}
```

A migration final inclui FK direta de município, demais campos, schemas/gerador/configuração compatíveis com a versão Prisma escolhida, checks e índices. Se a representação Prisma de uma restrição for insuficiente, manter migration SQL customizada e teste de drift. Exemplo SQL ilustrativo:

```sql
ALTER TABLE citizen.demandas ADD CONSTRAINT fk_demanda_orgao_tenant
  FOREIGN KEY (municipio_id, orgao_id)
  REFERENCES core.orgaos (municipio_id, id);
CREATE UNIQUE INDEX uq_atribuicao_atual
  ON institutional.atribuicoes (municipio_id, demanda_id) WHERE fim IS NULL;
```

Não duplicar constraint que o Prisma já gerou. Usar `prisma migrate dev` apenas em desenvolvimento, `migrate deploy` em ambientes controlados, sem `db push` em produção. Testar migrations de base vazia e upgrade. SQL analítico usando parâmetros e colunas de sort permitidas, nunca concatenar entradas.

## 5. RLS e papéis de banco

Papel de migration separado do runtime, sem owner/BYPASSRLS no runtime. RLS como defesa adicional para tabelas privadas de escopo municipal, com `ENABLE` e `FORCE ROW LEVEL SECURITY` conforme teste. Exemplo de política isolando M (não substitui autorização por órgão/usuário):

```sql
ALTER TABLE citizen.demandas ENABLE ROW LEVEL SECURITY;
ALTER TABLE citizen.demandas FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_demanda ON citizen.demandas TO app_tenant
 USING (municipio_id = nullif(current_setting('app.municipio_id', true), '')::uuid)
 WITH CHECK (municipio_id = nullif(current_setting('app.municipio_id', true), '')::uuid);
```

Dentro da mesma transação interativa Prisma, definir contexto local com `SELECT set_config('app.municipio_id', $1, true)` parametrizado e usar somente cliente `tx`. UUID validado no servidor; nunca confiar em valor do cliente como autorização. Sem contexto deve falhar fechado. Política de M não autoriza ler todas as demandas privadas de uma cidade: usar regras por recurso, vínculo e visibilidade na aplicação e políticas/grants adicionais onde necessário. Papel público lê somente projeções explicitamente publicadas; projetar via views com proprietário/grants cuidadosamente testados (sem bypass involuntário). Papel admin cross-tenant específico e auditado, nunca concedido implicitamente; papel de ingestão limitado a schemas/tabelas de dados e escopo de job. Papéis Gold/IA read-only com datasets distintos. Testar pool, ausência de contexto, transações rollback, views, funções, exports e workers. RLS não protege contra código de backend comprometido com credencial ampla; reduzir privilégios.

Nos vínculos de analytics, a migration cria o papel de grupo `demandas_analytics_leitura`, com leitura apenas da tabela de vínculos. A policy exige município e usuário na transação e filtra vínculos revogados, ainda não verificados ou vencidos. A migration requer capacidade de criar o papel quando ele ainda não existir. O proprietário mantém acesso para manutenção. O provisionamento da conexão de runtime e suas concessões de sessão exigem papéis separados.

## 6. Dados externos e modelagem analítica

| Tabela | Grão / conteúdo |
|---|---|
| bronze.documentos_brutos | Uma captura observada por fonte, identidade/versão, hash, URL, run_id, object_key, status, coletado_em |
| silver.documentos_publicos | Um ato/documento normalizado por origem e versão; classificação, referência, fonte e hash |
| silver.receitas | Um lançamento de receita por fonte/chave/versão, competência e valor assinado |
| silver.despesas | Um evento por lançamento/estágio/versão, chave de vínculo, órgão, função, valor assinado |
| silver.licitacoes | Um processo por identidade de origem e versão |
| silver.contratos | Um contrato por identidade de origem e versão, vigência e valor original/atualizado quando comprovado |
| silver.aditivos | Um aditivo por contrato/chave/versão; efeito e valor distintos |
| silver.fornecedores | Identidade da origem, CNPJ quando publicável e necessário, resolução de identidade versionada |
| silver.obras / indicadores | Uma obra versionada / uma observação por indicador, M, período, fonte e versão |
| silver.quarentena | Um erro de qualidade por registro/regra/run, referência restrita |
| gold.dim_tempo, dim_municipio, dim_orgao, dim_categoria, dim_localidade, dim_status, dim_fonte, dim_fornecedor, dim_indicador | Dimensões conformadas; SCD2 onde mudança histórica relevante; chave substituta e intervalo de vigência |
| gold.fato_demandas | Uma demanda elegível, datas de abertura e estado derivado atual |
| gold.fato_eventos_demanda | Um evento elegível com dimensões na ocorrência |
| gold.fato_demandas_snapshot | Uma demanda elegível por data de corte local |
| gold.fato_receitas / fato_despesas | Um lançamento / evento de estágio elegível, valores assinados; versões não duplicam total |
| gold.fato_licitacoes / fato_contratos / fato_aditivos / fato_obras | Um processo / contrato / aditivo / obra por entidade canônica vigente no corte |
| gold.fato_indicadores_municipais | Um indicador por M, período, fonte/versão; cobertura e unidade |
| gold.fato_engajamento / fato_coletas / fato_publicacoes | Uma interação / execução / publicação por canal e versão |
| analytics.catalogo_metricas | ID, versão, grão, fórmula, filtros, owner, estado |
| analytics.cobertura_dataset | M, dataset, período, fonte, status, freshness, execução |
| analytics.* | Views/materializações com grain, escopo, as_of e versão de métrica |

Guardar `source_record_key`, versão, `valid_from/to` quando aplicável e origem/linhagem; separar captura repetida de nova versão. Chaves naturais precisam de homologação por adaptador; não assumir que ID de contrato é global. Fatos canônicos não somam registros sobrepostos de PNCP e portal local. Definir precedência e reconciliação, preservar ambas as evidências. Dados de participação via eventos minimizados, sem nome/texto livre/contato em Gold público. Ver ANALYTICS para fórmulas e visualizações.

## 7. Índices, retenção e seed

Índices candidatos: demandas `(M,visibilidade,criado_em,id)`, `(M,orgao_id,atendimento,criado_em)`, eventos `(M,demanda_id,sequencia)`, respostas `(M,demanda_id,publicado_em)`, execuções `(M,fonte_id,iniciado_em)`, fatos financeiros `(M,competencia,estagio)` e `(M,orgao_id,competencia)`, fatos snapshot `(M,data_corte,orgao_id)`. Full-text de documentos/matérias publicáveis e GIN sob avaliação; particionamento somente por volume medido (não por cidade). Retenção por finalidade, backups com ciclo definido e teste de direitos/eliminação; trilhas imutáveis com minimização e acesso restrito. Datas e duração legais a validar; não inventar retenção obrigatória.

Seeds idempotentes por código IBGE: Amargosa 2901007, Bom Jesus da Lapa 2903904; categorias globais e catálogo RBAC, fontes candidatas desabilitadas, nenhum segredo ou conta admin padrão. Terceiro município fictício apenas em testes. Fixture não aparece em produção.

## 8. Ordem de migrations e aceite

1. Schemas, roles, municípios/configuração, instituições, categorias, localidades.
2. Usuários, papéis, vínculos, convites, grants e auditoria; RLS e testes.
3. Demandas, eventos, apoios, comentários, anexos, atendimento, outbox.
4. Fontes, coletas, Bronze/Silver, quarentena e linhagem.
5. Gold, catálogo e cobertura; refresh e índices; editorial, IA e distribuição.

Testar FK cross-tenant, restrições por alvo, unicidade de apoio, atribuição concorrente, transições em transação, idempotência do outbox, reprocessamento e contagem de fatos, RLS em pool, decimais, datas locais, backups e restore. Dados e migrations executáveis serão produzidos no desenvolvimento, não nesta especificação.
