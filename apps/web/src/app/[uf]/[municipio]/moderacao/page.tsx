import { notFound } from 'next/navigation';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { resolverMunicipio, rotaMunicipio } from '../../../catalogo-municipal';
import { formatoCodigoPublico, formatadorData } from '../../../demandas-publicas';

type Item = { id: string; titulo: string; criadaEm: string; texto?: string; codigoDemanda?: string };
type Props = {
  params: Promise<{ uf: string; municipio: string }>;
  searchParams: Promise<{ resultado?: string; aba?: string }>;
};

function registro(valor: unknown): Record<string, unknown> | null {
  return valor && typeof valor === 'object' ? valor as Record<string, unknown> : null;
}

function normalizarItem(valor: unknown, comentarios: boolean): Item | null {
  const item = registro(valor);
  if (!item) return null;
  const demanda = comentarios ? registro(item.demanda) : item;
  const id = comentarios ? item.id : item.codigoPublico;
  const criadaEm = comentarios ? item.criadoEm : item.criadaEm;
  if (typeof id !== 'string' || !formatoCodigoPublico.test(id)
    || typeof demanda?.titulo !== 'string' || typeof criadaEm !== 'string' || !Number.isFinite(Date.parse(criadaEm))) return null;
  if (!comentarios) return { id, titulo: demanda.titulo, criadaEm };
  const codigoDemanda = demanda.codigoPublico;
  if (typeof codigoDemanda !== 'string' || !formatoCodigoPublico.test(codigoDemanda) || typeof item.texto !== 'string') return null;
  return { id, titulo: demanda.titulo, criadaEm, texto: item.texto, codigoDemanda };
}

async function consultarModeracao(municipioId: string, sufixo = '', metodo = 'GET') {
  if (process.env.NODE_ENV !== 'development' || !formatoCodigoPublico.test(municipioId)) return null;
  try {
    const origem = new URL(process.env.CADASTRO_API_URL ?? 'http://127.0.0.1:3001');
    if (origem.origin !== 'http://127.0.0.1:3001') return null;
    const resposta = await fetch(new URL(`/v1/preview/municipios/${municipioId}/moderacao${sufixo}`, origem), {
      method: metodo, cache: 'no-store', signal: AbortSignal.timeout(5000),
    });
    return resposta.headers.get('X-Demandas-Data-Source') === 'postgresql-preview' ? resposta : null;
  } catch {
    return null;
  }
}

const mensagens = {
  publicada: 'Publicação registrada no portal.',
  rejeitada: 'Rejeição registrada. O conteúdo fica fora da lista pública.',
  revisada: 'Este item já foi revisado.',
  falha: 'A decisão não foi registrada. Tente novamente.',
} as const;

export default async function Moderacao({ params, searchParams }: Props) {
  if (process.env.NODE_ENV !== 'development') notFound();
  const { uf, municipio } = await params;
  const atual = await resolverMunicipio(uf, municipio);
  if (!atual?.id) notFound();
  const municipioId = atual.id;
  const caminho = rotaMunicipio(atual);
  const { resultado, aba } = await searchParams;
  const comentarios = aba === 'comentarios';
  const sufixo = comentarios ? '/comentarios' : '';
  const pagina = `${caminho}/moderacao?${comentarios ? 'aba=comentarios&' : ''}`;
  const fila = await consultarModeracao(municipioId, sufixo);
  const dados: unknown = fila?.ok ? await fila.json().catch(() => null) : null;
  const valores = registro(dados)?.itens;
  const mapeados = Array.isArray(valores) ? valores.map((valor: unknown) => normalizarItem(valor, comentarios)) : null;
  const itens = mapeados?.every((item) => item !== null) ? mapeados : null;
  const mensagem = typeof resultado === 'string' && Object.hasOwn(mensagens, resultado)
    ? mensagens[resultado as keyof typeof mensagens]
    : null;

  async function revisar(codigo: string, form: FormData) {
    'use server';
    const decisao = form.get('decisao');
    if (!formatoCodigoPublico.test(codigo) || (decisao !== 'publicar' && decisao !== 'rejeitar')) {
      redirect(`${pagina}resultado=falha`);
    }
    const resposta = await consultarModeracao(municipioId, `${sufixo}/${codigo}/${decisao}`, 'POST');
    const estado = resposta?.ok ? (decisao === 'publicar' ? 'publicada' : 'rejeitada')
      : resposta?.status === 409 ? 'revisada' : 'falha';
    redirect(`${pagina}resultado=${estado}`);
  }

  return (
    <>
      <section className="abertura" aria-labelledby="titulo">
        <p className="contexto">{atual.nome} · Demonstração local</p>
        <h1 id="titulo">Fila de moderação</h1>
        <p>Revise os relatos e comentários fictícios enviados na demonstração.</p>
        <nav className="atalhos" aria-label="Demandas"><Link href={`${caminho}/demandas`}>Voltar às demandas</Link></nav>
      </section>
      <nav className="municipios" aria-label="Filas de moderação">
        <Link href={`${caminho}/moderacao`} aria-current={!comentarios ? 'page' : undefined}>Relatos</Link>
        <Link href={`${caminho}/moderacao?aba=comentarios`} aria-current={comentarios ? 'page' : undefined}>Comentários</Link>
      </nav>
      <section className="selecao cartao" aria-labelledby="pendentes">
        <h2 id="pendentes">{comentarios ? 'Comentários pendentes' : 'Relatos pendentes'}</h2>
        {mensagem && <p className="origem-catalogo" role="status">{mensagem}</p>}
        {!itens && <p className="estado">A fila de demonstração está indisponível.</p>}
        {itens?.length === 0 && <p>Nenhum {comentarios ? 'comentário' : 'relato'} de exemplo aguarda revisão.</p>}
        {!!itens?.length && (
          <ul className="lista-demandas">
            {itens.map(({ id, titulo, criadaEm, texto, codigoDemanda }) => (
              <li key={id}>
                <h3>{codigoDemanda ? <Link href={`${caminho}/demandas/${codigoDemanda}#comentarios`}>{titulo}</Link> : titulo}</h3>
                {texto && <p>{texto}</p>}
                <p>Enviado em <time dateTime={criadaEm}>{formatadorData(atual.fuso).format(new Date(criadaEm))}</time></p>
                <p className="codigo-demanda">{id}</p>
                <form className="filtro-indicador" action={revisar.bind(null, id)}>
                  <label>Decisão e motivo
                    <select name="decisao" required defaultValue="">
                      <option value="" disabled>Selecione uma decisão</option>
                      <option value="publicar">Publicar · Conteúdo apto</option>
                      <option value="rejeitar">Rejeitar · Fora do escopo</option>
                    </select>
                  </label>
                  <button type="submit">Registrar decisão</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        {itens?.length === 50 && <p className="estado">Exibindo os 50 itens pendentes mais antigos.</p>}
      </section>
    </>
  );
}
