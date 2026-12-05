import type { IncomingMessage, ServerResponse } from 'node:http';
import type {
  ConsultarDenuncias, OperacaoDenuncia,
  ConsultarFilaComentarios, ConsultarFilaModeracao, OperacaoModeracao, OperacaoModeracaoComentario, SessaoAdminPublica,
} from '@demandas/database/moderacao';
import { validarPaginacao } from './municipios-publicos.ts';
import { cookieSessaoExpirado, lerSessao } from './cookie-sessao.ts';

export type ModeracaoHttp = {
  origem: string;
  decidir: OperacaoModeracao;
  consultarSessao?(token: string): Promise<SessaoAdminPublica | null>;
  consultarFila?: ConsultarFilaModeracao;
  consultarFilaComentarios?: ConsultarFilaComentarios;
  decidirComentario?: OperacaoModeracaoComentario;
  consultarDenuncias?: ConsultarDenuncias;
  decidirDenuncia?: OperacaoDenuncia;
  encerrarSessao?(token: string): Promise<void>;
};

const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const rota = new RegExp(`^/v1/admin/municipios/(${uuid})/demandas/(${uuid})/moderacao/(publicar|rejeitar)$`);
const rotaComentario = new RegExp(`^/v1/admin/municipios/(${uuid})/comentarios/(${uuid})/moderacao/(publicar|rejeitar)$`);
const rotaFila = new RegExp(`^/v1/admin/municipios/(${uuid})/moderacao(?:/(comentarios|denuncias))?$`);
const rotaDenuncia = new RegExp(`^/v1/admin/municipios/(${uuid})/denuncias/(${uuid})/(procedente|arquivar)$`);

export function validarOrigemAdmin(valor: string, variavel = 'ADMIN_ORIGIN') {
  const url = new URL(valor);
  const loopback = ['127.0.0.1', 'localhost'].includes(url.hostname);
  if (url.origin !== valor || (url.protocol !== 'https:' && !(process.env.NODE_ENV !== 'production' && loopback && url.protocol === 'http:'))) {
    throw new Error(`${variavel} deve ser uma origem HTTPS ou loopback para desenvolvimento.`);
  }
  return url.origin;
}

