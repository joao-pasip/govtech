import { criarClienteBanco } from './client.ts';
import type { PrismaClient } from '../generated/client.ts';
import type { CadastroMunicipalPublico, ConsultaDemandasPublicas, ConsultaResumoDemandas } from './contrato-municipios-publicos.d.ts';
import { resumirDemandasPublicadas } from './resumo-demandas-publicadas.ts';
import { apoioValido } from './apoio-demanda.ts';

const projecao = { id: true, codigoIbge: true, nome: true, uf: true, slug: true, fuso: true } as const;
const projecaoDemanda = {
  codigoPublico: true, titulo: true, criadaEm: true,
  categoria: { select: { slug: true, nome: true } },
} as const;

export function criarCadastroMunicipalPublico(banco: Pick<PrismaClient, 'municipio'>): CadastroMunicipalPublico {
  return {
    async listar({ uf, pagina, limite }: { uf?: string; pagina: number; limite: number }) {
      const municipios = await banco.municipio.findMany({
        where: { status: 'ATIVO', ...(uf ? { uf } : {}) },
        select: projecao,
        orderBy: [{ uf: 'asc' }, { slug: 'asc' }],
        skip: (pagina - 1) * limite,
        take: limite + 1,
      });
      return { itens: municipios.slice(0, limite), temProxima: municipios.length > limite };
    },
    buscar(uf: string, slug: string) {
      return banco.municipio.findFirst({
        where: { status: 'ATIVO', uf, slug },
        select: projecao,
      });
    },
  };
}

export function criarConsultaDemandasPublicas(banco: Pick<PrismaClient, 'municipio' | 'demanda' | '$queryRaw'>): ConsultaDemandasPublicas {
  return {
    async listarDemandas({ municipioId, categoria, pagina, limite }) {
      const municipio = await banco.municipio.findFirst({
        where: { id: municipioId, status: 'ATIVO' },
        select: {
          demandas: {
            where: {
              municipioId,
              visibilidade: 'PUBLICADA',
              municipio: { status: 'ATIVO' },
              ...(categoria ? { categoria: { slug: categoria } } : {}),
            },
            select: projecaoDemanda,
            orderBy: [{ criadaEm: 'desc' }, { id: 'desc' }],
            skip: (pagina - 1) * limite,
            take: limite + 1,
          },
        },
      });
      if (!municipio) return null;
      return { itens: municipio.demandas.slice(0, limite), temProxima: municipio.demandas.length > limite };
    },
    async buscarDemanda(municipioId, codigoPublico) {
      const demanda = await banco.demanda.findFirst({
        where: { municipioId, codigoPublico, visibilidade: 'PUBLICADA', municipio: { status: 'ATIVO' } },
        select: { ...projecaoDemanda, _count: { select: { apoios: { where: apoioValido } } } },
      });
      if (!demanda) return null;
      const { _count, ...publicada } = demanda;
      const historicoPublico = await banco.$queryRaw<{ tipo: 'PUBLICADA'; ocorridoEm: Date }[]>`
        SELECT 'PUBLICADA' AS tipo, evento.ocorrido_em AS "ocorridoEm"
        FROM audit.eventos AS evento
        JOIN citizen.demandas AS demanda ON demanda.municipio_id = evento.municipio_id AND demanda.id = evento.recurso_id
        JOIN core.municipios AS municipio ON municipio.id = demanda.municipio_id
        WHERE demanda.municipio_id = ${municipioId}::uuid AND demanda.codigo_publico = ${codigoPublico}::uuid
          AND demanda.visibilidade = 'PUBLICADA' AND municipio.status = 'ATIVO'
          AND evento.recurso = 'demanda' AND evento.acao = 'moderation.review' AND evento.resultado = 'PUBLICADA'
        ORDER BY evento.ocorrido_em DESC, evento.id DESC
        LIMIT 50
      `;
      return { ...publicada, totalApoios: _count.apoios, historicoPublico: historicoPublico.reverse() };
    },
    async listarComentarios({ municipioId, codigoPublico, pagina, limite }) {
      const demanda = await banco.demanda.findFirst({
        where: { municipioId, codigoPublico, visibilidade: 'PUBLICADA', municipio: { status: 'ATIVO' } },
        select: {
          comentarios: {
            where: {
              municipioId, visibilidade: 'PUBLICADO',
              demanda: { visibilidade: 'PUBLICADA', municipio: { status: 'ATIVO' } },
            },
            select: { id: true, texto: true, criadoEm: true },
            orderBy: [{ criadoEm: 'desc' }, { id: 'desc' }],
            skip: (pagina - 1) * limite,
            take: limite + 1,
          },
        },
      });
      return demanda ? { itens: demanda.comentarios.slice(0, limite), temProxima: demanda.comentarios.length > limite } : null;
    },
  };
}

export function abrirCadastroMunicipalPublico(connectionString: string): CadastroMunicipalPublico & ConsultaDemandasPublicas & ConsultaResumoDemandas & { fechar(): Promise<void> } {
  const banco = criarClienteBanco(connectionString);
  return {
    ...criarCadastroMunicipalPublico(banco),
    ...criarConsultaDemandasPublicas(banco),
    resumirDemandas: (municipioId, periodo) => resumirDemandasPublicadas(banco, municipioId, periodo),
    fechar: () => banco.$disconnect(),
  };
}
