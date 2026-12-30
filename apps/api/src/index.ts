import "dotenv/config";
import { crearApp } from "./app.js";
import { AlmacenVideosDisco } from "./infraestructura/almacenVideosDisco.js";
import { crearClientePrisma } from "./infraestructura/prisma.js";
import { RepositorioBloqueoLoginPrisma } from "./infraestructura/repositorioBloqueoLoginPrisma.js";
import { RepositorioCuentaPrisma } from "./infraestructura/repositorioCuentaPrisma.js";
import { RepositorioLeccionPrisma } from "./infraestructura/repositorioLeccionPrisma.js";
import { RepositorioPerfilPrisma } from "./infraestructura/repositorioPerfilPrisma.js";
import { RepositorioSenaPrisma } from "./infraestructura/repositorioSenaPrisma.js";
import { RepositorioSesionPrisma } from "./infraestructura/repositorioSesionPrisma.js";
import { RepositorioUnidadPrisma } from "./infraestructura/repositorioUnidadPrisma.js";

const prisma = crearClientePrisma();
const repositorioCuenta = new RepositorioCuentaPrisma(prisma);
const repositorioSesion = new RepositorioSesionPrisma(prisma);
const repositorioBloqueoLogin = new RepositorioBloqueoLoginPrisma(prisma);
const repositorioPerfil = new RepositorioPerfilPrisma(prisma);
const repositorioSena = new RepositorioSenaPrisma(prisma);
const repositorioUnidad = new RepositorioUnidadPrisma(prisma);
const repositorioLeccion = new RepositorioLeccionPrisma(prisma);
const almacenVideos = new AlmacenVideosDisco(
  process.env.VIDEOS_DIR || "videos"
);
const app = crearApp(
  undefined,
  async () => {
    await prisma.$queryRaw`SELECT 1`;
  },
  repositorioCuenta,
  repositorioSesion,
  repositorioBloqueoLogin,
  repositorioPerfil,
  repositorioSena,
  repositorioUnidad,
  almacenVideos,
  repositorioLeccion
);
const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Servidor SeñaCasa ejecutándose en http://localhost:${PORT}`);
});
