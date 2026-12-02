import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { criarClienteBanco } from '../src/client.ts';
import { consultarSessao, emitirSessao, revogarSessao } from '../src/sessoes.ts';
import { hashTokenSessao } from '../src/token-sessao.ts';

const url = process.env.DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith('_test')) {
  throw new Error('Use uma DATABASE_URL de teste com nome de banco terminado em _test.');
}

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
