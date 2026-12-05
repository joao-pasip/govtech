BEGIN;

CREATE UNIQUE INDEX "outbox_municipio_id_event_id_key"
    ON "automation"."outbox" ("municipio_id", "event_id");
CREATE UNIQUE INDEX "demandas_municipio_id_id_autor_id_key"
    ON "citizen"."demandas" ("municipio_id", "id", "autor_id");

CREATE TABLE "automation"."notificacoes_demanda" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "municipio_id" UUID NOT NULL,
    "demanda_id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "evento_id" UUID NOT NULL,
    "resultado" "citizen"."visibilidade_demanda" NOT NULL,
    "criada_em" TIMESTAMPTZ(3) NOT NULL,
    "lida_em" TIMESTAMPTZ(3),
    CONSTRAINT "notificacoes_demanda_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "notificacoes_demanda_municipio_id_demanda_id_autor_id_fkey"
        FOREIGN KEY ("municipio_id", "demanda_id", "autor_id")
        REFERENCES "citizen"."demandas" ("municipio_id", "id", "autor_id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "notificacoes_demanda_municipio_id_evento_id_fkey"
        FOREIGN KEY ("municipio_id", "evento_id")
        REFERENCES "automation"."outbox" ("municipio_id", "event_id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "notificacoes_demanda_resultado" CHECK ("resultado" IN ('PUBLICADA', 'REJEITADA')),
    CONSTRAINT "notificacoes_demanda_leitura" CHECK ("lida_em" >= "criada_em")
);
CREATE UNIQUE INDEX "notificacoes_demanda_evento_id_autor_id_key"
    ON "automation"."notificacoes_demanda" ("evento_id", "autor_id");
CREATE INDEX "notificacoes_demanda_municipio_id_demanda_id_criada_em_idx"
    ON "automation"."notificacoes_demanda" ("municipio_id", "demanda_id", "criada_em");

INSERT INTO "automation"."notificacoes_demanda"
    ("municipio_id", "demanda_id", "autor_id", "evento_id", "resultado", "criada_em")
SELECT demanda."municipio_id", demanda."id", demanda."autor_id", evento."event_id",
       (evento."payload"->>'visibilidade')::"citizen"."visibilidade_demanda", evento."ocorrido_em"
FROM "automation"."outbox" AS evento
JOIN "citizen"."demandas" AS demanda
    ON demanda."municipio_id" = evento."municipio_id" AND demanda."id" = evento."aggregate_id"
WHERE evento."tipo" = 'demand.visibility_changed.v1'
    AND evento."payload"->>'visibilidade' IN ('PUBLICADA', 'REJEITADA');

COMMIT;
