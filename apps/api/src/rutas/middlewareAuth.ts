import { NextFunction, Request, RequestHandler, Response } from "express";
import {
  AccesoDenegadoError,
  ResolvedorSesion,
  verificarRolPermitido
} from "../dominio/autorizacion.js";
import { RolCuenta } from "../dominio/cuenta.js";
import { SesionNoValidaError, UsuarioAutenticado } from "../dominio/sesion.js";
import { extraerTokenSesion, limpiarCookieSesion } from "./cookiesSesion.js";

export interface SolicitudAutenticada extends Request {
  usuario?: UsuarioAutenticado;
}

export interface OpcionesMiddlewareAuth {
  cookieSegura?: boolean;
}

export interface MiddlewareAutorizacion {
  requiereAutenticacion: RequestHandler;
  requiereRol: (...rolesPermitidos: RolCuenta[]) => RequestHandler;
}

/**
 * Fábrica de middlewares de autenticación y autorización por rol (Chain of Responsibility + DIP).
 * - Sin sesión válida / expirada / cuenta desactivada -> 401
 * - Sesión válida con rol no autorizado -> 403
 */
export function crearMiddlewareAutorizacion(
  resolvedorSesion: ResolvedorSesion,
  opciones: OpcionesMiddlewareAuth = {}
): MiddlewareAutorizacion {
  function requiereRol(...rolesPermitidos: RolCuenta[]): RequestHandler {
    return async (
      req: Request,
      res: Response,
      next: NextFunction
    ): Promise<void> => {
      try {
        const token = extraerTokenSesion(req);
        const usuario = await resolvedorSesion.obtenerUsuarioAutenticado(token);
        verificarRolPermitido(usuario, rolesPermitidos);

        (req as SolicitudAutenticada).usuario = usuario;
        res.locals.usuario = usuario;
        next();
      } catch (error) {
        if (error instanceof SesionNoValidaError) {
          if (extraerTokenSesion(req)) {
            limpiarCookieSesion(req, res, opciones.cookieSegura);
          }
          res.status(401).json({ error: error.message });
          return;
        }

        if (error instanceof AccesoDenegadoError) {
          res.status(403).json({ error: error.message });
          return;
        }

        res.status(500).json({ error: "Error interno del servidor" });
      }
    };
  }

  return {
    requiereAutenticacion: requiereRol(),
    requiereRol
  };
}
