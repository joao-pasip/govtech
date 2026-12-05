import { criarServidor } from './server.ts';
import { validarOrigemAdmin } from './moderacao-http.ts';

const porta = Number(process.env.PORT ?? '3001');
if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
  throw new Error('PORT precisa ser um número inteiro entre 1 e 65535.');
}

const urlBanco = process.env.DATABASE_URL;
const origemAdmin = process.env.ADMIN_ORIGIN ? validarOrigemAdmin(process.env.ADMIN_ORIGIN) : undefined;
const origemPortal = process.env.PORTAL_ORIGIN ? validarOrigemAdmin(process.env.PORTAL_ORIGIN, 'PORTAL_ORIGIN') : undefined;
const cadastro = urlBanco
  ? (await import('@demandas/database/municipios-publicos')).abrirCadastroMunicipalPublico(urlBanco)
  : undefined;
const operacao = urlBanco && origemAdmin
  ? (await import('@demandas/database/moderacao')).abrirModeracao(urlBanco)
  : undefined;
const moderacao = operacao && origemAdmin ? { ...operacao, origem: origemAdmin } : undefined;
const portal = urlBanco && origemPortal
  ? (await import('@demandas/database/participacao')).abrirParticipacao(urlBanco)
  : undefined;
const participacao = portal && origemPortal ? { ...portal, origem: origemPortal } : undefined;
const servidor = criarServidor(cadastro, undefined, undefined, undefined, moderacao, participacao);
servidor.once('close', () => { void Promise.all([cadastro?.fechar(), operacao?.fechar(), portal?.fechar()]); });
process.once('SIGINT', () => servidor.close());
process.once('SIGTERM', () => servidor.close());

servidor.listen(porta, '127.0.0.1', () => {
  console.log(`API disponível em http://127.0.0.1:${porta}`);
});
