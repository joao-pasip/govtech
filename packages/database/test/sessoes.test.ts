import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { criarClienteBanco } from '../src/client.ts';
import { consultarSessao, emitirSessao, emitirSessaoCidadao, revogarSessao } from '../src/sessoes.ts';
import { hashTokenSessao } from '../src/token-sessao.ts';
import { consultarSessaoAdmin, emitirSessaoModerador } from '../src/sessao-admin.ts';
import { criarServidor } from '../../../apps/api/src/server.ts';
import { criarLoginHttp, type ProvedorLogin } from '../../../apps/api/src/login-http.ts';

const url = process.env.DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith('_test')) {
  throw new Error('Use uma DATABASE_URL de teste com nome de banco terminado em _test.');
}

function simularProvedor(identidade: Awaited<ReturnType<ProvedorLogin['verificar']>>): ProvedorLogin {
  return {
    iniciar({ state }) {
      const destino = new URL('https://provedor.example.test/autorizar');
      destino.searchParams.set('state', state);
      return destino;
    },
    verificar: async () => identidade,
  };
}

async function obterCookieDeLogin(base: string, fluxo: 'cidadao' | 'admin') {
  const rota = `${base}/v1/${fluxo}/login`;
  const inicio = await fetch(rota, { redirect: 'manual' });
  assert.equal(inicio.status, 303);
  const state = new URL(inicio.headers.get('location') ?? '').searchParams.get('state');
  assert.ok(state);
  const tentativa = inicio.headers.get('set-cookie')?.split(';')[0];
  assert.ok(tentativa);
  const callback = await fetch(`${rota}/callback?state=${state}&code=sintetico`, {
    headers: { cookie: tentativa }, redirect: 'manual',
  });
  assert.equal(callback.status, 303);
  const sessao = callback.headers.getSetCookie().find((valor) => valor.startsWith('__Host-demandas-sessao='));
  assert.ok(sessao);
  assert.match(sessao, /Secure; HttpOnly; SameSite=Lax/);
  return sessao.split(';')[0];
}

test('identidade vinculada emite sessão de cidadão sem privilégio e permite sair da conta', async () => {
  const banco = criarClienteBanco(url);
  const rollback = new Error('Encerrar fixture sintética');
  try {
    await assert.rejects(banco.$transaction(async (tx) => {
      const usuario = await tx.usuario.create({
        data: {
          emailNormalizado: `${randomUUID()}@example.test`, nomeExibicao: 'Cidadão sintético',
          status: 'ATIVO', verificadoEm: new Date(),
        },
      });
      const identidade = { provedor: 'https://provedor.example.test', subject: randomUUID() };
      assert.equal(await emitirSessaoCidadao(tx, identidade), null);
      await tx.identidade.create({ data: { ...identidade, usuarioId: usuario.id } });
      assert.equal(await emitirSessaoCidadao(tx, { ...identidade, provedor: 'https://outra-origem.example.test' }), null);
      const origem = 'https://portal.example.test';
      const api = criarServidor(undefined, undefined, undefined, undefined, undefined, {
        origem, apoio: async () => null, comentar: async () => 'INVALIDO',
        consultarSessao: async (token) => {
          const ativa = await consultarSessao(tx, token);
          return ativa ? { expiraEm: ativa.expiraEm } : null;
        },
        encerrarSessao: (token) => revogarSessao(tx, token),
      }, criarLoginHttp({
        cidadao: { origem, destino: '/', provedor: simularProvedor(identidade),
          emitir: (verificada) => emitirSessaoCidadao(tx, verificada) },
      })).listen(0, '127.0.0.1');
      try {
        await once(api, 'listening');
        const endereco = api.address();
        assert.ok(endereco && typeof endereco !== 'string');
        const base = `http://127.0.0.1:${endereco.port}`;
        const rota = `${base}/v1/cidadao/sessao`;
        const cookie = await obterCookieDeLogin(base, 'cidadao');
        const token = cookie.slice('__Host-demandas-sessao='.length);
        const sessao = await consultarSessao(tx, token);
        assert.equal(sessao?.usuarioId, usuario.id);
        assert.ok(sessao);
        assert.equal((await consultarSessaoAdmin(tx, token))?.mfaRecente, false);
        const atual = await fetch(rota, { headers: { cookie } });
        assert.equal(atual.status, 200);
        assert.equal(atual.headers.get('Cache-Control'), 'no-store');
        assert.deepEqual(await atual.json(), { expiraEm: sessao.expiraEm.toISOString() });
        assert.equal((await fetch(rota, { method: 'DELETE', headers: { cookie } })).status, 403);
        const sair = () => fetch(rota, { method: 'DELETE', headers: { cookie, origin: origem } });
        const revogada = await sair();
        assert.equal(revogada.status, 204);
        assert.match(revogada.headers.get('set-cookie') ?? '', /Max-Age=0; Secure; HttpOnly/);
        assert.equal((await fetch(rota, { headers: { cookie } })).status, 401);
        assert.equal((await sair()).status, 204);
      } finally {
        await new Promise<void>((resolve, reject) => api.close((erro) => erro ? reject(erro) : resolve()));
      }
      throw rollback;
    }), (erro) => erro === rollback);
  } finally {
    await banco.$disconnect();
  }
});

