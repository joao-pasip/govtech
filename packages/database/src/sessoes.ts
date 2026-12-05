import type { PrismaClient } from '../generated/client.ts';
import { gerarTokenSessao, hashTokenSessao } from './token-sessao.ts';

type BancoSessoes = Pick<PrismaClient, 'usuario' | 'sessao'>;

// O adaptador de identidade entrega issuer e subject após validar o login.
export async function emitirSessaoCidadao(
  banco: BancoSessoes & Pick<PrismaClient, 'identidade'>,
  { provedor, subject }: { provedor: string; subject: string },
) {
  if (!provedor || !subject) return null;
  const identidade = await banco.identidade.findUnique({
    where: { provedor_subject: { provedor, subject } },
    select: { usuarioId: true },
  });
  if (!identidade) return null;
  return emitirSessao(banco, identidade.usuarioId, new Date(Date.now() + 8 * 60 * 60_000));
}

// O chamador deve ter autenticado o usuário antes de emitir uma sessão.
export async function emitirSessao(banco: BancoSessoes, usuarioId: string, expiraEm: Date) {
  const criadaEm = new Date();
  if (!(expiraEm.getTime() > criadaEm.getTime())) {
    throw new Error('A expiração da sessão deve estar no futuro.');
  }

  const usuario = await banco.usuario.findFirst({
    where: { id: usuarioId, status: 'ATIVO', verificadoEm: { lte: criadaEm } },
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

  const agora = new Date();
  return banco.sessao.findFirst({
    where: {
      tokenHash,
      revogadaEm: null,
      expiraEm: { gt: agora },
      usuario: { status: 'ATIVO', verificadoEm: { lte: agora } },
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
