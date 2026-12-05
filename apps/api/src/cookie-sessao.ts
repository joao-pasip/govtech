export const nomeCookie = '__Host-demandas-sessao';
export const cookieSessaoExpirado = `${nomeCookie}=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax`;

export function lerCookieUnico(cookies: string | undefined, nome: string) {
  const valores = cookies?.split(';').map((parte) => parte.trim())
    .filter((parte) => parte.startsWith(`${nome}=`))
    .map((parte) => parte.slice(nome.length + 1));
  return valores?.length === 1 ? valores[0] : null;
}

export function lerSessao(cookies: string | undefined) {
  const token = lerCookieUnico(cookies, nomeCookie);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}
