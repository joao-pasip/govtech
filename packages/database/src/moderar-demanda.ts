import type { Prisma } from '../generated/client.ts';

export const motivosModeracao = {
  PUBLICADA: 'CONTEUDO_APTO',
  REJEITADA: 'FORA_DO_ESCOPO',
} as const;

// O chamador valida moderation.review e fornece a transação.
export async function moderarDemanda(
  tx: Prisma.TransactionClient,
  dados: {
    municipioId: string;
    codigoPublico: string;
    autorId?: string;
    atorId: string;
    requestId: string;
    decisao: keyof typeof motivosModeracao;
    versaoEsperada?: number;
  },
) {
  const { municipioId, codigoPublico, autorId, atorId, requestId, decisao, versaoEsperada } = dados;
  const onde = { municipioId, codigoPublico, ...(autorId && { autorId }), municipio: { status: 'ATIVO' as const } };
  const demanda = await tx.demanda.findFirst({
    where: onde,
    select: { id: true, autorId: true, visibilidade: true, versao: true },
  });
  if (!demanda) return 'NAO_ENCONTRADA';
  if (demanda.visibilidade !== 'PENDENTE_MODERACAO') return 'JA_REVISADA';
  if (versaoEsperada !== undefined && versaoEsperada !== demanda.versao) return 'VERSAO_DIVERGENTE';

  const { count } = await tx.demanda.updateMany({
    where: { ...onde, id: demanda.id, visibilidade: 'PENDENTE_MODERACAO', versao: demanda.versao },
    data: { visibilidade: decisao, versao: { increment: 1 } },
  });
  if (count !== 1) return 'VERSAO_DIVERGENTE';

  const ocorridoEm = new Date();
  await tx.eventoAuditoria.create({
    data: {
      municipioId, atorId, requestId, ocorridoEm,
      acao: 'moderation.review', recurso: 'demanda', recursoId: demanda.id,
      resultado: decisao, motivo: motivosModeracao[decisao],
    },
  });
  const evento = await tx.eventoOutbox.create({
    data: {
      municipioId, ocorridoEm, correlationId: requestId, aggregateId: demanda.id,
      tipo: 'demand.visibility_changed.v1', payload: { visibilidade: decisao, versao: demanda.versao + 1 },
    },
    select: { eventId: true },
  });
  await tx.notificacaoDemanda.create({
    data: {
      municipioId, demandaId: demanda.id, autorId: demanda.autorId, eventoId: evento.eventId,
      resultado: decisao, criadaEm: ocorridoEm,
    },
  });
  return decisao;
}
