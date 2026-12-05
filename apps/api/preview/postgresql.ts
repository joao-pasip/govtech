import { createHash } from 'node:crypto';
import { abrirCadastroMunicipalPublico } from '@demandas/database/municipios-publicos';
import { categoriasDemandas } from '../../../packages/config/categorias-demandas.ts';
import { criarClienteBanco } from '../../../packages/database/src/client.ts';
import { consultarApoioDoUsuario, definirApoioDoUsuario } from '../../../packages/database/src/apoio-demanda.ts';
import { registrarComentarioDoAutor } from '../../../packages/database/src/comentarios-demanda.ts';
import { consultarDemandaDoAutor, listarRelatosDoAutor, marcarAvisosDoAutorComoLidos } from '../../../packages/database/src/acompanhamento-demanda.ts';
import { registrarDemanda } from '../../../packages/database/src/registrar-demanda.ts';
import { moderarDemanda } from '../../../packages/database/src/moderar-demanda.ts';
import { listarComentariosPendentes, moderarComentario } from '../../../packages/database/src/moderar-comentario.ts';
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
const emailModerador = 'moderacao-demonstracao@example.test';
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
    await tx.usuario.upsert({
      where: { emailNormalizado: emailModerador },
      create: { emailNormalizado: emailModerador, nomeExibicao: 'Moderador sintético de demonstração' },
      update: {},
    });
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
      const demanda = await tx.demanda.upsert({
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
      const chave = { municipioId, demandaId: demanda.id, autorId: autor.id, chaveRegistro: codigoPublico };
      await tx.comentarioDemanda.upsert({
        where: { municipioId_demandaId_autorId_chaveRegistro: chave },
        create: { ...chave, texto: 'Comentário sintético: a descrição ajuda a localizar o problema.', visibilidade: 'PUBLICADO', criadoEm: criadaEm },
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
}, {
  comentar: (dados) => bancoEnvio.$transaction(async (tx) => {
    const usuario = await tx.usuario.findUnique({ where: { emailNormalizado: emailAutor }, select: { id: true } });
    if (!usuario) return 'NAO_AUTENTICADO';
    return registrarComentarioDoAutor(tx, {
      ...dados, usuarioId: usuario.id, texto: 'Comentário sintético: gostaria de acompanhar esta demanda.',
    });
  }),
  apoio: ({ municipioId, codigoPublico, ativo }) => bancoEnvio.$transaction(async (tx) => {
    const usuario = await tx.usuario.findUnique({ where: { emailNormalizado: emailAutor }, select: { id: true } });
    if (!usuario) return null;
    const dados = { municipioId, codigoPublico, usuarioId: usuario.id };
    if (ativo !== undefined && !await definirApoioDoUsuario(tx, { ...dados, ativo })) return null;
    return consultarApoioDoUsuario(tx, dados);
  }),
  listar: (dados) => bancoEnvio.$transaction(async (tx) => {
    if (!municipios.some(({ id }) => id === dados.municipioId)) return null;
    const autor = await tx.usuario.findUnique({ where: { emailNormalizado: emailAutor }, select: { id: true } });
    return autor ? listarRelatosDoAutor(tx, { ...dados, autorId: autor.id, somenteFormulario: true }) : null;
  }, { isolationLevel: 'RepeatableRead' }),
  consultar: (municipioId, codigoPublico) => bancoEnvio.$transaction(async (tx) => {
    const autor = await tx.usuario.findUnique({ where: { emailNormalizado: emailAutor }, select: { id: true } });
    return autor ? consultarDemandaDoAutor(tx, { autorId: autor.id, municipioId, codigoPublico, somenteFormulario: true }) : null;
  }, { isolationLevel: 'RepeatableRead' }),
  marcarLidos: (municipioId, codigoPublico) => bancoEnvio.$transaction(async (tx) => {
    const autor = await tx.usuario.findUnique({ where: { emailNormalizado: emailAutor }, select: { id: true } });
    if (autor) await marcarAvisosDoAutorComoLidos(tx, { autorId: autor.id, municipioId, codigoPublico, somenteFormulario: true });
  }),
}, {
  async listar(municipioId) {
    if (!municipios.some(({ id }) => id === municipioId)) return null;
    return bancoEnvio.demanda.findMany({
      where: { municipioId, autor: { emailNormalizado: emailAutor }, visibilidade: 'PENDENTE_MODERACAO', municipio: { status: 'ATIVO' } },
      select: { codigoPublico: true, titulo: true, criadaEm: true },
      orderBy: [{ criadaEm: 'asc' }, { id: 'asc' }],
      take: 50,
    });
  },
  async listarComentarios(municipioId) {
    if (!municipios.some(({ id }) => id === municipioId)) return null;
    const autor = await bancoEnvio.usuario.findUnique({ where: { emailNormalizado: emailAutor }, select: { id: true } });
    return autor ? listarComentariosPendentes(bancoEnvio, municipioId, autor.id) : null;
  },
  async decidirComentario(dados) {
    if (!municipios.some(({ id }) => id === dados.municipioId)) return 'NAO_ENCONTRADA';
    return bancoEnvio.$transaction(async (tx) => {
      const autor = await tx.usuario.findUniqueOrThrow({ where: { emailNormalizado: emailAutor }, select: { id: true } });
      const moderador = await tx.usuario.findUniqueOrThrow({ where: { emailNormalizado: emailModerador }, select: { id: true } });
      return moderarComentario(tx, { ...dados, autorId: autor.id, atorId: moderador.id });
    });
  },
  async decidir(dados) {
    if (!municipios.some(({ id }) => id === dados.municipioId)) return 'NAO_ENCONTRADA';
    return bancoEnvio.$transaction(async (tx) => {
      const autor = await tx.usuario.findUniqueOrThrow({ where: { emailNormalizado: emailAutor }, select: { id: true } });
      const moderador = await tx.usuario.findUniqueOrThrow({ where: { emailNormalizado: emailModerador }, select: { id: true } });
      return moderarDemanda(tx, { ...dados, autorId: autor.id, atorId: moderador.id });
    });
  },
});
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
