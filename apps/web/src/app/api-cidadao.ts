import 'server-only';
import { cookies } from 'next/headers';
import { formatoCodigoPublico } from './demandas-publicas';

const nomeCookie = '__Host-demandas-sessao';

export function participacaoDisponivel() {
  return Boolean(process.env.CIDADAO_API_URL && process.env.PORTAL_ORIGIN);
}

type Acao = { recurso: 'apoio'; ativo?: boolean }
  | { recurso: 'comentarios'; chave: string; texto: string }
  | { recurso: 'denuncias'; comentarioId?: string; motivo: string };

async function requisitarApiCidadao(caminho: string, opcoes: RequestInit = {}) {
  const origemApi = process.env.CIDADAO_API_URL;
  const origemPortal = process.env.PORTAL_ORIGIN;
  if (!origemApi || !origemPortal) return null;
  const sessoes = (await cookies()).getAll(nomeCookie);
  const token = sessoes[0]?.value;
  if (sessoes.length !== 1 || !/^[A-Za-z0-9_-]{43}$/.test(token)) return new Response(null, { status: 401 });

  try {
    const base = new URL(origemApi);
    const loopback = base.hostname === '127.0.0.1' || base.hostname === 'localhost';
    if (base.username || base.password || (base.protocol !== 'https:' && !(loopback && base.protocol === 'http:'))) return null;
    const headers = new Headers(opcoes.headers);
    headers.set('Cookie', `${nomeCookie}=${token}`);
    if (opcoes.method && opcoes.method !== 'GET') headers.set('Origin', origemPortal);
    return await fetch(new URL(caminho, base), {
      ...opcoes, headers, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(3000),
    });
  } catch {
    return null;
  }
}

export async function requisitarParticipacao(municipioId: string, codigo: string, acao: Acao) {
  if (![municipioId, codigo].every((valor) => formatoCodigoPublico.test(valor))) return null;
  const base = `/v1/municipios/${municipioId.toLowerCase()}/demandas/${codigo.toLowerCase()}`;
  if (acao.recurso === 'apoio') {
    return requisitarApiCidadao(`${base}/apoio`, { method: acao.ativo === undefined ? 'GET' : acao.ativo ? 'PUT' : 'DELETE' });
  }
  if (acao.recurso === 'comentarios') {
    if (!formatoCodigoPublico.test(acao.chave)) return null;
    return requisitarApiCidadao(`${base}/comentarios`, { method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': acao.chave }, body: JSON.stringify({ texto: acao.texto }),
    });
  }
  if (acao.comentarioId && !formatoCodigoPublico.test(acao.comentarioId)) return null;
  const alvo = acao.comentarioId ? `${base}/comentarios/${acao.comentarioId.toLowerCase()}` : base;
  return requisitarApiCidadao(`${alvo}/denuncias`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ motivo: acao.motivo }),
  });
}

export async function requisitarConta(municipioId: string, consulta: { pagina: number } | { codigo: string; marcar?: boolean }) {
  if (!formatoCodigoPublico.test(municipioId)) return null;
  const base = `/v1/municipios/${municipioId.toLowerCase()}/meus-relatos`;
  if ('pagina' in consulta) return requisitarApiCidadao(`${base}?pagina=${consulta.pagina}`);
  if (!formatoCodigoPublico.test(consulta.codigo)) return null;
  const relato = `${base}/${consulta.codigo.toLowerCase()}`;
  return consulta.marcar ? requisitarApiCidadao(`${relato}/ler`, { method: 'POST' }) : requisitarApiCidadao(relato);
}

export async function encerrarSessaoCidadao() {
  const resposta = await requisitarApiCidadao('/v1/cidadao/sessao', { method: 'DELETE' });
  if (resposta?.status !== 204 && resposta?.status !== 401) return false;
  (await cookies()).set(nomeCookie, '', { maxAge: 0, path: '/', secure: true, httpOnly: true, sameSite: 'lax' });
  return true;
}
