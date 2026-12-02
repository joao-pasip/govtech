import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/client.ts';

export function criarClienteBanco(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error('Defina DATABASE_URL.');
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}
