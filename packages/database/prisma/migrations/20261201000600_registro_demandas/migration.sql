BEGIN;
CREATE SCHEMA IF NOT EXISTS "citizen";

CREATE TYPE "citizen"."visibilidade_demanda" AS ENUM ('PENDENTE_MODERACAO', 'PUBLICADA', 'RESTRITA', 'REJEITADA', 'ARQUIVADA');
CREATE TYPE "citizen"."encaminhamento_demanda" AS ENUM ('NAO_ENCAMINHADA', 'ENCAMINHADA', 'RECEBIMENTO_CONFIRMADO', 'PROTOCOLO_OFICIAL_REGISTRADO', 'FALHA_ENCAMINHAMENTO');
CREATE TYPE "citizen"."atendimento_demanda" AS ENUM ('ABERTA', 'EM_TRIAGEM', 'ATRIBUIDA', 'EM_ATENDIMENTO', 'AGUARDANDO_INFORMACAO', 'CONCLUSAO_INFORMADA', 'RESOLVIDA_CONFIRMADA', 'REABERTA', 'ENCERRADA_SEM_RESOLUCAO');

CREATE TABLE "citizen"."demandas" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "codigo_publico" UUID NOT NULL DEFAULT gen_random_uuid(),
    "municipio_id" UUID NOT NULL,
    "autor_id" UUID NOT NULL,
    "categoria_id" UUID NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "visibilidade" "citizen"."visibilidade_demanda" NOT NULL DEFAULT 'PENDENTE_MODERACAO',
    "encaminhamento" "citizen"."encaminhamento_demanda" NOT NULL DEFAULT 'NAO_ENCAMINHADA',
    "atendimento" "citizen"."atendimento_demanda" NOT NULL DEFAULT 'ABERTA',
    "versao" INTEGER NOT NULL DEFAULT 1,
    "chave_registro" UUID NOT NULL,
    "hash_registro" CHAR(64) NOT NULL,
    "criada_em" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "demandas_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "demandas_municipio_id_fkey" FOREIGN KEY ("municipio_id") REFERENCES "core"."municipios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "demandas_autor_id_fkey" FOREIGN KEY ("autor_id") REFERENCES "auth"."usuarios" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "demandas_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "core"."categorias" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT "demandas_titulo_tamanho" CHECK (char_length(btrim("titulo")) BETWEEN 1 AND 120),
    CONSTRAINT "demandas_descricao_tamanho" CHECK (char_length(btrim("descricao")) BETWEEN 1 AND 5000),
    CONSTRAINT "demandas_versao_positiva" CHECK ("versao" > 0),
    CONSTRAINT "demandas_hash_registro_formato" CHECK ("hash_registro" ~ '^[0-9a-f]{64}$')
);

CREATE UNIQUE INDEX "demandas_municipio_id_codigo_publico_key" ON "citizen"."demandas" ("municipio_id", "codigo_publico");
CREATE UNIQUE INDEX "demandas_municipio_id_autor_id_chave_registro_key" ON "citizen"."demandas" ("municipio_id", "autor_id", "chave_registro");
CREATE INDEX "demandas_municipio_id_visibilidade_criada_em_id_idx" ON "citizen"."demandas" ("municipio_id", "visibilidade", "criada_em", "id");
COMMIT;
