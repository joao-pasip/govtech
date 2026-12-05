type MunicipioPublico = { id: string; codigoIbge: string; nome: string; uf: string; slug: string; fuso: string };

export type CadastroMunicipalPublico = {
  listar(filtro: { uf?: string; pagina: number; limite: number }): Promise<{ itens: MunicipioPublico[]; temProxima: boolean }>;
  buscar(uf: string, slug: string): Promise<MunicipioPublico | null>;
};

export type DemandaPublica = {
  codigoPublico: string;
  titulo: string;
  criadaEm: Date;
  categoria: { slug: string; nome: string };
};

export type ConsultaDemandasPublicas = {
  listarDemandas(filtro: { municipioId: string; categoria?: string; pagina: number; limite: number }):
    Promise<{ itens: DemandaPublica[]; temProxima: boolean } | null>;
  buscarDemanda(municipioId: string, codigoPublico: string): Promise<(DemandaPublica & {
    totalApoios?: number;
    historicoPublico?: { tipo: 'PUBLICADA'; ocorridoEm: Date }[];
  }) | null>;
  listarComentarios?(dados: { municipioId: string; codigoPublico: string; pagina: number; limite: number }):
    Promise<{ itens: { id: string; texto: string; criadoEm: Date }[]; temProxima: boolean } | null>;
};

export type ResumoDemandasPublicadas = {
  total: number;
  porCategoria: { slug: string; nome: string; total: number }[];
  apuradoEm: Date;
  versao: 1;
  periodo?: PeriodoResumoDemandas & { fuso: string };
};

export type PeriodoResumoDemandas = { inicio: string; fim: string };

export type ConsultaResumoDemandas = {
  resumirDemandas(municipioId: string, periodo?: PeriodoResumoDemandas): Promise<ResumoDemandasPublicadas | null>;
};

export declare function abrirCadastroMunicipalPublico(connectionString: string): CadastroMunicipalPublico & ConsultaDemandasPublicas & ConsultaResumoDemandas & {
  fechar(): Promise<void>;
};
