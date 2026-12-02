import { categoriasDemandas } from '../../../packages/config/categorias-demandas.ts';
import { criarServidor } from '../src/server.ts';
import { demandas, municipios } from './fixtures.ts';

if (process.env.NODE_ENV === 'production' || process.env.DATABASE_URL) {
  throw new Error('A prévia sintética exige um ambiente local sem DATABASE_URL.');
}

const servidor = criarServidor({
  async listar({ uf, pagina, limite }) {
    const itens = municipios.filter((municipio) => !uf || municipio.uf === uf)
      .sort((a, b) => a.uf.localeCompare(b.uf) || a.slug.localeCompare(b.slug));
    const inicio = (pagina - 1) * limite;
    return { itens: itens.slice(inicio, inicio + limite), temProxima: itens.length > inicio + limite };
  },
  async buscar(uf, slug) {
    return municipios.find((municipio) => municipio.uf === uf && municipio.slug === slug) ?? null;
  },
  async listarDemandas({ municipioId, categoria, pagina, limite }) {
    if (!municipios.some(({ id }) => id === municipioId)) return null;
    const itens = demandas.filter((item) => item.municipioId === municipioId
      && (!categoria || item.publicado.categoria.slug === categoria)).map(({ publicado }) => publicado);
    const inicio = (pagina - 1) * limite;
    return { itens: itens.slice(inicio, inicio + limite), temProxima: itens.length > inicio + limite };
  },
  async buscarDemanda(municipioId, codigoPublico) {
    return demandas.find((item) => item.municipioId === municipioId && item.publicado.codigoPublico === codigoPublico)?.publicado ?? null;
  },
  async resumirDemandas(municipioId, periodo) {
    const municipio = municipios.find(({ id }) => id === municipioId);
    if (!municipio) return null;
    const formato = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: municipio.fuso });
    const locais = demandas.filter((item) => {
      if (item.municipioId !== municipioId) return false;
      if (!periodo) return true;
      const dia = formato.format(item.publicado.criadaEm);
      return dia >= periodo.inicio && dia <= periodo.fim;
    });
    const porCategoria = categoriasDemandas.map((categoria) => ({
      ...categoria,
      total: locais.filter(({ publicado }) => publicado.categoria.slug === categoria.slug).length,
    })).filter(({ total }) => total > 0);
    return {
      total: locais.length, porCategoria, apuradoEm: new Date(), versao: 1,
      ...(periodo && { periodo: { ...periodo, fuso: municipio.fuso } }),
    };
  },
});

servidor.prependListener('request', (_req, res) => {
  res.setHeader('X-Demandas-Data-Mode', 'synthetic-preview');
  res.setHeader('Cache-Control', 'no-store');
});

const porta = Number(process.env.PORT ?? '3001');
if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
  throw new Error('PORT precisa ser um número inteiro entre 1 e 65535.');
}
servidor.listen(porta, '127.0.0.1', () => {
  console.log(`API de prévia sintética disponível em http://127.0.0.1:${porta}`);
});
