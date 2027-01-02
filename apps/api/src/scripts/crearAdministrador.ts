/**
 * Crea el primer administrador de SeñaCasa (T-31, SCRUM-84).
 *
 * Lee ADMIN_NOMBRE, ADMIN_CORREO y ADMIN_CLAVE del entorno. En Docker:
 *   docker compose exec -e ADMIN_NOMBRE=... -e ADMIN_CORREO=... -e ADMIN_CLAVE=... \
 *     api node dist/scripts/crearAdministrador.js
 *
 * Este archivo solo conecta Prisma; la lógica está en aplicacion/administradorInicial.ts.
 */
import "dotenv/config";
import { ejecutarSeedAdministrador } from "../aplicacion/administradorInicial.js";
import { crearClientePrisma } from "../infraestructura/prisma.js";
import { RepositorioCuentaPrisma } from "../infraestructura/repositorioCuentaPrisma.js";

async function principal(): Promise<number> {
  const prisma = crearClientePrisma();
  try {
    return await ejecutarSeedAdministrador(
      new RepositorioCuentaPrisma(prisma),
      process.env,
      console
    );
  } finally {
    await prisma.$disconnect();
  }
}

principal()
  .then((codigo) => {
    process.exitCode = codigo;
  })
  .catch((error: unknown) => {
    // Por ejemplo, falta DATABASE_URL.
    const detalle = error instanceof Error ? error.message : String(error);
    console.error(`No se pudo ejecutar el seed: ${detalle}`);
    process.exitCode = 1;
  });
