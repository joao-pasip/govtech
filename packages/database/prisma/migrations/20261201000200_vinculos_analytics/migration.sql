BEGIN;

CREATE TYPE "auth"."papel_analytics_institucional" AS ENUM (
    'COORDENADOR', 'GESTOR_ORGAO', 'OUVIDOR', 'GESTOR_MUNICIPAL', 'AUDITOR_INSTITUCIONAL'
);

CREATE UNIQUE INDEX "orgaos_municipio_id_instituicao_id_id_key"
    ON "core"."orgaos" ("municipio_id", "instituicao_id", "id");

CREATE TABLE "auth"."vinculos_analytics_institucionais" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "usuario_id" UUID NOT NULL,
    "municipio_id" UUID NOT NULL,
    "instituicao_id" UUID,
    "orgao_id" UUID,
    "papel" "auth"."papel_analytics_institucional" NOT NULL,
    "verificado_em" TIMESTAMPTZ(3),
    "expira_em" TIMESTAMPTZ(3),
    "revogado_em" TIMESTAMPTZ(3),
    CONSTRAINT "vinculos_analytics_institucionais_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "vinculos_analytics_institucionais_usuario_id_fkey"
        FOREIGN KEY ("usuario_id") REFERENCES "auth"."usuarios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "vinculos_analytics_institucionais_municipio_id_fkey"
        FOREIGN KEY ("municipio_id") REFERENCES "core"."municipios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "vinculos_analytics_institucionais_instituicao_fkey"
        FOREIGN KEY ("municipio_id", "instituicao_id")
        REFERENCES "core"."instituicoes" ("municipio_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "vinculos_analytics_institucionais_orgao_fkey"
        FOREIGN KEY ("municipio_id", "instituicao_id", "orgao_id")
        REFERENCES "core"."orgaos" ("municipio_id", "instituicao_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "vinculos_analytics_orgao_exige_instituicao"
        CHECK ("orgao_id" IS NULL OR "instituicao_id" IS NOT NULL),
    CONSTRAINT "vinculos_analytics_papel_escopo"
        CHECK (CASE "papel"
            WHEN 'COORDENADOR' THEN "orgao_id" IS NOT NULL
            WHEN 'GESTOR_ORGAO' THEN "orgao_id" IS NOT NULL
            WHEN 'AUDITOR_INSTITUCIONAL' THEN "instituicao_id" IS NOT NULL
            WHEN 'OUVIDOR' THEN "orgao_id" IS NULL
            WHEN 'GESTOR_MUNICIPAL' THEN "instituicao_id" IS NULL AND "orgao_id" IS NULL
        END)
);

CREATE INDEX "vinculos_analytics_institucionais_usuario_id_municipio_id_idx"
    ON "auth"."vinculos_analytics_institucionais" ("usuario_id", "municipio_id");

CREATE UNIQUE INDEX "vinculos_analytics_escopo_nao_revogado_key"
    ON "auth"."vinculos_analytics_institucionais"
        ("usuario_id", "municipio_id", "instituicao_id", "orgao_id", "papel") NULLS NOT DISTINCT
    WHERE "revogado_em" IS NULL;

COMMIT;
