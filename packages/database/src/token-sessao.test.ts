import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gerarTokenSessao, hashTokenSessao } from './token-sessao.ts';

test('token opaco tem 32 bytes e o hash é determinístico', () => {
  const token = gerarTokenSessao();
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(Buffer.from(token, 'base64url').length, 32);
  assert.notEqual(token, gerarTokenSessao());
  const hash = hashTokenSessao(token);
  assert.match(hash ?? '', /^[0-9a-f]{64}$/);
  assert.equal(hash, hashTokenSessao(token));
  assert.notEqual(hash, token);
});

test('rejeita tokens fora do formato', () => {
  for (const token of ['', 'a'.repeat(44), '+'.repeat(43), gerarTokenSessao() + '\n']) {
    assert.equal(hashTokenSessao(token), null);
  }
});
