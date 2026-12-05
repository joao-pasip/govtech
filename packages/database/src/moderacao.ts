import { criarClienteBanco } from './client.ts';
import { decidirDenuncia, listarDenunciasPendentes } from './denuncias-conteudo.ts';
import type { ConsultarFilaComentarios, ConsultarFilaModeracao, OperacaoModeracao, OperacaoModeracaoComentario } from './contrato-moderacao.d.ts';
import { listarComentariosPendentesAutenticados, moderarComentarioAutenticado } from './moderar-comentario.ts';
import { listarFilaModeracao } from './fila-moderacao.ts';
import { moderarDemandaAutenticada } from './moderar-demanda-autenticada.ts';
import { consultarSessaoAdmin, emitirSessaoModerador } from './sessao-admin.ts';
import { revogarSessao } from './sessoes.ts';

export function abrirModeracao(connectionString: string) {
  const banco = criarClienteBanco(connectionString);
  const decidir: OperacaoModeracao = (dados) =>
    banco.$transaction((tx) => moderarDemandaAutenticada(tx, dados));
  return {
    emitirSessao: (identidade: Parameters<typeof emitirSessaoModerador>[1]) =>
      banco.$transaction((tx) => emitirSessaoModerador(tx, identidade)),
    decidir,
    consultarDenuncias: (dados: Parameters<typeof listarDenunciasPendentes>[1]) =>
      banco.$transaction((tx) => listarDenunciasPendentes(tx, dados)),
    decidirDenuncia: (dados: Parameters<typeof decidirDenuncia>[1]) => banco.$transaction((tx) => decidirDenuncia(tx, dados)),
    consultarFila: ((dados) => banco.$transaction((tx) => listarFilaModeracao(tx, dados))) satisfies ConsultarFilaModeracao,
    consultarFilaComentarios: ((dados) => banco.$transaction((tx) => listarComentariosPendentesAutenticados(tx, dados))) satisfies ConsultarFilaComentarios,
    decidirComentario: ((dados) => banco.$transaction((tx) => moderarComentarioAutenticado(tx, dados))) satisfies OperacaoModeracaoComentario,
    consultarSessao: (token: string) => consultarSessaoAdmin(banco, token),
    encerrarSessao: (token: string) => revogarSessao(banco, token),
    fechar: () => banco.$disconnect(),
  };
}
