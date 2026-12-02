BEGIN;

CREATE SCHEMA IF NOT EXISTS "auth";
CREATE TYPE "auth"."status_usuario" AS ENUM ('PENDENTE', 'ATIVO', 'SUSPENSO');

CREATE TABLE "auth"."usuarios" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email_normalizado" TEXT NOT NULL,
    "nome_exibicao" TEXT NOT NULL,
    "status" "auth"."status_usuario" NOT NULL DEFAULT 'PENDENTE',
    "verificado_em" TIMESTAMPTZ(3),
    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "usuarios_email_normalizado_formato"
        CHECK ("email_normalizado" <> '' AND "email_normalizado" = lower(btrim("email_normalizado")))
);
CREATE UNIQUE INDEX "usuarios_email_normalizado_key" ON "auth"."usuarios" ("email_normalizado");

CREATE TABLE "auth"."identidades" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "usuario_id" UUID NOT NULL,
    "provedor" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    CONSTRAINT "identidades_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "identidades_usuario_id_fkey"
        FOREIGN KEY ("usuario_id") REFERENCES "auth"."usuarios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "identidades_provedor_subject_key" ON "auth"."identidades" ("provedor", "subject");
CREATE INDEX "identidades_usuario_id_idx" ON "auth"."identidades" ("usuario_id");

CREATE TABLE "auth"."sessoes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "usuario_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "criada_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expira_em" TIMESTAMPTZ(3) NOT NULL,
    "revogada_em" TIMESTAMPTZ(3),
    CONSTRAINT "sessoes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sessoes_usuario_id_fkey"
        FOREIGN KEY ("usuario_id") REFERENCES "auth"."usuarios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "sessoes_hash_formato" CHECK ("token_hash" ~ '^[0-9a-f]{64}$'),
    CONSTRAINT "sessoes_expiracao" CHECK ("expira_em" > "criada_em"),
    CONSTRAINT "sessoes_revogacao" CHECK ("revogada_em" >= "criada_em")
);
CREATE UNIQUE INDEX "sessoes_token_hash_key" ON "auth"."sessoes" ("token_hash");
CREATE INDEX "sessoes_usuario_id_idx" ON "auth"."sessoes" ("usuario_id");
CREATE INDEX "sessoes_expira_em_idx" ON "auth"."sessoes" ("expira_em");

COMMIT;
