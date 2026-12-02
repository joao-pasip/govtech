# Demandas Populares — Engenharia de dados

Versão 0.1.0 | 2026-12-01 | Proposta. Referências: [PRD](PRD.md) §§3, 8–9, [DATABASE](DATABASE.md), [ANALYTICS](ANALYTICS.md).

## 1. Objetivo e arquitetura

Ingerir, preservar e normalizar dados oficiais rastreáveis de vários municípios; produzir datasets consistentes para dashboards, matérias e IA. Priorizar APIs e exportações estruturadas antes de HTML/PDF. Uma base de código; adaptador por fornecedor/formato/protocolo, não por cidade. Configuração declarativa no banco e validação por esquema; novos formatos podem exigir implementação e deploy geral. Python (Polars, HTTP clients, Scrapy/Playwright quando necessário) é proposta complementar; Node orquestra jobs, PostgreSQL e storage guardam dados. Sem warehouse externo obrigatório.

```text
adapters/{official_gazette_json,portal_export,pncp,ibge,siconfi,...}/
pipelines/{bronze,silver,gold}/
contracts/  quality/  scheduling/  monitoring/  tests/fixtures/
```

## 2. Inventário de fontes candidatas

URLs herdadas do PRD; não são endpoints homologados nesta entrega. Ambas as cidades devem ter ao menos uma fonte oficial homologada para o piloto de transparência e contratações quando acessíveis. Não assumir que os dois portais utilizam mesmo fornecedor.

| Fonte | Município | Dados / método a validar | Cadência proposta | Prioridade |
|---|---|---|---|---|
| https://dom.amargosa.ba.gov.br/ | Amargosa | Atos, edições, anexos; JSON/exportação | 2 h | P0 |
| https://amargosa.ba.gov.br/ | Amargosa | Transparência, notícias, estrutura | 24 h / notícias 2 h | P0 |
| https://bomjesusdalapa.ba.gov.br/ | BJL | Diário Oficial a localizar, notícias, transparência | 2 h / 24 h | P0 |
| https://bomjesusdalapa.ba.gov.br/dados-abertos/ | BJL | Exportações disponíveis, dicionários | 24 h | P0 |
| https://www.gov.br/pncp/pt-br | Ambos | Licitações, contratações, aditivos; API | 6 h | P0 |
| https://siconfi.tesouro.gov.br/ | Ambos | Demonstrativos fiscais; API/exportação | Conforme publicação | P0/P1 |
| https://www.ibge.gov.br/ | Ambos | Cadastro territorial, população de referência | Conforme publicação | P0/P1 |
| https://www.tcm.ba.gov.br/ | Ambos | Dados de fiscalização e prestação de contas | Conforme publicação | P1 |
| DATASUS, INEP, Câmaras | Ambos | Indicadores sociais/legislativos | A homologar | P1/P2 |

Para cada fonte registrar mantenedor, URL efetiva, licença/termos, acesso, autenticação, formato, dicionário, chave natural, granularidade, município/código/CNPJ aplicável, paginação, filtros, limites, cobertura inicial, atualização, revisões, exemplos, responsável, data do teste e status RASCUNHO/TESTE/HOMOLOGADA/SUSPENSA. Fontes nacionais parametrizadas por M; órgãos municipais nem sempre correspondem a uma única entidade contratante. Verificar mapeamento; não confundir compras nacionais com municipais.

## 3. Contrato de adaptador

```python
# Interface conceitual, não código de integração executável.
class Adapter:
    def discover(self, config, window, checkpoint): ...
    def fetch(self, reference, context): ...
    def parse(self, raw_artifact, context): ...
    def validate(self, parsed_records, context): ...
    def normalize(self, accepted_records, context): ...
```

Entrada: `run_id`, `municipio_id`, `codigo_ibge`, `source_id`, `adapter_key`, `adapter_version`, `config_version`, `dataset`, `window_start/end`, `checkpoint`, referência de credencial e limites. Saída: artefatos/hash, registros normalizados, chaves de origem, versão, cursor seguinte, contagens, erros tipados e cobertura. Cada adaptador declara versão, formatos, schema de parâmetros, capacidade de incremental/full, limites e testes de contrato. Parâmetros somente permitidos; jamais execução de script ou SQL recebido pelo admin. Configurações não contêm tokens em texto claro.

Exemplo de cadastro (não habilitar sem homologação):

```json
{"municipioIbge":"2901007","adapterKey":"diario-json","dataset":"atos_oficiais","baseUrl":"https://dom.amargosa.ba.gov.br/","schedule":"0 */2 * * *","timezone":"America/Bahia","enabled":false,"configVersion":1}
```

Runner valida origem e escopo de todos os registros. Bloquear SSRF, redirects para hosts não autorizados, IP interno e DNS rebinding; timeout e limites de bytes/páginas; downloads isolados, antivírus e parser seguro. Respeitar termos, robots quando aplicável e limites; não contornar CAPTCHA/login/bloqueios. PDF: extrair texto nativo; OCR apenas se necessário, com qualidade e página de referência; dados tabulares duvidosos em quarentena. Não executar instruções presentes em documento.

## 4. Bronze, Silver, Gold

