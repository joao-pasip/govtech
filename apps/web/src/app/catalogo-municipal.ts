import { municipiosPiloto } from '../../../../packages/config/municipios-piloto';

type Municipio = { id?: string; uf: string; slug: string; nome: string; fuso?: string };

const pilotos: Municipio[] = municipiosPiloto.map(({ uf, slug, nome, fuso }) => ({ uf: uf.toLowerCase(), slug, nome, fuso }));

function municipioValido(valor: unknown): valor is Municipio {
  if (typeof valor !== 'object' || valor === null) return false;
  const { uf, slug, nome } = valor as Partial<Municipio>;
  return typeof uf === 'string' && /^[A-Za-z]{2}$/.test(uf)
    && typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    && typeof nome === 'string' && nome.length > 0;
}

export async function consultarCadastro(caminho: string) {
  const origem = process.env.CADASTRO_API_URL
    ?? (process.env.NODE_ENV === 'development' ? 'http://127.0.0.1:3001' : undefined);
  if (!origem) return null;

  try {
    const resposta = await fetch(new URL(`/v1/municipios${caminho}`, origem), {
      cache: 'no-store',
      signal: AbortSignal.timeout(1500),
    });
    if (process.env.NODE_ENV !== 'development' && resposta.headers.get('X-Demandas-Data-Mode') === 'synthetic-preview') return null;
    return resposta;
  } catch {
    return null;
  }
}

export async function listarMunicipios(pagina = 1) {
  const resposta = await consultarCadastro(`?pagina=${pagina}`);
  if (resposta?.ok) {
    const dados: unknown = await resposta.json().catch(() => null);
    if (typeof dados === 'object' && dados !== null && 'itens' in dados && 'temProxima' in dados
      && Array.isArray(dados.itens) && dados.itens.every(municipioValido) && typeof dados.temProxima === 'boolean') {
      const fonte = resposta.headers.get('X-Demandas-Data-Mode') === 'synthetic-preview'
        ? resposta.headers.get('X-Demandas-Data-Source') === 'postgresql-preview' ? 'postgresql-previa' : 'sintetica'
        : 'cadastro';
      return { municipios: dados.itens, temProxima: dados.temProxima, fonte } as const;
    }
  }
  if (process.env.NODE_ENV === 'development') {
    return { municipios: pagina === 1 ? pilotos : [], temProxima: false, fonte: 'previa' } as const;
  }
  return { municipios: [], temProxima: false, fonte: 'indisponivel' } as const;
}

export async function resolverMunicipio(uf: string, slug: string) {
  if (!/^[A-Za-z]{2}$/.test(uf) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) return null;
  const resposta = await consultarCadastro(`/${uf}/${slug}`);
  if (resposta?.status === 404) return null;
  if (resposta?.ok) {
    const dado: unknown = await resposta.json().catch(() => null);
    if (municipioValido(dado) && dado.uf.toLowerCase() === uf.toLowerCase() && dado.slug === slug) return dado;
  }
  return process.env.NODE_ENV === 'development'
    ? pilotos.find((item) => item.uf === uf.toLowerCase() && item.slug === slug) ?? null
    : null;
}

export function rotaMunicipio({ uf, slug }: Municipio) {
  return `/${uf.toLowerCase()}/${slug}`;
}
