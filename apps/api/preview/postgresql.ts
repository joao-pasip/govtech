import { createHash } from 'node:crypto';
import { abrirCadastroMunicipalPublico } from '@demandas/database/municipios-publicos';
import { categoriasDemandas } from '../../../packages/config/categorias-demandas.ts';
import { criarClienteBanco } from '../../../packages/database/src/client.ts';
import { registrarDemanda } from '../../../packages/database/src/registrar-demanda.ts';
import { emitirSessao, revogarSessao } from '../../../packages/database/src/sessoes.ts';
import { criarServidor } from '../src/server.ts';
import { demandas, municipios } from './fixtures.ts';

const url = process.env.PREVIEW_DATABASE_URL;
const conexao = url ? new URL(url) : null;
if (process.env.NODE_ENV === 'production' || !conexao
  || conexao.protocol !== 'postgresql:' || conexao.hostname !== '127.0.0.1'
  || conexao.pathname !== '/demandas_previa_test' || conexao.search || conexao.hash) {
  throw new Error('Use PREVIEW_DATABASE_URL para o banco local demandas_previa_test.');
}
const porta = Number(process.env.PORT ?? '3001');
if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
  throw new Error('PORT precisa ser um número inteiro entre 1 e 65535.');
}

const banco = criarClienteBanco(conexao.href);
const emailAutor = 'demonstracao@example.test';
const extra = {
  municipioId: municipios[0].id,
  publicado: {
    codigoPublico: '00000000-0000-4000-8000-000000000199',
    titulo: 'Exemplo sintético: pedido de revisão de sinalização',
    categoria: categoriasDemandas[2],
    criadaEm: new Date('2026-11-27T15:00:00Z'),
  },
};
try {
  await banco.$transaction(async (tx) => {
    for (const municipio of municipios) {
      await tx.municipio.upsert({
        where: { id: municipio.id },
        create: { ...municipio, status: 'ATIVO' },
        update: {},
      });
    }
    await tx.categoria.createMany({ data: [...categoriasDemandas], skipDuplicates: true });
    const autor = await tx.usuario.upsert({
      where: { emailNormalizado: emailAutor },
      create: { emailNormalizado: emailAutor, nomeExibicao: 'Autor sintético de demonstração', status: 'ATIVO', verificadoEm: new Date() },
      update: { status: 'ATIVO', verificadoEm: new Date() },
    });
    const categorias = await tx.categoria.findMany({ where: { slug: { in: categoriasDemandas.map(({ slug }) => slug) } } });
    for (const { municipioId, publicado } of [...demandas, extra]) {
      const { codigoPublico, titulo, criadaEm } = publicado;
      const categoria = categorias.find(({ slug }) => slug === publicado.categoria.slug);
      if (!categoria) throw new Error('Categoria de demonstração ausente.');
      await tx.demanda.upsert({
        where: { municipioId_codigoPublico: { municipioId, codigoPublico } },
        create: {
          municipioId, codigoPublico, titulo, criadaEm, autorId: autor.id, categoriaId: categoria.id,
          descricao: 'Relato fictício para demonstração local.',
          chaveRegistro: codigoPublico,
          hashRegistro: createHash('sha256').update(codigoPublico).digest('hex'),
          visibilidade: 'PUBLICADA',
        },
        update: {},
      });
    }
  });
} finally {
  await banco.$disconnect();
}

const cadastro = abrirCadastroMunicipalPublico(conexao.href);
const bancoEnvio = criarClienteBanco(conexao.href);
const servidor = criarServidor(cadastro, async ({ municipioId, categoriaSlug, chaveRegistro, requestId }) => {
  const categoria = categoriasDemandas.find(({ slug }) => slug === categoriaSlug);
  if (!categoria || !municipios.some(({ id }) => id === municipioId)) return { status: 'INVALIDA' };
  return bancoEnvio.$transaction(async (tx) => {
    const autor = await tx.usuario.findUniqueOrThrow({ where: { emailNormalizado: emailAutor }, select: { id: true } });
    const sessao = await emitirSessao(tx, autor.id, new Date(Date.now() + 60_000));
    if (!sessao) return { status: 'NAO_AUTENTICADA' };
    const resultado = await registrarDemanda(tx, {
      token: sessao.token, chaveRegistro, requestId,
      entrada: {
        municipioId,
        categoriaSlug,
        titulo: `Exemplo sintético: ${categoria.nome}`,
        descricao: 'Relato fictício enviado pelo formulário de demonstração.',
      },
    });
    await revogarSessao(tx, sessao.token);
    return resultado;
  }, { isolationLevel: 'ReadCommitted' });
}, (municipioId, codigoPublico) => bancoEnvio.demanda.findFirst({
  where: {
    municipioId, codigoPublico,
    autor: { emailNormalizado: emailAutor },
    visibilidade: 'PENDENTE_MODERACAO',
  },
  select: { codigoPublico: true, titulo: true, criadaEm: true, visibilidade: true },
}));
servidor.prependListener('request', (_req, res) => {
  res.setHeader('X-Demandas-Data-Mode', 'synthetic-preview');
  res.setHeader('X-Demandas-Data-Source', 'postgresql-preview');
  res.setHeader('Cache-Control', 'no-store');
});
servidor.once('close', () => { void Promise.all([cadastro.fechar(), bancoEnvio.$disconnect()]); });
process.once('SIGINT', () => servidor.close());
process.once('SIGTERM', () => servidor.close());
servidor.listen(porta, '127.0.0.1', () => {
  console.log(`API de prévia PostgreSQL disponível em http://127.0.0.1:${porta}`);
});
