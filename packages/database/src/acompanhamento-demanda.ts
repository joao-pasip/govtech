import type { Prisma } from '../generated/client.ts';
import { consultarSessao } from './sessoes.ts';
import { identificadorValido } from './validar-registro-demanda.ts';

type EventoAcompanhamento = {
  tipo: 'REGISTRADA' | 'PUBLICADA' | 'REJEITADA';
  ocorridoEm: Date;
  motivo?: 'CONTEUDO_APTO' | 'FORA_DO_ESCOPO';
};

type FiltroRelatos = { municipioId: string; pagina: number; limite: number };

export async function listarRelatosDoAutor(
  tx: Prisma.TransactionClient,
  dados: FiltroRelatos & { autorId: string; somenteFormulario?: boolean },
) {
  const { municipioId, autorId, pagina, limite, somenteFormulario } = dados;
  const relatos = await tx.demanda.findMany({
    where: {
      municipioId, autorId,
      ...(somenteFormulario && { NOT: { chaveRegistro: { equals: tx.demanda.fields.codigoPublico } } }),
    },
    select: {
      codigoPublico: true, titulo: true, criadaEm: true, visibilidade: true,
      categoria: { select: { nome: true } },
      _count: { select: { notificacoes: { where: { lidaEm: null } } } },
    },
    orderBy: [{ criadaEm: 'desc' }, { id: 'desc' }],
    skip: (pagina - 1) * limite,
    take: limite + 1,
  });
  return {
    itens: relatos.slice(0, limite).map(({ _count, ...relato }) => ({ ...relato, avisosNaoLidos: _count.notificacoes })),
    pagina, limite, temProxima: relatos.length > limite,
  };
}

export async function listarRelatosAutenticados(tx: Prisma.TransactionClient, dados: FiltroRelatos & { token: string }) {
  const { municipioId, pagina, limite, token } = dados;
  if (!identificadorValido(municipioId) || !Number.isInteger(pagina) || pagina < 1 || pagina > 1000
    || !Number.isInteger(limite) || limite < 1 || limite > 100) return null;
  const sessao = await consultarSessao(tx, token);
  return sessao ? listarRelatosDoAutor(tx, { municipioId, pagina, limite, autorId: sessao.usuarioId }) : null;
}

export async function consultarDemandaDoAutor(
  tx: Prisma.TransactionClient,
  dados: { autorId: string; municipioId: string; codigoPublico: string; somenteFormulario?: boolean },
) {
  const { autorId, municipioId, codigoPublico, somenteFormulario } = dados;
  const demanda = await tx.demanda.findFirst({
    where: {
      autorId, municipioId, codigoPublico,
      ...(somenteFormulario && { NOT: { chaveRegistro: codigoPublico } }),
    },
    select: {
      id: true, codigoPublico: true, titulo: true, criadaEm: true, visibilidade: true,
      notificacoes: {
        orderBy: [{ criadaEm: 'desc' }, { id: 'desc' }],
        select: { resultado: true, criadaEm: true, lidaEm: true },
      },
    },
  });
  if (!demanda) return null;

  const decisoes = await tx.eventoAuditoria.findMany({
    where: {
      municipioId, recursoId: demanda.id, recurso: 'demanda',
      acao: 'moderation.review', resultado: { in: ['PUBLICADA', 'REJEITADA'] },
    },
    orderBy: [{ ocorridoEm: 'asc' }, { id: 'asc' }],
    select: { resultado: true, motivo: true, ocorridoEm: true },
  });
  const historico: EventoAcompanhamento[] = [{ tipo: 'REGISTRADA', ocorridoEm: demanda.criadaEm }];
  for (const { resultado, ocorridoEm, motivo } of decisoes) {
    if (resultado === 'PUBLICADA' || resultado === 'REJEITADA') {
      historico.push({
        tipo: resultado, ocorridoEm,
        ...(motivo === 'CONTEUDO_APTO' || motivo === 'FORA_DO_ESCOPO' ? { motivo } : {}),
      });
    }
  }
  return {
    codigoPublico: demanda.codigoPublico, titulo: demanda.titulo, criadaEm: demanda.criadaEm,
    visibilidade: demanda.visibilidade, historico, avisos: demanda.notificacoes,
  };
}

export async function marcarAvisosDoAutorComoLidos(
  tx: Prisma.TransactionClient,
  dados: { autorId: string; municipioId: string; codigoPublico: string; somenteFormulario?: boolean },
) {
  const { autorId, municipioId, codigoPublico, somenteFormulario } = dados;
  await tx.notificacaoDemanda.updateMany({
    where: {
      municipioId, autorId, lidaEm: null,
      demanda: { codigoPublico, ...(somenteFormulario && { NOT: { chaveRegistro: codigoPublico } }) },
    },
    data: { lidaEm: new Date() },
  });
}

export async function marcarAvisosAutenticadosComoLidos(
  tx: Prisma.TransactionClient,
  dados: { token: string; municipioId: string; codigoPublico: string },
) {
  const { token, municipioId, codigoPublico } = dados;
  if (![municipioId, codigoPublico].every(identificadorValido)) return false;
  const sessao = await consultarSessao(tx, token);
  if (!sessao) return false;
  await marcarAvisosDoAutorComoLidos(tx, { autorId: sessao.usuarioId, municipioId, codigoPublico });
  return true;
}

export async function consultarAcompanhamentoAutenticado(
  tx: Prisma.TransactionClient,
  dados: { token: string; municipioId: string; codigoPublico: string },
) {
  const { token, municipioId, codigoPublico } = dados;
  if (![municipioId, codigoPublico].every(identificadorValido)) return null;
  const sessao = await consultarSessao(tx, token);
  if (!sessao) return null;
  return consultarDemandaDoAutor(tx, { autorId: sessao.usuarioId, municipioId, codigoPublico });
}
