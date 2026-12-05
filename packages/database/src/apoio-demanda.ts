import type { Prisma } from '../generated/client.ts';
import { consultarSessao } from './sessoes.ts';
import { bloquearDemandaPublicada } from './demanda-publicada.ts';
import { identificadorValido } from './validar-registro-demanda.ts';

export const apoioValido = { ativo: true, usuario: { status: 'ATIVO', verificadoEm: { not: null } } } as const;

export async function consultarApoioDoUsuario(
  tx: Prisma.TransactionClient,
  dados: { municipioId: string; codigoPublico: string; usuarioId: string },
) {
  const { municipioId, codigoPublico, usuarioId } = dados;
  const demanda = await tx.demanda.findFirst({
    where: { municipioId, codigoPublico, visibilidade: 'PUBLICADA', municipio: { status: 'ATIVO' } },
    select: {
      apoios: { where: { usuarioId, ...apoioValido }, select: { ativo: true } },
      _count: { select: { apoios: { where: apoioValido } } },
    },
  });
  return demanda ? { ativo: demanda.apoios.length > 0, totalApoios: demanda._count.apoios } : null;
}

export async function definirApoioDoUsuario(
  tx: Prisma.TransactionClient,
  dados: { municipioId: string; codigoPublico: string; usuarioId: string; ativo: boolean },
) {
  const { municipioId, codigoPublico, usuarioId, ativo } = dados;
  if (![municipioId, codigoPublico, usuarioId].every(identificadorValido) || typeof ativo !== 'boolean') return false;
  const demanda = await bloquearDemandaPublicada(tx, { municipioId, codigoPublico, usuarioId });
  if (!demanda) return false;

  if (ativo) {
    await tx.$executeRaw`
      INSERT INTO citizen.apoios (municipio_id, demanda_id, usuario_id)
      VALUES (${municipioId}::uuid, ${demanda.id}::uuid, ${usuarioId}::uuid)
      ON CONFLICT (municipio_id, demanda_id, usuario_id)
      DO UPDATE SET ativo = TRUE, atualizado_em = statement_timestamp()
      WHERE NOT apoios.ativo
    `;
  } else {
    await tx.apoioDemanda.updateMany({
      where: { municipioId, demandaId: demanda.id, usuarioId, ativo: true },
      data: { ativo: false, atualizadoEm: new Date() },
    });
  }
  return true;
}

export async function definirApoioAutenticado(
  tx: Prisma.TransactionClient,
  dados: { token: string; municipioId: string; codigoPublico: string; ativo: boolean },
) {
  const { token, ...entrada } = dados;
  const sessao = await consultarSessao(tx, token);
  return sessao ? definirApoioDoUsuario(tx, { ...entrada, usuarioId: sessao.usuarioId }) : false;
}
