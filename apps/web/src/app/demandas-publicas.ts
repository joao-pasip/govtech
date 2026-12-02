import { consultarCadastro } from './catalogo-municipal';

export const formatoCodigoPublico = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

type Demanda = {
  codigoPublico: string;
  titulo: string;
  criadaEm: string;
  categoria: { nome: string };
};

function demandaValida(valor: unknown): valor is Demanda {
  if (!valor || typeof valor !== 'object') return false;
  const { codigoPublico, titulo, criadaEm, categoria } = valor as Partial<Demanda>;
  return typeof codigoPublico === 'string' && formatoCodigoPublico.test(codigoPublico) && typeof titulo === 'string'
    && typeof criadaEm === 'string' && Number.isFinite(Date.parse(criadaEm))
    && typeof categoria?.nome === 'string';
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
  } as const;
}

export function formatadorData(fuso: string | undefined) {
  try {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: fuso ?? 'UTC' });
  } catch {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeZone: 'UTC' });
  }
}
