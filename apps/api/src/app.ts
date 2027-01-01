import express, { Express } from "express";
import { CuentaServicio } from "./aplicacion/cuentaServicio.js";
import { GrupoServicio } from "./aplicacion/grupoServicio.js";
import { RepositorioCuenta } from "./dominio/cuenta.js";
import { RepositorioGrupo } from "./dominio/grupo.js";
import { RepositorioCuentaMemoria } from "./infraestructura/repositorioCuentaMemoria.js";
import { RepositorioGrupoMemoria } from "./infraestructura/repositorioGrupoMemoria.js";
import { crearRutasCuentas } from "./rutas/cuentasRutas.js";
import { crearRutasGrupos } from "./rutas/gruposRutas.js";

/** Comprueba que la base de datos responde; lanza un error si no hay conexión. */
export type VerificarBaseDatos = () => Promise<void>;

export function crearApp(
  repositorioGrupo: RepositorioGrupo = new RepositorioGrupoMemoria(),
  verificarBaseDatos?: VerificarBaseDatos,
  repositorioCuenta: RepositorioCuenta = new RepositorioCuentaMemoria()
): Express {
  const app = express();
  app.use(express.json());

  app.get("/api/health", async (_req, res) => {
    if (!verificarBaseDatos) {
      res.status(200).json({
        estado: "ok",
        mensaje: "API de SeñaCasa funcionando correctamente",
        baseDatos: "no configurada"
      });
      return;
    }

    try {
      await verificarBaseDatos();
      res.status(200).json({
        estado: "ok",
        mensaje: "API de SeñaCasa funcionando correctamente",
        baseDatos: "conectada"
      });
    } catch {
      res.status(503).json({
        estado: "error",
        mensaje: "La API no puede conectarse a la base de datos",
        baseDatos: "sin conexión"
      });
    }
  });

  const grupoServicio = new GrupoServicio(repositorioGrupo);
  app.use("/api/grupos", crearRutasGrupos(grupoServicio));

  const cuentaServicio = new CuentaServicio(repositorioCuenta);
  app.use("/api/cuentas", crearRutasCuentas(cuentaServicio));

  return app;
}
