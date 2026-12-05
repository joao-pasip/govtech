import { randomUUID } from 'node:crypto';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApiAcompanhamento } from '../../../../api-acompanhamento';
import { participacaoDisponivel, requisitarParticipacao } from '../../../../api-cidadao';
import { resolverMunicipio, rotaMunicipio } from '../../../../catalogo-municipal';
import { buscarDemandaPublica, formatadorData, formatoCodigoPublico, listarComentariosPublicos } from '../../../../demandas-publicas';

type Props = {
  params: Promise<{ uf: string; municipio: string; codigoPublico: string }>;
  searchParams: Promise<{ apoio?: string; comentario?: string; paginaComentarios?: string; denuncia?: string }>;
};

function FormularioDenuncia({ alvo, id, acao }: {
  alvo: string; id?: string; acao: (form: FormData) => Promise<void>;
}) {
  return (
    <details>
      <summary>Denunciar {alvo}</summary>
      <form className="formulario-comentario" action={acao}>
        {id && <input type="hidden" name="comentarioId" value={id} />}
        <label htmlFor={`motivo-${id ?? 'relato'}`}>Motivo da denúncia</label>
        <select id={`motivo-${id ?? 'relato'}`} name="motivo" defaultValue="" required>
          <option value="" disabled>Selecione um motivo</option>
          <option value="DADOS_PESSOAIS">Exposição de dados pessoais</option>
          <option value="ABUSO">Abuso</option>
          <option value="SPAM">Spam</option>
          <option value="FORA_DO_ESCOPO">Fora do escopo</option>
        </select>
        <button type="submit">Enviar denúncia</button>
      </form>
    </details>
  );
}

