import type { MotivoDenuncia, Prisma } from '../generated/client.ts';
import { bloquearDemandaPublicada } from './demanda-publicada.ts';
import { autorizarModeracaoMunicipal } from './moderar-demanda-autenticada.ts';
import { consultarSessao } from './sessoes.ts';
import { identificadorValido } from './validar-registro-demanda.ts';

const motivos = new Set<unknown>(['DADOS_PESSOAIS', 'ABUSO', 'SPAM', 'FORA_DO_ESCOPO']);
const encaminhamentos = { PROCEDENTE: 'VIOLACAO_CONFIRMADA', ARQUIVADA: 'VIOLACAO_NAO_CONFIRMADA' } as const;

export async function registrarDenuncia(
  tx: Prisma.TransactionClient,
  dados: { token: string; municipioId: string; codigoPublico: string; comentarioId?: string; motivo: unknown; requestId: string },
) {
  const { token, municipioId, codigoPublico, comentarioId, motivo, requestId } = dados;
  if (!motivos.has(motivo) || ![municipioId, codigoPublico, requestId, comentarioId ?? codigoPublico].every(identificadorValido)) {
    return 'INVALIDA';
  }
  const sessao = await consultarSessao(tx, token);
  if (!sessao) return 'NAO_AUTENTICADA';
  const demanda = await bloquearDemandaPublicada(tx, { municipioId, codigoPublico, usuarioId: sessao.usuarioId });
  if (!demanda) return 'NAO_ENCONTRADO';
  if (comentarioId) {
    const [comentario] = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM citizen.comentarios_demanda
      WHERE municipio_id = ${municipioId}::uuid AND demanda_id = ${demanda.id}::uuid
        AND id = ${comentarioId}::uuid AND visibilidade = 'PUBLICADO'
      FOR SHARE
    `;
    if (!comentario) return 'NAO_ENCONTRADO';
  }
  const [denuncia] = await tx.denunciaConteudo.createManyAndReturn({
    data: { municipioId, demandaId: demanda.id, comentarioId, denuncianteId: sessao.usuarioId, motivo: motivo as MotivoDenuncia },
    select: { id: true, criadaEm: true }, skipDuplicates: true,
  });
  if (!denuncia) return 'REPETIDA';
  await tx.eventoOutbox.create({
    data: {
      municipioId, aggregateId: denuncia.id, correlationId: requestId,
      tipo: 'report.created.v1', ocorridoEm: denuncia.criadaEm, payload: {},
    },
  });
  return 'CRIADA';
}

export async function listarDenunciasPendentes(
  tx: Prisma.TransactionClient, { token, municipioId, pagina, limite }: { token: string; municipioId: string; pagina: number; limite: number },
) {
  if (!await autorizarModeracaoMunicipal(tx, token, municipioId)) return null;
  const denuncias = await tx.denunciaConteudo.findMany({
    where: { municipioId, estado: 'PENDENTE' },
    select: {
      id: true, motivo: true, criadaEm: true,
      demanda: { select: { codigoPublico: true, titulo: true, descricao: true } },
      comentario: { select: { id: true, texto: true } },
    },
    orderBy: [{ criadaEm: 'asc' }, { id: 'asc' }],
    skip: (pagina - 1) * limite, take: limite + 1,
  });
  return { itens: denuncias.slice(0, limite), pagina, limite, temProxima: denuncias.length > limite };
}

export async function decidirDenuncia(
  tx: Prisma.TransactionClient,
  dados: { token: string; municipioId: string; denunciaId: string; requestId: string; decisao: keyof typeof encaminhamentos },
) {
  const { token, municipioId, denunciaId, requestId, decisao } = dados;
  if (![municipioId, denunciaId, requestId].every(identificadorValido) || !Object.hasOwn(encaminhamentos, decisao)) return 'INVALIDA';
  const acesso = await autorizarModeracaoMunicipal(tx, token, municipioId);
  if (!acesso) return 'NAO_AUTORIZADA';
  const escopo = { id: denunciaId, municipioId };
  const ocorridoEm = new Date();
  const { count } = await tx.denunciaConteudo.updateMany({
    where: { ...escopo, estado: 'PENDENTE' }, data: { estado: decisao, revisadaEm: ocorridoEm },
  });
  if (!count) {
    const existe = await tx.denunciaConteudo.findFirst({ where: escopo, select: { id: true } });
    return existe ? 'JA_REVISADA' : 'NAO_ENCONTRADA';
  }
  await tx.eventoAuditoria.create({
    data: {
      municipioId, requestId, ocorridoEm, atorId: acesso.atorId, acao: 'moderation.review',
      recurso: 'denuncia_conteudo', recursoId: denunciaId, resultado: decisao, motivo: encaminhamentos[decisao],
    },
  });
  return decisao;
}
