import { useEffect, useState, type FormEvent } from 'react';

export type MunicipioModeracao = { id: string; nome: string; uf: string };
type RelatoFila = { codigoPublico: string; titulo: string; descricao: string; criadaEm: string; versao: number; categoria: { nome: string } };
type ComentarioFila = { id: string; texto: string; criadoEm: string; demanda: { titulo: string } };
type DenunciaFila = { id: string; motivo: string; criadaEm: string; demanda: { titulo: string; descricao: string };
  comentario: { texto: string } | null };
type Aba = 'relatos' | 'comentarios' | 'denuncias';
type ItemFila = { id: string; titulo: string; descricao: string; criadaEm: string; versao?: number; categoria?: string };
type EstadoFila = { estado: 'carregando' | 'bloqueada' | 'indisponivel' } | { estado: 'disponivel'; itens: ItemFila[]; temProxima: boolean };

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function relatoValido(valor: unknown): valor is RelatoFila {
  if (!valor || typeof valor !== 'object') return false;
  const { codigoPublico, titulo, descricao, criadaEm, versao, categoria } = valor as Partial<RelatoFila>;
  return typeof codigoPublico === 'string' && uuid.test(codigoPublico)
    && typeof titulo === 'string' && typeof descricao === 'string'
    && typeof versao === 'number' && Number.isInteger(versao) && versao > 0
    && typeof criadaEm === 'string' && Number.isFinite(Date.parse(criadaEm)) && typeof categoria?.nome === 'string';
}

function comentarioValido(valor: unknown): valor is ComentarioFila {
  if (!valor || typeof valor !== 'object') return false;
  const { id, texto, criadoEm, demanda } = valor as Partial<ComentarioFila>;
  return typeof id === 'string' && uuid.test(id) && typeof texto === 'string'
    && typeof criadoEm === 'string' && Number.isFinite(Date.parse(criadoEm)) && typeof demanda?.titulo === 'string';
}

const motivosDenuncia: Record<string, string> = {
  DADOS_PESSOAIS: 'Exposição de dados pessoais', ABUSO: 'Abuso', SPAM: 'Spam', FORA_DO_ESCOPO: 'Fora do escopo',
};

function denunciaValida(valor: unknown): valor is DenunciaFila {
  if (!valor || typeof valor !== 'object') return false;
  const { id, motivo, criadaEm, demanda, comentario } = valor as Partial<DenunciaFila>;
  return typeof id === 'string' && uuid.test(id) && typeof motivo === 'string' && Object.hasOwn(motivosDenuncia, motivo)
    && typeof criadaEm === 'string' && Number.isFinite(Date.parse(criadaEm))
    && typeof demanda?.titulo === 'string' && typeof demanda.descricao === 'string'
    && (comentario === null || typeof comentario?.texto === 'string');
}

function normalizarFila(itens: unknown[], aba: Aba): ItemFila[] | null {
  if (aba === 'denuncias') {
    return itens.every(denunciaValida) ? itens.map(({ id, motivo, criadaEm, demanda, comentario }) => ({
      id, criadaEm, titulo: demanda.titulo, descricao: comentario?.texto ?? demanda.descricao,
      categoria: `${comentario ? 'Comentário' : 'Relato'} · ${motivosDenuncia[motivo]}`,
    })) : null;
  }
  if (aba === 'comentarios') {
    return itens.every(comentarioValido)
      ? itens.map(({ id, texto, criadoEm, demanda }) => ({ id, titulo: demanda.titulo, descricao: texto, criadaEm: criadoEm }))
      : null;
  }
  return itens.every(relatoValido)
    ? itens.map(({ codigoPublico, categoria, ...relato }) => ({ ...relato, id: codigoPublico, categoria: categoria.nome }))
    : null;
}

