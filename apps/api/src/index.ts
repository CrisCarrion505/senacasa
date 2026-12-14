import "dotenv/config";
import { crearApp } from "./app.js";
import { crearClientePrisma } from "./infraestructura/prisma.js";

const prisma = crearClientePrisma();
const app = crearApp(undefined, async () => {
  await prisma.$queryRaw`SELECT 1`;
});
const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Servidor SeñaCasa ejecutándose en http://localhost:${PORT}`);
});
