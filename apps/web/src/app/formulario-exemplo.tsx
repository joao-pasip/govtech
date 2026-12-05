'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { categoriasDemandas } from '../../../../packages/config/categorias-demandas';
import type { ResultadoExemplo } from './enviar-exemplo';

type Props = {
  enviar: (anterior: ResultadoExemplo, dados: FormData) => Promise<ResultadoExemplo>;
  categoriaInicial?: string;
  rotaDemandas: string;
};

export function FormularioExemplo({ enviar, categoriaInicial, rotaDemandas }: Props) {
  const [resultado, action, carregando] = useActionState(enviar, {});
  return (
    <section className="selecao cartao" aria-labelledby="registro-exemplo">
      <h2 id="registro-exemplo">Registrar relato de exemplo</h2>
      <p>Este formulário usa textos fictícios e salva o relato apenas na base local de demonstração.</p>
      {resultado.codigo ? (
        <div className="origem-catalogo" role="status">
          <strong>Relato pendente de moderação</strong>
          <p>Identificador da plataforma <span className="codigo-demanda">{resultado.codigo}</span></p>
          <Link className="cartao-link" href={`${rotaDemandas}/acompanhar?codigo=${resultado.codigo}`}>Acompanhar solicitação</Link>
        </div>
      ) : (
        <form className="filtro-indicador" action={action}>
          <label>Categoria
            <select name="categoria" defaultValue={categoriaInicial ?? ''} required>
              <option value="" disabled>Selecione uma categoria</option>
              {categoriasDemandas.map(({ slug, nome }) => <option key={slug} value={slug}>{nome}</option>)}
            </select>
          </label>
          <button type="submit" disabled={carregando}>{carregando ? 'Registrando…' : 'Registrar exemplo'}</button>
        </form>
      )}
      {resultado.erro && <p className="estado" role="alert">{resultado.erro}</p>}
      {!resultado.codigo && <Link className="cartao-link" href={`${rotaDemandas}/acompanhar`}>Consultar exemplo já enviado</Link>}
      <Link className="cartao-link" href={`${rotaDemandas}/meus-relatos`}>Meus relatos de exemplo</Link>
    </section>
  );
}
