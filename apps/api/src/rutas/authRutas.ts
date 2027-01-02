import { Request, Response, Router } from "express";
import { ZodError } from "zod";
import { AutenticacionServicio } from "../aplicacion/autenticacionServicio.js";
import { DemasiadosIntentosError } from "../dominio/bloqueoLogin.js";
import {
  CredencialesInvalidasError,
  CuentaDesactivadaError,
  ErrorDominioSesion,
  SesionNoValidaError
} from "../dominio/sesion.js";
import {
  establecerCookieSesion,
  extraerTokenSesion,
  limpiarCookieSesion
} from "./cookiesSesion.js";

export interface OpcionesRutasAuth {
  cookieSegura?: boolean;
}

function manejarErrorHttp(
  error: unknown,
  req: Request,
  res: Response,
  cookieSegura?: boolean
): void {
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

  if (error instanceof CredencialesInvalidasError) {
    res.status(401).json({ error: error.message });
    return;
  }

  if (error instanceof DemasiadosIntentosError) {
    res.setHeader("Retry-After", String(error.segundosRestantes));
    res.status(429).json({ error: error.message });
    return;
  }

  if (error instanceof CuentaDesactivadaError) {
    res.status(403).json({ error: error.message });
    return;
  }

  if (error instanceof SesionNoValidaError) {
    if (extraerTokenSesion(req)) {
      limpiarCookieSesion(req, res, cookieSegura);
    }
    res.status(401).json({ error: error.message });
    return;
  }

  if (error instanceof ErrorDominioSesion) {
    res.status(400).json({ error: error.message });
    return;
  }

  res.status(500).json({ error: "Error interno del servidor" });
}

export function crearRutasAuth(
  servicio: AutenticacionServicio,
  opciones: OpcionesRutasAuth = {}
): Router {
  const router = Router();

  router.post("/login", async (req, res) => {
    try {
      const resultado = await servicio.iniciarSesion(req.body);
      establecerCookieSesion(
        req,
        res,
        resultado.token,
        resultado.duracionMs,
        opciones.cookieSegura
      );
      res.status(200).json(resultado.usuario);
    } catch (error) {
      manejarErrorHttp(error, req, res, opciones.cookieSegura);
    }
  });

  router.post("/logout", async (req, res) => {
    try {
      const token = extraerTokenSesion(req);
      await servicio.cerrarSesion(token);
      limpiarCookieSesion(req, res, opciones.cookieSegura);
      res.status(200).json({ mensaje: "Sesión cerrada correctamente" });
    } catch (error) {
      manejarErrorHttp(error, req, res, opciones.cookieSegura);
    }
  });

  router.get("/me", async (req, res) => {
    try {
      const token = extraerTokenSesion(req);
      const usuario = await servicio.obtenerUsuarioAutenticado(token);
      res.status(200).json(usuario);
    } catch (error) {
      manejarErrorHttp(error, req, res, opciones.cookieSegura);
    }
  });

  return router;
}
