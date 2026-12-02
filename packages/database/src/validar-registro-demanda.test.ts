import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validarRegistroDemanda } from './validar-registro-demanda.ts';

const entrada = {
  municipioId: '01234567-89AB-4DEF-8123-456789ABCDEF',
  categoriaSlug: 'vias-publicas',
  titulo: '  Buraco na via  ',
  descricao: '  Há um buraco perto do cruzamento.  ',
};

test('valida município, categoria e conteúdo textual de uma demanda', () => {
  assert.deepEqual(validarRegistroDemanda(entrada), {
    ...entrada, municipioId: entrada.municipioId.toLowerCase(),
    titulo: entrada.titulo.trim(), descricao: entrada.descricao.trim(),
  });
  assert.ok(validarRegistroDemanda({ ...entrada, titulo: '🚧'.repeat(120), descricao: 'a'.repeat(5000) }));
  for (const alteracao of [
    { municipioId: 'amargosa' }, { categoriaSlug: '../categoria' },
    { titulo: '🚧'.repeat(121) }, { descricao: 'a'.repeat(5001) },
    { descricao: '   ' }, { titulo: 'a\0b' }, { titulo: '\ud800' },
  ]) {
    assert.equal(validarRegistroDemanda({ ...entrada, ...alteracao }), null);
  }
  assert.equal(validarRegistroDemanda(null), null);
});
