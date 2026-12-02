BEGIN;

CREATE SCHEMA IF NOT EXISTS "core";

CREATE TYPE "core"."status_municipio" AS ENUM ('RASCUNHO', 'ATIVO', 'SUSPENSO');

CREATE TABLE "core"."municipios" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "codigo_ibge" VARCHAR(7) NOT NULL,
    "nome" TEXT NOT NULL,
    "uf" VARCHAR(2) NOT NULL,
    "slug" TEXT NOT NULL,
    "fuso" TEXT NOT NULL,
    "status" "core"."status_municipio" NOT NULL DEFAULT 'RASCUNHO',
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "municipios_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "municipios_codigo_ibge_formato" CHECK ("codigo_ibge" ~ '^[0-9]{7}$'),
    CONSTRAINT "municipios_uf_formato" CHECK ("uf" ~ '^[A-Z]{2}$')
);

CREATE UNIQUE INDEX "municipios_codigo_ibge_key" ON "core"."municipios" ("codigo_ibge");
CREATE UNIQUE INDEX "municipios_uf_slug_key" ON "core"."municipios" ("uf", "slug");

CREATE TABLE "core"."municipio_configuracoes" (
    "municipio_id" UUID NOT NULL,
    "idioma" TEXT NOT NULL DEFAULT 'pt-BR',
    "versao" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "municipio_configuracoes_pkey" PRIMARY KEY ("municipio_id"),
    CONSTRAINT "municipio_configuracoes_municipio_id_fkey"
        FOREIGN KEY ("municipio_id") REFERENCES "core"."municipios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE TABLE "core"."categorias" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "slug" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ativa" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "categorias_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "categorias_slug_key" ON "core"."categorias" ("slug");

CREATE TABLE "core"."instituicoes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "municipio_id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "instituicoes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "instituicoes_municipio_id_fkey"
        FOREIGN KEY ("municipio_id") REFERENCES "core"."municipios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "instituicoes_municipio_id_id_key" ON "core"."instituicoes" ("municipio_id", "id");

CREATE TABLE "core"."orgaos" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "municipio_id" UUID NOT NULL,
    "instituicao_id" UUID NOT NULL,
    "nome" TEXT NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "orgaos_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "orgaos_municipio_id_instituicao_id_fkey"
        FOREIGN KEY ("municipio_id", "instituicao_id")
        REFERENCES "core"."instituicoes" ("municipio_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE UNIQUE INDEX "orgaos_municipio_id_id_key" ON "core"."orgaos" ("municipio_id", "id");
CREATE INDEX "orgaos_municipio_id_instituicao_id_idx" ON "core"."orgaos" ("municipio_id", "instituicao_id");

COMMIT;
