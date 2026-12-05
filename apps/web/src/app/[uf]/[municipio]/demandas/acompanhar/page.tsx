import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApiAcompanhamento } from '../../../../api-acompanhamento';
import { participacaoDisponivel, requisitarConta } from '../../../../api-cidadao';
import { resolverMunicipio, rotaMunicipio } from '../../../../catalogo-municipal';
import { formatoCodigoPublico, formatadorData } from '../../../../demandas-publicas';

type Props = {
  params: Promise<{ uf: string; municipio: string }>;
  searchParams: Promise<{ codigo?: string | string[]; aviso?: string }>;
};

const rotulos = {
  REGISTRADA: 'Relato recebido',
  PUBLICADA: 'Publicação aprovada',
  REJEITADA: 'Relato rejeitado',
} as const;

const motivos = {
  CONTEUDO_APTO: 'Conteúdo apto para publicação.',
  FORA_DO_ESCOPO: 'Fora do escopo da plataforma.',
} as const;

type Evento = { tipo: keyof typeof rotulos; ocorridoEm: string; motivo?: keyof typeof motivos };
type Aviso = { resultado: 'PUBLICADA' | 'REJEITADA'; criadaEm: string; lidaEm: string | null };

function avisoValido(valor: unknown): valor is Aviso {
  if (!valor || typeof valor !== 'object') return false;
  const { resultado, criadaEm, lidaEm } = valor as Partial<Aviso>;
  return (resultado === 'PUBLICADA' || resultado === 'REJEITADA')
    && typeof criadaEm === 'string' && Number.isFinite(Date.parse(criadaEm))
    && (lidaEm === null || (typeof lidaEm === 'string' && Number.isFinite(Date.parse(lidaEm))));
}

function eventoValido(valor: unknown): valor is Evento {
  if (!valor || typeof valor !== 'object') return false;
  const { tipo, ocorridoEm, motivo } = valor as Partial<Evento>;
  return typeof tipo === 'string' && Object.hasOwn(rotulos, tipo) && typeof ocorridoEm === 'string'
    && Number.isFinite(Date.parse(ocorridoEm))
    && (motivo === undefined || (typeof motivo === 'string' && Object.hasOwn(motivos, motivo)));
}

async function consultarRelato(municipioId: string, codigo: string, previa: boolean) {
  const resposta = previa ? await requisitarApiAcompanhamento(municipioId, { codigo }) : await requisitarConta(municipioId, { codigo });
  if (!resposta) return null;
  try {
    if (resposta.status === 404) return { estado: 'nao-encontrado' } as const;
    if (resposta.status === 401) return { estado: 'sessao' } as const;
    if (!resposta.ok) return null;
    const dados: unknown = await resposta.json();
    if (!dados || typeof dados !== 'object') return null;
    const { codigoPublico, titulo, criadaEm, visibilidade, historico, avisos } = dados as Record<string, unknown>;
    if (typeof codigoPublico !== 'string' || codigoPublico.toLowerCase() !== codigo.toLowerCase()
      || typeof titulo !== 'string' || typeof criadaEm !== 'string' || !Number.isFinite(Date.parse(criadaEm))
      || !Array.isArray(historico) || !historico.every(eventoValido)
      || !Array.isArray(avisos) || !avisos.every(avisoValido)
      || (visibilidade !== 'PENDENTE_MODERACAO' && visibilidade !== 'PUBLICADA' && visibilidade !== 'REJEITADA'
        && visibilidade !== 'RESTRITA' && visibilidade !== 'ARQUIVADA')) return null;
    return { estado: 'encontrado', codigoPublico, titulo, criadaEm, visibilidade, historico, avisos } as const;
  } catch {
    return null;
  }
}

