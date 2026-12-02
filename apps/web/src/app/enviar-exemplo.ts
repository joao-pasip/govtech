'use server';

import { categoriasDemandas } from '../../../../packages/config/categorias-demandas';
import { formatoCodigoPublico } from './demandas-publicas';

export type ResultadoExemplo = { codigo?: string; erro?: string };

export async function enviarExemplo(municipioId: string, chave: string, _anterior: ResultadoExemplo, form: FormData): Promise<ResultadoExemplo> {
  const categoria = form.get('categoria');
  if (process.env.NODE_ENV !== 'development' || !formatoCodigoPublico.test(municipioId)
    || !formatoCodigoPublico.test(chave) || !categoriasDemandas.some(({ slug }) => slug === categoria)) {
    return { erro: 'Escolha uma categoria válida para o exemplo.' };
  }

  try {
    const origem = new URL(process.env.CADASTRO_API_URL ?? 'http://127.0.0.1:3001');
    if (origem.origin !== 'http://127.0.0.1:3001') return { erro: 'Envio disponível apenas na prévia local.' };
    const resposta = await fetch(new URL(`/v1/preview/municipios/${municipioId}/demandas/${categoria}`, origem), {
      method: 'POST',
      headers: { 'Idempotency-Key': chave },
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (resposta.ok && resposta.headers.get('X-Demandas-Data-Source') === 'postgresql-preview') {
      const dados: unknown = await resposta.json();
      if (dados && typeof dados === 'object' && 'codigoPublico' in dados && typeof dados.codigoPublico === 'string'
        && formatoCodigoPublico.test(dados.codigoPublico)) return { codigo: dados.codigoPublico };
    }
  } catch {
    // O formulário continua disponível quando a API volta a responder.
  }
  return { erro: 'Não foi possível registrar o exemplo. Tente novamente.' };
}
