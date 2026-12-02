import Link from 'next/link';
import { notFound } from 'next/navigation';
import { listarMunicipios, resolverMunicipio, rotaMunicipio } from '../../catalogo-municipal';

const secoes = [
  { id: 'transparencia', titulo: 'Transparência', descricao: 'Receitas, despesas, licitações e contratos.', estado: 'Fontes ainda sem dados disponíveis na prévia.', acao: 'Consultar transparência' },
  { id: 'demandas', titulo: 'Demandas cidadãs', descricao: 'Iluminação pública, limpeza urbana e vias públicas.', estado: 'O registro de demandas ainda está em desenvolvimento.', acao: 'Explorar categorias de demandas' },
  { id: 'indicadores', rota: 'dashboards', titulo: 'Indicadores', descricao: 'Acompanhamento por período, fonte e cobertura.', estado: 'Indicadores indisponíveis nesta prévia.', acao: 'Consultar indicadores' },
];

type Props = { params: Promise<{ uf: string; municipio: string }> };

export default async function PaginaMunicipal({ params }: Props) {
  const { uf, municipio } = await params;
  const atual = await resolverMunicipio(uf, municipio);
  if (!atual) notFound();
  const { municipios } = await listarMunicipios();

  return (
    <>
      <section className="abertura" aria-labelledby="titulo">
        <p className="contexto">{atual.uf.toUpperCase()} · Portal municipal</p>
        <h1 id="titulo">{atual.nome}</h1>
        <p>Consulte as áreas do portal municipal e acompanhe o que está disponível.</p>
        <nav className="atalhos" aria-label="Nesta página">
          {secoes.map(({ id, titulo }) => <a key={id} href={`#${id}`}>{titulo}</a>)}
        </nav>
      </section>
      <nav className="municipios" aria-label="Selecionar município">
        <Link href="/">Todos os municípios</Link>
        {municipios.map((item) => (
          <Link key={rotaMunicipio(item)} href={rotaMunicipio(item)} aria-current={rotaMunicipio(item) === rotaMunicipio(atual) ? 'page' : undefined}>
            {item.nome}
          </Link>
        ))}
      </nav>
      <div className="grade">
        {secoes.map(({ id, rota, titulo, descricao, estado, acao }) => (
          <section className="cartao" key={id} id={id} aria-labelledby={`titulo-${id}`}>
            <h2 id={`titulo-${id}`}>{titulo}</h2>
            <p>{descricao}</p>
            <p className="estado">{estado}</p>
            {acao && (
              <Link className="cartao-link" href={`${rotaMunicipio(atual)}/${rota ?? id}`}>
                {acao}
              </Link>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
