import assert from 'node:assert/strict';
import { test } from 'node:test';
import { semearCatalogo } from '../src/catalogo.ts';
import { criarClienteBanco } from '../src/client.ts';
import { criarCadastroMunicipalPublico } from '../src/municipios-publicos.ts';

const url = process.env.DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith('_test')) {
  throw new Error('Use uma DATABASE_URL de teste com nome de banco terminado em _test.');
}

const banco = criarClienteBanco(url);

test('catálogo idempotente e vínculo entre órgão e instituição no mesmo município', async () => {
  try {
    const filtro = { codigoIbge: { in: ['2901007', '2903904'] } };
    await semearCatalogo(banco);
    const antes = await banco.municipio.findMany({
      where: filtro,
      include: { configuracao: true },
      orderBy: { codigoIbge: 'asc' },
    });
    const categoriasAntes = await banco.categoria.findMany({ orderBy: { slug: 'asc' } });
    await semearCatalogo(banco);
    assert.deepEqual(await banco.municipio.findMany({
      where: filtro,
      include: { configuracao: true },
      orderBy: { codigoIbge: 'asc' },
    }), antes);
    assert.deepEqual(await banco.categoria.findMany({ orderBy: { slug: 'asc' } }), categoriasAntes);
    assert.equal(antes.length, 2);
    assert.ok(antes.every(({ configuracao }) => configuracao?.idioma === 'pt-BR'));
    assert.ok(categoriasAntes.some(({ slug }) => slug === 'iluminacao-publica'));

    await assert.rejects(banco.$transaction(async (tx) => {
      const terceiro = await tx.municipio.create({
        data: {
          codigoIbge: '9999999',
          nome: 'Município sintético de teste',
          uf: 'BA',
          slug: 'municipio-sintetico-de-teste',
          fuso: 'America/Bahia',
        },
      });
      const instituicao = await tx.instituicao.create({
        data: { municipioId: terceiro.id, nome: 'Instituição sintética' },
      });
      const cadastro = criarCadastroMunicipalPublico(tx);
      assert.equal(await cadastro.buscar(terceiro.uf, terceiro.slug), null);
      await tx.municipio.update({ where: { id: terceiro.id }, data: { status: 'ATIVO' } });
      assert.deepEqual(await cadastro.buscar(terceiro.uf, terceiro.slug), {
        id: terceiro.id, codigoIbge: terceiro.codigoIbge, nome: terceiro.nome,
        uf: terceiro.uf, slug: terceiro.slug, fuso: terceiro.fuso,
      });
      const orgao = await tx.orgao.create({
        data: { municipioId: terceiro.id, instituicaoId: instituicao.id, nome: 'Órgão sintético' },
      });
      assert.equal(orgao.municipioId, terceiro.id);
      await tx.orgao.create({
        data: { municipioId: antes[0].id, instituicaoId: instituicao.id, nome: 'Órgão sintético cruzado' },
      });
    }), { code: 'P2003' });
    assert.equal(await banco.municipio.count({ where: { codigoIbge: '9999999' } }), 0);
  } finally {
    await banco.$disconnect();
  }
});
