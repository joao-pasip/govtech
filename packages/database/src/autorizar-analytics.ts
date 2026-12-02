import {
  podeLerAnalyticsInstitucional,
  type EscopoAnalyticsInstitucional,
} from '../../permissions/analytics-institucional.ts';
import type { Prisma } from '../generated/client.ts';
import { definirContextoAnalytics } from './contexto-analytics.ts';
import { consultarSessao } from './sessoes.ts';

export async function autorizarAnalyticsInstitucional(
  tx: Prisma.TransactionClient,
  token: string,
  municipioId: string,
  escopo: EscopoAnalyticsInstitucional,
) {
  const sessao = await consultarSessao(tx, token);
  if (!sessao) return false;

  await definirContextoAnalytics(tx, sessao.usuarioId, municipioId);
  const agora = new Date();
  const vinculos = await tx.vinculoAnalyticsInstitucional.findMany({
    where: {
      usuarioId: sessao.usuarioId,
      municipioId,
      instituicaoId: escopo.tipo === 'municipio' ? null : escopo.instituicaoId,
      orgaoId: escopo.tipo === 'orgao' ? escopo.orgaoId : null,
      revogadoEm: null,
      verificadoEm: { lte: agora },
      usuario: {
        status: 'ATIVO',
        verificadoEm: { not: null },
        sessoes: { some: { id: sessao.id, revogadaEm: null, expiraEm: { gt: agora } } },
      },
    },
  });

  return vinculos.some((vinculo) => podeLerAnalyticsInstitucional({
    usuarioId: sessao.usuarioId,
    municipioId,
    escopo,
    agora,
    vinculo: {
      usuarioId: vinculo.usuarioId,
      municipioId: vinculo.municipioId,
      papel: vinculo.papel,
      escopo,
      ativo: true,
      verificado: true,
      expiraEm: vinculo.expiraEm,
    },
  }));
}
