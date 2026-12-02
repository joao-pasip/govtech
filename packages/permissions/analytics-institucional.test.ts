import assert from 'node:assert/strict';
import { test } from 'node:test';
import { podeLerAnalyticsInstitucional, type VinculoAnalytics } from './analytics-institucional.ts';

const escopo = { tipo: 'orgao', instituicaoId: 'instituicao-a', orgaoId: 'orgao-a' } as const;
const vinculo: VinculoAnalytics = {
  usuarioId: 'usuario-a',
  municipioId: 'municipio-a',
  papel: 'COORDENADOR',
  escopo,
  ativo: true,
  verificado: true,
  expiraEm: null,
};
const pedido = { usuarioId: 'usuario-a', municipioId: 'municipio-a', escopo, vinculo };

test('autoriza analytics agregado do órgão com vínculo válido e explícito', () => {
  assert.equal(podeLerAnalyticsInstitucional(pedido), true);
  const municipal = { tipo: 'municipio' } as const;
  assert.equal(podeLerAnalyticsInstitucional({
    ...pedido,
    escopo: municipal,
    vinculo: { ...vinculo, papel: 'GESTOR_MUNICIPAL', escopo: municipal },
  }), true);
});

test('bloqueia outro município, instituição, órgão ou usuário e elevação de escopo', () => {
  assert.equal(podeLerAnalyticsInstitucional({ ...pedido, municipioId: 'municipio-b' }), false);
  assert.equal(podeLerAnalyticsInstitucional({ ...pedido, usuarioId: 'usuario-b' }), false);
  assert.equal(podeLerAnalyticsInstitucional({ ...pedido, escopo: { ...escopo, instituicaoId: 'instituicao-b' } }), false);
  assert.equal(podeLerAnalyticsInstitucional({ ...pedido, escopo: { ...escopo, orgaoId: 'orgao-b' } }), false);
  const municipal = { tipo: 'municipio' } as const;
  assert.equal(podeLerAnalyticsInstitucional({ ...pedido, escopo: municipal }), false);
  assert.equal(podeLerAnalyticsInstitucional({
    ...pedido, escopo: municipal, vinculo: { ...vinculo, escopo: municipal },
  }), false);
});

test('bloqueia vínculo ausente, suspenso, expirado ou não verificado', () => {
  const agora = new Date('2026-12-01T00:00:00Z');
  for (const invalido of [
    null,
    { ...vinculo, ativo: false },
    { ...vinculo, verificado: false },
    { ...vinculo, expiraEm: agora },
    { ...vinculo, expiraEm: new Date('invalid') },
  ]) {
    assert.equal(podeLerAnalyticsInstitucional({ ...pedido, agora, vinculo: invalido }), false);
  }
});
