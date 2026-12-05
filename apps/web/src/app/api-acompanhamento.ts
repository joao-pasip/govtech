import { formatoCodigoPublico } from './demandas-publicas';

export async function requisitarApiAcompanhamento(
  municipioId: string,
  consulta: { pagina: number } | { codigo: string; marcar?: boolean }
    | { codigo: string; recurso: 'apoio'; ativo?: boolean }
    | { codigo: string; recurso: 'comentario'; chave: string },
) {
  if (process.env.NODE_ENV !== 'development' || !formatoCodigoPublico.test(municipioId)) return null;
  if ('codigo' in consulta && !formatoCodigoPublico.test(consulta.codigo)) return null;

  try {
    const origem = new URL(process.env.CADASTRO_API_URL ?? 'http://127.0.0.1:3001');
    if (origem.origin !== 'http://127.0.0.1:3001') return null;
    let metodo = 'GET';
    let headers: HeadersInit | undefined;
    let caminho: string;
    if ('pagina' in consulta) {
      caminho = `enviadas?pagina=${consulta.pagina}`;
    } else if ('recurso' in consulta && consulta.recurso === 'comentario') {
      if (!formatoCodigoPublico.test(consulta.chave)) return null;
      caminho = `${consulta.codigo}/comentarios`;
      metodo = 'POST';
      headers = { 'Idempotency-Key': consulta.chave };
    } else if ('recurso' in consulta) {
      caminho = `${consulta.codigo}/apoio`;
      if (consulta.ativo !== undefined) metodo = consulta.ativo ? 'PUT' : 'DELETE';
    } else {
      caminho = `${consulta.codigo}/acompanhar${consulta.marcar ? '/ler' : ''}`;
      if (consulta.marcar) metodo = 'POST';
    }
    const url = new URL(`/v1/preview/municipios/${municipioId}/demandas/${caminho}`, origem);
    const resposta = await fetch(url, { method: metodo, headers, cache: 'no-store', signal: AbortSignal.timeout(2000) });
    return resposta.headers.get('X-Demandas-Data-Source') === 'postgresql-preview' ? resposta : null;
  } catch {
    return null;
  }
}