export default async function AcompanharRelato({ params, searchParams }: Props) {
  const previa = !participacaoDisponivel() && process.env.NODE_ENV === 'development';
  if (!previa && !participacaoDisponivel()) notFound();
  const { uf, municipio } = await params;
  const atual = await resolverMunicipio(uf, municipio);
  if (!atual?.id || !formatoCodigoPublico.test(atual.id)) notFound();

  const { codigo, aviso } = await searchParams;
  const identificador = typeof codigo === 'string' ? codigo.trim() : '';
  const valido = formatoCodigoPublico.test(identificador);
  const consulta = valido ? await consultarRelato(atual.id, identificador, previa) : null;
  const dataHora = formatadorData(atual.fuso, true);
  const municipioId = atual.id;
  const rota = `${rotaMunicipio(atual)}/demandas/acompanhar`;

  async function marcarAvisos() {
    'use server';
    const resposta = previa ? await requisitarApiAcompanhamento(municipioId, { codigo: identificador, marcar: true })
      : await requisitarConta(municipioId, { codigo: identificador, marcar: true });
    const query = new URLSearchParams({ codigo: identificador });
    if (resposta?.status !== 204) query.set('aviso', 'erro');
    redirect(`${rota}?${query}`);
  }

  return (
    <>
      <section className="abertura" aria-labelledby="titulo">
        <p className="contexto">{atual.nome}{previa && ' · Prévia local'}</p>
        <h1 id="titulo">Acompanhar solicitação{previa && ' de exemplo'}</h1>
        {previa && <p>Use o identificador mostrado depois de registrar um relato fictício.</p>}
        <nav className="atalhos" aria-label="Demandas">
          <Link href={`${rotaMunicipio(atual)}/demandas`}>Voltar às demandas</Link>
          <Link href={`${rotaMunicipio(atual)}/demandas/meus-relatos`}>Meus relatos{previa && ' de exemplo'}</Link>
        </nav>
      </section>
      {consulta?.estado === 'encontrado' && consulta.avisos.length > 0 && (
        <section className="selecao cartao" aria-labelledby="avisos-demanda">
          <h2 id="avisos-demanda">Avisos da solicitação</h2>
          <ul className="historico-demanda">
            {consulta.avisos.map(({ resultado, criadaEm, lidaEm }, indice) => (
              <li key={`${resultado}-${criadaEm}-${indice}`}>
                <strong>{resultado === 'PUBLICADA' ? 'Sua solicitação foi publicada' : 'A moderação rejeitou sua solicitação'}</strong>
                <p>{lidaEm ? 'Lido' : 'Não lido'}</p>
              </li>
            ))}
          </ul>
          {consulta.avisos.some(({ lidaEm }) => !lidaEm) && (
            <form className="filtro-indicador" action={marcarAvisos}>
              <button type="submit">Marcar avisos como lidos</button>
            </form>
          )}
          {aviso === 'erro' && <p className="estado" role="alert">Não foi possível marcar os avisos como lidos. Tente novamente.</p>}
        </section>
      )}
      <section className="selecao cartao" aria-labelledby="consulta-exemplo">
        <h2 id="consulta-exemplo">Consultar pelo identificador</h2>
        <form className="filtro-indicador" method="get">
          <label>Identificador da plataforma
            <input name="codigo" type="text" required maxLength={36} defaultValue={identificador} />
          </label>
          <button type="submit">Consultar solicitação</button>
        </form>
        {codigo !== undefined && !valido && <p className="estado">Confira o identificador e tente novamente.</p>}
        {valido && !consulta && <p className="estado">A consulta está indisponível no momento.</p>}
        {consulta?.estado === 'sessao' && <p className="estado">Entre na sua conta para acompanhar o relato.</p>}
        {consulta?.estado === 'nao-encontrado' && <p className="estado">Nenhum relato da sua conta foi encontrado neste município com esse identificador.</p>}
        {consulta?.estado === 'encontrado' && (
          <div className="origem-catalogo" role="status">
            <strong>{{ PUBLICADA: 'Publicado', REJEITADA: 'Rejeitado', PENDENTE_MODERACAO: 'Pendente de moderação',
              RESTRITA: 'Restrito', ARQUIVADA: 'Arquivado' }[consulta.visibilidade]}</strong>
            <p>{consulta.titulo}</p>
            <p>Registrado em <time dateTime={consulta.criadaEm}>{formatadorData(atual.fuso).format(new Date(consulta.criadaEm))}</time></p>
            <p className="codigo-demanda">{consulta.codigoPublico}</p>
            {consulta.visibilidade === 'PUBLICADA' && <Link href={`${rotaMunicipio(atual)}/demandas/${consulta.codigoPublico}`}>Ver publicação</Link>}
          </div>
        )}
      </section>
      {consulta?.estado === 'encontrado' && (
        <section className="selecao cartao" aria-labelledby="historico-demanda">
          <h2 id="historico-demanda">Histórico da solicitação</h2>
          <ol className="historico-demanda">
            {consulta.historico.map(({ tipo, ocorridoEm, motivo }, indice) => (
              <li key={`${tipo}-${ocorridoEm}-${indice}`}>
                <strong>{rotulos[tipo]}</strong>
                <time dateTime={ocorridoEm}>{dataHora.format(new Date(ocorridoEm))}</time>
                {motivo && <p>{motivos[motivo]}</p>}
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
