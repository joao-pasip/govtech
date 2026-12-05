import type { IncomingMessage, ServerResponse } from 'node:http';
import type { abrirParticipacao } from '@demandas/database/participacao';
import { cookieSessaoExpirado, lerSessao } from './cookie-sessao.ts';
import { validarPaginacao } from './municipios-publicos.ts';

export type ParticipacaoHttp = Pick<ReturnType<typeof abrirParticipacao>, 'apoio' | 'comentar'>
  & Partial<Pick<ReturnType<typeof abrirParticipacao>, 'denunciar' | 'listarRelatos' | 'acompanhar' | 'lerAvisos'>>
  & Partial<Pick<ReturnType<typeof abrirParticipacao>, 'consultarSessao' | 'encerrarSessao'>>
  & { origem: string };

const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const rota = new RegExp(`^/v1/municipios/(${uuid})/demandas/(${uuid})/(apoio|comentarios)$`);
const rotaDenuncia = new RegExp(`^/v1/municipios/(${uuid})/demandas/(${uuid})(?:/comentarios/(${uuid}))?/denuncias$`);
const rotaConta = new RegExp(`^/v1/municipios/(${uuid})/meus-relatos(?:/(${uuid})(/ler)?)?$`);
const chaveValida = new RegExp(`^${uuid}$`);
const limiteBytes = 8192;

async function lerCampo(req: IncomingMessage, campo: string): Promise<string | null> {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') return null;
  const partes: Buffer[] = [];
  let tamanho = 0;
  for await (const parte of req.iterator({ destroyOnReturn: false })) {
    tamanho += parte.length;
    if (tamanho > limiteBytes) return null;
    partes.push(parte);
  }
  try {
    const dados: unknown = JSON.parse(Buffer.concat(partes).toString('utf8'));
    if (!dados || typeof dados !== 'object' || Object.keys(dados).length !== 1 || !Object.hasOwn(dados, campo)) return null;
    const valor = (dados as Record<string, unknown>)[campo];
    return typeof valor === 'string' ? valor : null;
  } catch {
    return null;
  }
}

