import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { requisitarApiAcompanhamento } from '../../../../api-acompanhamento';
import { encerrarSessaoCidadao, participacaoDisponivel, requisitarConta } from '../../../../api-cidadao';
import { resolverMunicipio, rotaMunicipio } from '../../../../catalogo-municipal';
import { formatoCodigoPublico, formatadorData } from '../../../../demandas-publicas';

const estados = {
  PENDENTE_MODERACAO: 'Pendente de moderação',
  PUBLICADA: 'Publicado',
  RESTRITA: 'Restrito',
  REJEITADA: 'Rejeitado',
  ARQUIVADA: 'Arquivado',
} as const;

type Item = {
  codigoPublico: string; titulo: string; criadaEm: string; visibilidade: keyof typeof estados;
  categoria: { nome: string }; avisosNaoLidos: number;
};

function itemValido(valor: unknown): valor is Item {
  if (!valor || typeof valor !== 'object') return false;
  const item = valor as Partial<Item>;
  return typeof item.codigoPublico === 'string' && formatoCodigoPublico.test(item.codigoPublico)
    && typeof item.titulo === 'string' && typeof item.criadaEm === 'string' && Number.isFinite(Date.parse(item.criadaEm))
    && typeof item.visibilidade === 'string' && Object.hasOwn(estados, item.visibilidade)
    && typeof item.categoria?.nome === 'string' && typeof item.avisosNaoLidos === 'number'
    && Number.isInteger(item.avisosNaoLidos) && item.avisosNaoLidos >= 0;
}

type Props = {
  params: Promise<{ uf: string; municipio: string }>;
  searchParams: Promise<{ pagina?: string | string[]; saida?: string }>;
};

export default async function MeusRelatos({ params, searchParams }: Props) {
  const previa = !participacaoDisponivel() && process.env.NODE_ENV === 'development';
  if (!previa && !participacaoDisponivel()) notFound();
  const { uf, municipio } = await params;
  const atual = await resolverMunicipio(uf, municipio);
  if (!atual?.id) notFound();
  const { pagina: entrada, saida } = await searchParams;
  const pagina = typeof entrada === 'string' && /^[1-9][0-9]{0,3}$/.test(entrada) && Number(entrada) <= 1000
    ? Number(entrada)
    : 1;
  const caminho = `${rotaMunicipio(atual)}/demandas`;
  const resposta = previa ? await requisitarApiAcompanhamento(atual.id, { pagina }) : await requisitarConta(atual.id, { pagina });
  const dados: unknown = resposta?.ok ? await resposta.json().catch(() => null) : null;
  const lista = dados && typeof dados === 'object' && 'itens' in dados && 'temProxima' in dados
    && Array.isArray(dados.itens) && dados.itens.every(itemValido) && typeof dados.temProxima === 'boolean'
    ? { itens: dados.itens, temProxima: dados.temProxima }
    : null;
  const data = formatadorData(atual.fuso);

  async function sairDaConta() {
    'use server';
    if (previa) notFound();
    const encerrada = await encerrarSessaoCidadao();
    redirect(encerrada ? caminho : `${caminho}/meus-relatos?saida=erro`);
  }

  return (
    <>
      <section className="abertura" aria-labelledby="titulo">
        <p className="contexto">{atual.nome}{previa && ' · Prévia local'}</p>
        <h1 id="titulo">Meus relatos</h1>
        {previa && <p>Consulte os relatos enviados pelo formulário da conta sintética de demonstração.</p>}
        <nav className="atalhos" aria-label="Demandas">
          <Link href={caminho}>Voltar às demandas</Link>
        </nav>
        {!previa && resposta?.ok && <form className="filtro-indicador" action={sairDaConta}>
          <button type="submit">Sair da conta</button>
        </form>}
        {saida === 'erro' && <p className="estado" role="alert">Não foi possível sair da conta. Tente novamente.</p>}
      </section>
      <section className="selecao cartao" aria-labelledby="relatos-enviados">
        <h2 id="relatos-enviados">Relatos enviados</h2>
        {!lista && <p className="estado">{resposta?.status === 401 ? 'Entre na sua conta para consultar seus relatos.' : 'A lista de relatos está indisponível no momento.'}</p>}
        {lista?.itens.length === 0 && <p>Nenhum relato enviado nesta página.</p>}
        {!!lista?.itens.length && (
          <ul className="lista-demandas">
            {lista.itens.map((item) => (
              <li key={item.codigoPublico}>
                <h3><Link href={{ pathname: `${caminho}/acompanhar`, query: { codigo: item.codigoPublico } }}>{item.titulo}</Link></h3>
                <p>{item.categoria.nome} · <time dateTime={item.criadaEm}>{data.format(new Date(item.criadaEm))}</time></p>
                <p><strong>{estados[item.visibilidade]}</strong>
                  {item.avisosNaoLidos > 0 && <span className="aviso-nao-lido"> · {item.avisosNaoLidos === 1 ? '1 aviso não lido' : `${item.avisosNaoLidos} avisos não lidos`}</span>}
                </p>
              </li>
            ))}
          </ul>
        )}
        {lista && (pagina > 1 || lista.temProxima) && (
          <nav className="municipios" aria-label="Páginas dos relatos enviados">
            {pagina > 1 && <Link href={`${caminho}/meus-relatos?pagina=${pagina - 1}`}>Página anterior</Link>}
            <span className="pagina-catalogo">Página {pagina}</span>
            {lista.temProxima && pagina < 1000 && <Link href={`${caminho}/meus-relatos?pagina=${pagina + 1}`}>Próxima página</Link>}
          </nav>
        )}
      </section>
    </>
  );
}
