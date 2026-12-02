import { createRoot } from 'react-dom/client';
import { municipiosPiloto } from '../../../packages/config/municipios-piloto';
import '../../../packages/ui/painel.css';

const parametros = new URLSearchParams(window.location.search);
const municipio = municipiosPiloto.find(({ slug }) => slug === parametros.get('municipio')) ?? municipiosPiloto[0];
const pagina = parametros.get('pagina') === 'indicadores' ? 'indicadores' : 'entrada';

const indicadores = [
  { titulo: 'Demandas em aberto', descricao: 'Demandas elegíveis que ainda estão em atendimento ou aguardam confirmação.' },
  { titulo: 'Primeira resposta', descricao: 'Tempo entre a abertura e a primeira resposta humana válida.' },
  { titulo: 'Conclusões informadas', descricao: 'Demandas com conclusão registrada pela instituição no período.' },
  { titulo: 'Resoluções confirmadas', descricao: 'Demandas com resolução confirmada no período.' },
];

function Painel() {
  return (
    <>
      <a className="pular" href="#conteudo">Pular para o conteúdo</a>
      <header className="cabecalho">
        <div className="conteiner topo">
          <strong>Demandas Populares</strong>
          <span>Prévia institucional</span>
        </div>
      </header>
      <div className="conteiner estrutura">
        <aside>
          <form>
            <input type="hidden" name="pagina" value={pagina} />
            <label htmlFor="municipio">Município da prévia</label>
            <select id="municipio" name="municipio" defaultValue={municipio.slug}>
              {municipiosPiloto.map(({ slug, nome }) => <option key={slug} value={slug}>{nome}</option>)}
            </select>
            <button type="submit">Aplicar município</button>
          </form>
          <nav aria-label="Seções do painel">
            <a href={`?municipio=${municipio.slug}&pagina=entrada`} aria-current={pagina === 'entrada' ? 'page' : undefined}>Caixa de entrada</a>
            <a href={`?municipio=${municipio.slug}&pagina=indicadores`} aria-current={pagina === 'indicadores' ? 'page' : undefined}>Indicadores</a>
          </nav>
        </aside>
        <main id="conteudo" tabIndex={-1}>
          <div className="titulo">
            <p>{municipio.nome} · {municipio.uf}</p>
            <h1>{pagina === 'entrada' ? 'Caixa de entrada' : 'Indicadores de atendimento'}</h1>
          </div>
          <p className="aviso">Dados institucionais estarão disponíveis após a integração do login e a verificação do vínculo.</p>
          {pagina === 'entrada' ? (
            <section className="cartao" aria-labelledby="demandas">
              <h2 id="demandas">Demandas para atendimento</h2>
              <p>A lista, os filtros e a triagem serão habilitados após a validação do acesso por município e órgão.</p>
            </section>
          ) : (
            <div className="grade">
              {indicadores.map(({ titulo, descricao }) => (
                <article className="cartao" key={titulo}>
                  <h2>{titulo}</h2>
                  <p>{descricao}</p>
                  <p className="estado">Valor indisponível</p>
                </article>
              ))}
            </div>
          )}
        </main>
      </div>
    </>
  );
}

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Elemento raiz ausente.');
createRoot(raiz).render(<Painel />);
