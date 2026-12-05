import type { Prisma } from '../generated/client.ts';

export async function bloquearDemandaPublicada(
  tx: Prisma.TransactionClient,
  dados: { municipioId: string; codigoPublico: string; usuarioId: string },
) {
  const { municipioId, codigoPublico, usuarioId } = dados;
  const [demanda] = await tx.$queryRaw<{ id: string }[]>`
    SELECT demanda.id
    FROM citizen.demandas AS demanda
    JOIN core.municipios AS municipio ON municipio.id = demanda.municipio_id
    JOIN auth.usuarios AS usuario ON usuario.id = ${usuarioId}::uuid
    WHERE demanda.municipio_id = ${municipioId}::uuid
      AND demanda.codigo_publico = ${codigoPublico}::uuid
      AND demanda.visibilidade = 'PUBLICADA'
      AND municipio.status = 'ATIVO'
      AND usuario.status = 'ATIVO'
      AND usuario.verificado_em <= statement_timestamp()
    FOR SHARE OF demanda, municipio, usuario
  `;
  return demanda ?? null;
}
