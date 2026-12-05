import type { Prisma } from '../generated/client.ts';
import { consultarDemandaDoAutor, listarRelatosDoAutor, marcarAvisosDoAutorComoLidos } from './acompanhamento-demanda.ts';
import { consultarApoioDoUsuario, definirApoioDoUsuario } from './apoio-demanda.ts';
import { criarClienteBanco } from './client.ts';
import { registrarComentarioAutenticado } from './comentarios-demanda.ts';
import { registrarDenuncia } from './denuncias-conteudo.ts';
import { consultarSessao, emitirSessaoCidadao, revogarSessao } from './sessoes.ts';

export async function consultarOuDefinirApoio(
  tx: Prisma.TransactionClient,
  { token, ativo, ...escopo }: { token: string; municipioId: string; codigoPublico: string; ativo?: boolean },
) {
  const sessao = await consultarSessao(tx, token);
  if (!sessao) return 'NAO_AUTENTICADO' as const;
  const entrada = { ...escopo, usuarioId: sessao.usuarioId };
  if (ativo !== undefined && !await definirApoioDoUsuario(tx, { ...entrada, ativo })) return null;
  return consultarApoioDoUsuario(tx, entrada);
}

export function abrirParticipacao(connectionString: string) {
  const banco = criarClienteBanco(connectionString);
  type Conta = { token: string; municipioId: string };
  type Relato = Conta & { codigoPublico: string };
  return {
    emitirSessao: (identidade: Parameters<typeof emitirSessaoCidadao>[1]) =>
      banco.$transaction((tx) => emitirSessaoCidadao(tx, identidade)),
    consultarSessao: async (token: string) => {
      const sessao = await consultarSessao(banco, token);
      return sessao ? { expiraEm: sessao.expiraEm } : null;
    },
    encerrarSessao: (token: string) => revogarSessao(banco, token),
    apoio: (dados: Parameters<typeof consultarOuDefinirApoio>[1]) =>
      banco.$transaction((tx) => consultarOuDefinirApoio(tx, dados)),
    comentar: (dados: Parameters<typeof registrarComentarioAutenticado>[1]) =>
      banco.$transaction((tx) => registrarComentarioAutenticado(tx, dados)),
    denunciar: (dados: Parameters<typeof registrarDenuncia>[1]) => banco.$transaction((tx) => registrarDenuncia(tx, dados)),
    listarRelatos: (dados: Conta & { pagina: number; limite: number }) => banco.$transaction(async (tx) => {
      const sessao = await consultarSessao(tx, dados.token);
      return sessao ? listarRelatosDoAutor(tx, { ...dados, autorId: sessao.usuarioId }) : 'NAO_AUTENTICADO' as const;
    }),
    acompanhar: (dados: Relato) => banco.$transaction(async (tx) => {
      const sessao = await consultarSessao(tx, dados.token);
      return sessao ? consultarDemandaDoAutor(tx, { ...dados, autorId: sessao.usuarioId }) : 'NAO_AUTENTICADO' as const;
    }, { isolationLevel: 'RepeatableRead' }),
    lerAvisos: (dados: Relato) => banco.$transaction(async (tx) => {
      const sessao = await consultarSessao(tx, dados.token);
      if (!sessao) return 'NAO_AUTENTICADO' as const;
      await marcarAvisosDoAutorComoLidos(tx, { ...dados, autorId: sessao.usuarioId });
      return 'LIDOS' as const;
    }),
    fechar: () => banco.$disconnect(),
  };
}