test('identidade vinculada com MFA emite sessão administrativa e permite revogação pelo HTTP', async () => {
  const banco = criarClienteBanco(url);
  const rollback = new Error('Encerrar fixture sintética');
  try {
    await assert.rejects(banco.$transaction(async (tx) => {
      const usuario = await tx.usuario.create({
        data: {
          emailNormalizado: `${randomUUID()}@example.test`, nomeExibicao: 'Moderador sintético',
          status: 'ATIVO', verificadoEm: new Date(),
        },
      });
      const identidade = { provedor: 'https://provedor.example.test', subject: randomUUID() };
      const autenticacao = { ...identidade, mfaVerificadaEm: new Date(Date.now() - 60_000) };
      assert.equal(await emitirSessaoModerador(tx, autenticacao), null);
      await tx.identidade.create({ data: { ...identidade, usuarioId: usuario.id } });
      assert.equal(await emitirSessaoModerador(tx, autenticacao), null);

      const municipio = await tx.municipio.create({
        data: { codigoIbge: '9999993', nome: 'Município sintético', uf: 'BA', slug: 'sintetico-sessao-admin', fuso: 'America/Bahia', status: 'ATIVO' },
      });
      await tx.concessaoModeracaoMunicipal.create({ data: { municipioId: municipio.id, usuarioId: usuario.id } });
      assert.equal(await emitirSessaoModerador(tx, { ...autenticacao, provedor: 'https://outro.example.test' }), null);
      assert.equal(await emitirSessaoModerador(tx, { ...autenticacao, mfaVerificadaEm: new Date(Date.now() - 16 * 60_000) }), null);
      const origem = 'https://admin.example.test';
      const api = criarServidor(undefined, undefined, undefined, undefined, {
        origem,
        decidir: async () => 'NAO_AUTORIZADA',
        consultarSessao: (token) => consultarSessaoAdmin(tx, token),
        encerrarSessao: (token) => revogarSessao(tx, token),
      }, undefined, criarLoginHttp({
        admin: { origem, destino: '/', provedor: simularProvedor(autenticacao),
          emitir: (verificada) => verificada.mfaVerificadaEm
            ? emitirSessaoModerador(tx, { ...verificada, mfaVerificadaEm: verificada.mfaVerificadaEm })
            : Promise.resolve(null) },
      })).listen(0, '127.0.0.1');
      try {
        await once(api, 'listening');
        const endereco = api.address();
        assert.ok(endereco && typeof endereco !== 'string');
        const base = `http://127.0.0.1:${endereco.port}`;
        const enderecoSessao = `${base}/v1/admin/sessao`;
        const cookie = await obterCookieDeLogin(base, 'admin');
        const sessao = await consultarSessao(tx, cookie.slice('__Host-demandas-sessao='.length));
        assert.equal(sessao?.usuarioId, usuario.id);
        assert.ok(sessao);
        const consulta = await fetch(enderecoSessao, { headers: { cookie } });
        assert.equal(consulta.status, 200);
        assert.deepEqual(await consulta.json(), {
          expiraEm: sessao.expiraEm.toISOString(),
          mfaRecente: true,
          municipiosModeracao: [{ id: municipio.id, nome: municipio.nome, uf: municipio.uf }],
        });
        assert.equal((await fetch(enderecoSessao, { method: 'DELETE', headers: { cookie } })).status, 403);
        const saida = await fetch(enderecoSessao, { method: 'DELETE', headers: { cookie, origin: origem } });
        assert.equal(saida.status, 204);
        assert.match(saida.headers.get('set-cookie') ?? '', /Max-Age=0; Secure; HttpOnly/);
        const revogada = await fetch(enderecoSessao, { headers: { cookie } });
        assert.equal(revogada.status, 401);
        await revogada.json();
      } finally {
        await new Promise<void>((resolve, reject) => api.close((erro) => erro ? reject(erro) : resolve()));
      }
      throw rollback;
    }), (erro) => erro === rollback);
  } finally {
    await banco.$disconnect();
  }
});

