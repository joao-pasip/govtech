import Link from 'next/link';
import { notFound } from 'next/navigation';
import { resolverMunicipio, rotaMunicipio } from '../../../../catalogo-municipal';
import { buscarDemandaPublica, formatadorData, formatoCodigoPublico } from '../../../../demandas-publicas';

type Props = {
  params: Promise<{ uf: string; municipio: string; codigoPublico: string }>;
};

export default async function DetalheDemanda({ params }: Props) {
  const { uf, municipio, codigoPublico } = await params;
  if (!formatoCodigoPublico.test(codigoPublico)) notFound();

  const atual = await resolverMunicipio(uf, municipio);
  if (!atual) notFound();
  const consulta = await buscarDemandaPublica(atual.id, codigoPublico);
  if (consulta?.estado === 'nao-encontrada') notFound();

  const caminho = `${rotaMunicipio(atual)}/demandas`;
  if (!consulta) {
    return (
      <section className="abertura" aria-labelledby="titulo">
        <h1 id="titulo">Consulta indisponível</h1>
        <p>Os detalhes desta demanda estão indisponíveis no momento.</p>
        <nav className="atalhos" aria-label="Demandas"><Link href={caminho}>Voltar às demandas</Link></nav>
      </section>
    );
  }

  const { demanda, sintetica } = consulta;
  return (
    <>
      <section className="abertura" aria-labelledby="titulo">
        <p className="contexto">{atual.nome} · {atual.uf.toUpperCase()}</p>
        <h1 id="titulo">{demanda.titulo}</h1>
        <nav className="atalhos" aria-label="Demandas"><Link href={caminho}>Voltar às demandas</Link></nav>
      </section>
      {sintetica && <p className="origem-catalogo">Prévia integrada. Esta demanda é um exemplo sintético.</p>}
      <section className="selecao cartao" aria-labelledby="dados-demanda">
        <h2 id="dados-demanda">Dados da demanda</h2>
        <dl className="cobertura">
          <div><dt>Categoria</dt><dd>{demanda.categoria.nome}</dd></div>
          <div><dt>Data de registro</dt><dd><time dateTime={demanda.criadaEm}>{formatadorData(atual.fuso).format(new Date(demanda.criadaEm))}</time></dd></div>
          <div><dt>Identificador da plataforma</dt><dd className="codigo-demanda">{demanda.codigoPublico}</dd></div>
        </dl>
      </section>
    </>
  );
}