export async function tratarModeracaoHttp(
  req: IncomingMessage,
  res: ServerResponse,
  caminho: string,
  query: string | undefined,
  requestId: string,
  moderacao: ModeracaoHttp | undefined,
  erro: (status: number, code: string, message: string) => void,
) {
  if (caminho === '/v1/admin/sessao' && moderacao?.consultarSessao && moderacao.encerrarSessao) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET' && req.method !== 'DELETE') {
      res.setHeader('Allow', 'GET, DELETE');
      erro(405, 'METHOD_NOT_ALLOWED', 'Método não permitido.');
      return true;
    }
    if ((req.method === 'DELETE' || req.headers.origin !== undefined) && req.headers.origin !== moderacao.origem) {
      erro(403, 'ORIGIN_FORBIDDEN', 'Origem da solicitação não autorizada.');
      return true;
    }
    if (query) {
      erro(400, 'INVALID_INPUT', 'Parâmetros da sessão inválidos.');
      return true;
    }
    const token = lerSessao(req.headers.cookie);
    try {
      if (req.method === 'DELETE') {
        if (token) await moderacao.encerrarSessao(token);
        res.setHeader('Set-Cookie', cookieSessaoExpirado);
        res.statusCode = 204;
        res.end();
      } else {
        const sessao = token ? await moderacao.consultarSessao(token) : null;
        if (!sessao) erro(401, 'SESSION_REQUIRED', 'Entre com uma sessão válida.');
        else res.end(JSON.stringify(sessao));
      }
    } catch {
      erro(503, 'SESSION_UNAVAILABLE', 'Serviço de sessão indisponível no momento.');
    }
    return true;
  }
  const fila = moderacao && rotaFila.exec(caminho);
  const consultarFila = fila?.[2] === 'denuncias' ? moderacao?.consultarDenuncias
    : fila?.[2] === 'comentarios' ? moderacao?.consultarFilaComentarios : moderacao?.consultarFila;
  if (fila && moderacao && consultarFila) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      erro(405, 'METHOD_NOT_ALLOWED', 'Método não permitido.');
      return true;
    }
    if (req.headers.origin !== undefined && req.headers.origin !== moderacao.origem) {
      erro(403, 'ORIGIN_FORBIDDEN', 'Origem da solicitação não autorizada.');
      return true;
    }
    const token = lerSessao(req.headers.cookie);
    if (!token) {
      erro(401, 'SESSION_REQUIRED', 'Entre com uma sessão válida.');
      return true;
    }
    const parametros = new URLSearchParams(query);
    const filtrosValidos = [...parametros.keys()].every((chave) =>
      ['pagina', 'limite'].includes(chave) && parametros.getAll(chave).length === 1);
    const paginacao = filtrosValidos ? validarPaginacao(parametros) : null;
    if (!paginacao) {
      erro(400, 'INVALID_INPUT', 'Parâmetros da fila inválidos.');
      return true;
    }
    try {
      const resultado = await consultarFila({ token, municipioId: fila[1], ...paginacao });
      if (resultado) res.end(JSON.stringify(resultado));
      else erro(403, 'MODERATION_FORBIDDEN', 'A sessão não está autorizada a moderar neste município.');
    } catch {
      erro(503, 'MODERATION_UNAVAILABLE', 'Fila de moderação indisponível no momento.');
    }
    return true;
  }
  const comentario = moderacao?.decidirComentario && rotaComentario.exec(caminho);
  const denuncia = moderacao?.decidirDenuncia && rotaDenuncia.exec(caminho);
  const parametros = denuncia || comentario || (moderacao && rota.exec(caminho));
  if (!moderacao || !parametros) return false;
  const relato = !comentario && !denuncia;

  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    erro(405, 'METHOD_NOT_ALLOWED', 'Método não permitido.');
    return true;
  }
  if (req.headers.origin !== moderacao.origem) {
    erro(403, 'ORIGIN_FORBIDDEN', 'Origem da solicitação não autorizada.');
    return true;
  }
  if (query) {
    erro(400, 'INVALID_INPUT', 'Parâmetros da revisão inválidos.');
    return true;
  }
  const token = lerSessao(req.headers.cookie);
  if (!token) {
    erro(401, 'SESSION_REQUIRED', 'Entre com uma sessão válida.');
    return true;
  }
  const ifMatch = req.headers['if-match'];
  if (relato && ifMatch === undefined) {
    erro(428, 'VERSION_REQUIRED', 'Informe a versão do relato em revisão.');
    return true;
  }
  const versao = typeof ifMatch === 'string' ? /^"([1-9][0-9]{0,9})"$/.exec(ifMatch) : null;
  if (relato && (!versao || Number(versao[1]) > 2_147_483_647)) {
    erro(400, 'INVALID_INPUT', 'Versão da revisão inválida.');
    return true;
  }

  try {
    const [, municipioId, codigoPublico, acao] = parametros;
    const decisao = acao === 'publicar' ? 'PUBLICADA' : 'REJEITADA';
    const dados = { token, municipioId, requestId, decisao } as const;
    const resultado = denuncia && moderacao.decidirDenuncia
      ? await moderacao.decidirDenuncia({ token, municipioId, requestId, denunciaId: codigoPublico,
        decisao: acao === 'procedente' ? 'PROCEDENTE' : 'ARQUIVADA' })
      : comentario && moderacao.decidirComentario
      ? await moderacao.decidirComentario({ ...dados, comentarioId: codigoPublico })
      : await moderacao.decidir({ ...dados, codigoPublico, versaoEsperada: Number(versao?.[1]) });
    switch (resultado) {
      case 'PROCEDENTE':
      case 'ARQUIVADA':
        res.end(JSON.stringify({ estado: resultado }));
        break;
      case 'PUBLICADA':
      case 'REJEITADA':
        res.end(JSON.stringify({
          visibilidade: comentario ? (resultado === 'PUBLICADA' ? 'PUBLICADO' : 'REJEITADO') : resultado,
        }));
        break;
      case 'NAO_AUTORIZADA':
        erro(403, 'MODERATION_FORBIDDEN', 'A sessão não está autorizada a moderar neste município.');
        break;
      case 'NAO_ENCONTRADA':
        erro(404, 'NOT_FOUND', denuncia ? 'Denúncia não encontrada.' : comentario ? 'Comentário não encontrado.' : 'Demanda não encontrada.');
        break;
      case 'JA_REVISADA':
        erro(409, 'ALREADY_REVIEWED', denuncia ? 'A denúncia já foi revisada.'
          : comentario ? 'O comentário já foi revisado.' : 'A demanda já foi revisada.');
        break;
      case 'VERSAO_DIVERGENTE':
        erro(412, 'STALE_REVIEW', 'O relato mudou desde a consulta. Atualize a fila e revise a nova versão.');
        break;
      case 'INVALIDA':
        erro(400, 'INVALID_INPUT', 'Parâmetros da revisão inválidos.');
        break;
    }
  } catch {
    erro(503, 'MODERATION_UNAVAILABLE', 'Moderação indisponível no momento.');
  }
  return true;
}
