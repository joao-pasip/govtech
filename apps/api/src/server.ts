import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { CadastroMunicipalPublico, ConsultaDemandasPublicas, ConsultaResumoDemandas } from '@demandas/database/municipios-publicos';
import { validarFiltroDemandas, validarFiltroMunicipal, validarPaginacao } from './municipios-publicos.ts';
import { validarPeriodoDemandas } from './periodo-demandas.ts';
import { tratarModeracaoHttp, type ModeracaoHttp } from './moderacao-http.ts';
import { tratarParticipacaoHttp, type ParticipacaoHttp } from './participacao-http.ts';
import type { criarLoginHttp } from './login-http.ts';

const formatoUuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const rotaDemandas = new RegExp(`^/v1/municipios/(${formatoUuid})/demandas(?:/(${formatoUuid}))?$`, 'i');
const rotaResumoDemandas = new RegExp(`^/v1/municipios/(${formatoUuid})/analytics/demandas-publicadas$`, 'i');
const rotaRegistroExemplo = new RegExp(`^/v1/preview/municipios/(${formatoUuid})/demandas/([a-z0-9]+(?:-[a-z0-9]+)*)$`, 'i');
const rotaAcompanharExemplo = new RegExp(`^/v1/preview/municipios/(${formatoUuid})/demandas/(${formatoUuid})/acompanhar(/ler)?$`, 'i');
const rotaMeusExemplos = new RegExp(`^/v1/preview/municipios/(${formatoUuid})/demandas/enviadas$`, 'i');
const rotaApoioExemplo = new RegExp(`^/v1/preview/municipios/(${formatoUuid})/demandas/(${formatoUuid})/apoio$`, 'i');
const rotaComentarios = new RegExp(`^/v1/municipios/(${formatoUuid})/demandas/(${formatoUuid})/comentarios$`, 'i');
const rotaComentarioExemplo = new RegExp(`^/v1/preview/municipios/(${formatoUuid})/demandas/(${formatoUuid})/comentarios$`, 'i');
const rotaFilaExemplo = new RegExp(`^/v1/preview/municipios/(${formatoUuid})/moderacao(/comentarios)?$`, 'i');
const rotaRevisaoExemplo = new RegExp(`^/v1/preview/municipios/(${formatoUuid})/moderacao(/comentarios)?/(${formatoUuid})/(publicar|rejeitar)$`, 'i');

type RegistrarExemplo = (dados: { municipioId: string; categoriaSlug: string; chaveRegistro: string; requestId: string }) =>
  Promise<{ status: string; codigoPublico?: string }>;
type AcompanhamentoExemplo = {
  comentar(dados: { municipioId: string; codigoPublico: string; chaveRegistro: string; requestId: string }): Promise<string>;
  apoio(dados: { municipioId: string; codigoPublico: string; ativo?: boolean }):
    Promise<{ ativo: boolean; totalApoios: number } | null>;
  listar(dados: { municipioId: string; pagina: number; limite: number }): Promise<{
    itens: {
      codigoPublico: string; titulo: string; criadaEm: Date; visibilidade: string;
      categoria: { nome: string }; avisosNaoLidos: number;
    }[];
    pagina: number; limite: number; temProxima: boolean;
  } | null>;
  consultar(municipioId: string, codigoPublico: string): Promise<{
    codigoPublico: string; titulo: string; criadaEm: Date; visibilidade: string;
    historico: { tipo: string; ocorridoEm: Date; motivo?: string }[];
    avisos: { resultado: string; criadaEm: Date; lidaEm: Date | null }[];
  } | null>;
  marcarLidos(municipioId: string, codigoPublico: string): Promise<void>;
};
type ModeracaoExemplo = {
  listar(municipioId: string): Promise<{ codigoPublico: string; titulo: string; criadaEm: Date }[] | null>;
  decidir(dados: { municipioId: string; codigoPublico: string; decisao: 'PUBLICADA' | 'REJEITADA'; requestId: string }):
    Promise<'PUBLICADA' | 'REJEITADA' | 'NAO_ENCONTRADA' | 'JA_REVISADA' | 'VERSAO_DIVERGENTE'>;
  listarComentarios(municipioId: string): Promise<{
    id: string; texto: string; criadoEm: Date; demanda: { codigoPublico: string; titulo: string };
  }[] | null>;
  decidirComentario(dados: { municipioId: string; comentarioId: string; decisao: 'PUBLICADA' | 'REJEITADA'; requestId: string }):
    Promise<'PUBLICADA' | 'REJEITADA' | 'NAO_ENCONTRADA' | 'JA_REVISADA'>;
};

