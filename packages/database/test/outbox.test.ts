import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { criarClienteBanco } from '../src/client.ts';
import { finalizarEventoOutbox, reservarEventoOutbox } from '../src/outbox.ts';

const url = process.env.DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith('_test')) {
  throw new Error('Use uma DATABASE_URL de teste com nome de banco terminado em _test.');
}

test('outbox respeita o município e invalida a reserva anterior após a retomada', async () => {
  const banco = criarClienteBanco(url);
  const rollback = new Error('Encerrar fixture sintética');
  try {
    await assert.rejects(banco.$transaction(async (tx) => {
      const municipio = await tx.municipio.create({
        data: { codigoIbge: '9999997', nome: 'Município sintético', uf: 'BA', slug: 'sintetico-outbox', fuso: 'America/Bahia' },
      });
      const evento = await tx.eventoOutbox.create({
        data: {
          municipioId: municipio.id, aggregateId: randomUUID(), correlationId: randomUUID(),
          tipo: 'test.synthetic.v1', payload: {}, ocorridoEm: new Date(), disponivelEm: new Date(0),
        },
      });
      assert.equal(await reservarEventoOutbox(tx, randomUUID()), null);
      const primeira = await reservarEventoOutbox(tx, municipio.id);
      assert.ok(primeira);
      assert.equal(primeira.eventId, evento.eventId);
      assert.equal(await reservarEventoOutbox(tx, municipio.id), null);
      assert.equal(await finalizarEventoOutbox(tx, { ...primeira, municipioId: randomUUID() }, 'PROCESSADO'), false);
      await tx.eventoOutbox.update({ where: { eventId: evento.eventId }, data: { disponivelEm: new Date(0) } });
      assert.equal(await finalizarEventoOutbox(tx, primeira, 'PROCESSADO'), false);
      const segunda = await reservarEventoOutbox(tx, municipio.id);
      assert.ok(segunda);
      assert.equal(segunda.tentativas, 2);
      assert.notEqual(segunda.reservaId, primeira.reservaId);
      assert.equal(await finalizarEventoOutbox(tx, primeira, 'PROCESSADO'), false);
      assert.equal(await finalizarEventoOutbox(tx, segunda, 'REPETIR'), true);
      assert.equal(await reservarEventoOutbox(tx, municipio.id), null);
      await tx.eventoOutbox.update({
        where: { eventId: evento.eventId }, data: { disponivelEm: new Date(0), tentativas: 4 },
      });
      const ultima = await reservarEventoOutbox(tx, municipio.id);
      assert.ok(ultima);
      assert.equal(ultima.tentativas, 5);
      await tx.eventoOutbox.update({ where: { eventId: evento.eventId }, data: { disponivelEm: new Date(0) } });
      assert.equal(await reservarEventoOutbox(tx, municipio.id), null);
      assert.equal((await tx.eventoOutbox.findUniqueOrThrow({ where: { eventId: evento.eventId } })).status, 'FALHOU');

      const seguinte = await tx.eventoOutbox.create({
        data: {
          municipioId: municipio.id, aggregateId: randomUUID(), correlationId: randomUUID(),
          tipo: 'test.synthetic.v1', payload: {}, ocorridoEm: new Date(), disponivelEm: new Date(0),
        },
      });
      const reserva = await reservarEventoOutbox(tx, municipio.id);
      assert.ok(reserva);
      assert.equal(reserva.eventId, seguinte.eventId);
      assert.equal(await finalizarEventoOutbox(tx, reserva, 'PROCESSADO'), true);
      assert.equal(await finalizarEventoOutbox(tx, reserva, 'PROCESSADO'), false);
      assert.equal(await reservarEventoOutbox(tx, municipio.id), null);
      throw rollback;
    }), (erro) => erro === rollback);
  } finally {
    await banco.$disconnect();
  }
});
