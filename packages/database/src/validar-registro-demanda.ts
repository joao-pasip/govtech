const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function texto(valor: unknown, limite: number) {
  if (typeof valor !== 'string' || /[\u0000\p{Surrogate}]/u.test(valor)) return null;
  const normalizado = valor.trim();
  if (!normalizado || Array.from(normalizado).length > limite) return null;
  return normalizado;
}

export function validarRegistroDemanda(valor: unknown) {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) return null;
  const { municipioId, categoriaSlug, titulo, descricao } = valor as Record<string, unknown>;
  if (typeof municipioId !== 'string' || !uuid.test(municipioId)) return null;
  if (typeof categoriaSlug !== 'string' || categoriaSlug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(categoriaSlug)) return null;
  const tituloValido = texto(titulo, 120);
  const descricaoValida = texto(descricao, 5000);
  if (!tituloValido || !descricaoValida) return null;
  return { municipioId: municipioId.toLowerCase(), categoriaSlug, titulo: tituloValido, descricao: descricaoValida };
}

export function identificadorValido(valor: string) {
  return uuid.test(valor);
}
