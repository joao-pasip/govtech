import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { categoriasDemandas } from '../../../../../../../packages/config/categorias-demandas';
import { listarMunicipios, resolverMunicipio, rotaMunicipio } from '../../../catalogo-municipal';
import { formatadorData, listarDemandasPublicas } from '../../../demandas-publicas';
import { enviarExemplo } from '../../../enviar-exemplo';
import { FormularioExemplo } from '../../../formulario-exemplo';
import { participacaoDisponivel } from '../../../api-cidadao';

type Props = {
  params: Promise<{ uf: string; municipio: string }>;
  searchParams: Promise<{ categoria?: string | string[]; pagina?: string | string[] }>;
};

export default async function Demandas({ params, searchParams }: Props) {
  const { uf, municipio } = await params;
  const atual = await resolverMunicipio(uf, municipio);
  if (!atual) notFound();
  const { municipios } = await listarMunicipios();

  const { categoria, pagina: parametroPagina } = await searchParams;
  const selecionada = categoriasDemandas.find(({ slug }) => slug === categoria);
  if (categoria !== undefined && !selecionada) notFound();

  const base = rotaMunicipio(atual);
  const caminho = `${base}/demandas`;
  const pagina = typeof parametroPagina === 'string' && /^[1-9][0-9]{0,3}$/.test(parametroPagina) && Number(parametroPagina) <= 1000
    ? Number(parametroPagina)
    : 1;
  const publicadas = await listarDemandasPublicas(atual.id, selecionada?.slug, pagina);
  const dataDemanda = formatadorData(atual.fuso);
  const podeEnviarExemplo = publicadas?.sintetica && publicadas.postgresql && atual.id;

  return (
    <>
      <section className="abertura" aria-labelledby="titulo">
        <p className="contexto">{atual.nome} · {atual.uf.toUpperCase()}</p>
        <h1 id="titulo">Demandas cidadãs</h1>
        <p>Veja as categorias de relatos sobre serviços públicos municipais.</p>
        <nav className="atalhos" aria-label="Demandas">
          <Link href={base}>Início de {atual.nome}</Link>
          {participacaoDisponivel() && <Link href={`${caminho}/meus-relatos`}>Meus relatos</Link>}
        </nav>
      </section>

      <nav className="municipios" aria-label="Selecionar município">
        <Link href="/">Todos os municípios</Link>
        {municipios.map((item) => (
          <Link
            key={rotaMunicipio(item)}
            href={{
              pathname: `${rotaMunicipio(item)}/demandas`,
              query: selecionada ? { categoria: selecionada.slug } : {},
            }}
            aria-current={rotaMunicipio(item) === rotaMunicipio(atual) ? 'page' : undefined}
          >
            {item.nome}
          </Link>
        ))}
      </nav>

      <section className="selecao" aria-labelledby="categorias-demandas">
        <h2 id="categorias-demandas">Categorias</h2>
        <nav className="municipios categorias" aria-label="Categorias de demandas">
          <Link href={caminho} aria-current={selecionada ? undefined : 'page'}>Todas</Link>
          {categoriasDemandas.map(({ slug, nome }) => (
            <Link
              key={slug}
              href={{ pathname: caminho, query: { categoria: slug } }}
              aria-current={slug === selecionada?.slug ? 'page' : undefined}
            >
              {nome}
            </Link>
          ))}
        </nav>
        <section className="cartao painel-categoria" aria-labelledby="lista-demandas">
          <h2 id="lista-demandas">{selecionada?.nome ?? 'Todas as demandas'}</h2>
          {publicadas?.sintetica && (
            <p className="origem-catalogo">{publicadas.postgresql ? 'Exemplos sintéticos consultados no PostgreSQL local.' : 'Prévia integrada. Os relatos desta lista são exemplos sintéticos.'}</p>
          )}
          {!publicadas && <p>A consulta de demandas publicadas está indisponível no momento.</p>}
          {publicadas?.itens.length === 0 && <p>Nenhuma demanda publicada nesta página.</p>}
          {!!publicadas?.itens.length && (
            <ul className="lista-demandas">
              {publicadas.itens.map((demanda) => (
                <li key={demanda.codigoPublico}>
                  <h3><Link href={`${caminho}/${demanda.codigoPublico}`}>{demanda.titulo}</Link></h3>
                  <p>{demanda.categoria.nome} · Registro em <time dateTime={demanda.criadaEm}>{dataDemanda.format(new Date(demanda.criadaEm))}</time></p>
                </li>
              ))}
            </ul>
          )}
          {!!publicadas && (pagina > 1 || publicadas.temProxima) && (
            <nav className="municipios" aria-label="Páginas de demandas">
              {pagina > 1 && <Link href={{ pathname: caminho, query: { categoria: selecionada?.slug, pagina: pagina - 1 } }}>Página anterior</Link>}
              <span className="pagina-catalogo">Página {pagina}</span>
              {publicadas.temProxima && pagina < 1000 && <Link href={{ pathname: caminho, query: { categoria: selecionada?.slug, pagina: pagina + 1 } }}>Próxima página</Link>}
            </nav>
          )}
          {!podeEnviarExemplo && <p className="estado">O envio de novos relatos está em desenvolvimento.</p>}
        </section>
      </section>
      {podeEnviarExemplo && (
        <>
          <FormularioExemplo enviar={enviarExemplo.bind(null, podeEnviarExemplo, randomUUID())} categoriaInicial={selecionada?.slug} rotaDemandas={caminho} />
          <Link className="cartao-link" href={`${base}/moderacao`}>Abrir fila de moderação da demonstração</Link>
        </>
      )}
      <section className="selecao cartao" aria-labelledby="como-funciona">
        <h2 id="como-funciona">Como uma demanda será acompanhada</h2>
        <ol>
          <li>Após o envio, o relato recebe um identificador da plataforma e segue para moderação.</li>
          <li>A publicação e o encaminhamento têm estados próprios. Um protocolo oficial só aparece quando for registrado.</li>
          <li>A conclusão informada pelo órgão e a resolução confirmada pelo cidadão são etapas distintas.</li>
        </ol>
      </section>
    </>
  );
}
