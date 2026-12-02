function dataValida(valor: string) {
  if (!/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T00:00:00Z`);
  return Number.isFinite(data.getTime()) && data.toISOString().slice(0, 10) === valor;
}

export function validarPeriodoDemandas(inicio: unknown, fim: unknown) {
  if (typeof inicio !== 'string' || typeof fim !== 'string' || !dataValida(inicio) || !dataValida(fim)) return null;
  const dias = (Date.parse(fim) - Date.parse(inicio)) / 86_400_000;
  return dias >= 0 && dias < 366 ? { inicio, fim } : null;
}
