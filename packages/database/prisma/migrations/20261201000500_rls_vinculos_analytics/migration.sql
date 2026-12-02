BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'demandas_analytics_leitura') THEN
        CREATE ROLE demandas_analytics_leitura NOLOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION NOBYPASSRLS;
    END IF;
    IF EXISTS (
        SELECT FROM pg_roles
        WHERE rolname = 'demandas_analytics_leitura'
          AND (rolcanlogin OR rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls)
    ) THEN
        RAISE EXCEPTION 'O papel demandas_analytics_leitura possui privilégios incompatíveis';
    END IF;
END
$$;

GRANT USAGE ON SCHEMA "auth" TO demandas_analytics_leitura;
GRANT SELECT ON "auth"."vinculos_analytics_institucionais" TO demandas_analytics_leitura;

ALTER TABLE "auth"."vinculos_analytics_institucionais" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "vinculos_analytics_leitura_escopada"
    ON "auth"."vinculos_analytics_institucionais"
    FOR SELECT TO demandas_analytics_leitura
    USING (
        "municipio_id"::text = current_setting('app.municipio_id', true)
        AND "usuario_id"::text = current_setting('app.usuario_id', true)
        AND "revogado_em" IS NULL
        AND "verificado_em" <= statement_timestamp()
        AND ("expira_em" IS NULL OR "expira_em" > statement_timestamp())
    );

COMMIT;
