import express, { Express } from "express";
import { GrupoServicio } from "./aplicacion/grupoServicio.js";
import { RepositorioGrupo } from "./dominio/grupo.js";
import { RepositorioGrupoMemoria } from "./infraestructura/repositorioGrupoMemoria.js";
import { crearRutasGrupos } from "./rutas/gruposRutas.js";

export function crearApp(
  repositorioGrupo: RepositorioGrupo = new RepositorioGrupoMemoria()
): Express {
  const app = express();
  app.use(express.json());

  app.get("/api/health", (_req, res) => {
    res.status(200).json({
      estado: "ok",
      mensaje: "API de SeñaCasa funcionando correctamente"
    });
  });

  const grupoServicio = new GrupoServicio(repositorioGrupo);
  app.use("/api/grupos", crearRutasGrupos(grupoServicio));

  return app;
}
