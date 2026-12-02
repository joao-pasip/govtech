import { semearCatalogo } from './catalogo.ts';
import { criarClienteBanco } from './client.ts';

const banco = criarClienteBanco();
try {
  await semearCatalogo(banco);
  console.log('Catálogo inicial carregado.');
} finally {
  await banco.$disconnect();
}
