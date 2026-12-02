import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import type { CadastroMunicipalPublico, ConsultaDemandasPublicas, ConsultaResumoDemandas } from '@demandas/database/municipios-publicos';
import { validarFiltroDemandas, validarFiltroMunicipal } from './municipios-publicos.ts';
import { validarPeriodoDemandas } from './periodo-demandas.ts';

const formatoUuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const rotaDemandas = new RegExp(`^/v1/municipios/(${formatoUuid})/demandas(?:/(${formatoUuid}))?$`, 'i');
const rotaResumoDemandas = new RegExp(`^/v1/municipios/(${formatoUuid})/analytics/demandas-publicadas$`, 'i');
const rotaRegistroExemplo = new RegExp(`^/v1/preview/municipios/(${formatoUuid})/demandas/([a-z0-9]+(?:-[a-z0-9]+)*)$`, 'i');
const rotaAcompanharExemplo = new RegExp(`^/v1/preview/municipios/(${formatoUuid})/demandas/(${formatoUuid})/acompanhar$`, 'i');

type RegistrarExemplo = (dados: { municipioId: string; categoriaSlug: string; chaveRegistro: string; requestId: string }) =>
  Promise<{ status: string; codigoPublico?: string }>;
type ConsultarExemplo = (municipioId: string, codigoPublico: string) =>
  Promise<{ codigoPublico: string; titulo: string; criadaEm: Date; visibilidade: string } | null>;

export function criarServidor(
  cadastro?: CadastroMunicipalPublico & Partial<ConsultaDemandasPublicas & ConsultaResumoDemandas>,
  registrarExemplo?: RegistrarExemplo,
  consultarExemplo?: ConsultarExemplo,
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
    const acompanhamento = consultarExemplo && rotaAcompanharExemplo.exec(caminho);
    if (consultarExemplo && acompanhamento) {
      if (req.method !== 'GET' || query) {
        erro(400, 'INVALID_INPUT', 'Dados da consulta inválidos.');
        return;
      }
      if (req.headers.host !== `127.0.0.1:${req.socket.localPort}`) {
        erro(403, 'PREVIEW_LOCAL_ONLY', 'Consulta disponível apenas no ambiente local.');
        return;
      }
      try {
        const demanda = await consultarExemplo(acompanhamento[1].toLowerCase(), acompanhamento[2].toLowerCase());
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

    if (caminho !== '/v1/health' && !lista && !detalhe && !demandas && !resumoDemandas) {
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
