BEGIN;

ALTER TABLE "auth"."sessoes"
    DROP CONSTRAINT "sessoes_mfa_no_periodo",
    ADD CONSTRAINT "sessoes_mfa_no_periodo"
        CHECK ("mfa_verificada_em" >= "criada_em" - INTERVAL '15 minutes'
            AND "mfa_verificada_em" < "expira_em");

COMMIT;
