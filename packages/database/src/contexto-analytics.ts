import type { Prisma } from '../generated/client.ts';

// Usar somente após resolver a identidade no servidor e dentro da transação da leitura.
export async function definirContextoAnalytics(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  usuarioId: string,
  municipioId: string,
) {
  await tx.$queryRaw`
    SELECT set_config('app.usuario_id', ${usuarioId}::uuid::text, true),
           set_config('app.municipio_id', ${municipioId}::uuid::text, true)
  `;
}