export async function tratarParticipacaoHttp(
  req: IncomingMessage, res: ServerResponse, caminho: string, query: string | undefined, requestId: string,
  operacao: ParticipacaoHttp | undefined, erro: (status: number, code: string, message: string) => void,
) {
  if (caminho === '/v1/cidadao/sessao' && operacao?.consultarSessao && operacao.encerrarSessao) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'GET' && req.method !== 'DELETE') {
      res.setHeader('Allow', 'GET, DELETE');
      erro(405, 'METHOD_NOT_ALLOWED', 'Método não permitido.');
    } else if ((req.method === 'DELETE' || req.headers.origin !== undefined) && req.headers.origin !== operacao.origem) {
      erro(403, 'ORIGIN_FORBIDDEN', 'Origem da solicitação não autorizada.');
    } else {
      const token = lerSessao(req.headers.cookie);
      try {
        if (req.method === 'DELETE') {
          if (token) await operacao.encerrarSessao(token);
          res.setHeader('Set-Cookie', cookieSessaoExpirado);
          res.statusCode = 204;
          res.end();
        } else {
          const sessao = token && await operacao.consultarSessao(token);
          if (sessao) res.end(JSON.stringify(sessao));
          else erro(401, 'SESSION_REQUIRED', 'Entre com uma sessão válida.');
        }
      } catch {
        erro(503, 'SESSION_UNAVAILABLE', 'Serviço de sessão indisponível.');
      }
    }
    return true;
  }
  const denuncia = operacao?.denunciar && rotaDenuncia.exec(caminho);
  const conta = operacao?.listarRelatos && operacao.acompanhar && operacao.lerAvisos && rotaConta.exec(caminho);
  const alvo = conta || denuncia || (operacao && rota.exec(caminho));
  if (!operacao || !alvo) return false;
  const [, municipioId, codigoPublico, recurso] = alvo;
  const metodo = req.method;
  const apoio = !conta && !denuncia && recurso === 'apoio';
  if (!conta && !denuncia && !apoio && metodo !== 'POST') return false; // A leitura pública tem seu próprio contrato.
  res.setHeader('Cache-Control', 'no-store');
  const permitidos = conta ? [recurso ? 'POST' : 'GET'] : apoio ? ['GET', 'PUT', 'DELETE'] : ['POST'];
  if (!metodo || !permitidos.includes(metodo)) {
    res.setHeader('Allow', permitidos.join(', '));
    erro(405, 'METHOD_NOT_ALLOWED', 'Método não permitido.');
    return true;
  }
  if ((metodo !== 'GET' || req.headers.origin !== undefined) && req.headers.origin !== operacao.origem) {
    erro(403, 'ORIGIN_FORBIDDEN', 'Origem da solicitação não autorizada.');
    return true;
  }
  const token = lerSessao(req.headers.cookie);
  if (!token) {
    erro(401, 'SESSION_REQUIRED', 'Entre com uma sessão válida.');
    return true;
  }
  if (query && !(conta && !codigoPublico)) {
    erro(400, 'INVALID_INPUT', 'Parâmetros da solicitação inválidos.');
    return true;
  }
  const entrada = { municipioId, codigoPublico, token };
  try {
    if (conta && operacao.listarRelatos && operacao.acompanhar && operacao.lerAvisos) {
      const parametros = new URLSearchParams(query);
      const filtrosValidos = [...parametros.keys()].every((chave) =>
        ['pagina', 'limite'].includes(chave) && parametros.getAll(chave).length === 1);
      const pagina = filtrosValidos ? validarPaginacao(parametros) : null;
      if (!pagina) {
        erro(400, 'INVALID_INPUT', 'Parâmetros da lista inválidos.');
        return true;
      }
      const resultado = !codigoPublico ? await operacao.listarRelatos({ token, municipioId, ...pagina })
        : recurso ? await operacao.lerAvisos(entrada) : await operacao.acompanhar(entrada);
      if (resultado === 'NAO_AUTENTICADO') erro(401, 'SESSION_REQUIRED', 'Entre com uma sessão válida.');
      else if (!resultado) erro(404, 'NOT_FOUND', 'Relato não encontrado na sua conta.');
      else if (resultado === 'LIDOS') {
        res.statusCode = 204;
        res.end();
      } else res.end(JSON.stringify(resultado));
    } else if (denuncia && operacao.denunciar) {
      const motivo = await lerCampo(req, 'motivo');
      if (motivo === null) {
        req.resume();
        erro(400, 'INVALID_INPUT', 'Motivo da denúncia inválido.');
        return true;
      }
      const resultado = await operacao.denunciar({ ...entrada, comentarioId: denuncia[3], motivo, requestId });
      if (resultado === 'CRIADA' || resultado === 'REPETIDA') {
        res.statusCode = resultado === 'CRIADA' ? 201 : 200;
        res.end(JSON.stringify({ recebido: true }));
      } else if (resultado === 'NAO_AUTENTICADA') erro(401, 'SESSION_REQUIRED', 'Entre com uma sessão válida.');
      else if (resultado === 'NAO_ENCONTRADO') erro(404, 'NOT_FOUND', 'Conteúdo publicado não encontrado.');
      else erro(400, 'INVALID_INPUT', 'Motivo da denúncia inválido.');
    } else if (apoio) {
      const resultado = await operacao.apoio({ ...entrada, ativo: metodo === 'GET' ? undefined : metodo === 'PUT' });
      if (resultado === 'NAO_AUTENTICADO') erro(401, 'SESSION_REQUIRED', 'Entre com uma sessão válida.');
      else if (!resultado) erro(404, 'NOT_FOUND', 'Demanda publicada não encontrada.');
      else res.end(JSON.stringify(resultado));
    } else {
      const chaveRegistro = req.headers['idempotency-key'];
      const texto = typeof chaveRegistro === 'string' && chaveValida.test(chaveRegistro) ? await lerCampo(req, 'texto') : null;
      if (texto === null || typeof chaveRegistro !== 'string') {
        req.resume();
        erro(400, 'INVALID_INPUT', 'Dados do comentário inválidos.');
        return true;
      }
      const resultado = await operacao.comentar({ ...entrada, texto, chaveRegistro, requestId });
      if (resultado === 'CRIADO' || resultado === 'REPETIDO') {
        res.statusCode = resultado === 'CRIADO' ? 201 : 200;
        res.end(JSON.stringify({ recebido: true }));
      } else if (resultado === 'NAO_AUTENTICADO') erro(401, 'SESSION_REQUIRED', 'Entre com uma sessão válida.');
      else if (resultado === 'NAO_ENCONTRADA') erro(404, 'NOT_FOUND', 'Demanda publicada não encontrada.');
      else if (resultado === 'CONFLITO') erro(409, 'REGISTRATION_CONFLICT', 'A chave já foi usada para outro comentário.');
      else erro(400, 'INVALID_INPUT', 'Dados do comentário inválidos.');
    }
  } catch {
    erro(503, 'PARTICIPATION_UNAVAILABLE', 'Participação indisponível no momento.');
  }
  return true;
}
