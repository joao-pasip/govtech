import { createHash } from 'node:crypto';
import type { Prisma } from '../generated/client.ts';
import { consultarSessao } from './sessoes.ts';
import { identificadorValido, validarRegistroDemanda } from './validar-registro-demanda.ts';

// A transação do chamador deve usar o isolamento READ COMMITTED do PostgreSQL.
export async function registrarDemanda(
  tx: Prisma.TransactionClient,
  { token, entrada, chaveRegistro, requestId }: { token: string; entrada: unknown; chaveRegistro: string; requestId: string },
) {
  const dados = validarRegistroDemanda(entrada);
  if (!dados || !identificadorValido(chaveRegistro) || !identificadorValido(requestId)) {
    return { status: 'INVALIDA' } as const;
  }

  const sessao = await consultarSessao(tx, token);
  if (!sessao) return { status: 'NAO_AUTENTICADA' } as const;

  const { municipioId, categoriaSlug, titulo, descricao } = dados;
  const escopo = { municipioId, autorId: sessao.usuarioId, chaveRegistro };
  const hashRegistro = createHash('sha256').update(JSON.stringify([categoriaSlug, titulo, descricao])).digest('hex');
  const selecao = { id: true, codigoPublico: true, hashRegistro: true, criadaEm: true } as const;
  function resposta(demanda: { codigoPublico: string; hashRegistro: string }, criada: boolean) {
    if (demanda.hashRegistro !== hashRegistro) return { status: 'CONFLITO' } as const;
    return { status: criada ? 'CRIADA' : 'REPETIDA', codigoPublico: demanda.codigoPublico } as const;
  }

  const anterior = await tx.demanda.findUnique({ where: { municipioId_autorId_chaveRegistro: escopo }, select: selecao });
  if (anterior) return resposta(anterior, false);

  const municipio = await tx.municipio.findFirst({ where: { id: municipioId, status: 'ATIVO' }, select: { id: true } });
  const categoria = await tx.categoria.findFirst({ where: { slug: categoriaSlug, ativa: true }, select: { id: true } });
  if (!municipio || !categoria) return { status: 'CADASTRO_INDISPONIVEL' } as const;

  const { count } = await tx.demanda.createMany({
    data: { ...escopo, categoriaId: categoria.id, titulo, descricao, hashRegistro },
    skipDuplicates: true,
  });
  const registrada = await tx.demanda.findUniqueOrThrow({ where: { municipioId_autorId_chaveRegistro: escopo }, select: selecao });
  if (count === 1) {
    await tx.eventoOutbox.create({
      data: {
        municipioId,
        aggregateId: registrada.id,
        tipo: 'demand.created.v1',
        correlationId: requestId,
        ocorridoEm: registrada.criadaEm,
        payload: {},
      },
    });
  }
  return resposta(registrada, count === 1);
}
