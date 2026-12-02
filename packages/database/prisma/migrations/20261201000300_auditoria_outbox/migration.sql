BEGIN;
CREATE SCHEMA IF NOT EXISTS "audit";
CREATE SCHEMA IF NOT EXISTS "automation";
CREATE TYPE "automation"."status_outbox" AS ENUM ('PENDENTE', 'PROCESSADO', 'FALHOU');

CREATE TABLE "audit"."eventos" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "municipio_id" UUID NOT NULL,
    "ator_id" UUID NOT NULL,
    "acao" TEXT NOT NULL,
    "recurso" TEXT NOT NULL,
    "recurso_id" UUID NOT NULL,
    "resultado" TEXT NOT NULL,
    "motivo" TEXT NOT NULL,
    "request_id" UUID NOT NULL,
    "ocorrido_em" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "eventos_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "eventos_municipio_id_fkey" FOREIGN KEY ("municipio_id") REFERENCES "core"."municipios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "eventos_ator_id_fkey" FOREIGN KEY ("ator_id") REFERENCES "auth"."usuarios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX "eventos_municipio_id_ocorrido_em_idx" ON "audit"."eventos" ("municipio_id", "ocorrido_em");

CREATE TABLE "automation"."outbox" (
    "event_id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "municipio_id" UUID NOT NULL,
    "aggregate_id" UUID NOT NULL,
    "tipo" TEXT NOT NULL,
    "versao" INTEGER NOT NULL DEFAULT 1,
    "payload" JSONB NOT NULL,
    "status" "automation"."status_outbox" NOT NULL DEFAULT 'PENDENTE',
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "correlation_id" UUID NOT NULL,
    "ocorrido_em" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "outbox_pkey" PRIMARY KEY ("event_id"),
    CONSTRAINT "outbox_municipio_id_fkey" FOREIGN KEY ("municipio_id") REFERENCES "core"."municipios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "outbox_versao_positiva" CHECK ("versao" > 0),
    CONSTRAINT "outbox_tentativas_nao_negativas" CHECK ("tentativas" >= 0),
    CONSTRAINT "outbox_payload_objeto" CHECK (jsonb_typeof("payload") = 'object')
);
CREATE INDEX "outbox_status_ocorrido_em_event_id_idx" ON "automation"."outbox" ("status", "ocorrido_em", "event_id");
COMMIT;
