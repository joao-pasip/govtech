import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listarMunicipios, resolverMunicipio, rotaMunicipio } from '../../../catalogo-municipal';
import { formatadorData } from '../../../demandas-publicas';
import { buscarResumoDemandas } from '../../../resumo-demandas';

const indicadores = [
  { titulo: 'Demandas registradas', descricao: 'Demandas publicadas e elegíveis, contadas uma vez pela data de abertura.' },
  { titulo: 'Resolução confirmada', descricao: 'Proporção das demandas abertas no período que tiveram resolução confirmada até a data de corte.' },
  { titulo: 'Receita realizada', descricao: 'Soma dos lançamentos de receita elegíveis, com estornos considerados.' },
  { titulo: 'Despesa paga', descricao: 'Soma dos pagamentos elegíveis. Empenhos e liquidações são medidos separadamente.' },
];

type Props = {
  params: Promise<{ uf: string; municipio: string }>;
  searchParams: Promise<{ inicio?: string | string[]; fim?: string | string[] }>;
};

export default async function Dashboards({ params, searchParams }: Props) {
  const { uf, municipio } = await params;
  const atual = await resolverMunicipio(uf, municipio);
  if (!atual) notFound();
  const { municipios } = await listarMunicipios();
  const { inicio, fim } = await searchParams;
  const periodo = typeof inicio === 'string' && typeof fim === 'string' ? { inicio, fim } : undefined;
  const incompleto = !periodo && (inicio !== undefined || fim !== undefined);
  const consulta = incompleto ? { estado: 'periodo-invalido' } as const : await buscarResumoDemandas(atual.id, periodo);
  const resumo = consulta?.estado === 'disponivel' ? consulta : null;
  const numero = new Intl.NumberFormat('pt-BR');

  return (
    <>
      <section className="abertura" aria-labelledby="titulo">
        <p className="contexto">{atual.nome} · {atual.uf.toUpperCase()}</p>
        <h1 id="titulo">Indicadores municipais</h1>
        <p>Consulte o que cada indicador mede e confira a cobertura dos dados.</p>
        <nav className="atalhos" aria-label="Voltar ao município">
          <Link href={rotaMunicipio(atual)}>Início de {atual.nome}</Link>
        </nav>
      </section>

      <nav className="municipios" aria-label="Selecionar município">
        <Link href="/">Todos os municípios</Link>
        {municipios.map((item) => (
          <Link key={rotaMunicipio(item)} href={{ pathname: `${rotaMunicipio(item)}/dashboards`, query: periodo }} aria-current={rotaMunicipio(item) === rotaMunicipio(atual) ? 'page' : undefined}>
            {item.nome}
          </Link>
        ))}
      </nav>

      <section className="selecao cartao" aria-labelledby="demandas-publicadas">
        <h2 id="demandas-publicadas">Demandas visíveis no portal</h2>
        <p>{periodo ? 'Contagem dos relatos atualmente publicados que foram registrados no intervalo selecionado.' : 'Contagem dos relatos atualmente publicados neste município, considerando todo o catálogo.'}</p>
        <form className="filtro-indicador" method="get">
          <label>Data inicial <input type="date" name="inicio" required defaultValue={periodo?.inicio} /></label>
          <label>Data final <input type="date" name="fim" required defaultValue={periodo?.fim} /></label>
          <button type="submit">Aplicar período</button>
          {(periodo || incompleto) && <Link href={`${rotaMunicipio(atual)}/dashboards`}>Limpar filtro</Link>}
        </form>
        {resumo ? (
          <>
            {resumo.sintetico && <p className="origem-catalogo">Prévia integrada. A contagem usa apenas os relatos sintéticos da API local.</p>}
            <p className="total-indicador"><strong>{numero.format(resumo.total)}</strong> {resumo.total === 1 ? 'relato publicado' : 'relatos publicados'}</p>
            <p>Fonte: {resumo.postgresql ? 'PostgreSQL local de demonstração' : resumo.sintetico ? 'catálogo sintético de demandas' : 'cadastro público de demandas'}. Apurado em <time dateTime={resumo.apuradoEm}>{formatadorData(atual.fuso).format(new Date(resumo.apuradoEm))}</time>.</p>
            {resumo.porCategoria.length > 0 && (
              <table className="tabela-indicador">
                <caption>Relatos publicados por categoria</caption>
                <thead><tr><th scope="col">Categoria</th><th scope="col">Relatos</th></tr></thead>
                <tbody>
                  {resumo.porCategoria.map(({ slug, nome, total }) => (
                    <tr key={slug}><th scope="row">{nome}</th><td>{numero.format(total)}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        ) : (
          <p className="estado">
            {consulta?.estado === 'periodo-invalido' ? 'Informe as duas datas, em ordem, em um intervalo de até 366 dias.' : 'Contagem indisponível no momento.'}
          </p>
        )}
        <Link className="cartao-link" href={`${rotaMunicipio(atual)}/demandas`}>Consultar relatos publicados</Link>
      </section>

      <section className="selecao" aria-labelledby="cobertura">
        <h2 id="cobertura">Indicadores em preparação</h2>
        <p>Fonte, período e atualização serão exibidos quando houver cobertura para as métricas abaixo.</p>
        <div className="grade">
          {indicadores.map(({ titulo, descricao }) => (
            <article className="cartao" key={titulo}>
              <h3>{titulo}</h3>
              <p>{descricao}</p>
              <p className="estado">Valor indisponível</p>
            </article>
          ))}
        </div>
      </section>
    </>
  );
}
