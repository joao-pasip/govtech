import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { criarClienteBanco } from '../src/client.ts';
import { criarConsultaDemandasPublicas } from '../src/municipios-publicos.ts';
import { registrarDemanda } from '../src/registrar-demanda.ts';
import { resumirDemandasPublicadas } from '../src/resumo-demandas-publicadas.ts';
import { emitirSessao } from '../src/sessoes.ts';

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
      await tx.demanda.update({ where: { id: demanda.id }, data: { visibilidade: 'PUBLICADA' } });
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
