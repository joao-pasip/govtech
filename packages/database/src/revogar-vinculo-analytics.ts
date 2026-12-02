import type { Prisma } from '../generated/client.ts';

type Revogacao = {
  municipioId: string;
  vinculoId: string;
  atorId: string;
  requestId: string;
  motivo: 'DESLIGAMENTO' | 'MUDANCA_DE_FUNCAO' | 'REVISAO_DE_ACESSO';
};

// O chamador valida membership.revoke e executa esta operação em uma transação.
export async function registrarRevogacaoVinculoAnalytics(tx: Prisma.TransactionClient, dados: Revogacao) {
  const { municipioId, vinculoId, atorId, requestId, motivo } = dados;
  const ocorridoEm = new Date();
  const alterados = await tx.vinculoAnalyticsInstitucional.updateMany({
    where: { id: vinculoId, municipioId, revogadoEm: null },
    data: { revogadoEm: ocorridoEm },
  });

  if (alterados.count === 0) return false;

  await tx.eventoAuditoria.create({
    data: {
      municipioId, atorId, requestId, ocorridoEm, motivo,
      acao: 'membership.revoke',
      recurso: 'vinculo_analytics_institucional',
      recursoId: vinculoId,
      resultado: 'REVOGADO',
    },
  });
  await tx.eventoOutbox.create({
    data: {
      municipioId, ocorridoEm,
      correlationId: requestId,
      aggregateId: vinculoId,
      tipo: 'membership.analytics_revoked.v1',
      payload: {},
    },
  });
  return true;
}
