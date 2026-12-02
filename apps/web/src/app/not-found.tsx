import Link from 'next/link';

export default function PaginaNaoEncontrada() {
  return (
    <section className="abertura" aria-labelledby="titulo">
      <h1 id="titulo">Página indisponível</h1>
      <p>Confira o endereço ou volte ao início para escolher um município.</p>
      <nav className="atalhos" aria-label="Navegação do portal">
        <Link href="/">Voltar ao início</Link>
      </nav>
    </section>
  );
}
