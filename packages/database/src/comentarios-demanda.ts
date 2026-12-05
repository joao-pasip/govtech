import type { Prisma } from '../generated/client.ts';
import { bloquearDemandaPublicada } from './demanda-publicada.ts';
import { consultarSessao } from './sessoes.ts';
import { identificadorValido, normalizarTextoDemanda } from './validar-registro-demanda.ts';

type NovoComentario = { municipioId: string; codigoPublico: string; chaveRegistro: string; requestId: string; texto: unknown };

export async function registrarComentarioDoAutor(tx: Prisma.TransactionClient, dados: NovoComentario & { usuarioId: string }) {
  const { municipioId, codigoPublico, usuarioId, chaveRegistro, requestId } = dados;
  const texto = normalizarTextoDemanda(dados.texto, 1000);
  if (!texto || ![municipioId, codigoPublico, usuarioId, chaveRegistro, requestId].every(identificadorValido)) return 'INVALIDO';
  const demanda = await bloquearDemandaPublicada(tx, dados);
  if (!demanda) return 'NAO_ENCONTRADA';

  const identidade = { municipioId, demandaId: demanda.id, autorId: usuarioId, chaveRegistro };
  const { count } = await tx.comentarioDemanda.createMany({ data: { ...identidade, texto }, skipDuplicates: true });
  const comentario = await tx.comentarioDemanda.findUniqueOrThrow({
    where: { municipioId_demandaId_autorId_chaveRegistro: identidade },
    select: { id: true, texto: true, criadoEm: true },
  });
  if (comentario.texto !== texto) return 'CONFLITO';
  if (count === 0) return 'REPETIDO';

  await tx.eventoOutbox.create({
    data: {
      municipioId, aggregateId: comentario.id, tipo: 'comment.created.v1',
      correlationId: requestId, ocorridoEm: comentario.criadoEm, payload: {},
    },
  });
  return 'CRIADO';
}

export async function registrarComentarioAutenticado(tx: Prisma.TransactionClient, dados: NovoComentario & { token: string }) {
  const { token, ...entrada } = dados;
  const sessao = await consultarSessao(tx, token);
  return sessao ? registrarComentarioDoAutor(tx, { ...entrada, usuarioId: sessao.usuarioId }) : 'NAO_AUTENTICADO';
}
