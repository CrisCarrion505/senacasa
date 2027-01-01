import "dotenv/config";
import { crearApp } from "./app.js";
import { crearClientePrisma } from "./infraestructura/prisma.js";
import { RepositorioCuentaPrisma } from "./infraestructura/repositorioCuentaPrisma.js";
import { RepositorioSesionPrisma } from "./infraestructura/repositorioSesionPrisma.js";

const prisma = crearClientePrisma();
const repositorioCuenta = new RepositorioCuentaPrisma(prisma);
const repositorioSesion = new RepositorioSesionPrisma(prisma);
const app = crearApp(
  undefined,
  async () => {
    await prisma.$queryRaw`SELECT 1`;
  },
  repositorioCuenta,
  repositorioSesion
);
const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Servidor SeñaCasa ejecutándose en http://localhost:${PORT}`);
});
