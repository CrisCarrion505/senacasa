import "dotenv/config";
import { crearApp } from "./app.js";
import { crearClientePrisma } from "./infraestructura/prisma.js";
import { RepositorioBloqueoLoginPrisma } from "./infraestructura/repositorioBloqueoLoginPrisma.js";
import { RepositorioCuentaPrisma } from "./infraestructura/repositorioCuentaPrisma.js";
import { RepositorioPerfilPrisma } from "./infraestructura/repositorioPerfilPrisma.js";
import { RepositorioSesionPrisma } from "./infraestructura/repositorioSesionPrisma.js";

const prisma = crearClientePrisma();
const repositorioCuenta = new RepositorioCuentaPrisma(prisma);
const repositorioSesion = new RepositorioSesionPrisma(prisma);
const repositorioBloqueoLogin = new RepositorioBloqueoLoginPrisma(prisma);
const repositorioPerfil = new RepositorioPerfilPrisma(prisma);
const app = crearApp(
  undefined,
  async () => {
    await prisma.$queryRaw`SELECT 1`;
  },
  repositorioCuenta,
  repositorioSesion,
  repositorioBloqueoLogin,
  repositorioPerfil
);
const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Servidor SeñaCasa ejecutándose en http://localhost:${PORT}`);
});
