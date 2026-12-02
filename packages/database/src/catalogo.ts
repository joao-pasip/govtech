import type { PrismaClient } from '../generated/client.ts';
import { categoriasDemandas } from '../../config/categorias-demandas.ts';
import { municipiosPiloto } from '../../config/municipios-piloto.ts';

export async function semearCatalogo(banco: PrismaClient) {
  await banco.$transaction(async (tx) => {
    await tx.municipio.createMany({ data: [...municipiosPiloto], skipDuplicates: true });
    const municipios = await tx.municipio.findMany({
      where: { codigoIbge: { in: municipiosPiloto.map(({ codigoIbge }) => codigoIbge) } },
      select: { id: true },
    });
    if (municipios.length !== municipiosPiloto.length) {
      throw new Error('Conflito de UF e slug ao cadastrar os municípios piloto.');
    }
    await tx.configuracaoMunicipio.createMany({
      data: municipios.map(({ id }) => ({ municipioId: id })),
      skipDuplicates: true,
    });
    await tx.categoria.createMany({ data: [...categoriasDemandas], skipDuplicates: true });
  });
}
