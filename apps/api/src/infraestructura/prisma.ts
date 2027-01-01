import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

/**
 * Crea el cliente de Prisma conectado a PostgreSQL con el adaptador de `pg`.
 * La URL llega por la variable de entorno DATABASE_URL.
 */
export function crearClientePrisma(
  urlBaseDatos = process.env.DATABASE_URL
): PrismaClient {
  if (!urlBaseDatos) {
    throw new Error(
      "Falta la variable de entorno DATABASE_URL (revisa el archivo .env)"
    );
  }
  const adaptador = new PrismaPg({ connectionString: urlBaseDatos });
  return new PrismaClient({ adapter: adaptador });
}
