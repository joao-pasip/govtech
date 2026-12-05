import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { criarServidor } from './server.ts';
import { criarLoginHttp, type ProvedorLogin } from './login-http.ts';

test('login vincula o retorno ao navegador, consome a transação e exige MFA no Admin', async (t) => {
  const provedor: ProvedorLogin = {
    iniciar({ state, nonce, desafio, callback }) {
      const url = new URL('https://identidade.example.test/autorizar');
      url.search = new URLSearchParams({ state, nonce, code_challenge: desafio, redirect_uri: callback.href }).toString();
      return url;
    },
    async verificar(retorno, tentativa) {
      const esperado = desafios.get(tentativa.state);
      assert.ok(esperado);
      assert.equal(retorno.origin, tentativa.callback.origin);
      assert.equal(tentativa.nonce, esperado.get('nonce'));
      assert.equal(createHash('sha256').update(tentativa.verificador).digest('base64url'), esperado.get('code_challenge'));
      return { provedor: 'https://identidade.example.test', subject: 'conta-sintetica' };
    },
  };
  const desafios = new Map<string, URLSearchParams>();
  let emissoes = 0;
  const configuracao = {
    origem: 'https://portal.example.test', destino: '/', provedor,
    async emitir() {
      emissoes += 1;
      return { token: 'a'.repeat(43), expiraEm: new Date(Date.now() + 60_000) };
    },
  };
  const servidor = criarServidor(undefined, undefined, undefined, undefined, undefined, undefined,
    criarLoginHttp({ cidadao: configuracao, admin: { ...configuracao, origem: 'https://admin.example.test' } }),
  ).listen(0, '127.0.0.1');
  t.after(() => new Promise<void>((resolve, reject) => servidor.close((erro) => erro ? reject(erro) : resolve())));
  await once(servidor, 'listening');
  const endereco = servidor.address();
  assert.ok(endereco && typeof endereco !== 'string');
  for (const fluxo of ['cidadao', 'admin']) {
    const base = `http://127.0.0.1:${endereco.port}/v1/${fluxo}/login`;
    const inicio = await fetch(base, { redirect: 'manual' });
    assert.equal(inicio.status, 303);
    const url = new URL(inicio.headers.get('location') ?? '');
    const state = url.searchParams.get('state');
    assert.ok(state);
    desafios.set(state, url.searchParams);
    const cookie = inicio.headers.get('set-cookie')?.split(';')[0] ?? '';
    const callback = `${base}/callback?state=${state}&code=exemplo`;
    assert.equal((await fetch(callback)).status, 400);
    const retorno = await fetch(callback, { headers: { cookie }, redirect: 'manual' });
    assert.equal(retorno.status, fluxo === 'cidadao' ? 303 : 403);
    assert.equal(retorno.headers.getSetCookie().some((valor) => valor.startsWith('__Host-demandas-sessao=')), fluxo === 'cidadao');
    assert.equal((await fetch(callback, { headers: { cookie }, redirect: 'manual' })).status, 400);
  }
  assert.equal(emissoes, 1);
});

test('API responde ao health e recusa rotas e métodos desconhecidos', async (t) => {
  const servidor = criarServidor().listen(0, '127.0.0.1');
  t.after(() => new Promise<void>((resolve, reject) => {
    servidor.close((erro) => erro ? reject(erro) : resolve());
  }));
  await once(servidor, 'listening');
  const endereco = servidor.address();
  assert.ok(endereco && typeof endereco !== 'string');
  const base = `http://127.0.0.1:${endereco.port}`;

  const health = await fetch(`${base}/v1/health`);
  assert.equal(health.status, 200);
  assert.deepEqual(await health.json(), { status: 'ok' });

  const ausente = await fetch(`${base}/v1/inexistente`);
  assert.equal(ausente.status, 404);
  const erro = await ausente.json();
  assert.equal(erro.code, 'NOT_FOUND');
  assert.equal(erro.requestId, ausente.headers.get('x-request-id'));
  const indisponivel = await fetch(`${base}/v1/municipios`);
  assert.equal(indisponivel.status, 503);
  await indisponivel.json();

  const mutacao = await fetch(`${base}/v1/health`, { method: 'POST' });
  assert.equal(mutacao.status, 405);
  assert.equal(mutacao.headers.get('allow'), 'GET');
  await mutacao.json();
});

