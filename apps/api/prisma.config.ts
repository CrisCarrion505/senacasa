import "dotenv/config";
import { defineConfig } from "prisma/config";

// La URL de la base de datos llega por la variable DATABASE_URL
// (archivo .env en local o docker-compose.yml en Docker).
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations"
  },
  datasource: {
    url: process.env.DATABASE_URL ?? ""
  }
});