export function criarServidor(
  cadastro?: CadastroMunicipalPublico & Partial<ConsultaDemandasPublicas & ConsultaResumoDemandas>,
  registrarExemplo?: RegistrarExemplo,
  acompanharExemplo?: AcompanhamentoExemplo,
  moderacaoExemplo?: ModeracaoExemplo,
  moderacao?: ModeracaoHttp,
  participacao?: ParticipacaoHttp,
  login?: ReturnType<typeof criarLoginHttp>,
) {
  return createServer(async (req, res) => {
    const requestId = randomUUID();
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');

    function erro(status: number, code: string, message: string) {
      res.statusCode = status;
      res.end(JSON.stringify({ code, message, requestId }));
    }

    const [caminho, query] = (req.url ?? '/').split(/\?(.*)/s);
    if (login && await login(req, res, caminho, query, erro)) return;
    if (await tratarModeracaoHttp(req, res, caminho, query, requestId, moderacao, erro)) return;
    if (await tratarParticipacaoHttp(req, res, caminho, query, requestId, participacao, erro)) return;
    const comentar = acompanharExemplo && rotaComentarioExemplo.exec(caminho);
    if (acompanharExemplo && comentar) {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        erro(405, 'METHOD_NOT_ALLOWED', 'Método não permitido.');
        return;
      }
      if (req.headers.host !== `127.0.0.1:${req.socket.localPort}` || req.headers.origin) {
        erro(403, 'PREVIEW_LOCAL_ONLY', 'Comentário de exemplo disponível apenas no ambiente local.');
        return;
      }
      const chave = req.headers['idempotency-key'];
      if (query || typeof chave !== 'string' || chave.length !== 36) {
        erro(400, 'INVALID_INPUT', 'Dados do comentário inválidos.');
        return;
      }
      try {
        const resultado = await acompanharExemplo.comentar({
          municipioId: comentar[1].toLowerCase(), codigoPublico: comentar[2].toLowerCase(), chaveRegistro: chave, requestId,
        });
        if (resultado === 'CRIADO' || resultado === 'REPETIDO') {
          res.statusCode = resultado === 'CRIADO' ? 201 : 200;
          res.end(JSON.stringify({ visibilidade: 'PENDENTE_MODERACAO' }));
        } else if (resultado === 'NAO_ENCONTRADA') erro(404, 'NOT_FOUND', 'Demanda publicada não encontrada.');
        else if (resultado === 'CONFLITO') erro(409, 'REGISTRATION_CONFLICT', 'A chave já foi usada para outro comentário.');
        else erro(400, 'INVALID_INPUT', 'Dados do comentário inválidos.');
      } catch {
        erro(503, 'COMMENTS_UNAVAILABLE', 'Comentários indisponíveis.');
      }
      return;
    }
    const apoio = acompanharExemplo && rotaApoioExemplo.exec(caminho);
    if (acompanharExemplo && apoio) {
      const metodo = req.method;
      if (metodo !== 'GET' && metodo !== 'PUT' && metodo !== 'DELETE') {
        res.setHeader('Allow', 'GET, PUT, DELETE');
        erro(405, 'METHOD_NOT_ALLOWED', 'Método não permitido.');
        return;
      }
      if (req.headers.host !== `127.0.0.1:${req.socket.localPort}` || (metodo !== 'GET' && req.headers.origin)) {
        erro(403, 'PREVIEW_LOCAL_ONLY', 'Apoio disponível apenas no ambiente local.');
        return;
      }
      if (query) {
        erro(400, 'INVALID_INPUT', 'Parâmetros de apoio inválidos.');
        return;
      }
      try {
        const resultado = await acompanharExemplo.apoio({
          municipioId: apoio[1].toLowerCase(), codigoPublico: apoio[2].toLowerCase(),
          ativo: metodo === 'GET' ? undefined : metodo === 'PUT',
        });
        if (resultado) res.end(JSON.stringify(resultado));
        else erro(404, 'NOT_FOUND', 'Demanda publicada não encontrada.');
      } catch {
        erro(503, 'DEMANDS_UNAVAILABLE', 'Apoio de exemplo indisponível.');
      }
      return;
    }
    const enviados = acompanharExemplo && rotaMeusExemplos.exec(caminho);
    if (acompanharExemplo && enviados) {
      if (req.method !== 'GET') {
        res.setHeader('Allow', 'GET');
        erro(405, 'METHOD_NOT_ALLOWED', 'Método não permitido.');
        return;
      }
      if (req.headers.host !== `127.0.0.1:${req.socket.localPort}`) {
        erro(403, 'PREVIEW_LOCAL_ONLY', 'Consulta disponível apenas no ambiente local.');
        return;
      }
      const parametros = new URLSearchParams(query);
      const validos = [...parametros.keys()].every((chave) =>
        ['pagina', 'limite'].includes(chave) && parametros.getAll(chave).length === 1);
      const paginacao = validos ? validarPaginacao(parametros) : null;
      if (!paginacao) {
        erro(400, 'INVALID_INPUT', 'Parâmetros da lista inválidos.');
        return;
      }
      try {
        const lista = await acompanharExemplo.listar({ municipioId: enviados[1].toLowerCase(), ...paginacao });
        if (!lista) erro(404, 'NOT_FOUND', 'Município não encontrado.');
        else res.end(JSON.stringify(lista));
      } catch {
        erro(503, 'DEMANDS_UNAVAILABLE', 'Consulta de exemplos indisponível.');
      }
      return;
    }
    const fila = moderacaoExemplo && rotaFilaExemplo.exec(caminho);
    const revisao = moderacaoExemplo && rotaRevisaoExemplo.exec(caminho);
    if (moderacaoExemplo && (fila || revisao)) {
      const metodo = fila ? 'GET' : 'POST';
      if (req.method !== metodo) {
        res.setHeader('Allow', metodo);
        erro(405, 'METHOD_NOT_ALLOWED', 'Método não permitido.');
        return;
      }
      if (req.headers.origin || req.headers.host !== `127.0.0.1:${req.socket.localPort}`) {
        erro(403, 'PREVIEW_LOCAL_ONLY', 'Moderação disponível apenas no ambiente local.');
        return;
      }
      if (query) {
        erro(400, 'INVALID_INPUT', 'Dados da revisão inválidos.');
        return;
      }
      try {
        if (fila) {
          const municipioId = fila[1].toLowerCase();
          const itens = fila[2] ? await moderacaoExemplo.listarComentarios(municipioId) : await moderacaoExemplo.listar(municipioId);
          if (!itens) erro(404, 'NOT_FOUND', 'Município não encontrado.');
          else res.end(JSON.stringify({ itens }));
        } else if (revisao) {
          const municipioId = revisao[1].toLowerCase();
          const codigo = revisao[3].toLowerCase();
          const decisao = revisao[4].toLowerCase() === 'publicar' ? 'PUBLICADA' : 'REJEITADA';
          const resultado = revisao[2]
            ? await moderacaoExemplo.decidirComentario({ municipioId, comentarioId: codigo, decisao, requestId })
            : await moderacaoExemplo.decidir({ municipioId, codigoPublico: codigo, decisao, requestId });
          if (resultado === 'NAO_ENCONTRADA') erro(404, 'NOT_FOUND', 'Exemplo não encontrado.');
          else if (resultado === 'JA_REVISADA') erro(409, 'ALREADY_REVIEWED', 'O exemplo já foi revisado.');
          else if (resultado === 'VERSAO_DIVERGENTE') erro(409, 'STALE_REVIEW', 'O exemplo mudou. Atualize a fila.');
          else res.end(JSON.stringify({ visibilidade: resultado }));
        }
      } catch {
        erro(503, 'MODERATION_UNAVAILABLE', 'Moderação de exemplo indisponível.');
      }
      return;
    }
    const acompanhamento = acompanharExemplo && rotaAcompanharExemplo.exec(caminho);
    if (acompanharExemplo && acompanhamento) {
      const marcar = !!acompanhamento[3];
      if (req.method !== (marcar ? 'POST' : 'GET') || query) {
        erro(400, 'INVALID_INPUT', 'Dados da consulta inválidos.');
        return;
      }
      if (req.headers.host !== `127.0.0.1:${req.socket.localPort}` || (marcar && req.headers.origin)) {
        erro(403, 'PREVIEW_LOCAL_ONLY', 'Consulta disponível apenas no ambiente local.');
        return;
      }
      try {
        const municipioId = acompanhamento[1].toLowerCase();
        const codigoPublico = acompanhamento[2].toLowerCase();
        if (marcar) {
          await acompanharExemplo.marcarLidos(municipioId, codigoPublico);
          res.statusCode = 204;
          res.end();
          return;
        }
        const demanda = await acompanharExemplo.consultar(municipioId, codigoPublico);
        if (!demanda) {
          erro(404, 'NOT_FOUND', 'Exemplo não encontrado.');
          return;
        }
        res.end(JSON.stringify(demanda));
      } catch {
        erro(503, 'DEMANDS_UNAVAILABLE', 'Consulta de exemplo indisponível.');
      }
      return;
    }
    const exemplo = registrarExemplo && rotaRegistroExemplo.exec(caminho);
    if (registrarExemplo && exemplo) {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        erro(405, 'METHOD_NOT_ALLOWED', 'Método não permitido.');
        return;
      }
      if (req.headers.origin || req.headers.host !== `127.0.0.1:${req.socket.localPort}`) {
        erro(403, 'PREVIEW_LOCAL_ONLY', 'Envio disponível apenas pelo portal local.');
        return;
      }
      const chave = req.headers['idempotency-key'];
      if (query || typeof chave !== 'string' || chave.length !== 36 || exemplo[2].length > 100) {
        erro(400, 'INVALID_INPUT', 'Dados do exemplo inválidos.');
        return;
      }
      try {
        const resultado = await registrarExemplo({
          municipioId: exemplo[1].toLowerCase(), categoriaSlug: exemplo[2], chaveRegistro: chave, requestId,
        });
        if (resultado.status === 'CRIADA' || resultado.status === 'REPETIDA') {
          res.statusCode = resultado.status === 'CRIADA' ? 201 : 200;
          res.end(JSON.stringify({ codigoPublico: resultado.codigoPublico, visibilidade: 'PENDENTE_MODERACAO' }));
          return;
        }
        if (resultado.status === 'CONFLITO') {
          erro(409, 'REGISTRATION_CONFLICT', 'Este envio já foi usado com outra categoria.');
          return;
        }
        erro(400, 'INVALID_INPUT', 'Não foi possível registrar o exemplo.');
      } catch {
        erro(503, 'DEMANDS_UNAVAILABLE', 'Registro de exemplo indisponível.');
      }
      return;
    }
    const lista = caminho === '/v1/municipios';
    const detalhe = /^\/v1\/municipios\/([A-Za-z]{2})\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(caminho);
    const demandas = rotaDemandas.exec(caminho);
    const resumoDemandas = rotaResumoDemandas.exec(caminho);
    const comentarios = rotaComentarios.exec(caminho);

    if (caminho !== '/v1/health' && !lista && !detalhe && !demandas && !resumoDemandas && !comentarios) {
      erro(404, 'NOT_FOUND', 'Rota inexistente.');
      return;
    }
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      erro(405, 'METHOD_NOT_ALLOWED', 'Método não permitido.');
      return;
    }
    if (caminho === '/v1/health') {
      res.end(JSON.stringify({ status: 'ok' }));
      return;
    }

    if (comentarios) {
      const parametros = new URLSearchParams(query);
      const validos = [...parametros.keys()].every((chave) => ['pagina', 'limite'].includes(chave) && parametros.getAll(chave).length === 1);
      const pagina = validos ? validarPaginacao(parametros) : null;
      if (!pagina) {
        erro(400, 'INVALID_FILTER', 'Parâmetros da lista de comentários inválidos.');
        return;
      }
      try {
        if (cadastro?.listarComentarios) {
          const resultado = await cadastro.listarComentarios({
            municipioId: comentarios[1].toLowerCase(), codigoPublico: comentarios[2].toLowerCase(), ...pagina,
          });
          if (!resultado) erro(404, 'NOT_FOUND', 'Demanda publicada não encontrada.');
          else res.end(JSON.stringify({ ...resultado, ...pagina }));
          return;
        }
      } catch {
        // Uma falha de consulta deve manter o estado de indisponibilidade.
      }
      erro(503, 'COMMENTS_UNAVAILABLE', 'Comentários indisponíveis.');
      return;
    }

    if (resumoDemandas) {
      const parametros = new URLSearchParams(query);
      const periodo = parametros.size === 2
        ? validarPeriodoDemandas(parametros.get('inicio'), parametros.get('fim'))
        : null;
      if (parametros.size > 0 && !periodo) {
        erro(400, 'INVALID_FILTER', 'Informe um intervalo válido de até 366 dias.');
        return;
      }
      try {
        if (cadastro?.resumirDemandas) {
          const resumo = await cadastro.resumirDemandas(resumoDemandas[1].toLowerCase(), periodo ?? undefined);
          if (!resumo) {
            erro(404, 'NOT_FOUND', 'Município não encontrado.');
            return;
          }
          res.end(JSON.stringify(resumo));
          return;
        }
      } catch {
        // Uma falha de consulta deve manter o estado de indisponibilidade.
      }
      erro(503, 'ANALYTICS_UNAVAILABLE', 'Indicador indisponível.');
      return;
    }

    if (demandas) {
      const municipioId = demandas[1].toLowerCase();
      const codigo = demandas[2]?.toLowerCase();
      const filtro = validarFiltroDemandas(new URLSearchParams(query));
      if (!filtro || (codigo && query)) {
        erro(400, 'INVALID_FILTER', 'Parâmetros da consulta de demandas inválidos.');
        return;
      }
      try {
        if (codigo && cadastro?.buscarDemanda) {
          const demanda = await cadastro.buscarDemanda(municipioId, codigo);
          if (!demanda) {
            erro(404, 'NOT_FOUND', 'Demanda não encontrada.');
            return;
          }
          res.end(JSON.stringify(demanda));
          return;
        }
        if (!codigo && cadastro?.listarDemandas) {
          const resultado = await cadastro.listarDemandas({ municipioId, ...filtro });
          if (!resultado) {
            erro(404, 'NOT_FOUND', 'Município não encontrado.');
            return;
          }
          res.end(JSON.stringify({ ...resultado, pagina: filtro.pagina, limite: filtro.limite }));
          return;
        }
      } catch {
        // Uma falha de consulta deve manter o estado de indisponibilidade.
      }
      erro(503, 'DEMANDS_UNAVAILABLE', 'Consulta de demandas indisponível.');
      return;
    }

    const filtro = lista ? validarFiltroMunicipal(new URLSearchParams(query)) : undefined;
    if (filtro === null || (detalhe && (detalhe[2].length > 100 || query))) {
      erro(400, 'INVALID_FILTER', 'Parâmetros do cadastro municipal inválidos.');
      return;
    }
    if (!cadastro) {
      erro(503, 'MUNICIPAL_CATALOG_UNAVAILABLE', 'Cadastro municipal indisponível.');
      return;
    }

    try {
      if (filtro) {
        const { itens, temProxima } = await cadastro.listar(filtro);
        res.end(JSON.stringify({ itens, pagina: filtro.pagina, limite: filtro.limite, temProxima }));
      } else if (detalhe) {
        const municipio = await cadastro.buscar(detalhe[1].toUpperCase(), detalhe[2]);
        if (!municipio) {
          erro(404, 'NOT_FOUND', 'Município não encontrado.');
          return;
        }
        res.end(JSON.stringify(municipio));
      }
    } catch {
      erro(503, 'MUNICIPAL_CATALOG_UNAVAILABLE', 'Cadastro municipal indisponível.');
    }
  });
}
