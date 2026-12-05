import type { Prisma } from '../generated/client.ts';
import { gerarTokenSessao, hashTokenSessao } from './token-sessao.ts';

export const duracaoMfaAdminMinutos = 15;
const duracaoSessaoMs = 8 * 60 * 60_000;

function mfaRecente(mfa: Date | null, agora: Date) {
  if (!mfa) return false;
  const idade = agora.getTime() - mfa.getTime();
  return idade >= 0 && idade < duracaoMfaAdminMinutos * 60_000;
}

// Os dados devem vir do adaptador do provedor após a verificação criptográfica e do MFA.
export async function emitirSessaoModerador(
  tx: Prisma.TransactionClient,
  autenticacao: { provedor: string; subject: string; mfaVerificadaEm: Date },
) {
  const { provedor, subject, mfaVerificadaEm } = autenticacao;
  const criadaEm = new Date();
  if (!provedor || !subject || !mfaRecente(mfaVerificadaEm, criadaEm)) return null;
  const identidade = await tx.identidade.findFirst({
    where: {
      provedor, subject,
      usuario: {
        status: 'ATIVO',
        verificadoEm: { lte: criadaEm },
        concessoesModeracao: {
          some: {
            municipio: { status: 'ATIVO' },
            concedidaEm: { lte: criadaEm },
            revogadaEm: null,
            OR: [{ expiraEm: null }, { expiraEm: { gt: criadaEm } }],
          },
        },
      },
    },
    select: { usuarioId: true },
  });
  if (!identidade) return null;

  const token = gerarTokenSessao();
  const tokenHash = hashTokenSessao(token);
  if (!tokenHash) throw new Error('Token de sessão gerado em formato inválido.');
  const expiraEm = new Date(criadaEm.getTime() + duracaoSessaoMs);
  await tx.sessao.create({
    data: { usuarioId: identidade.usuarioId, tokenHash, criadaEm, expiraEm, mfaVerificadaEm },
  });
  return { token, expiraEm };
}

export async function consultarSessaoAdmin(banco: Pick<Prisma.TransactionClient, 'sessao'>, token: string) {
  const tokenHash = hashTokenSessao(token);
  if (!tokenHash) return null;
  const agora = new Date();
  const sessao = await banco.sessao.findFirst({
    where: {
      tokenHash,
      revogadaEm: null,
      expiraEm: { gt: agora },
      usuario: { status: 'ATIVO', verificadoEm: { lte: agora } },
    },
    select: {
      expiraEm: true,
      mfaVerificadaEm: true,
      usuario: {
        select: {
          concessoesModeracao: {
            where: {
              municipio: { status: 'ATIVO' },
              concedidaEm: { lte: agora },
              revogadaEm: null,
              OR: [{ expiraEm: null }, { expiraEm: { gt: agora } }],
            },
            select: { municipio: { select: { id: true, nome: true, uf: true } } },
            orderBy: [{ municipio: { uf: 'asc' } }, { municipio: { nome: 'asc' } }],
          },
        },
      },
    },
  });
  if (!sessao) return null;
  const recente = mfaRecente(sessao.mfaVerificadaEm, agora);
  return {
    expiraEm: sessao.expiraEm,
    mfaRecente: recente,
    municipiosModeracao: recente ? sessao.usuario.concessoesModeracao.map(({ municipio }) => municipio) : [],
  };
}
