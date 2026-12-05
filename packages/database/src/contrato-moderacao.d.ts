export type OperacaoModeracao = (dados: {
  token: string;
  municipioId: string;
  codigoPublico: string;
  requestId: string;
  decisao: 'PUBLICADA' | 'REJEITADA';
  versaoEsperada: number;
}) => Promise<'PUBLICADA' | 'REJEITADA' | 'NAO_ENCONTRADA' | 'JA_REVISADA' | 'VERSAO_DIVERGENTE' | 'INVALIDA' | 'NAO_AUTORIZADA'>;

export type SessaoAdminPublica = {
  expiraEm: Date;
  mfaRecente: boolean;
  municipiosModeracao: { id: string; nome: string; uf: string }[];
};

export type ConsultarFilaModeracao = (dados: {
  token: string; municipioId: string; pagina: number; limite: number;
}) => Promise<{
  itens: { codigoPublico: string; titulo: string; descricao: string; criadaEm: Date; versao: number; categoria: { nome: string } }[];
  pagina: number;
  limite: number;
  temProxima: boolean;
} | null>;

export type ConsultarFilaComentarios = (dados: {
  token: string; municipioId: string; pagina: number; limite: number;
}) => Promise<{
  itens: { id: string; texto: string; criadoEm: Date; demanda: { codigoPublico: string; titulo: string } }[];
  pagina: number;
  limite: number;
  temProxima: boolean;
} | null>;

export type OperacaoModeracaoComentario = (dados: {
  token: string; municipioId: string; comentarioId: string; requestId: string; decisao: 'PUBLICADA' | 'REJEITADA';
}) => Promise<'PUBLICADA' | 'REJEITADA' | 'NAO_ENCONTRADA' | 'JA_REVISADA' | 'INVALIDA' | 'NAO_AUTORIZADA'>;

export declare function abrirModeracao(connectionString: string): {
  emitirSessao(identidade: { provedor: string; subject: string; mfaVerificadaEm: Date }):
    Promise<{ token: string; expiraEm: Date } | null>;
  decidir: OperacaoModeracao;
  consultarFila: ConsultarFilaModeracao;
  consultarFilaComentarios: ConsultarFilaComentarios;
  decidirComentario: OperacaoModeracaoComentario;
  consultarDenuncias: ConsultarDenuncias;
  decidirDenuncia: OperacaoDenuncia;
  consultarSessao(token: string): Promise<SessaoAdminPublica | null>;
  encerrarSessao(token: string): Promise<void>;
  fechar(): Promise<void>;
};

export type ConsultarDenuncias = (dados: {
  token: string; municipioId: string; pagina: number; limite: number;
}) => Promise<{
  itens: { id: string; motivo: string; criadaEm: Date;
    demanda: { codigoPublico: string; titulo: string; descricao: string };
    comentario: { id: string; texto: string } | null }[];
  pagina: number; limite: number; temProxima: boolean;
} | null>;

export type OperacaoDenuncia = (dados: {
  token: string; municipioId: string; denunciaId: string; requestId: string; decisao: 'PROCEDENTE' | 'ARQUIVADA';
}) => Promise<'PROCEDENTE' | 'ARQUIVADA' | 'INVALIDA' | 'NAO_AUTORIZADA' | 'JA_REVISADA' | 'NAO_ENCONTRADA'>;
