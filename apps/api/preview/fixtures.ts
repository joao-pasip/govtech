import { categoriasDemandas } from '../../../packages/config/categorias-demandas.ts';
import { municipiosPiloto } from '../../../packages/config/municipios-piloto.ts';

export const municipios = municipiosPiloto.map((municipio, indice) => ({
  ...municipio,
  id: `00000000-0000-4000-8000-00000000000${indice + 1}`,
}));

// Exemplos genéricos. Nenhum item descreve uma ocorrência real nos municípios.
const modelos = [
  { titulo: 'Pedido de manutenção de iluminação', criadaEm: '2026-11-26T14:00:00Z', categoria: categoriasDemandas[0] },
  { titulo: 'Solicitação de limpeza de área pública', criadaEm: '2026-11-25T14:00:00Z', categoria: categoriasDemandas[1] },
  { titulo: 'Pedido de reparo em via pública', criadaEm: '2026-11-24T14:00:00Z', categoria: categoriasDemandas[2] },
];

export const demandas = municipios.flatMap(({ id }, municipioIndice) =>
  modelos.map((modelo, indice) => ({
    municipioId: id,
    publicado: {
      ...modelo,
      codigoPublico: `00000000-0000-4000-8000-${String(100 + municipioIndice * modelos.length + indice).padStart(12, '0')}`,
      titulo: `Exemplo sintético: ${modelo.titulo}`,
      criadaEm: new Date(modelo.criadaEm),
    },
  })),
);
