import type { Prisma } from '../generated/client.ts';
import type { ConsultarFilaModeracao } from './contrato-moderacao.d.ts';
import { autorizarModeracaoMunicipal } from './moderar-demanda-autenticada.ts';

export async function listarFilaModeracao(
  tx: Prisma.TransactionClient,
  dados: Parameters<ConsultarFilaModeracao>[0],
) {
  const { token, municipioId, pagina, limite } = dados;
  if (!await autorizarModeracaoMunicipal(tx, token, municipioId)) return null;
  const pendentes = await tx.demanda.findMany({
    where: { municipioId, visibilidade: 'PENDENTE_MODERACAO' },
    select: {
      codigoPublico: true, titulo: true, descricao: true, criadaEm: true, versao: true,
      categoria: { select: { nome: true } },
    },
    orderBy: [{ criadaEm: 'asc' }, { id: 'asc' }],
    skip: (pagina - 1) * limite,
    take: limite + 1,
  });
  return { itens: pendentes.slice(0, limite), pagina, limite, temProxima: pendentes.length > limite };
}
