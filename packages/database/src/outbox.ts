import { randomUUID } from 'node:crypto';
import type { Prisma, PrismaClient } from '../generated/client.ts';

type BancoOutbox = Pick<PrismaClient, '$queryRaw' | '$executeRaw'>;

type Reserva = {
  eventId: string;
  municipioId: string;
  aggregateId: string;
  tipo: string;
  versao: number;
  payload: Prisma.JsonValue;
  correlationId: string;
  ocorridoEm: Date;
  tentativas: number;
  reservaId: string;
};

const limiteTentativas = 5;
const prazoReservaMs = 30_000;

export async function reservarEventoOutbox(banco: BancoOutbox, municipioId: string) {
  const reservaId = randomUUID();
  const [reserva] = await banco.$queryRaw<Reserva[]>`
    WITH esgotados AS (
      SELECT event_id
      FROM automation.outbox
      WHERE municipio_id = ${municipioId}::uuid
        AND status = 'PENDENTE'
        AND tentativas >= ${limiteTentativas}
        AND disponivel_em <= statement_timestamp()
      ORDER BY disponivel_em, event_id
      LIMIT 100
      FOR UPDATE SKIP LOCKED
    ), encerrados AS (
      UPDATE automation.outbox AS evento
      SET status = 'FALHOU', reserva_id = NULL
      FROM esgotados
      WHERE evento.event_id = esgotados.event_id
    ), candidato AS (
      SELECT event_id
      FROM automation.outbox
      WHERE municipio_id = ${municipioId}::uuid
        AND status = 'PENDENTE'
        AND tentativas < ${limiteTentativas}
        AND disponivel_em <= statement_timestamp()
      ORDER BY disponivel_em, event_id
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    )
    UPDATE automation.outbox AS evento
    SET reserva_id = ${reservaId}::uuid,
        disponivel_em = statement_timestamp() + ${prazoReservaMs} * INTERVAL '1 millisecond',
        tentativas = evento.tentativas + 1
    FROM candidato
    WHERE evento.event_id = candidato.event_id
    RETURNING evento.event_id AS "eventId", evento.municipio_id AS "municipioId",
        evento.aggregate_id AS "aggregateId", evento.tipo, evento.versao, evento.payload,
        evento.correlation_id AS "correlationId", evento.ocorrido_em AS "ocorridoEm",
        evento.tentativas, evento.reserva_id AS "reservaId"
  `;
  return reserva ?? null;
}

export async function finalizarEventoOutbox(
  banco: BancoOutbox,
  reserva: Pick<Reserva, 'eventId' | 'municipioId' | 'reservaId'>,
  resultado: 'PROCESSADO' | 'REPETIR',
) {
  const alterados = await banco.$executeRaw`
    UPDATE automation.outbox
    SET status = CASE
          WHEN ${resultado} = 'PROCESSADO' THEN 'PROCESSADO'::automation.status_outbox
          WHEN tentativas >= ${limiteTentativas} THEN 'FALHOU'::automation.status_outbox
          ELSE 'PENDENTE'::automation.status_outbox
        END,
        disponivel_em = statement_timestamp() + interval '1 second' * power(2, tentativas),
        reserva_id = NULL
    WHERE event_id = ${reserva.eventId}::uuid
      AND municipio_id = ${reserva.municipioId}::uuid
      AND reserva_id = ${reserva.reservaId}::uuid
      AND status = 'PENDENTE'
      AND disponivel_em > statement_timestamp()
  `;
  return alterados === 1;
}
