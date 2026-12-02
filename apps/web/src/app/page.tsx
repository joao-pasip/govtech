import Link from 'next/link';
import { listarMunicipios, rotaMunicipio } from './catalogo-municipal';

type Props = { searchParams: Promise<{ pagina?: string | string[] }> };

export default async function PaginaInicial({ searchParams }: Props) {
  const { pagina: parametro } = await searchParams;
  const pagina = typeof parametro === 'string' && /^[1-9][0-9]{0,3}$/.test(parametro) && Number(parametro) <= 1000
    ? Number(parametro)
    : 1;
  const { municipios, temProxima, fonte } = await listarMunicipios(pagina);

  return (
    <>
      <section className="abertura" aria-labelledby="titulo">
        <h1 id="titulo">Informação pública<br />perto de você</h1>
        <p>Explore transparência, indicadores e participação cidadã por município.</p>
      </section>
      <section className="selecao" aria-labelledby="escolha">
        <h2 id="escolha">Escolha um município</h2>
        <div className="origem-catalogo">
          {fonte === 'previa' && (
            <><strong>Catálogo local de prévia</strong><p>O cadastro público está indisponível. A lista abaixo mostra os municípios piloto para navegação.</p></>
          )}
          {fonte === 'cadastro' && <strong>Municípios publicados</strong>}
          {fonte === 'sintetica' && (
            <><strong>Prévia integrada com dados sintéticos</strong><p>O portal recebe exemplos da API local. Os relatos exibidos são fictícios.</p></>
          )}
          {fonte === 'postgresql-previa' && (
            <><strong>Prévia integrada ao PostgreSQL</strong><p>As demandas e os indicadores são consultados em um banco local de demonstração com relatos fictícios.</p></>
          )}
          {fonte === 'indisponivel' && <strong>Cadastro municipal indisponível no momento</strong>}
        </div>
        {fonte !== 'indisponivel' && municipios.length === 0 && <p>Nenhum município disponível nesta página.</p>}
        <div className="grade">
          {municipios.map((municipio) => (
            <article className="cartao" key={rotaMunicipio(municipio)}>
              <h3><Link className="cartao-link" href={rotaMunicipio(municipio)}>{municipio.nome}</Link></h3>
              <p>{municipio.uf.toUpperCase()}</p>
            </article>
          ))}
        </div>
        {(pagina > 1 || temProxima) && (
          <nav className="municipios" aria-label="Páginas do cadastro">
            {pagina > 1 && <Link href={`/?pagina=${pagina - 1}`}>Página anterior</Link>}
            <span className="pagina-catalogo">Página {pagina}</span>
            {temProxima && pagina < 1000 && <Link href={`/?pagina=${pagina + 1}`}>Próxima página</Link>}
          </nav>
        )}
      </section>
    </>
  );
}
