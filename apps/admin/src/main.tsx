import { createRoot } from 'react-dom/client';
import { municipiosPiloto } from '../../../packages/config/municipios-piloto';
import '../../../packages/ui/painel.css';
import { SessaoAdministrativa } from './sessao-administrativa';

const parametros = new URLSearchParams(window.location.search);
const municipio = municipiosPiloto.find(({ slug }) => slug === parametros.get('municipio'));

function Administracao() {
  return (
    <>
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      <header className="cabecalho">
        <div className="conteiner topo">
          <strong>Demandas Populares</strong>
          <span>Prévia administrativa</span>
        </div>
      </header>
      <main className="conteiner tela-administrativa" id="conteudo" tabIndex={-1}>
        <div className="titulo">
          <p>Administração da plataforma</p>
          <h1>{municipio ? municipio.nome : 'Municípios'}</h1>
        </div>
        <p className="aviso">Catálogo local de prévia. O cadastro e a ativação serão habilitados com acesso administrativo verificado.</p>
        <SessaoAdministrativa />
        {municipio ? (
          <section className="cartao" aria-labelledby="dados-territoriais">
            <h2 id="dados-territoriais">Dados territoriais</h2>
            <dl className="dados-municipais">
              <div><dt>Município</dt><dd>{municipio.nome}</dd></div>
              <div><dt>UF</dt><dd>{municipio.uf}</dd></div>
              <div><dt>Código IBGE</dt><dd>{municipio.codigoIbge}</dd></div>
              <div><dt>Fuso horário</dt><dd>{municipio.fuso}</dd></div>
              <div><dt>Identificador na URL</dt><dd>{municipio.slug}</dd></div>
            </dl>
            <a href="?">Voltar aos municípios</a>
            <p><a href={`http://127.0.0.1:3000/${municipio.uf.toLowerCase()}/${municipio.slug}/moderacao`}>Abrir fila de moderação da demonstração</a></p>
          </section>
        ) : (
          <section className="grade" aria-label="Municípios piloto">
            {municipiosPiloto.map(({ slug, nome, uf, codigoIbge }) => (
              <article className="cartao" key={slug}>
                <h2>{nome}</h2>
                <p>{uf} · IBGE {codigoIbge}</p>
                <p><a href={`?municipio=${slug}`} aria-label={`Ver dados de ${nome}`}>Ver dados territoriais</a></p>
              </article>
            ))}
          </section>
        )}
      </main>
    </>
  );
}

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Elemento raiz ausente.');
createRoot(raiz).render(<Administracao />);