function ItensPendentes({ municipioId, aba }: { municipioId: string; aba: Aba }) {
  const comentarios = aba === 'comentarios';
  const denuncias = aba === 'denuncias';
  const tipo = comentarios ? 'comentário' : 'relato';
  const [pagina, setPagina] = useState(1);
  const [fila, setFila] = useState<EstadoFila>({ estado: 'carregando' });
  const [recarregamentos, setRecarregamentos] = useState(0);
  const [emRevisao, setEmRevisao] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  useEffect(() => {
    const controle = new AbortController();
    async function consultar() {
      try {
        const resposta = await fetch(`/v1/admin/municipios/${encodeURIComponent(municipioId)}/moderacao${aba === 'relatos' ? '' : `/${aba}`}?pagina=${pagina}`, {
          cache: 'no-store', signal: controle.signal,
        });
        if (resposta.status === 401 || resposta.status === 403) {
          setFila({ estado: 'bloqueada' });
          return;
        }
        const dados: unknown = resposta.ok ? await resposta.json() : null;
        if (dados && typeof dados === 'object' && 'itens' in dados && 'temProxima' in dados
          && Array.isArray(dados.itens) && typeof dados.temProxima === 'boolean') {
          const itens = normalizarFila(dados.itens, aba);
          if (itens) {
            setFila({ estado: 'disponivel', itens, temProxima: dados.temProxima });
            return;
          }
        }
        setFila({ estado: 'indisponivel' });
      } catch {
        if (!controle.signal.aborted) setFila({ estado: 'indisponivel' });
      }
    }
    void consultar();
    return () => controle.abort();
  }, [municipioId, aba, pagina, recarregamentos]);

  function irPara(numero: number) {
    setFila({ estado: 'carregando' });
    setPagina(numero);
  }

  async function registrarDecisao(evento: FormEvent<HTMLFormElement>, item: ItemFila) {
    evento.preventDefault();
    if (emRevisao) return;
    const decisao = new FormData(evento.currentTarget).get('decisao');
    if (denuncias ? decisao !== 'procedente' && decisao !== 'arquivar' : decisao !== 'publicar' && decisao !== 'rejeitar') return;

    setEmRevisao(item.id);
    setMensagem(null);
    try {
      const recurso = comentarios ? 'comentarios' : 'demandas';
      const base = `/v1/admin/municipios/${municipioId}`;
      const caminho = denuncias ? `${base}/denuncias/${item.id}/${decisao}` : `${base}/${recurso}/${item.id}/moderacao/${decisao}`;
      const resposta = await fetch(caminho, {
        method: 'POST', headers: item.versao === undefined ? undefined : { 'If-Match': `"${item.versao}"` }, cache: 'no-store',
      });
      if (resposta.ok || resposta.status === 409 || resposta.status === 412) {
        const conteudo = comentarios ? 'Comentário' : 'Relato';
        const sucesso = denuncias ? 'Decisão da denúncia registrada.' : `${conteudo} ${decisao === 'publicar' ? 'publicado' : 'rejeitado'}.`;
        const revisado = denuncias ? 'Esta denúncia já foi revisada.' : `Este ${tipo} já foi revisado.`;
        setMensagem(resposta.ok ? sucesso : resposta.status === 409 ? revisado : 'O relato mudou. Revise a nova versão antes de decidir.');
        setFila({ estado: 'carregando' });
        setRecarregamentos((anterior) => anterior + 1);
      } else if (resposta.status === 401 || resposta.status === 403) {
        setFila({ estado: 'bloqueada' });
      } else {
        setMensagem('Não foi possível registrar a decisão. Tente novamente.');
      }
    } catch {
      setMensagem('Não foi possível confirmar a decisão. Consulte a fila novamente.');
    } finally {
      setEmRevisao(null);
    }
  }

  if (fila.estado !== 'disponivel') {
    return (
      <p role="status">{mensagem && `${mensagem} `}
        {fila.estado === 'carregando' ? 'Consultando fila…' : fila.estado === 'bloqueada'
          ? 'A sessão não está autorizada a consultar a fila deste município.' : 'A fila está indisponível no momento.'}
      </p>
    );
  }

  return (
    <>
      {mensagem && <p role="status">{mensagem}</p>}
      {fila.itens.length === 0 && <p>{denuncias ? 'Nenhuma denúncia pendente' : `Nenhum ${tipo} pendente`} nesta página.</p>}
      {fila.itens.map((item) => (
        <details className="relato-moderacao" key={item.id}>
          <summary>{item.titulo}</summary>
          <p>{item.categoria && `${item.categoria} · `}<time dateTime={item.criadaEm}>{new Date(item.criadaEm).toLocaleDateString('pt-BR')}</time></p>
          <p className="texto-relato">{item.descricao}</p>
          <form className="decisao-moderacao" onSubmit={(evento) => void registrarDecisao(evento, item)}>
            <label htmlFor={`decisao-${item.id}`}>Decisão e motivo</label>
            <select id={`decisao-${item.id}`} name="decisao" defaultValue="" required disabled={!!emRevisao}>
              <option value="" disabled>Selecione uma decisão</option>
              {denuncias ? <>
                <option value="procedente">Procedente · Violação confirmada</option>
                <option value="arquivar">Arquivar · Violação não confirmada</option>
              </> : <>
                <option value="publicar">Publicar · Conteúdo apto</option>
                <option value="rejeitar">Rejeitar · Fora do escopo</option>
              </>}
            </select>
            <button type="submit" disabled={!!emRevisao}>
              {emRevisao === item.id ? 'Registrando…' : 'Registrar decisão'}
            </button>
          </form>
        </details>
      ))}
      {(pagina > 1 || fila.temProxima) && (
        <div className="paginacao-moderacao" aria-label="Páginas da fila">
          {pagina > 1 && <button type="button" disabled={!!emRevisao} onClick={() => irPara(pagina - 1)}>Página anterior</button>}
          <span>Página {pagina}</span>
          {fila.temProxima && pagina < 1000 && <button type="button" disabled={!!emRevisao} onClick={() => irPara(pagina + 1)}>Próxima página</button>}
        </div>
      )}
    </>
  );
}

export function FilaModeracao({ municipios }: { municipios: MunicipioModeracao[] }) {
  const [selecionado, setSelecionado] = useState('');
  const [aba, setAba] = useState<Aba>('relatos');
  const municipioId = municipios.some(({ id }) => id === selecionado) ? selecionado : municipios[0]?.id;
  if (!municipioId) return <p>Nenhum município foi concedido a esta sessão.</p>;

  return (
    <section className="fila-moderacao" aria-labelledby="fila-admin">
      <h3 id="fila-admin">Fila de moderação</h3>
      <label htmlFor="municipio-moderacao">Município autorizado</label>
      <select id="municipio-moderacao" value={municipioId} onChange={(evento) => setSelecionado(evento.target.value)}>
        {municipios.map(({ id, nome, uf }) => <option key={id} value={id}>{nome} · {uf}</option>)}
      </select>
      <div className="paginacao-moderacao" role="group" aria-label="Tipo de conteúdo">
        <button type="button" aria-pressed={aba === 'relatos'} onClick={() => setAba('relatos')}>Relatos</button>
        <button type="button" aria-pressed={aba === 'comentarios'} onClick={() => setAba('comentarios')}>Comentários</button>
        <button type="button" aria-pressed={aba === 'denuncias'} onClick={() => setAba('denuncias')}>Denúncias</button>
      </div>
      <ItensPendentes key={`${municipioId}:${aba}`} municipioId={municipioId} aba={aba} />
    </section>
  );
}
