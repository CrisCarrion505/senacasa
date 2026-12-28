import { Request, Response, Router } from "express";
import { ZodError } from "zod";
import { PerfilServicio } from "../aplicacion/perfilServicio.js";
import {
  ApodoDuplicadoError,
  ErrorDominioPerfil,
  LimitePerfilesAlcanzadoError,
  PerfilNoEncontradoError
} from "../dominio/perfil.js";
import { SesionNoValidaError } from "../dominio/sesion.js";
import { SolicitudAutenticada } from "./middlewareAuth.js";

function obtenerCuentaIdDeSesion(req: Request): string {
  const usuario = (req as SolicitudAutenticada).usuario;
  if (!usuario) {
    throw new SesionNoValidaError();
  }
  return usuario.id;
}

function manejarErrorHttp(error: unknown, res: Response): void {
  if (error instanceof ZodError) {
    res.status(400).json({
      error: "Datos de entrada inválidos",
      detalles: error.issues.map((issue) => ({
        campo: issue.path.map(String).join("."),
        mensaje: issue.message
      }))
    });
    return;
  }

  if (error instanceof SesionNoValidaError) {
    res.status(401).json({ error: error.message });
    return;
  }

  if (error instanceof PerfilNoEncontradoError) {
    res.status(404).json({ error: error.message });
    return;
  }

  if (error instanceof ApodoDuplicadoError) {
    res.status(409).json({
      error: error.message,
      detalles: [{ campo: "apodo", mensaje: error.message }]
    });
    return;
  }

  if (error instanceof LimitePerfilesAlcanzadoError) {
    res.status(409).json({ error: error.message });
    return;
  }

  if (error instanceof ErrorDominioPerfil) {
    res.status(400).json({ error: error.message });
    return;
  }

  res.status(500).json({ error: "Error interno del servidor" });
}

export function crearRutasPerfiles(servicio: PerfilServicio): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    try {
      const cuentaId = obtenerCuentaIdDeSesion(req);
      const resultado = await servicio.listarPerfiles(cuentaId);
      res.status(200).json(resultado);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.post("/", async (req, res) => {
    try {
      const cuentaId = obtenerCuentaIdDeSesion(req);
      const perfil = await servicio.crearPerfil(cuentaId, req.body);
      res.status(201).json(perfil);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.patch("/:id", async (req, res) => {
    try {
      const cuentaId = obtenerCuentaIdDeSesion(req);
      const perfil = await servicio.editarPerfil(
        cuentaId,
        String(req.params.id),
        req.body
      );
      res.status(200).json(perfil);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.delete("/:id", async (req, res) => {
    try {
      const cuentaId = obtenerCuentaIdDeSesion(req);
      await servicio.eliminarPerfil(cuentaId, String(req.params.id));
      res.status(200).json({ mensaje: "Perfil eliminado correctamente" });
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  return router;
}
