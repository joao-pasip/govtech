import { createHash, randomBytes } from 'node:crypto';

export function hashTokenSessao(token: string) {
  if (token.length !== 43 || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return createHash('sha256').update(token, 'ascii').digest('hex');
}

export function gerarTokenSessao() {
  return randomBytes(32).toString('base64url');
}
