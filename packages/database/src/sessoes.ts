import type { PrismaClient } from '../generated/client.ts';
import { gerarTokenSessao, hashTokenSessao } from './token-sessao.ts';

type BancoSessoes = Pick<PrismaClient, 'usuario' | 'sessao'>;

// O chamador deve ter autenticado o usuário antes de emitir uma sessão.
export async function emitirSessao(banco: BancoSessoes, usuarioId: string, expiraEm: Date) {
  const criadaEm = new Date();
  if (!(expiraEm.getTime() > criadaEm.getTime())) {
    throw new Error('A expiração da sessão deve estar no futuro.');
  }

  const usuario = await banco.usuario.findFirst({
    where: { id: usuarioId, status: 'ATIVO', verificadoEm: { not: null } },
    select: { id: true },
  });
  if (!usuario) return null;

  const token = gerarTokenSessao();
  const tokenHash = hashTokenSessao(token);
  if (!tokenHash) throw new Error('Token de sessão gerado em formato inválido.');

  await banco.sessao.create({ data: { usuarioId: usuario.id, tokenHash, criadaEm, expiraEm } });
  return { token, expiraEm };
}

export async function consultarSessao(banco: BancoSessoes, token: string) {
  const tokenHash = hashTokenSessao(token);
  if (!tokenHash) return null;

  return banco.sessao.findFirst({
    where: {
      tokenHash,
      revogadaEm: null,
      expiraEm: { gt: new Date() },
      usuario: { status: 'ATIVO', verificadoEm: { not: null } },
    },
    select: { id: true, usuarioId: true, expiraEm: true },
  });
}

export async function revogarSessao(banco: BancoSessoes, token: string) {
  const tokenHash = hashTokenSessao(token);
  if (!tokenHash) return;

  await banco.sessao.updateMany({
    where: { tokenHash, revogadaEm: null },
    data: { revogadaEm: new Date() },
  });
}
