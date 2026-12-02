import { criarServidor } from './server.ts';

const porta = Number(process.env.PORT ?? '3001');
if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
  throw new Error('PORT precisa ser um número inteiro entre 1 e 65535.');
}

const urlBanco = process.env.DATABASE_URL;
const cadastro = urlBanco
  ? (await import('@demandas/database/municipios-publicos')).abrirCadastroMunicipalPublico(urlBanco)
  : undefined;
const servidor = criarServidor(cadastro);
servidor.once('close', () => { void cadastro?.fechar(); });
process.once('SIGINT', () => servidor.close());
process.once('SIGTERM', () => servidor.close());

servidor.listen(porta, '127.0.0.1', () => {
  console.log(`API disponível em http://127.0.0.1:${porta}`);
});
