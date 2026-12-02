# Ponto de retomada

Atualizado em 2026-12-01.

## O que já funciona

- Portal com catálogo municipal, transparência por assunto, lista e detalhe de demandas públicas, dashboard por categoria e filtro por período.
- Prévia integrada ao PostgreSQL em base separada, com exemplos identificados. O formulário registra um relato sintético pendente e fornece um identificador e um link de acompanhamento. A consulta respeita o município e os relatos pendentes ficam fora das listas e dos indicadores públicos.
- Painéis administrativo e institucional em modo de prévia. O administrativo mostra dados territoriais, e o institucional apresenta caixa de entrada e indicadores.
- Sete migrations aplicadas em PostgreSQL 17.12. O seed da base local principal inclui os dois pilotos em rascunho e três categorias de demandas. Sessões revogáveis, vínculos institucionais, RLS inicial, auditoria e fila de eventos estão implementados no banco.

## Validação realizada

- Lint, checagem de tipos da API e do portal e nove testes automatizados passaram após a adição do acompanhamento.
- As sete migrations, cinco testes de integração e a consulta HTTP ao cadastro, à lista e ao indicador passaram com Prisma e PostgreSQL 17.
- O fluxo integrado de demonstração foi validado por HTTP, do envio à consulta do relato pendente. Houve verificação de idempotência, isolamento municipal e ausência na projeção pública.

## Próxima entrega

Completar a moderação de solicitações. Começar pela fila de revisão e pela transição que publica ou rejeita um relato com auditoria. A exposição de operações administrativas depende de autenticação e autorização verificadas no servidor. O envio real, os anexos, o atendimento institucional, a homologação das fontes e o lançamento seguem no [roadmap](ROADMAP.md).

## Retomar localmente

As instruções de execução e configuração ficam no [README](../README.md). O portal roda na porta `3000`, a API de demonstração na `3001` e os painéis nas portas `5173` e `5174`. Foi usada uma API adicional na porta `3002` para consultar a base principal. A base `demandas_previa_test` é exclusiva da demonstração, e `demandas_integracao_test` é exclusiva dos testes. As credenciais ficam no arquivo `.env` local.
