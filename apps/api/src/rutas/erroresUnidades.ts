import { Response } from "express";
import { ZodError } from "zod";
import {
  LeccionDuplicadaError,
  LeccionNoEncontradaError,
  SenasLeccionInvalidasError
} from "../dominio/leccion.js";
import { OrdenInvalidoError, OrdenOcupadoError } from "../dominio/orden.js";
import {
  UnidadDuplicadaError,
  UnidadNoEncontradaError
} from "../dominio/unidad.js";

function responderErrorCampo(
  res: Response,
  estado: number,
  campo: string,
  mensaje: string
): void {
  res.status(estado).json({
    error: mensaje,
    detalles: [{ campo, mensaje }]
  });
}

/** Errores que comparten las rutas de unidades y de lecciones. */
export function manejarErrorHttp(error: unknown, res: Response): void {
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

  if (error instanceof SenasLeccionInvalidasError) {
    responderErrorCampo(res, 400, "senasIds", error.message);
    return;
  }

  if (error instanceof OrdenInvalidoError) {
    responderErrorCampo(res, 400, error.campo, error.message);
    return;
  }

  if (
    error instanceof UnidadDuplicadaError ||
    error instanceof LeccionDuplicadaError
  ) {
    responderErrorCampo(res, 409, "nombre", error.message);
    return;
  }

  if (error instanceof OrdenOcupadoError) {
    res.status(409).json({ error: error.message });
    return;
  }

  if (
    error instanceof UnidadNoEncontradaError ||
    error instanceof LeccionNoEncontradaError
  ) {
    res.status(404).json({ error: error.message });
    return;
  }

  res.status(500).json({ error: "Error interno del servidor" });
}
