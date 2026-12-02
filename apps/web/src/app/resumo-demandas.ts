import { consultarCadastro } from './catalogo-municipal';
import { formatoCodigoPublico } from './demandas-publicas';

type CategoriaResumo = { slug: string; nome: string; total: number };

function contagem(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 0;
}

function categoriaValida(valor: unknown): valor is CategoriaResumo {
  if (!valor || typeof valor !== 'object') return false;
  const categoria = valor as Partial<CategoriaResumo>;
  return typeof categoria.slug === 'string' && typeof categoria.nome === 'string' && contagem(categoria.total);
}

export async function buscarResumoDemandas(municipioId: string | undefined, periodo?: { inicio: string; fim: string }) {
  if (!municipioId || !formatoCodigoPublico.test(municipioId)) return null;
  const query = periodo ? `?${new URLSearchParams(periodo)}` : '';
  const resposta = await consultarCadastro(`/${municipioId}/analytics/demandas-publicadas${query}`);
  if (resposta?.status === 400) return { estado: 'periodo-invalido' } as const;
  if (!resposta?.ok) return null;
  const dados: unknown = await resposta.json().catch(() => null);
  if (!dados || typeof dados !== 'object') return null;
  const { total, porCategoria, apuradoEm, versao } = dados as Record<string, unknown>;
  if (!contagem(total) || !Array.isArray(porCategoria) || !porCategoria.every(categoriaValida)
    || typeof apuradoEm !== 'string' || !Number.isFinite(Date.parse(apuradoEm)) || versao !== 1) return null;
  return {
    estado: 'disponivel' as const, total, porCategoria, apuradoEm, versao,
    sintetico: resposta.headers.get('X-Demandas-Data-Mode') === 'synthetic-preview',
    postgresql: resposta.headers.get('X-Demandas-Data-Source') === 'postgresql-preview',
  };
}
