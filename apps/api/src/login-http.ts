import { createHash, randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { lerCookieUnico, nomeCookie } from './cookie-sessao.ts';

type Fluxo = 'cidadao' | 'admin';
type Transacao = { state: string; nonce: string; verificador: string; callback: URL; fluxo: Fluxo };
type IdentidadeVerificada = { provedor: string; subject: string; mfaVerificadaEm?: Date };

export type ProvedorLogin = {
  iniciar(dados: { state: string; nonce: string; desafio: string; callback: URL; fluxo: Fluxo }): URL;
  // O adaptador valida o ID token, o nonce, a identidade do emissor e a prova de MFA do provedor.
  verificar(retorno: URL, transacao: Transacao): Promise<IdentidadeVerificada | null>;
};

type Configuracao = {
  origem: string;
  destino: string;
  provedor: ProvedorLogin;
  emitir(identidade: IdentidadeVerificada): Promise<{ token: string; expiraEm: Date } | null>;
};

const tentativasMaximas = 1000;
const validadeMs = 5 * 60_000;
const aleatorio = () => randomBytes(32).toString('base64url');
const atributosCookie = 'Path=/; Secure; HttpOnly; SameSite=Lax';
const rotaLogin = /^\/v1\/(cidadao|admin)\/login(?:\/(callback))?$/;

export function criarLoginHttp(configuracoes: Partial<Record<Fluxo, Configuracao>>) {
  const tentativas = new Map<string, Transacao & { navegador: string; expiraEm: number }>();
  return async (
    req: IncomingMessage, res: ServerResponse, caminho: string, query: string | undefined,
    erro: (status: number, code: string, message: string) => void,
  ) => {
    const rota = rotaLogin.exec(caminho);
    if (!rota) return false;
    const fluxo = rota[1] === 'admin' ? 'admin' : 'cidadao';
    const config = configuracoes[fluxo];
    if (!config) return false;
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      erro(405, 'METHOD_NOT_ALLOWED', 'Método não permitido.');
      return true;
    }

    const cookie = `__Host-demandas-login-${fluxo}`;
    const callback = new URL(`/v1/${fluxo}/login/callback`, config.origem);
    const agora = Date.now();
    try {
      if (!rota[2]) {
        for (const [state, tentativa] of tentativas) {
          if (tentativa.expiraEm <= agora) tentativas.delete(state);
        }
        if (tentativas.size >= tentativasMaximas) {
          erro(503, 'LOGIN_UNAVAILABLE', 'Login indisponível no momento.');
          return true;
        }
        const navegador = aleatorio();
        const state = aleatorio();
        const nonce = aleatorio();
        const verificador = aleatorio();
        const desafio = createHash('sha256').update(verificador).digest('base64url');
        const autorizacao = config.provedor.iniciar({ state, nonce, desafio, callback, fluxo });
        if (autorizacao.protocol !== 'https:' || autorizacao.username || autorizacao.password) {
          throw new Error('Destino de autorização inválido.');
        }
        tentativas.set(state, { state, nonce, verificador, callback, fluxo, navegador, expiraEm: agora + validadeMs });
        res.setHeader('Set-Cookie', `${cookie}=${navegador}; Max-Age=${validadeMs / 1000}; ${atributosCookie}`);
        res.setHeader('Location', autorizacao.href);
        res.statusCode = 303;
        res.end();
        return true;
      }

      const retorno = new URL(callback);
      retorno.search = query ?? '';
      const estados = retorno.searchParams.getAll('state');
      const tentativa = estados.length === 1 ? tentativas.get(estados[0]) : undefined;
      if (!tentativa || tentativa.fluxo !== fluxo || tentativa.expiraEm <= agora
        || lerCookieUnico(req.headers.cookie, cookie) !== tentativa.navegador) {
        erro(400, 'INVALID_LOGIN', 'Tentativa de login inválida ou expirada.');
        return true;
      }
      tentativas.delete(tentativa.state);
      const limpar = `${cookie}=; Max-Age=0; ${atributosCookie}`;
      res.setHeader('Set-Cookie', limpar);
      if (retorno.searchParams.has('error') || retorno.searchParams.getAll('code').length !== 1
        || !retorno.searchParams.get('code')) {
        erro(400, 'INVALID_LOGIN', 'Não foi possível confirmar o login.');
        return true;
      }
      const identidade = await config.provedor.verificar(retorno, tentativa);
      if (!identidade || (fluxo === 'admin' && !identidade.mfaVerificadaEm)) {
        erro(403, 'LOGIN_FORBIDDEN', 'A identidade não tem acesso a esta área.');
        return true;
      }
      const sessao = await config.emitir(identidade);
      if (!sessao) {
        erro(403, 'LOGIN_FORBIDDEN', 'A identidade não tem acesso a esta área.');
        return true;
      }
      const maxAge = Math.floor((sessao.expiraEm.getTime() - Date.now()) / 1000);
      const destino = new URL(config.destino, config.origem);
      if (destino.origin !== config.origem || maxAge <= 0 || !/^[A-Za-z0-9_-]{43}$/.test(sessao.token)) {
        throw new Error('Sessão ou destino inválido.');
      }
      res.setHeader('Set-Cookie', [limpar, `${nomeCookie}=${sessao.token}; Max-Age=${maxAge}; ${atributosCookie}`]);
      res.setHeader('Location', destino.href);
      res.statusCode = 303;
      res.end();
    } catch {
      erro(503, 'LOGIN_UNAVAILABLE', 'Login indisponível no momento.');
    }
    return true;
  };
}