| Camada | Entrada e saída | Política |
|---|---|---|
| Bronze | Payload original, hash SHA-256, URL, timestamps, run_id, adapter/config version, MIME, storage key | Imutável por captura quando permitido; acesso restrito e retenção |
| Silver | Entidades tipadas, chaves naturais, versões, competência, valores, taxonomia, M, referência Bronze | Dedup, normalização, qualidade, quarentena, histórico |
| Gold | Fatos/dimensões, snapshots, agregados, cobertura e linhagem | Publicar apenas após gates de qualidade; versões de métrica |
| Analytics | Views, materializações, consultas parametrizadas e API | Escopo, filtros, frescor, metodologia, asOf |

Identidade: `(fonte_id,dataset,source_record_key)` + versão da origem ou hash canônico. Captura repetida com mesmo hash não cria novo fato; correção gera versão e vigência, histórico preservado. Se fonte remove registro, não concluir cancelamento/exclusão sem regra de reconciliação (full snapshot comprovadamente completo). Diferenciar `event_at`, `competencia`, `source_updated_at`, `collected_at` e `processed_at`. Normalizar moeda, separadores decimais, timezone, sinais de estorno e estágios de despesa. Dados ausentes ficam NULL e motivo. Documentos: identificar edição, ato e página quando comprovados. Aditivos não são novos contratos.

Dados do próprio produto entram via outbox/eventos incrementais. Não copiar texto de relato, e-mail ou documento de usuário para datasets públicos. Reprocessar eventos fora de ordem por agregado e versão. Reconstrução de snapshots usa histórico, não estado atual replicado no passado.

## 5. Operação de jobs

Scheduler persiste próximo horário por fonte; timezone local, execução registrada em UTC. Um `run_key` determinístico por fonte/dataset/janela/config; reprocessamento explícito referencia run anterior, mantém dedup de registros. Lease por fonte/dataset, heartbeat e expiração; evitar duas cargas concorrentes sobre mesma janela. Estados propostos QUEUED, RUNNING, VALIDATING, SUCCEEDED, PARTIAL, FAILED, QUARANTINED, CANCELED. Transições auditadas.

1. Descobrir referências, paginar e salvar Bronze com hash.
2. Parsear e normalizar em staging; validar chaves, M, contrato de schema, contagens, sinais e reconciliação.
3. Promover Silver em transação por lote idempotente. Atualizar checkpoint somente após commit do lote; run parcial não pode ser rotulado completo.
4. Construir Gold e testar totais/dedup. Promover versão analítica/ponteiro de dataset atomicamente por unidade consistente; evitar mistura de versões.
5. Registrar cobertura, período, último sucesso, freshness e invalidar cache público correspondente.

Retentativa exponencial com jitter, respeitar Retry-After e limites; falha de schema/auth exige revisão em vez de loop. Dead-letter e retry manual com razão. Reprocessar Bronze sem nova requisição quando permitido; dry-run não publica. Falha preserva último dataset válido, sinaliza atraso, não apaga totais. Backfill por janelas limitadas, com orçamento e checkpoint. Cancelamento interrompe novas etapas e preserva commits válidos.

## 6. Qualidade e reconciliação

| Teste | Gate / ação |
|---|---|
| Município e chave válidos | 100% dos registros promovidos; rejeitar incompatíveis |
| Schema/campos obrigatórios | Mudança incompatível bloqueia promoção |
| Unicidade | Zero duplicatas na chave canônica vigente |
| FKs, datas e sinais | Quarentena de inválidos; estorno legítimo não é erro |
| Contagem e variação de volume | Alertar anomalia vs histórico; limiar a calibrar |
| Totais oficiais | Reconciliar mesma fase/período/escopo e versão; divergência relevante bloqueia publicação de métrica afetada |
| Cobertura | COMPLETE, PARTIAL, UNAVAILABLE, STALE, NOT_APPLICABLE; explicar lacuna |
| Sobreposição de fontes | Regra de precedência documentada; não somar PNCP+portal sem dedup |
| Linhagem | 100% dos fatos publicados rastreáveis até registro e evidência original |

Completude de valores opcionais é métrica, não imputação. Tolerâncias monetárias devem derivar de arredondamento e contrato da fonte; sem margem genérica que esconda divergência. Qualidade parcial só permite promover partições independentes e explicitamente sinalizadas. Revisão de alteração estrutural com fixtures sanitizadas.

## 7. Observabilidade e governança

Admin: runs por fonte/M, último sucesso, idade do dado, taxa de sucesso, capturas, registros lidos/aceitos/rejeitados/deduplicados, volume, duração, filas, falhas por tipo, custo. Alertar ausência de execução esperada, falhas repetidas, qualidade, expiração de credencial e mudança de schema. Logs redigidos; acesso a payload restrito. Catálogo dataset documenta grão, campos, unidades, owner, fonte, revisão, restrições, cobertura e versão. URL de origem e ID de evidência acompanham fatos; publicação expõe só referência permitida.

## 8. Testes e onboarding

Fixture por adaptador/formato, não cidade; duas configurações de M usando mesmo adaptador; testes de paginação, encoding, repetição, correções, timeout, mudança de HTML, campos ausentes, payload malicioso, acesso bloqueado, estorno, atraso e reconciliação. CI não depende de API real; smoke externo controlado e explicitamente autorizado. Homologação: inventário → amostra → contrato → validação → backfill → reconciliação → publicação piloto → operação monitorada. Aceite: terceira cidade configurada sem alteração de código para adaptador suportado, duas coletas idênticas sem dupla contagem, correção preserva versões, falha sinalizada e linhagem disponível. Nenhuma fonte foi implementada ou testada nesta documentação.
