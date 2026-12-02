import Link from 'next/link';
import { notFound } from 'next/navigation';
import { resolverMunicipio, rotaMunicipio } from '../../../../catalogo-municipal';
import { formatoCodigoPublico, formatadorData } from '../../../../demandas-publicas';

type Props = {
  params: Promise<{ uf: string; municipio: string }>;
  searchParams: Promise<{ codigo?: string | string[] }>;
};

async function consultarExemplo(municipioId: string, codigo: string) {
  try {
    const origem = new URL(process.env.CADASTRO_API_URL ?? 'http://127.0.0.1:3001');
    if (origem.origin !== 'http://127.0.0.1:3001') return null;
    const url = new URL(`/v1/preview/municipios/${municipioId}/demandas/${codigo}/acompanhar`, origem);
    const resposta = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(2000) });
    if (resposta.headers.get('X-Demandas-Data-Source') !== 'postgresql-preview') return null;
    if (resposta.status === 404) return { estado: 'nao-encontrado' } as const;
    if (!resposta.ok) return null;
    const dados: unknown = await resposta.json();
    if (!dados || typeof dados !== 'object') return null;
    const { codigoPublico, titulo, criadaEm, visibilidade } = dados as Record<string, unknown>;
    if (typeof codigoPublico !== 'string' || codigoPublico.toLowerCase() !== codigo.toLowerCase()
      || typeof titulo !== 'string' || typeof criadaEm !== 'string' || !Number.isFinite(Date.parse(criadaEm))
      || visibilidade !== 'PENDENTE_MODERACAO') return null;
    return { estado: 'encontrado', codigoPublico, titulo, criadaEm } as const;
  } catch {
    return null;
  }
}

export default async function AcompanharExemplo({ params, searchParams }: Props) {
  if (process.env.NODE_ENV !== 'development') notFound();
  const { uf, municipio } = await params;
  const atual = await resolverMunicipio(uf, municipio);
  if (!atual?.id || !formatoCodigoPublico.test(atual.id)) notFound();

  const { codigo } = await searchParams;
  const identificador = typeof codigo === 'string' ? codigo.trim() : '';
  const valido = formatoCodigoPublico.test(identificador);
  const consulta = valido ? await consultarExemplo(atual.id, identificador) : null;

  return (
    <>
      <section className="abertura" aria-labelledby="titulo">
        <p className="contexto">{atual.nome} · Prévia local</p>
        <h1 id="titulo">Acompanhar solicitação de exemplo</h1>
        <p>Use o identificador mostrado depois de registrar um relato fictício.</p>
        <nav className="atalhos" aria-label="Demandas">
          <Link href={`${rotaMunicipio(atual)}/demandas`}>Voltar às demandas</Link>
        </nav>
      </section>
      <section className="selecao cartao" aria-labelledby="consulta-exemplo">
        <h2 id="consulta-exemplo">Consultar pelo identificador</h2>
        <form className="filtro-indicador" method="get">
          <label>Identificador da plataforma
            <input name="codigo" type="text" required maxLength={36} defaultValue={identificador} />
          </label>
          <button type="submit">Consultar solicitação</button>
        </form>
        {codigo !== undefined && !valido && <p className="estado">Confira o identificador e tente novamente.</p>}
        {valido && !consulta && <p className="estado">A consulta de exemplo está indisponível no momento.</p>}
        {consulta?.estado === 'nao-encontrado' && <p className="estado">Nenhum exemplo pendente foi encontrado neste município.</p>}
        {consulta?.estado === 'encontrado' && (
          <div className="origem-catalogo" role="status">
            <strong>Pendente de moderação</strong>
            <p>{consulta.titulo}</p>
            <p>Registrado em <time dateTime={consulta.criadaEm}>{formatadorData(atual.fuso).format(new Date(consulta.criadaEm))}</time></p>
            <p className="codigo-demanda">{consulta.codigoPublico}</p>
          </div>
        )}
      </section>
    </>
  );
}
