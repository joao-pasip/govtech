import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listarMunicipios, resolverMunicipio, rotaMunicipio } from '../../../catalogo-municipal';

const categorias = [
  { slug: 'receitas', titulo: 'Receitas', descricao: 'Arrecadação municipal e transferências recebidas.' },
  { slug: 'despesas', titulo: 'Despesas', descricao: 'Gastos municipais por estágio: empenhado, liquidado e pago.' },
  { slug: 'licitacoes', titulo: 'Licitações', descricao: 'Processos de contratação e suas etapas.' },
  { slug: 'contratos', titulo: 'Contratos', descricao: 'Instrumentos firmados, vigências e aditivos.' },
] as const;

type Props = {
  params: Promise<{ uf: string; municipio: string }>;
  searchParams: Promise<{ categoria?: string | string[] }>;
};

export default async function Transparencia({ params, searchParams }: Props) {
  const { uf, municipio } = await params;
  const atual = await resolverMunicipio(uf, municipio);
  if (!atual) notFound();
  const { municipios } = await listarMunicipios();

  const { categoria } = await searchParams;
  const selecionada = categoria === undefined
    ? categorias[0]
    : categorias.find(({ slug }) => slug === categoria);
  if (!selecionada) notFound();

  const base = rotaMunicipio(atual);

  return (
    <>
      <section className="abertura" aria-labelledby="titulo">
        <p className="contexto">{atual.nome} · {atual.uf.toUpperCase()}</p>
        <h1 id="titulo">Transparência</h1>
        <p>Explore os assuntos e consulte a disponibilidade de dados municipais.</p>
        <nav className="atalhos" aria-label="Voltar ao município">
          <Link href={base}>Início de {atual.nome}</Link>
        </nav>
      </section>

      <nav className="municipios" aria-label="Selecionar município">
        <Link href="/">Todos os municípios</Link>
        {municipios.map((item) => (
          <Link
            key={rotaMunicipio(item)}
            href={{ pathname: `${rotaMunicipio(item)}/transparencia`, query: { categoria: selecionada.slug } }}
            aria-current={rotaMunicipio(item) === rotaMunicipio(atual) ? 'page' : undefined}
          >
            {item.nome}
          </Link>
        ))}
      </nav>

      <section className="selecao" aria-labelledby="assuntos">
        <h2 id="assuntos">Assuntos</h2>
        <nav className="municipios categorias" aria-label="Assuntos de transparência">
          {categorias.map(({ slug, titulo }) => (
            <Link
              key={slug}
              href={{ pathname: `${base}/transparencia`, query: { categoria: slug } }}
              aria-current={slug === selecionada.slug ? 'page' : undefined}
            >
              {titulo}
            </Link>
          ))}
        </nav>
        <section className="cartao painel-categoria" aria-labelledby="categoria-em-exibicao">
          <h2 id="categoria-em-exibicao">{selecionada.titulo}</h2>
          <p>{selecionada.descricao}</p>
          <p className="estado">Dados indisponíveis nesta prévia.</p>
          <dl className="cobertura">
            <div><dt>Fonte</dt><dd>Aguardando homologação</dd></div>
            <div><dt>Período coberto</dt><dd>Indisponível</dd></div>
          </dl>
        </section>
      </section>
    </>
  );
}