test('moderação administrativa exige origem autorizada e cookie de sessão único', async (t) => {
  const origem = 'https://admin.example.test';
  let decisoes = 0;
  const servidor = criarServidor(undefined, undefined, undefined, undefined, {
    origem,
    async decidir({ token, decisao, versaoEsperada }) {
      decisoes += 1;
      assert.equal(token, 'a'.repeat(43));
      assert.equal(versaoEsperada, 1);
      return decisao;
    },
  }).listen(0, '127.0.0.1');
  t.after(() => new Promise<void>((resolve, reject) => {
    servidor.close((erro) => erro ? reject(erro) : resolve());
  }));
  await once(servidor, 'listening');
  const endereco = servidor.address();
  assert.ok(endereco && typeof endereco !== 'string');
  const base = `http://127.0.0.1:${endereco.port}`;
  const rota = '/v1/admin/municipios/01234567-89ab-4def-8123-456789abcdef/demandas/01234567-89ab-4def-8123-456789abcdee/moderacao/publicar';
  const cookie = `__Host-demandas-sessao=${'a'.repeat(43)}`;
  const post = (headers: HeadersInit) => fetch(base + rota, { method: 'POST', headers });
  for (const [headers, status] of [
    [{ cookie }, 403],
    [{ origin: 'https://outro.example.test', cookie }, 403],
    [{ origin: origem }, 401],
    [{ origin: origem, cookie: `${cookie}; ${cookie}` }, 401],
  ] as const) {
    const resposta = await post(headers);
    assert.equal(resposta.status, status);
    await resposta.json();
  }
  assert.equal(decisoes, 0);
  const semVersao = await post({ origin: origem, cookie });
  assert.equal(semVersao.status, 428);
  await semVersao.json();
  const curinga = await post({ origin: origem, cookie, 'if-match': '*' });
  assert.equal(curinga.status, 400);
  await curinga.json();
  assert.equal(decisoes, 0);
  const resposta = await post({ origin: origem, cookie, 'if-match': '"1"' });
  assert.equal(resposta.status, 200);
  assert.equal(resposta.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await resposta.json(), { visibilidade: 'PUBLICADA' });
  assert.equal(decisoes, 1);
});

test('cadastro valida filtros, pagina a lista e resolve detalhe por UF e slug', async (t) => {
  const municipio = { id: 'sintetico', codigoIbge: '9999999', nome: 'Município sintético', uf: 'BA', slug: 'sintetico', fuso: 'America/Bahia' };
  const servidor = criarServidor({
    async listar(filtro) {
      assert.deepEqual(filtro, { uf: 'BA', pagina: 2, limite: 1 });
      return { itens: [municipio], temProxima: true };
    },
    async buscar(uf, slug) {
      assert.equal(uf, 'BA');
      return slug === municipio.slug ? municipio : null;
    },
  }).listen(0, '127.0.0.1');
  t.after(() => new Promise<void>((resolve, reject) => {
    servidor.close((erro) => erro ? reject(erro) : resolve());
  }));
  await once(servidor, 'listening');
  const endereco = servidor.address();
  assert.ok(endereco && typeof endereco !== 'string');
  const url = `http://127.0.0.1:${endereco.port}/v1/municipios`;

  const lista = await fetch(`${url}?uf=ba&pagina=2&limite=1`);
  assert.equal(lista.status, 200);
  assert.deepEqual(await lista.json(), { itens: [municipio], pagina: 2, limite: 1, temProxima: true });
  const detalhe = await fetch(`${url}/ba/sintetico`);
  assert.equal(detalhe.status, 200);
  assert.deepEqual(await detalhe.json(), municipio);
  const ausente = await fetch(`${url}/ba/ausente`);
  assert.equal(ausente.status, 404);
  await ausente.json();

  for (const query of ['?uf=B', '?uf=BA&uf=BA', '?pagina=0', '?limite=101', '?status=RASCUNHO']) {
    const invalido = await fetch(url + query);
    assert.equal(invalido.status, 400);
    assert.equal((await invalido.json()).code, 'INVALID_FILTER');
  }
});

