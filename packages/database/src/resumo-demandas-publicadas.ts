import type { PrismaClient } from '../generated/client.ts';
import type { PeriodoResumoDemandas, ResumoDemandasPublicadas } from './contrato-municipios-publicos.d.ts';

export async function resumirDemandasPublicadas(banco: Pick<PrismaClient, '$queryRaw'>, municipioId: string, periodo?: PeriodoResumoDemandas) {
  const [resumo] = await banco.$queryRaw<(Omit<ResumoDemandasPublicadas, 'versao' | 'periodo'> & { fuso: string })[]>`
    WITH municipio_ativo AS (
      SELECT id, fuso FROM core.municipios WHERE id = ${municipioId}::uuid AND status = 'ATIVO'
    ), categorias_publicadas AS (
      SELECT categoria.slug, categoria.nome, count(*) AS total
      FROM citizen.demandas AS demanda
      JOIN municipio_ativo AS municipio ON municipio.id = demanda.municipio_id
      JOIN core.categorias AS categoria ON categoria.id = demanda.categoria_id
      WHERE demanda.visibilidade = 'PUBLICADA'
        AND (${periodo?.inicio ?? null}::date IS NULL OR demanda.criada_em >=
             (${periodo?.inicio ?? null}::date::timestamp AT TIME ZONE municipio.fuso))
        AND (${periodo?.fim ?? null}::date IS NULL OR demanda.criada_em <
             ((${periodo?.fim ?? null}::date + 1)::timestamp AT TIME ZONE municipio.fuso))
      GROUP BY categoria.id, categoria.slug, categoria.nome
    )
    SELECT COALESCE(sum(total), 0)::integer AS total,
           COALESCE(jsonb_agg(jsonb_build_object('slug', slug, 'nome', nome, 'total', total)
                             ORDER BY slug), '[]'::jsonb) AS "porCategoria",
           statement_timestamp() AS "apuradoEm",
           (SELECT fuso FROM municipio_ativo) AS fuso
    FROM categorias_publicadas
    HAVING EXISTS (SELECT 1 FROM municipio_ativo)
  `;
  if (!resumo) return null;
  const { fuso, ...valores } = resumo;
  return { ...valores, versao: 1 as const, ...(periodo && { periodo: { ...periodo, fuso } }) };
}
