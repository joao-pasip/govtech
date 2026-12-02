import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Demandas Populares',
  robots: { index: false, follow: false },
};

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      {/* Extensões do navegador podem acrescentar atributos ao body antes da hidratação. */}
      <body suppressHydrationWarning={process.env.NODE_ENV === 'development'}>
        <a className="pular-conteudo" href="#conteudo">Pular para o conteúdo</a>
        <header className="cabecalho">
          <div className="conteiner"><Link className="marca" href="/">Demandas Populares</Link></div>
        </header>
        <main className="conteiner" id="conteudo" tabIndex={-1}>{children}</main>
        <footer className="rodape"><div className="conteiner">Plataforma cívica independente</div></footer>
      </body>
    </html>
  );
}
