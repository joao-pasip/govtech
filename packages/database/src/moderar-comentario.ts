import type { Prisma } from '../generated/client.ts';
import type { ConsultarFilaComentarios } from './contrato-moderacao.d.ts';
import { autorizarModeracaoMunicipal } from './moderar-demanda-autenticada.ts';
import { motivosModeracao } from './moderar-demanda.ts';
import { identificadorValido } from './validar-registro-demanda.ts';

type Decisao = keyof typeof motivosModeracao;

const demandaPublica = { visibilidade: 'PUBLICADA', municipio: { status: 'ATIVO' } } as const;

export function listarComentariosPendentes(
  tx: Pick<Prisma.TransactionClient, 'comentarioDemanda'>,
  municipioId: string,
  autorId?: string,
  intervalo = { skip: 0, take: 50 },
) {
  return tx.comentarioDemanda.findMany({
    where: { municipioId, ...(autorId && { autorId }), demanda: demandaPublica, visibilidade: 'PENDENTE_MODERACAO' },
    select: { id: true, texto: true, criadoEm: true, demanda: { select: { codigoPublico: true, titulo: true } } },
    orderBy: [{ criadoEm: 'asc' }, { id: 'asc' }],
    ...intervalo,
  });
}

export async function listarComentariosPendentesAutenticados(
  tx: Prisma.TransactionClient,
  dados: Parameters<ConsultarFilaComentarios>[0],
) {
  const { token, municipioId, pagina, limite } = dados;
  if (!await autorizarModeracaoMunicipal(tx, token, municipioId)) return null;
  const comentarios = await listarComentariosPendentes(tx, municipioId, undefined, {
    skip: (pagina - 1) * limite, take: limite + 1,
  });
  return { itens: comentarios.slice(0, limite), pagina, limite, temProxima: comentarios.length > limite };
}

// A operação externa deve ser autorizada antes de decidir e usar uma transação.
export async function moderarComentario(
  tx: Prisma.TransactionClient,
  dados: { municipioId: string; comentarioId: string; atorId: string; autorId?: string; requestId: string; decisao: Decisao },
) {
  const { municipioId, comentarioId, autorId, atorId, requestId, decisao } = dados;
  const escopo = { id: comentarioId, municipioId, ...(autorId && { autorId }), demanda: demandaPublica };
  const comentario = await tx.comentarioDemanda.findFirst({ where: escopo, select: { visibilidade: true } });
  if (!comentario) return 'NAO_ENCONTRADA';
  if (comentario.visibilidade !== 'PENDENTE_MODERACAO') return 'JA_REVISADA';

  const visibilidade = decisao === 'PUBLICADA' ? 'PUBLICADO' : 'REJEITADO';
  const { count } = await tx.comentarioDemanda.updateMany({
    where: { ...escopo, visibilidade: 'PENDENTE_MODERACAO' },
    data: { visibilidade },
  });
  if (count !== 1) return 'JA_REVISADA';

  const ocorridoEm = new Date();
  await tx.eventoAuditoria.create({
    data: {
      municipioId, atorId, requestId, ocorridoEm,
      acao: 'moderation.review', recurso: 'comentario_demanda', recursoId: comentarioId,
      resultado: visibilidade, motivo: motivosModeracao[decisao],
    },
  });
  await tx.eventoOutbox.create({
    data: {
      municipioId, ocorridoEm, correlationId: requestId, aggregateId: comentarioId,
      tipo: 'comment.visibility_changed.v1', payload: { visibilidade },
    },
  });
  return decisao;
}

export async function moderarComentarioAutenticado(
  tx: Prisma.TransactionClient,
  dados: { token: string; municipioId: string; comentarioId: string; requestId: string; decisao: Decisao },
) {
  const { token, municipioId, comentarioId, requestId, decisao } = dados;
  if (![municipioId, comentarioId, requestId].every(identificadorValido)
    || (decisao !== 'PUBLICADA' && decisao !== 'REJEITADA')) return 'INVALIDA';
  const acesso = await autorizarModeracaoMunicipal(tx, token, municipioId);
  if (!acesso) return 'NAO_AUTORIZADA';
  return moderarComentario(tx, { municipioId, comentarioId, requestId, decisao, atorId: acesso.atorId });
}
