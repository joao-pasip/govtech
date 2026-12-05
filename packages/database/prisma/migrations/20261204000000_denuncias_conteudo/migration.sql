BEGIN;
CREATE TYPE citizen.motivo_denuncia AS ENUM ('DADOS_PESSOAIS', 'ABUSO', 'SPAM', 'FORA_DO_ESCOPO');
CREATE TYPE citizen.estado_denuncia AS ENUM ('PENDENTE', 'PROCEDENTE', 'ARQUIVADA');
CREATE UNIQUE INDEX comentarios_demanda_municipio_id_demanda_id_id_key
  ON citizen.comentarios_demanda (municipio_id, demanda_id, id);

CREATE TABLE citizen.denuncias_conteudo (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  municipio_id UUID NOT NULL,
  demanda_id UUID NOT NULL,
  comentario_id UUID,
  denunciante_id UUID NOT NULL,
  motivo citizen.motivo_denuncia NOT NULL,
  estado citizen.estado_denuncia NOT NULL DEFAULT 'PENDENTE',
  criada_em TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revisada_em TIMESTAMPTZ(3),
  CONSTRAINT denuncias_conteudo_municipio_id_demanda_id_fkey
    FOREIGN KEY (municipio_id, demanda_id) REFERENCES citizen.demandas (municipio_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT denuncias_conteudo_municipio_id_demanda_id_comentario_id_fkey
    FOREIGN KEY (municipio_id, demanda_id, comentario_id) REFERENCES citizen.comentarios_demanda (municipio_id, demanda_id, id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT denuncias_conteudo_denunciante_id_fkey
    FOREIGN KEY (denunciante_id) REFERENCES auth.usuarios (id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT denuncia_estado_revisao CHECK ((estado = 'PENDENTE') = (revisada_em IS NULL))
);
CREATE UNIQUE INDEX denuncia_pendente_por_autor_alvo
  ON citizen.denuncias_conteudo (municipio_id, demanda_id, comentario_id, denunciante_id)
  NULLS NOT DISTINCT WHERE estado = 'PENDENTE';
CREATE INDEX denuncias_conteudo_municipio_id_estado_criada_em_id_idx
  ON citizen.denuncias_conteudo (municipio_id, estado, criada_em, id);
COMMIT;
