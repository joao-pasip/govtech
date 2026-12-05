import type { Prisma } from '../generated/client.ts';
import { moderarDemanda, type motivosModeracao } from './moderar-demanda.ts';
import { duracaoMfaAdminMinutos } from './sessao-admin.ts';
import { hashTokenSessao } from './token-sessao.ts';
import { identificadorValido } from './validar-registro-demanda.ts';

export async function moderarDemandaAutenticada(
  tx: Prisma.TransactionClient,
  dados: {
    token: string;
    municipioId: string;
    codigoPublico: string;
    requestId: string;
    decisao: keyof typeof motivosModeracao;
    versaoEsperada: number;
  },
) {
  const { token, municipioId, codigoPublico, requestId, decisao, versaoEsperada } = dados;
  if (![municipioId, codigoPublico, requestId].every(identificadorValido)
    || !Number.isInteger(versaoEsperada) || versaoEsperada < 1 || versaoEsperada > 2_147_483_647
    || (decisao !== 'PUBLICADA' && decisao !== 'REJEITADA')) return 'INVALIDA';
  const acesso = await autorizarModeracaoMunicipal(tx, token, municipioId);
  if (!acesso) return 'NAO_AUTORIZADA';
  return moderarDemanda(tx, { municipioId, codigoPublico, requestId, decisao, versaoEsperada, atorId: acesso.atorId });
}

export async function autorizarModeracaoMunicipal(tx: Prisma.TransactionClient, token: string, municipioId: string) {
  if (!identificadorValido(municipioId)) return null;
  const hash = hashTokenSessao(token);
  if (!hash) return null;

  // Compartilha o bloqueio das linhas até o fim da transação que registra a decisão.
  const [acesso] = await tx.$queryRaw<{ atorId: string }[]>`
    SELECT usuario.id AS "atorId"
    FROM auth.sessoes AS sessao
    JOIN auth.usuarios AS usuario ON usuario.id = sessao.usuario_id
    JOIN auth.concessoes_moderacao_municipais AS concessao ON concessao.usuario_id = usuario.id
    JOIN core.municipios AS municipio ON municipio.id = concessao.municipio_id
    WHERE sessao.token_hash = ${hash}
      AND sessao.revogada_em IS NULL
      AND sessao.expira_em > statement_timestamp()
      AND sessao.mfa_verificada_em <= statement_timestamp()
      AND sessao.mfa_verificada_em > statement_timestamp() - ${duracaoMfaAdminMinutos} * INTERVAL '1 minute'
      AND usuario.status = 'ATIVO'
      AND usuario.verificado_em <= statement_timestamp()
      AND municipio.id = ${municipioId}::uuid
      AND municipio.status = 'ATIVO'
      AND concessao.concedida_em <= statement_timestamp()
      AND concessao.revogada_em IS NULL
      AND (concessao.expira_em IS NULL OR concessao.expira_em > statement_timestamp())
    FOR SHARE OF sessao, usuario, concessao, municipio
  `;
  return acesso ?? null;
}
