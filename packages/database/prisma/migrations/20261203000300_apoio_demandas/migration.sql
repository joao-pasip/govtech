BEGIN;

CREATE UNIQUE INDEX "demandas_municipio_id_id_key"
    ON "citizen"."demandas" ("municipio_id", "id");

CREATE TABLE "citizen"."apoios" (
    "municipio_id" UUID NOT NULL,
    "demanda_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT TRUE,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "apoios_pkey" PRIMARY KEY ("municipio_id", "demanda_id", "usuario_id"),
    CONSTRAINT "apoios_municipio_id_demanda_id_fkey"
        FOREIGN KEY ("municipio_id", "demanda_id") REFERENCES "citizen"."demandas" ("municipio_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "apoios_usuario_id_fkey"
        FOREIGN KEY ("usuario_id") REFERENCES "auth"."usuarios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE INDEX "apoios_usuario_id_idx" ON "citizen"."apoios" ("usuario_id");
COMMIT;
