BEGIN;

ALTER TABLE "auth"."sessoes"
    ADD COLUMN "mfa_verificada_em" TIMESTAMPTZ(3),
    ADD CONSTRAINT "sessoes_mfa_no_periodo"
        CHECK ("mfa_verificada_em" >= "criada_em" AND "mfa_verificada_em" < "expira_em");

CREATE TABLE "auth"."concessoes_moderacao_municipais" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "municipio_id" UUID NOT NULL,
    "usuario_id" UUID NOT NULL,
    "concedida_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira_em" TIMESTAMPTZ(3),
    "revogada_em" TIMESTAMPTZ(3),
    CONSTRAINT "concessoes_moderacao_municipais_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "concessoes_moderacao_municipais_municipio_id_fkey"
        FOREIGN KEY ("municipio_id") REFERENCES "core"."municipios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "concessoes_moderacao_municipais_usuario_id_fkey"
        FOREIGN KEY ("usuario_id") REFERENCES "auth"."usuarios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "concessoes_moderacao_expiracao" CHECK ("expira_em" > "concedida_em"),
    CONSTRAINT "concessoes_moderacao_revogacao" CHECK ("revogada_em" >= "concedida_em")
);

CREATE INDEX "concessoes_moderacao_municipais_usuario_id_municipio_id_idx"
    ON "auth"."concessoes_moderacao_municipais" ("usuario_id", "municipio_id");

CREATE UNIQUE INDEX "concessoes_moderacao_escopo_nao_revogado_key"
    ON "auth"."concessoes_moderacao_municipais" ("usuario_id", "municipio_id")
    WHERE "revogada_em" IS NULL;

COMMIT;