test('lista pública exige escopo municipal e valida a categoria da consulta', async (t) => {
  const municipioId = '01234567-89ab-4def-8123-456789abcdef';
  const demanda = {
    codigoPublico: '01234567-89ab-4def-8123-456789abcdea',
    titulo: 'Relato sintético',
    criadaEm: new Date('2026-12-01T12:00:00Z'),
    categoria: { slug: 'vias-publicas', nome: 'Vias públicas' },
  };
  const servidor = criarServidor({
    async listar() { return { itens: [], temProxima: false }; },
    async buscar() { return null; },
    async listarDemandas(filtro) {
      if (filtro.municipioId !== municipioId) return null;
      assert.deepEqual(filtro, { municipioId, categoria: 'vias-publicas', pagina: 2, limite: 1 });
      return { itens: [demanda], temProxima: false };
    },
    async buscarDemanda(municipio, codigo) {
      return municipio === municipioId && codigo === demanda.codigoPublico ? demanda : null;
    },
    async resumirDemandas(municipio, periodo) {
      return municipio === municipioId ? {
        total: 1, porCategoria: [{ ...demanda.categoria, total: 1 }],
        apuradoEm: demanda.criadaEm, versao: 1,
        ...(periodo && { periodo: { ...periodo, fuso: 'America/Bahia' } }),
      } : null;
    },
  }).listen(0, '127.0.0.1');
  t.after(() => new Promise<void>((resolve, reject) => {
    servidor.close((erro) => erro ? reject(erro) : resolve());
  }));
  await once(servidor, 'listening');
  const endereco = servidor.address();
  assert.ok(endereco && typeof endereco !== 'string');
  const base = `http://127.0.0.1:${endereco.port}/v1/municipios`;
  const url = `${base}/${municipioId}/demandas`;
  const lista = await fetch(`${url}?categoria=vias-publicas&pagina=2&limite=1`);
  assert.equal(lista.status, 200);
  assert.deepEqual(await lista.json(), {
    itens: [{ ...demanda, criadaEm: demanda.criadaEm.toISOString() }], temProxima: false, pagina: 2, limite: 1,
  });
  for (const query of ['?categoria=', '?categoria=vias-publicas&categoria=limpeza-urbana', '?visibilidade=RESTRITA']) {
    const invalida = await fetch(url + query);
    assert.equal(invalida.status, 400);
    await invalida.json();
  }
  const inexistente = await fetch(`${base}/01234567-89ab-4def-8123-456789abcdee/demandas`);
  assert.equal(inexistente.status, 404);
  await inexistente.json();
  const detalhe = await fetch(`${url}/${demanda.codigoPublico}`);
  assert.equal(detalhe.status, 200);
  assert.deepEqual(await detalhe.json(), { ...demanda, criadaEm: demanda.criadaEm.toISOString() });
  const cruzada = await fetch(`${base}/01234567-89ab-4def-8123-456789abcdee/demandas/${demanda.codigoPublico}`);
  assert.equal(cruzada.status, 404);
  await cruzada.json();
  const resumoUrl = `${base}/${municipioId}/analytics/demandas-publicadas`;
  const resumo = await fetch(resumoUrl);
  assert.equal(resumo.status, 200);
  assert.deepEqual(await resumo.json(), {
    total: 1, porCategoria: [{ ...demanda.categoria, total: 1 }],
    apuradoEm: demanda.criadaEm.toISOString(), versao: 1,
  });
  const filtroResumo = await fetch(`${resumoUrl}?visibilidade=RESTRITA`);
  assert.equal(filtroResumo.status, 400);
  await filtroResumo.json();
  const porPeriodo = await fetch(`${resumoUrl}?inicio=2026-12-01&fim=2026-12-01`);
  assert.equal(porPeriodo.status, 200);
  assert.deepEqual((await porPeriodo.json()).periodo, { inicio: '2026-12-01', fim: '2026-12-01', fuso: 'America/Bahia' });
  for (const query of [
    'inicio=2026-02-30&fim=2026-03-01', 'inicio=2026-12-02&fim=2026-12-01',
    'inicio=2026-01-01&fim=2027-01-02', 'inicio=2026-12-01', 'inicio=2026-12-01&inicio=2026-12-02',
  ]) {
    const invalido = await fetch(`${resumoUrl}?${query}`);
    assert.equal(invalido.status, 400);
    await invalido.json();
  }
});
