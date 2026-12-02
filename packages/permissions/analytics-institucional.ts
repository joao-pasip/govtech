export type EscopoAnalyticsInstitucional =
  | { tipo: 'orgao'; instituicaoId: string; orgaoId: string }
  | { tipo: 'instituicao'; instituicaoId: string }
  | { tipo: 'municipio' };

type Papel = 'COORDENADOR' | 'GESTOR_ORGAO' | 'OUVIDOR' | 'GESTOR_MUNICIPAL' | 'AUDITOR_INSTITUCIONAL';

export type VinculoAnalytics = {
  usuarioId: string;
  municipioId: string;
  papel: Papel;
  escopo: EscopoAnalyticsInstitucional;
  ativo: boolean;
  verificado: boolean;
  expiraEm: Date | null;
};

const escoposPorPapel: Record<Papel, readonly EscopoAnalyticsInstitucional['tipo'][]> = {
  COORDENADOR: ['orgao'],
  GESTOR_ORGAO: ['orgao'],
  OUVIDOR: ['instituicao', 'municipio'],
  GESTOR_MUNICIPAL: ['municipio'],
  AUDITOR_INSTITUCIONAL: ['orgao', 'instituicao'],
};

export function podeLerAnalyticsInstitucional({
  usuarioId,
  municipioId,
  escopo,
  vinculo,
  agora = new Date(),
}: {
  usuarioId: string;
  municipioId: string;
  escopo: EscopoAnalyticsInstitucional;
  vinculo: VinculoAnalytics | null;
  agora?: Date;
}): boolean {
  if (!vinculo || !vinculo.ativo || !vinculo.verificado) return false;
  if (vinculo.usuarioId !== usuarioId || vinculo.municipioId !== municipioId) return false;
  if (vinculo.expiraEm !== null && !(vinculo.expiraEm.getTime() > agora.getTime())) return false;

  const autorizado = vinculo.escopo;
  if (!escoposPorPapel[vinculo.papel]?.includes(autorizado.tipo)) return false;
  // Exige uma concessão explícita para o escopo solicitado.
  switch (autorizado.tipo) {
    case 'orgao':
      return escopo.tipo === 'orgao'
        && escopo.instituicaoId === autorizado.instituicaoId
        && escopo.orgaoId === autorizado.orgaoId;
    case 'instituicao':
      return escopo.tipo === 'instituicao' && escopo.instituicaoId === autorizado.instituicaoId;
    case 'municipio':
      return escopo.tipo === 'municipio';
    default:
      return false;
  }
}
