BEGIN;
CREATE TYPE "citizen"."visibilidade_comentario" AS ENUM (
    'PENDENTE_MODERACAO', 'PUBLICADO', 'RESTRITO', 'REJEITADO'
);
CREATE TABLE "citizen"."comentarios_demanda" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "municipio_id" UUID NOT NULL,
    "demanda_id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "texto" TEXT NOT NULL,
    "visibilidade" "citizen"."visibilidade_comentario" NOT NULL DEFAULT 'PENDENTE_MODERACAO',
    "chave_registro" UUID NOT NULL,
    "criado_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "comentarios_demanda_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "comentarios_demanda_municipio_id_demanda_id_fkey"
        FOREIGN KEY ("municipio_id", "demanda_id") REFERENCES "citizen"."demandas" ("municipio_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "comentarios_demanda_autor_id_fkey"
        FOREIGN KEY ("autor_id") REFERENCES "auth"."usuarios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "comentarios_demanda_texto_tamanho" CHECK (char_length(btrim("texto")) BETWEEN 1 AND 1000)
);
CREATE UNIQUE INDEX "comentario_demanda_chave_escopada_key"
    ON "citizen"."comentarios_demanda" ("municipio_id", "demanda_id", "autor_id", "chave_registro");
CREATE INDEX "comentario_demanda_visibilidade_data_idx"
    ON "citizen"."comentarios_demanda" ("municipio_id", "demanda_id", "visibilidade", "criado_em", "id");
COMMIT;