test('sessão persiste apenas o hash e rejeita conta suspensa, revogação e expiração', async () => {
  const banco = criarClienteBanco(url);
  const rollback = new Error('Encerrar fixture sintética');
  try {
    await assert.rejects(banco.$transaction(async (tx) => {
      const usuario = await tx.usuario.create({
        data: {
          emailNormalizado: `${randomUUID()}@example.test`,
          nomeExibicao: 'Usuário sintético',
        },
      });
      const expiraEm = new Date(Date.now() + 60_000);
      assert.equal(await emitirSessao(tx, usuario.id, expiraEm), null);
      await tx.usuario.update({
        where: { id: usuario.id },
        data: { status: 'ATIVO', verificadoEm: new Date() },
      });
      const sessao = await emitirSessao(tx, usuario.id, expiraEm);
      assert.ok(sessao);
      const registro = await tx.sessao.findFirstOrThrow({ where: { usuarioId: usuario.id } });
      assert.equal(registro.tokenHash, hashTokenSessao(sessao.token));
      assert.equal((await consultarSessao(tx, sessao.token))?.usuarioId, usuario.id);

      await tx.usuario.update({ where: { id: usuario.id }, data: { status: 'SUSPENSO' } });
      assert.equal(await consultarSessao(tx, sessao.token), null);
      await tx.usuario.update({ where: { id: usuario.id }, data: { status: 'ATIVO' } });
      await revogarSessao(tx, sessao.token);
      const revogacao = await tx.sessao.findUniqueOrThrow({ where: { id: registro.id } });
      assert.ok(revogacao.revogadaEm);
      await revogarSessao(tx, sessao.token);
      assert.deepEqual(
        await tx.sessao.findUniqueOrThrow({ where: { id: registro.id } }),
        revogacao,
      );
      assert.equal(await consultarSessao(tx, sessao.token), null);

      const outra = await emitirSessao(tx, usuario.id, expiraEm);
      assert.ok(outra);
      const tokenHash = hashTokenSessao(outra.token);
      assert.ok(tokenHash);
      await tx.sessao.update({
        where: { tokenHash },
        data: { criadaEm: new Date(Date.now() - 20_000), expiraEm: new Date(Date.now() - 10_000) },
      });
      assert.equal(await consultarSessao(tx, outra.token), null);
      throw rollback;
    }), (erro) => erro === rollback);
  } finally {
    await banco.$disconnect();
  }
});
