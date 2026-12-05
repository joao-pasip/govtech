import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { test } from 'node:test';
import { criarServidor } from '../../../apps/api/src/server.ts';
import { criarClienteBanco } from '../src/client.ts';
import { consultarAcompanhamentoAutenticado, listarRelatosAutenticados, marcarAvisosAutenticadosComoLidos } from '../src/acompanhamento-demanda.ts';
import { definirApoioAutenticado } from '../src/apoio-demanda.ts';
import { consultarOuDefinirApoio } from '../src/participacao.ts';
import { decidirDenuncia, listarDenunciasPendentes, registrarDenuncia } from '../src/denuncias-conteudo.ts';
import { registrarComentarioAutenticado } from '../src/comentarios-demanda.ts';
import { criarConsultaDemandasPublicas } from '../src/municipios-publicos.ts';
import { listarFilaModeracao } from '../src/fila-moderacao.ts';
import { moderarDemandaAutenticada } from '../src/moderar-demanda-autenticada.ts';
import { listarComentariosPendentes, listarComentariosPendentesAutenticados, moderarComentarioAutenticado } from '../src/moderar-comentario.ts';
import { registrarDemanda } from '../src/registrar-demanda.ts';
import { resumirDemandasPublicadas } from '../src/resumo-demandas-publicadas.ts';
import { emitirSessao } from '../src/sessoes.ts';
import { hashTokenSessao } from '../src/token-sessao.ts';

const url = process.env.DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith('_test')) {
  throw new Error('Use uma DATABASE_URL de teste com nome de banco terminado em _test.');
}

