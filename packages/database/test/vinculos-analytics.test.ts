import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { autorizarAnalyticsInstitucional } from '../src/autorizar-analytics.ts';
import { definirContextoAnalytics } from '../src/contexto-analytics.ts';
import { criarClienteBanco } from '../src/client.ts';
import { registrarRevogacaoVinculoAnalytics } from '../src/revogar-vinculo-analytics.ts';
import { emitirSessao, revogarSessao } from '../src/sessoes.ts';

const url = process.env.DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith('_test')) {
  throw new Error('Use uma DATABASE_URL de teste com nome de banco terminado em _test.');
}

test('sessão e vínculo persistido autorizam somente o órgão concedido', async () => {
  const banco = criarClienteBanco(url);
  const rollback = new Error('Encerrar fixture sintética');
  try {
    await assert.rejects(banco.$transaction(async (tx) => {
      const municipio = await tx.municipio.create({
        data: { codigoIbge: '9999998', nome: 'Município sintético', uf: 'BA', slug: 'sintetico-analytics', fuso: 'America/Bahia' },
      });
      const instituicao = await tx.instituicao.create({
        data: { municipioId: municipio.id, nome: 'Instituição sintética' },
      });
      const dadosOrgao = { municipioId: municipio.id, instituicaoId: instituicao.id };
      const orgao = await tx.orgao.create({ data: { ...dadosOrgao, nome: 'Órgão sintético A' } });
      const outro = await tx.orgao.create({ data: { ...dadosOrgao, nome: 'Órgão sintético B' } });
      const usuario = await tx.usuario.create({
        data: {
          emailNormalizado: `${randomUUID()}@example.test`,
          nomeExibicao: 'Usuário sintético',
          status: 'ATIVO',
          verificadoEm: new Date(),
        },
      });
      const sessao = await emitirSessao(tx, usuario.id, new Date(Date.now() + 60_000));
      assert.ok(sessao);
      const escopo = { tipo: 'orgao', instituicaoId: instituicao.id, orgaoId: orgao.id } as const;
      assert.equal(await autorizarAnalyticsInstitucional(tx, sessao.token, municipio.id, escopo), false);
      const vinculo = await tx.vinculoAnalyticsInstitucional.create({
        data: { ...dadosOrgao, orgaoId: orgao.id, usuarioId: usuario.id, papel: 'COORDENADOR', verificadoEm: new Date() },
      });
      assert.equal(await autorizarAnalyticsInstitucional(tx, sessao.token, municipio.id, escopo), true);
      assert.equal(await autorizarAnalyticsInstitucional(tx, sessao.token, municipio.id, { ...escopo, orgaoId: outro.id }), false);
      await tx.$executeRaw`SET LOCAL ROLE demandas_analytics_leitura`;
      assert.equal(await tx.vinculoAnalyticsInstitucional.count(), 1);
      await tx.$executeRaw`SAVEPOINT antes_de_trocar_escopo`;
      await definirContextoAnalytics(tx, usuario.id, randomUUID());
      assert.equal(await tx.vinculoAnalyticsInstitucional.count(), 0);
      await definirContextoAnalytics(tx, randomUUID(), municipio.id);
      assert.equal(await tx.vinculoAnalyticsInstitucional.count(), 0);
      await tx.$executeRaw`ROLLBACK TO SAVEPOINT antes_de_trocar_escopo`;
      assert.equal(await tx.vinculoAnalyticsInstitucional.count(), 1);
      await tx.$executeRaw`RESET ROLE`;
      const revogacao = {
        municipioId: municipio.id,
        vinculoId: vinculo.id,
        atorId: usuario.id,
        requestId: randomUUID(),
        motivo: 'REVISAO_DE_ACESSO',
      } as const;
      assert.equal(await registrarRevogacaoVinculoAnalytics(tx, { ...revogacao, municipioId: randomUUID() }), false);
      assert.equal(await registrarRevogacaoVinculoAnalytics(tx, revogacao), true);
      assert.equal(await registrarRevogacaoVinculoAnalytics(tx, { ...revogacao, requestId: randomUUID() }), false);
      assert.equal(await autorizarAnalyticsInstitucional(tx, sessao.token, municipio.id, escopo), false);
      const auditoria = await tx.eventoAuditoria.findMany({ where: { municipioId: municipio.id, recursoId: vinculo.id } });
      assert.equal(auditoria.length, 1);
      assert.equal(auditoria[0].requestId, revogacao.requestId);
      const eventos = await tx.eventoOutbox.findMany({ where: { municipioId: municipio.id, aggregateId: vinculo.id } });
      assert.equal(eventos.length, 1);
      assert.equal(eventos[0].correlationId, revogacao.requestId);
      assert.equal(eventos[0].status, 'PENDENTE');
      assert.deepEqual(eventos[0].payload, {});
      await tx.vinculoAnalyticsInstitucional.update({ where: { id: vinculo.id }, data: { revogadoEm: null } });
      await revogarSessao(tx, sessao.token);
      assert.equal(await autorizarAnalyticsInstitucional(tx, sessao.token, municipio.id, escopo), false);
      throw rollback;
    }), (erro) => erro === rollback);
  } finally {
    await banco.$disconnect();
  }
});
