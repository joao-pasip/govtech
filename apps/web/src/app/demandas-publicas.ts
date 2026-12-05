import { consultarCadastro } from './catalogo-municipal';

export const formatoCodigoPublico = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type Demanda = {
  codigoPublico: string;
  titulo: string;
  criadaEm: string;
  categoria: { nome: string };
  totalApoios?: number;
  historicoPublico?: { tipo: 'PUBLICADA'; ocorridoEm: string }[];
};

function eventoPublicoValido(valor: unknown) {
  if (!valor || typeof valor !== 'object') return false;
  const { tipo, ocorridoEm } = valor as Record<string, unknown>;
  return tipo === 'PUBLICADA' && typeof ocorridoEm === 'string' && Number.isFinite(Date.parse(ocorridoEm));
}

function demandaValida(valor: unknown): valor is Demanda {
  if (!valor || typeof valor !== 'object') return false;
  const { codigoPublico, titulo, criadaEm, categoria, totalApoios, historicoPublico } = valor as Partial<Demanda>;
  return typeof codigoPublico === 'string' && formatoCodigoPublico.test(codigoPublico) && typeof titulo === 'string'
    && typeof criadaEm === 'string' && Number.isFinite(Date.parse(criadaEm))
    && typeof categoria?.nome === 'string'
    && (historicoPublico === undefined || (Array.isArray(historicoPublico) && historicoPublico.every(eventoPublicoValido)))
    && (totalApoios === undefined || (typeof totalApoios === 'number' && Number.isSafeInteger(totalApoios) && totalApoios >= 0));
}

export async function listarDemandasPublicas(municipioId: string | undefined, categoria: string | undefined, pagina: number) {
  if (!municipioId || !formatoCodigoPublico.test(municipioId)) return null;
  const query = new URLSearchParams({ pagina: String(pagina) });
  if (categoria) query.set('categoria', categoria);
  const resposta = await consultarCadastro(`/${municipioId}/demandas?${query}`);
  if (!resposta?.ok) return null;
  const dados: unknown = await resposta.json().catch(() => null);
  if (!dados || typeof dados !== 'object' || !('itens' in dados) || !('temProxima' in dados)
    || !Array.isArray(dados.itens) || !dados.itens.every(demandaValida) || typeof dados.temProxima !== 'boolean') return null;
  return {
    itens: dados.itens,
    temProxima: dados.temProxima,
    sintetica: resposta.headers.get('X-Demandas-Data-Mode') === 'synthetic-preview',
    postgresql: resposta.headers.get('X-Demandas-Data-Source') === 'postgresql-preview',
  };
}

export async function buscarDemandaPublica(municipioId: string | undefined, codigoPublico: string) {
  if (!municipioId || !formatoCodigoPublico.test(municipioId) || !formatoCodigoPublico.test(codigoPublico)) return null;
  const resposta = await consultarCadastro(`/${municipioId}/demandas/${codigoPublico}`);
  if (resposta?.status === 404) return { estado: 'nao-encontrada' } as const;
  if (!resposta?.ok) return null;
  const demanda: unknown = await resposta.json().catch(() => null);
  if (!demandaValida(demanda) || demanda.codigoPublico.toLowerCase() !== codigoPublico.toLowerCase()) return null;
  return {
    estado: 'encontrada',
    demanda,
    sintetica: resposta.headers.get('X-Demandas-Data-Mode') === 'synthetic-preview',
    postgresql: resposta.headers.get('X-Demandas-Data-Source') === 'postgresql-preview',
  } as const;
}

type Comentario = { id: string; texto: string; criadoEm: string };

function comentarioValido(valor: unknown): valor is Comentario {
  if (!valor || typeof valor !== 'object') return false;
  const { id, texto, criadoEm } = valor as Partial<Comentario>;
  return typeof id === 'string' && formatoCodigoPublico.test(id) && typeof texto === 'string'
    && typeof criadoEm === 'string' && Number.isFinite(Date.parse(criadoEm));
}

export async function listarComentariosPublicos(municipioId: string | undefined, codigo: string, pagina: number) {
  if (!municipioId || !formatoCodigoPublico.test(municipioId) || !formatoCodigoPublico.test(codigo)) return null;
  const resposta = await consultarCadastro(`/${municipioId}/demandas/${codigo}/comentarios?pagina=${pagina}`);
  if (!resposta?.ok) return null;
  const dados: unknown = await resposta.json().catch(() => null);
  if (!dados || typeof dados !== 'object' || !('itens' in dados) || !('temProxima' in dados)
    || !Array.isArray(dados.itens) || !dados.itens.every(comentarioValido) || typeof dados.temProxima !== 'boolean') return null;
  return { itens: dados.itens, temProxima: dados.temProxima };
}

export function formatadorData(fuso: string | undefined, incluirHora = false) {
  const opcoes: Intl.DateTimeFormatOptions = incluirHora
    ? { dateStyle: 'medium', timeStyle: 'short' }
    : { dateStyle: 'medium' };
  try {
    return new Intl.DateTimeFormat('pt-BR', { ...opcoes, timeZone: fuso ?? 'UTC' });
  } catch {
    return new Intl.DateTimeFormat('pt-BR', { ...opcoes, timeZone: 'UTC' });
  }
}