test('registro autenticado cria uma demanda pendente e um evento, mesmo após retentativa', async () => {
  const banco = criarClienteBanco(url);
  const rollback = new Error('Encerrar fixture sintética');
  try {
    await assert.rejects(banco.$transaction(async (tx) => {
      const municipio = await tx.municipio.create({
        data: { codigoIbge: '9999996', nome: 'Município sintético', uf: 'BA', slug: 'sintetico-demanda', fuso: 'America/Bahia' },
      });
      const categoria = await tx.categoria.create({ data: { slug: 'sintetica-demanda', nome: 'Categoria sintética' } });
      const usuario = await tx.usuario.create({
        data: { emailNormalizado: `${randomUUID()}@example.test`, nomeExibicao: 'Usuário sintético', status: 'ATIVO', verificadoEm: new Date() },
      });
      const sessao = await emitirSessao(tx, usuario.id, new Date(Date.now() + 60_000));
      assert.ok(sessao);
      const entrada = { municipioId: municipio.id, categoriaSlug: categoria.slug, titulo: 'Relato sintético', descricao: 'Descrição de teste.' };
      const pedido = { entrada, token: sessao.token, chaveRegistro: randomUUID(), requestId: randomUUID() };
      assert.deepEqual(await registrarDemanda(tx, { ...pedido, token: '' }), { status: 'NAO_AUTENTICADA' });
      assert.deepEqual(await registrarDemanda(tx, pedido), { status: 'CADASTRO_INDISPONIVEL' });
      await tx.municipio.update({ where: { id: municipio.id }, data: { status: 'ATIVO' } });
      const criada = await registrarDemanda(tx, pedido);
      assert.equal(criada.status, 'CRIADA');
      assert.ok('codigoPublico' in criada);
      assert.deepEqual(await registrarDemanda(tx, pedido), { status: 'REPETIDA', codigoPublico: criada.codigoPublico });
      assert.deepEqual(await registrarDemanda(tx, { ...pedido, entrada: { ...entrada, titulo: 'Título diferente' } }), { status: 'CONFLITO' });
      const demanda = await tx.demanda.findFirstOrThrow({ where: { municipioId: municipio.id } });
      const apoio = { token: sessao.token, municipioId: municipio.id, codigoPublico: demanda.codigoPublico, ativo: true };
      assert.equal(await definirApoioAutenticado(tx, apoio), false);
      const comentario = {
        token: sessao.token, municipioId: municipio.id, codigoPublico: demanda.codigoPublico,
        chaveRegistro: randomUUID(), requestId: randomUUID(), texto: 'Comentário sintético de teste.',
      };
      assert.equal(await registrarComentarioAutenticado(tx, comentario), 'NAO_ENCONTRADA');
      const acompanhamento = { token: sessao.token, municipioId: municipio.id, codigoPublico: demanda.codigoPublico };
      assert.deepEqual((await consultarAcompanhamentoAutenticado(tx, acompanhamento))?.historico,
        [{ tipo: 'REGISTRADA', ocorridoEm: demanda.criadaEm }]);
      assert.equal(await consultarAcompanhamentoAutenticado(tx, { ...acompanhamento, token: '' }), null);
      assert.equal(await consultarAcompanhamentoAutenticado(tx, { ...acompanhamento, municipioId: randomUUID() }), null);
      assert.equal(demanda.autorId, usuario.id);
      assert.equal(demanda.visibilidade, 'PENDENTE_MODERACAO');
      assert.equal(demanda.encaminhamento, 'NAO_ENCAMINHADA');
      assert.equal(demanda.atendimento, 'ABERTA');
      assert.equal(await tx.eventoOutbox.count({ where: { municipioId: municipio.id, aggregateId: demanda.id } }), 1);
      const consulta = criarConsultaDemandasPublicas(tx);
      const filtro = { municipioId: municipio.id, categoria: categoria.slug, pagina: 1, limite: 20 };
      assert.deepEqual(await consulta.listarDemandas(filtro), { itens: [], temProxima: false });
      assert.equal(await consulta.buscarDemanda(municipio.id, demanda.codigoPublico), null);
      assert.equal((await resumirDemandasPublicadas(tx, municipio.id))?.total, 0);
      const moderador = await tx.usuario.create({
        data: { emailNormalizado: `${randomUUID()}@example.test`, nomeExibicao: 'Moderador sintético', status: 'ATIVO', verificadoEm: new Date() },
      });
      const sessaoModerador = await emitirSessao(tx, moderador.id, new Date(Date.now() + 60_000));
      assert.ok(sessaoModerador);
      assert.equal(await consultarAcompanhamentoAutenticado(tx, { ...acompanhamento, token: sessaoModerador.token }), null);
      const revisao = {
        token: sessaoModerador.token, municipioId: municipio.id, codigoPublico: demanda.codigoPublico,
        requestId: randomUUID(), decisao: 'PUBLICADA', versaoEsperada: demanda.versao,
      } as const;
      assert.equal(await moderarDemandaAutenticada(tx, revisao), 'NAO_AUTORIZADA');
      const concessao = await tx.concessaoModeracaoMunicipal.create({ data: { municipioId: municipio.id, usuarioId: moderador.id } });
      assert.equal(await moderarDemandaAutenticada(tx, revisao), 'NAO_AUTORIZADA');

      const tokenHash = hashTokenSessao(sessaoModerador.token);
      assert.ok(tokenHash);
      const antiga = new Date(Date.now() - 20 * 60_000);
      await tx.sessao.update({ where: { tokenHash }, data: { criadaEm: antiga, mfaVerificadaEm: antiga } });
      assert.equal(await moderarDemandaAutenticada(tx, revisao), 'NAO_AUTORIZADA');
      await tx.sessao.update({ where: { tokenHash }, data: { mfaVerificadaEm: new Date() } });
      const outro = await tx.municipio.create({
        data: { codigoIbge: '9999994', nome: 'Outro município sintético', uf: 'BA', slug: 'sintetico-moderacao', fuso: 'America/Bahia', status: 'ATIVO' },
      });
      assert.equal(await moderarDemandaAutenticada(tx, { ...revisao, municipioId: outro.id }), 'NAO_AUTORIZADA');
      const origem = 'https://admin.example.test';
      const api = criarServidor(undefined, undefined, undefined, undefined, {
        origem, decidir: (dados) => moderarDemandaAutenticada(tx, dados),
        consultarFila: (dados) => listarFilaModeracao(tx, dados),
      }).listen(0, '127.0.0.1');
      try {
        await once(api, 'listening');
        const endereco = api.address();
        assert.ok(endereco && typeof endereco !== 'string');
        const base = `http://127.0.0.1:${endereco.port}/v1/admin/municipios`;
        const endpoint = `${base}/${municipio.id}/demandas/${demanda.codigoPublico}/moderacao/publicar`;
        const cookie = `__Host-demandas-sessao=${sessaoModerador.token}`;
        const fila = `${base}/${municipio.id}/moderacao`;
        const semSessao = await fetch(fila);
        assert.equal(semSessao.status, 401);
        await semSessao.json();
        const outroMunicipio = await fetch(`${base}/${outro.id}/moderacao`, { headers: { cookie } });
        assert.equal(outroMunicipio.status, 403);
        await outroMunicipio.json();
        const paginaFila = await fetch(`${fila}?pagina=1&limite=1`, { headers: { cookie } });
        assert.equal(paginaFila.status, 200);
        assert.equal(paginaFila.headers.get('cache-control'), 'no-store');
        assert.deepEqual(await paginaFila.json(), {
          itens: [{
            codigoPublico: demanda.codigoPublico, titulo: demanda.titulo, descricao: demanda.descricao,
            criadaEm: demanda.criadaEm.toISOString(), versao: demanda.versao, categoria: { nome: categoria.nome },
          }],
          pagina: 1, limite: 1, temProxima: false,
        });
        const decidir = (versao: number) => fetch(endpoint, {
          method: 'POST', headers: { origin: origem, cookie, 'if-match': `"${versao}"` },
        });
        const divergente = await decidir(demanda.versao + 1);
        assert.equal(divergente.status, 412);
        assert.equal((await divergente.json()).code, 'STALE_REVIEW');
        const resposta = await decidir(demanda.versao);
        assert.equal(resposta.status, 200);
        assert.deepEqual(await resposta.json(), { visibilidade: 'PUBLICADA' });
        const repetida = await decidir(demanda.versao);
        assert.equal(repetida.status, 409);
        await repetida.json();
        const depois = await fetch(fila, { headers: { cookie } });
        assert.deepEqual(await depois.json(), { itens: [], pagina: 1, limite: 20, temProxima: false });

        const outroRelato = await registrarDemanda(tx, { ...pedido, chaveRegistro: randomUUID() });
        assert.equal(outroRelato.status, 'CRIADA');
        assert.ok('codigoPublico' in outroRelato);
        const rejeicao = await fetch(`${base}/${municipio.id}/demandas/${outroRelato.codigoPublico}/moderacao/rejeitar`, {
          method: 'POST', headers: { origin: origem, cookie, 'if-match': '"1"' },
        });
        assert.equal(rejeicao.status, 200);
        assert.deepEqual(await rejeicao.json(), { visibilidade: 'REJEITADA' });
        assert.equal(await consulta.buscarDemanda(municipio.id, outroRelato.codigoPublico), null);
      } finally {
        await new Promise<void>((resolve, reject) => api.close((erro) => erro ? reject(erro) : resolve()));
      }
      assert.equal(await moderarDemandaAutenticada(tx, { ...revisao, decisao: 'REJEITADA' }), 'JA_REVISADA');
      const auditoria = await tx.eventoAuditoria.findMany({ where: { municipioId: municipio.id, recursoId: demanda.id } });
      assert.equal(auditoria.length, 1);
      assert.equal(auditoria[0].motivo, 'CONTEUDO_APTO');
      assert.equal(auditoria[0].atorId, moderador.id);
      const historico = await consultarAcompanhamentoAutenticado(tx, acompanhamento);
      assert.equal((await consulta.buscarDemanda(municipio.id, demanda.codigoPublico))?.totalApoios, 0);
      const listarComentarios = consulta.listarComentarios;
      assert.ok(listarComentarios);
      const filtroComentarios = { municipioId: municipio.id, codigoPublico: demanda.codigoPublico, pagina: 1, limite: 20 };
      assert.equal(await registrarComentarioAutenticado(tx, { ...comentario, municipioId: outro.id }), 'NAO_ENCONTRADA');
      const apiParticipacao = criarServidor(undefined, undefined, undefined, undefined, undefined, {
        origem, apoio: (dados) => consultarOuDefinirApoio(tx, dados),
        comentar: (dados) => registrarComentarioAutenticado(tx, dados),
        listarRelatos: async (dados) => await listarRelatosAutenticados(tx, dados) ?? 'NAO_AUTENTICADO',
        acompanhar: (dados) => consultarAcompanhamentoAutenticado(tx, dados),
        lerAvisos: async (dados) => await marcarAvisosAutenticadosComoLidos(tx, dados) ? 'LIDOS' : 'NAO_AUTENTICADO',
      }).listen(0, '127.0.0.1');
      try {
        await once(apiParticipacao, 'listening');
        const endereco = apiParticipacao.address();
        assert.ok(endereco && typeof endereco !== 'string');
        const prefixo = `http://127.0.0.1:${endereco.port}/v1/municipios`;
        const base = `${prefixo}/${municipio.id}/demandas/${demanda.codigoPublico}`;
        const cookie = `__Host-demandas-sessao=${sessao.token}`;
        const headers = { cookie, origin: origem };
        const conta = `${prefixo}/${municipio.id}/meus-relatos`;
        const outroCookie = `__Host-demandas-sessao=${sessaoModerador.token}`;
        assert.equal((await fetch(conta)).status, 401);
        assert.equal((await fetch(`${conta}?pagina=1&pagina=2`, { headers })).status, 400);
        const listaConta = await fetch(conta, { headers });
        assert.equal(listaConta.status, 200);
        assert.equal(listaConta.headers.get('cache-control'), 'no-store');
        const conteudoConta = await listaConta.json();
        assert.ok(conteudoConta.itens.some((item: { codigoPublico: string; avisosNaoLidos: number }) =>
          item.codigoPublico === demanda.codigoPublico && item.avisosNaoLidos === 1));
        const detalheConta = `${conta}/${demanda.codigoPublico}`;
        assert.equal((await fetch(detalheConta, { headers: { cookie: outroCookie } })).status, 404);
        assert.equal((await fetch(`${prefixo}/${outro.id}/meus-relatos/${demanda.codigoPublico}`, { headers })).status, 404);
        const avisoPrivado = await fetch(detalheConta, { headers });
        assert.equal(avisoPrivado.status, 200);
        assert.equal((await avisoPrivado.json()).avisos[0].lidaEm, null);
        assert.equal((await fetch(`${detalheConta}/ler`, { method: 'POST', headers: { cookie } })).status, 403);
        assert.equal((await fetch(`${detalheConta}/ler`, { method: 'POST', headers: { cookie: outroCookie, origin: origem } })).status, 204);
        assert.equal((await (await fetch(detalheConta, { headers })).json()).avisos[0].lidaEm, null);
        assert.equal((await fetch(`${base}/apoio`)).status, 401);
        assert.equal((await fetch(`${base}/apoio`, { method: 'PUT', headers: { cookie } })).status, 403);
        assert.equal((await fetch(`${prefixo}/${outro.id}/demandas/${demanda.codigoPublico}/apoio`, { headers })).status, 404);
        for (const method of ['PUT', 'PUT', 'GET', 'DELETE']) {
          const resposta = await fetch(`${base}/apoio`, { method, headers });
          assert.equal(resposta.status, 200);
          assert.equal(resposta.headers.get('cache-control'), 'no-store');
          assert.deepEqual(await resposta.json(), { ativo: method !== 'DELETE', totalApoios: method === 'DELETE' ? 0 : 1 });
        }
        const enviar = (texto: unknown) => fetch(`${base}/comentarios`, {
          method: 'POST', headers: { ...headers, 'content-type': 'application/json', 'idempotency-key': comentario.chaveRegistro },
          body: JSON.stringify({ texto }),
        });
        assert.equal((await enviar('x'.repeat(9000))).status, 400);
        assert.equal((await enviar(comentario.texto)).status, 201);
        assert.equal((await enviar(comentario.texto)).status, 200);
        assert.equal((await enviar('Outro comentário.')).status, 409);
      } finally {
        await new Promise<void>((resolve, reject) => apiParticipacao.close((erro) => erro ? reject(erro) : resolve()));
      }
      assert.equal(await registrarComentarioAutenticado(tx, comentario), 'REPETIDO');
      assert.equal(await registrarComentarioAutenticado(tx, { ...comentario, texto: 'Conteúdo diferente.' }), 'CONFLITO');
      assert.deepEqual(await listarComentarios(filtroComentarios), { itens: [], temProxima: false });
      const salvo = await tx.comentarioDemanda.findFirstOrThrow({ where: { demandaId: demanda.id } });
      assert.equal(await tx.eventoOutbox.count({ where: { aggregateId: salvo.id, tipo: 'comment.created.v1' } }), 1);
      const revisaoComentario = {
        municipioId: municipio.id, token: sessaoModerador.token, comentarioId: salvo.id,
        requestId: randomUUID(), decisao: 'PUBLICADA',
      } as const;
      assert.deepEqual((await listarComentariosPendentes(tx, municipio.id)).map(({ id }) => id), [salvo.id]);
      assert.equal(await moderarComentarioAutenticado(tx, { ...revisaoComentario, municipioId: outro.id }), 'NAO_AUTORIZADA');
      const apiComentarios = criarServidor(undefined, undefined, undefined, undefined, {
        origem, decidir: (dados) => moderarDemandaAutenticada(tx, dados),
        consultarFilaComentarios: (dados) => listarComentariosPendentesAutenticados(tx, dados),
        decidirComentario: (dados) => moderarComentarioAutenticado(tx, dados),
      }).listen(0, '127.0.0.1');
      try {
        await once(apiComentarios, 'listening');
        const endereco = apiComentarios.address();
        assert.ok(endereco && typeof endereco !== 'string');
        const base = `http://127.0.0.1:${endereco.port}/v1/admin/municipios`;
        const cookie = `__Host-demandas-sessao=${sessaoModerador.token}`;
        const fila = `${base}/${municipio.id}/moderacao/comentarios`;
        const endpoint = `${base}/${municipio.id}/comentarios/${salvo.id}/moderacao/publicar`;
        assert.equal((await fetch(fila)).status, 401);
        assert.equal((await fetch(`${base}/${outro.id}/moderacao/comentarios`, { headers: { cookie } })).status, 403);
        const pendentes = await fetch(fila, { headers: { cookie } });
        assert.equal(pendentes.status, 200);
        assert.equal(pendentes.headers.get('cache-control'), 'no-store');
        assert.deepEqual(await pendentes.json(), {
          itens: [{ id: salvo.id, texto: salvo.texto, criadoEm: salvo.criadoEm.toISOString(),
            demanda: { codigoPublico: demanda.codigoPublico, titulo: demanda.titulo } }],
          pagina: 1, limite: 20, temProxima: false,
        });
        assert.equal((await fetch(endpoint, { method: 'POST', headers: { cookie } })).status, 403);
        const publicada = await fetch(endpoint, { method: 'POST', headers: { cookie, origin: origem } });
        assert.equal(publicada.status, 200);
        assert.deepEqual(await publicada.json(), { visibilidade: 'PUBLICADO' });
        assert.equal((await fetch(endpoint, { method: 'POST', headers: { cookie, origin: origem } })).status, 409);
      } finally {
        await new Promise<void>((resolve, reject) => apiComentarios.close((erro) => erro ? reject(erro) : resolve()));
      }
      assert.equal(await moderarComentarioAutenticado(tx, { ...revisaoComentario, decisao: 'REJEITADA' }), 'JA_REVISADA');
      assert.deepEqual(await listarComentariosPendentes(tx, municipio.id), []);
      assert.equal(await tx.eventoOutbox.count({ where: { aggregateId: salvo.id, tipo: 'comment.visibility_changed.v1' } }), 1);
      const registroComentario = await tx.eventoAuditoria.findFirstOrThrow({
        where: { municipioId: municipio.id, recurso: 'comentario_demanda', recursoId: salvo.id },
      });
      assert.equal(registroComentario.motivo, 'CONTEUDO_APTO');
      assert.equal(registroComentario.atorId, moderador.id);
      assert.deepEqual(await listarComentarios(filtroComentarios), {
        itens: [{ id: salvo.id, texto: salvo.texto, criadoEm: salvo.criadoEm }], temProxima: false,
      });
      assert.equal(await listarComentarios({ ...filtroComentarios, municipioId: outro.id }), null);
      const apiDenuncias = criarServidor(undefined, undefined, undefined, undefined, {
        origem, decidir: (dados) => moderarDemandaAutenticada(tx, dados),
        consultarDenuncias: (dados) => listarDenunciasPendentes(tx, dados),
        decidirDenuncia: (dados) => decidirDenuncia(tx, dados),
      }, {
        origem, apoio: (dados) => consultarOuDefinirApoio(tx, dados),
        comentar: (dados) => registrarComentarioAutenticado(tx, dados),
        denunciar: (dados) => registrarDenuncia(tx, dados),
      }).listen(0, '127.0.0.1');
      try {
        await once(apiDenuncias, 'listening');
        const endereco = apiDenuncias.address();
        assert.ok(endereco && typeof endereco !== 'string');
        const base = `http://127.0.0.1:${endereco.port}/v1`;
        const relato = `${base}/municipios/${municipio.id}/demandas/${demanda.codigoPublico}`;
        const headerCidadao = { origin: origem, cookie: `__Host-demandas-sessao=${sessao.token}`, 'content-type': 'application/json' };
        const headerModerador = { origin: origem, cookie: `__Host-demandas-sessao=${sessaoModerador.token}` };
        const enviar = (url: string, headers = headerCidadao) =>
          fetch(url, { method: 'POST', headers, body: JSON.stringify({ motivo: 'SPAM' }) });
        assert.equal((await enviar(`${relato}/denuncias`, { ...headerCidadao, cookie: '' })).status, 401);
        assert.equal((await enviar(`${relato}/comentarios/${randomUUID()}/denuncias`)).status, 404);
        assert.equal((await enviar(`${relato}/comentarios/${salvo.id}/denuncias`)).status, 201);
        assert.equal((await enviar(`${relato}/comentarios/${salvo.id}/denuncias`)).status, 200);
        assert.equal((await enviar(`${relato}/denuncias`)).status, 201);
        const admin = `${base}/admin/municipios`;
        const fila = `${admin}/${municipio.id}/moderacao/denuncias`;
        assert.equal((await fetch(fila, { headers: headerCidadao })).status, 403);
        assert.equal((await fetch(`${admin}/${outro.id}/moderacao/denuncias`, { headers: headerModerador })).status, 403);
        const consultaDenuncias = await fetch(fila, { headers: headerModerador });
        assert.equal(consultaDenuncias.status, 200);
        const { itens } = await consultaDenuncias.json();
        assert.equal(itens.length, 2);
        const doComentario = itens.find((item: { comentario: { id: string } | null }) => item.comentario?.id === salvo.id);
        assert.ok(doComentario);
        assert.deepEqual(Object.keys(doComentario).sort(), ['comentario', 'criadaEm', 'demanda', 'id', 'motivo']);
        const decidir = () => fetch(`${admin}/${municipio.id}/denuncias/${doComentario.id}/procedente`, {
          method: 'POST', headers: headerModerador,
        });
        const decisaoDenuncia = await decidir();
        assert.equal(decisaoDenuncia.status, 200);
        assert.deepEqual(await decisaoDenuncia.json(), { estado: 'PROCEDENTE' });
        assert.equal((await decidir()).status, 409);
        const auditoria = await tx.eventoAuditoria.findFirstOrThrow({ where: { recurso: 'denuncia_conteudo', recursoId: doComentario.id } });
        assert.equal(auditoria.atorId, moderador.id);
        assert.equal(auditoria.motivo, 'VIOLACAO_CONFIRMADA');
        const doRelato = itens.find((item: { comentario: unknown }) => item.comentario === null);
        assert.ok(doRelato);
        const arquivada = await fetch(`${admin}/${municipio.id}/denuncias/${doRelato.id}/arquivar`, {
          method: 'POST', headers: headerModerador,
        });
        assert.equal(arquivada.status, 200);
        assert.deepEqual(await arquivada.json(), { estado: 'ARQUIVADA' });
        assert.deepEqual((await (await fetch(fila, { headers: headerModerador })).json()).itens, []);
        assert.deepEqual((await listarComentarios(filtroComentarios))?.itens.map(({ id }) => id), [salvo.id]);
      } finally {
        await new Promise<void>((resolve, reject) => apiDenuncias.close((erro) => erro ? reject(erro) : resolve()));
      }
      await tx.concessaoModeracaoMunicipal.update({
        where: { id: concessao.id }, data: { revogadaEm: new Date(Date.now() + 1000) },
      });
      assert.equal(await moderarDemandaAutenticada(tx, revisao), 'NAO_AUTORIZADA');
      assert.equal(await moderarComentarioAutenticado(tx, revisaoComentario), 'NAO_AUTORIZADA');
      assert.equal(await definirApoioAutenticado(tx, { ...apoio, municipioId: outro.id }), false);
      assert.equal(await definirApoioAutenticado(tx, { ...apoio, token: '' }), false);
      assert.equal(await definirApoioAutenticado(tx, apoio), true);
      assert.equal(await definirApoioAutenticado(tx, apoio), true);
      assert.equal(await tx.apoioDemanda.count({ where: { demandaId: demanda.id } }), 1);
      assert.equal((await consulta.buscarDemanda(municipio.id, demanda.codigoPublico))?.totalApoios, 1);
      assert.equal(await definirApoioAutenticado(tx, { ...apoio, ativo: false }), true);
      assert.equal(await definirApoioAutenticado(tx, { ...apoio, ativo: false }), true);
      assert.equal((await consulta.buscarDemanda(municipio.id, demanda.codigoPublico))?.totalApoios, 0);
      assert.equal(historico?.visibilidade, 'PUBLICADA');
      assert.deepEqual((await consulta.buscarDemanda(municipio.id, demanda.codigoPublico))?.historicoPublico,
        [{ tipo: 'PUBLICADA', ocorridoEm: auditoria[0].ocorridoEm }]);
      assert.deepEqual(historico?.historico, [
        { tipo: 'REGISTRADA', ocorridoEm: demanda.criadaEm },
        { tipo: 'PUBLICADA', motivo: 'CONTEUDO_APTO', ocorridoEm: auditoria[0].ocorridoEm },
      ]);
      assert.ok(!('atorId' in (historico?.historico[1] ?? {})));
      assert.deepEqual(historico?.avisos, [{ resultado: 'PUBLICADA', criadaEm: auditoria[0].ocorridoEm, lidaEm: null }]);
      const filtroMeusRelatos = { token: sessao.token, municipioId: municipio.id, pagina: 1, limite: 1 };
      const meusRelatos = await listarRelatosAutenticados(tx, filtroMeusRelatos);
      assert.equal(meusRelatos?.itens.length, 1);
      assert.equal(meusRelatos?.temProxima, true);
      const outraPagina = await listarRelatosAutenticados(tx, { ...filtroMeusRelatos, pagina: 2 });
      assert.equal(outraPagina?.itens.length, 1);
      assert.equal(outraPagina?.temProxima, false);
      assert.deepEqual(await listarRelatosAutenticados(tx, { ...filtroMeusRelatos, token: sessaoModerador.token }),
        { itens: [], pagina: 1, limite: 1, temProxima: false });
      assert.deepEqual(await listarRelatosAutenticados(tx, { ...filtroMeusRelatos, municipioId: outro.id }),
        { itens: [], pagina: 1, limite: 1, temProxima: false });
      await marcarAvisosAutenticadosComoLidos(tx, { ...acompanhamento, token: sessaoModerador.token });
      await marcarAvisosAutenticadosComoLidos(tx, { ...acompanhamento, municipioId: outro.id });
      assert.equal((await consultarAcompanhamentoAutenticado(tx, acompanhamento))?.avisos[0]?.lidaEm, null);
      assert.equal(await marcarAvisosAutenticadosComoLidos(tx, acompanhamento), true);
      const lidaEm = (await consultarAcompanhamentoAutenticado(tx, acompanhamento))?.avisos[0]?.lidaEm;
      assert.ok(lidaEm);
      await marcarAvisosAutenticadosComoLidos(tx, acompanhamento);
      assert.deepEqual((await consultarAcompanhamentoAutenticado(tx, acompanhamento))?.avisos[0]?.lidaEm, lidaEm);
      const atualizados = await listarRelatosAutenticados(tx, { ...filtroMeusRelatos, limite: 20 });
      assert.equal(atualizados?.itens.find(({ codigoPublico }) => codigoPublico === demanda.codigoPublico)?.avisosNaoLidos, 0);
      assert.equal(await tx.eventoOutbox.count({ where: { municipioId: municipio.id, aggregateId: demanda.id, tipo: 'demand.visibility_changed.v1' } }), 1);
      assert.deepEqual(await consulta.listarDemandas(filtro), {
        itens: [{
          codigoPublico: demanda.codigoPublico, titulo: demanda.titulo, criadaEm: demanda.criadaEm,
          categoria: { nome: categoria.nome, slug: categoria.slug },
        }],
        temProxima: false,
      });
      assert.deepEqual(await consulta.listarDemandas({ ...filtro, categoria: 'outra' }), { itens: [], temProxima: false });
      assert.equal((await consulta.buscarDemanda(municipio.id, demanda.codigoPublico))?.codigoPublico, demanda.codigoPublico);
      assert.equal(await consulta.buscarDemanda(randomUUID(), demanda.codigoPublico), null);
      const resumo = await resumirDemandasPublicadas(tx, municipio.id);
      assert.equal(resumo?.total, 1);
      assert.deepEqual(resumo?.porCategoria, [{ slug: categoria.slug, nome: categoria.nome, total: 1 }]);
      assert.equal(await resumirDemandasPublicadas(tx, randomUUID()), null);
      assert.equal(await consulta.listarDemandas({ ...filtro, municipioId: randomUUID() }), null);
      await tx.municipio.update({ where: { id: municipio.id }, data: { status: 'SUSPENSO' } });
      assert.equal(await consulta.listarDemandas(filtro), null);
      assert.equal(await consulta.buscarDemanda(municipio.id, demanda.codigoPublico), null);
      throw rollback;
    }, { isolationLevel: 'ReadCommitted' }), (erro) => erro === rollback);
  } finally {
    await banco.$disconnect();
  }
});