export default async function DetalheDemanda({ params, searchParams }: Props) {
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

  const { demanda, sintetica, postgresql } = consulta;
  const municipioId = atual.id;
  const participacao = !sintetica && participacaoDisponivel();
  const respostaApoio = postgresql && municipioId
    ? await requisitarApiAcompanhamento(municipioId, { codigo: codigoPublico, recurso: 'apoio' })
    : participacao && municipioId ? await requisitarParticipacao(municipioId, codigoPublico, { recurso: 'apoio' }) : null;
  const sessaoAusente = respostaApoio?.status === 401;
  const estado: unknown = respostaApoio?.ok ? await respostaApoio.json().catch(() => null) : null;
  const apoioAtivo = estado && typeof estado === 'object' && 'ativo' in estado && typeof estado.ativo === 'boolean'
    ? estado.ativo
    : null;
  const total = estado && typeof estado === 'object' && 'totalApoios' in estado && typeof estado.totalApoios === 'number'
    ? estado.totalApoios
    : demanda.totalApoios;
  const { apoio, comentario, paginaComentarios, denuncia } = await searchParams;
  const pagina = typeof paginaComentarios === 'string' && /^[1-9][0-9]{0,3}$/.test(paginaComentarios) && Number(paginaComentarios) <= 1000
    ? Number(paginaComentarios) : 1;
  const comentarios = await listarComentariosPublicos(municipioId, codigoPublico, pagina);
  const chaveComentario = randomUUID();
  const rotaDetalhe = `${caminho}/${codigoPublico}`;
  const data = formatadorData(atual.fuso);
  const podeDenunciar = participacao && apoioAtivo !== null;

  async function enviarDenuncia(form: FormData) {
    'use server';
    if (!municipioId || !participacao) notFound();
    const id = form.get('comentarioId');
    const motivo = form.get('motivo');
    const resposta = typeof motivo === 'string' && (id === null || typeof id === 'string')
      ? await requisitarParticipacao(municipioId, codigoPublico, { recurso: 'denuncias', comentarioId: id ?? undefined, motivo })
      : null;
    const resultado = resposta?.ok ? 'recebida' : resposta?.status === 401 ? 'sessao' : 'erro';
    const paginacao = pagina > 1 ? `paginaComentarios=${pagina}&` : '';
    redirect(`${rotaDetalhe}?${paginacao}denuncia=${resultado}#denuncia`);
  }

  async function enviarComentario(form: FormData) {
    'use server';
    if (!municipioId || (!postgresql && !participacao)) notFound();
    const texto = form.get('texto');
    if (!postgresql && (typeof texto !== 'string' || !texto.trim() || texto.length > 1000)) {
      redirect(`${rotaDetalhe}?comentario=invalido#comentarios`);
    }
    const resposta = postgresql
      ? await requisitarApiAcompanhamento(municipioId, { codigo: codigoPublico, recurso: 'comentario', chave: chaveComentario })
      : await requisitarParticipacao(municipioId, codigoPublico, { recurso: 'comentarios', chave: chaveComentario, texto: String(texto) });
    const resultado = resposta?.ok ? 'recebido' : resposta?.status === 401 ? 'sessao' : 'erro';
    redirect(`${rotaDetalhe}?comentario=${resultado}#comentarios`);
  }

  async function alterarApoio(form: FormData) {
    'use server';
    if (!municipioId || (!postgresql && !participacao)) notFound();
    const valor = form.get('decisao');
    const ativo = valor === 'apoiar';
    const resposta = valor === 'apoiar' || valor === 'desfazer'
      ? postgresql
        ? await requisitarApiAcompanhamento(municipioId, { codigo: codigoPublico, recurso: 'apoio', ativo })
        : await requisitarParticipacao(municipioId, codigoPublico, { recurso: 'apoio', ativo })
      : null;
    redirect(`${rotaDetalhe}${resposta?.ok ? '' : resposta?.status === 401 ? '?apoio=sessao#apoios' : '?apoio=erro#apoios'}`);
  }
  return (
    <>
      <section className="abertura" aria-labelledby="titulo">
        <p className="contexto">{atual.nome} · {atual.uf.toUpperCase()}</p>
        <h1 id="titulo">{demanda.titulo}</h1>
        <nav className="atalhos" aria-label="Demandas"><Link href={caminho}>Voltar às demandas</Link></nav>
      </section>
      {participacao && (denuncia === 'recebida' || denuncia === 'erro' || denuncia === 'sessao') && (
        <p id="denuncia" className="estado" role={denuncia === 'recebida' ? 'status' : 'alert'}>
          {denuncia === 'recebida' ? 'Denúncia recebida pela moderação.' : denuncia === 'sessao'
            ? 'Entre na sua conta para denunciar.' : 'Não foi possível enviar a denúncia.'}
        </p>
      )}
      {(total !== undefined || postgresql || participacao) && (
        <section className="selecao cartao" aria-labelledby="apoios">
          <h2 id="apoios">Apoios à demanda</h2>
          {total === undefined
            ? <p>Contagem indisponível.</p>
            : <p><strong>{total}</strong> {total === 1 ? 'apoio' : 'apoios'}</p>}
          {apoioAtivo !== null && (
            <form className="filtro-indicador" action={alterarApoio}>
              <input type="hidden" name="decisao" value={apoioAtivo ? 'desfazer' : 'apoiar'} />
              <button type="submit">{apoioAtivo ? 'Desfazer apoio' : 'Apoiar'}{postgresql ? ' de exemplo' : ''}</button>
            </form>
          )}
          {apoio === 'erro' && <p className="estado" role="alert">Não foi possível registrar a ação. Tente novamente.</p>}
          {(sessaoAusente || apoio === 'sessao') && <p>Entre na sua conta para apoiar esta demanda.</p>}
          {participacao && apoioAtivo === null && !sessaoAusente && apoio !== 'erro' && apoio !== 'sessao'
            && <p>A opção de apoio está indisponível no momento.</p>}
        </section>
      )}
      {sintetica && <p className="origem-catalogo">Prévia integrada. Esta demanda é um exemplo sintético.</p>}
      <section className="selecao cartao" aria-labelledby="dados-demanda">
        <h2 id="dados-demanda">Dados da demanda</h2>
        <dl className="cobertura">
          <div><dt>Categoria</dt><dd>{demanda.categoria.nome}</dd></div>
          <div><dt>Data de registro</dt><dd><time dateTime={demanda.criadaEm}>{data.format(new Date(demanda.criadaEm))}</time></dd></div>
          <div><dt>Identificador da plataforma</dt><dd className="codigo-demanda">{demanda.codigoPublico}</dd></div>
        </dl>
        {podeDenunciar && <FormularioDenuncia alvo="relato" acao={enviarDenuncia} />}
      </section>
      {demanda.historicoPublico !== undefined && (
        <section className="selecao cartao" aria-labelledby="historico-publico">
          <h2 id="historico-publico">Histórico público</h2>
          {demanda.historicoPublico.length === 0 ? <p>Nenhum evento público registrado.</p> : (
            <ol className="historico-demanda">
              {demanda.historicoPublico.map(({ ocorridoEm }, indice) => (
                <li key={`${ocorridoEm}-${indice}`}>
                  <strong>Relato publicado</strong>
                  <time dateTime={ocorridoEm}>{formatadorData(atual.fuso, true).format(new Date(ocorridoEm))}</time>
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
      <section className="selecao cartao" aria-labelledby="comentarios">
        <h2 id="comentarios">Comentários publicados</h2>
        {!comentarios && <p>A consulta de comentários está indisponível.</p>}
        {comentarios?.itens.length === 0 && <p>Nenhum comentário público nesta página.</p>}
        {!!comentarios?.itens.length && (
          <ul className="lista-demandas">
            {comentarios.itens.map(({ id, texto, criadoEm }) => (
              <li key={id}>
                <p>{texto}</p>
                <time dateTime={criadoEm}>{data.format(new Date(criadoEm))}</time>
                {podeDenunciar && <FormularioDenuncia alvo="comentário" id={id} acao={enviarDenuncia} />}
              </li>
            ))}
          </ul>
        )}
        {comentarios && (pagina > 1 || comentarios.temProxima) && (
          <nav className="municipios" aria-label="Páginas de comentários">
            {pagina > 1 && <Link href={`${rotaDetalhe}?paginaComentarios=${pagina - 1}#comentarios`}>Página anterior</Link>}
            <span className="pagina-catalogo">Página {pagina}</span>
            {comentarios.temProxima && pagina < 1000 && <Link href={`${rotaDetalhe}?paginaComentarios=${pagina + 1}#comentarios`}>Próxima página</Link>}
          </nav>
        )}
        {postgresql && (
          <form className="filtro-indicador" action={enviarComentario}>
            <button type="submit">Enviar comentário de exemplo</button>
          </form>
        )}
        {participacao && apoioAtivo !== null && (
          <form className="formulario-comentario" action={enviarComentario}>
            <label htmlFor="texto-comentario">Escreva um comentário</label>
            <textarea id="texto-comentario" name="texto" rows={4} maxLength={1000} required />
            <button type="submit">Enviar para moderação</button>
          </form>
        )}
        {participacao && (sessaoAusente || comentario === 'sessao') && <p>Entre na sua conta para comentar.</p>}
        {comentario === 'recebido' && (postgresql || participacao)
          && <p className="estado" role="status">{postgresql ? 'Comentário de exemplo recebido.' : 'Comentário recebido.'}</p>}
        {comentario === 'erro' && (postgresql || participacao) && <p className="estado" role="alert">Não foi possível enviar o comentário.</p>}
        {participacao && comentario === 'invalido' && <p className="estado" role="alert">Escreva um comentário de até 1.000 caracteres.</p>}
      </section>
    </>
  );
}
