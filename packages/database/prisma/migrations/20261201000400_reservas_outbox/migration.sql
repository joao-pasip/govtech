BEGIN;

ALTER TABLE "automation"."outbox"
    ADD COLUMN "disponivel_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN "reserva_id" UUID,
    ADD CONSTRAINT "outbox_reserva_pendente"
        CHECK ("reserva_id" IS NULL OR "status" = 'PENDENTE');

CREATE INDEX "outbox_municipio_id_disponivel_em_event_id_idx"
    ON "automation"."outbox" ("municipio_id", "disponivel_em", "event_id")
    WHERE "status" = 'PENDENTE';

COMMIT;
