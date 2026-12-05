export function validarFiltroMunicipal(query: URLSearchParams) {
  const campos = new Set<string>();
  for (const chave of query.keys()) {
    if (!['uf', 'pagina', 'limite'].includes(chave) || campos.has(chave)) return null;
    campos.add(chave);
  }
  const uf = query.get('uf');
  if (uf !== null && (uf.length !== 2 || !/^[A-Za-z]{2}$/.test(uf))) return null;
  const paginacao = validarPaginacao(query);
  return paginacao && { uf: uf?.toUpperCase(), ...paginacao };
}

export function validarFiltroDemandas(query: URLSearchParams) {
  for (const campo of query.keys()) {
    if (!['categoria', 'pagina', 'limite'].includes(campo) || query.getAll(campo).length > 1) return null;
  }
  const categoria = query.get('categoria');
  if (categoria !== null && (categoria.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(categoria))) return null;
  const paginacao = validarPaginacao(query);
  return paginacao && { categoria: categoria ?? undefined, ...paginacao };
}

export function validarPaginacao(query: URLSearchParams) {
  const pagina = query.get('pagina') ?? '1';
  const limite = query.get('limite') ?? '20';
  if (!/^[1-9][0-9]{0,3}$/.test(pagina) || Number(pagina) > 1000) return null;
  if (!/^[1-9][0-9]{0,2}$/.test(limite) || Number(limite) > 100) return null;
  return { pagina: Number(pagina), limite: Number(limite) };
}
