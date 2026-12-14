import { Response, Router } from "express";
import { ZodError } from "zod";
import { CuentaServicio } from "../aplicacion/cuentaServicio.js";
import {
  CorreoDuplicadoError,
  CuentaNoEncontradaError,
  ErrorDominioCuenta
} from "../dominio/cuenta.js";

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

  if (error instanceof CuentaNoEncontradaError) {
    res.status(404).json({ error: error.message });
    return;
  }

  if (error instanceof CorreoDuplicadoError) {
    res.status(409).json({
      error: error.message,
      detalles: [{ campo: "correo", mensaje: error.message }]
    });
    return;
  }

  if (error instanceof ErrorDominioCuenta) {
    res.status(400).json({ error: error.message });
    return;
  }

  res.status(500).json({ error: "Error interno del servidor" });
}

export function crearRutasCuentas(servicio: CuentaServicio): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    try {
      const buscar =
        typeof req.query.buscar === "string" ? req.query.buscar : "";
      const resultado = await servicio.listarCuentas(buscar);
      res.status(200).json(resultado);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.post("/", async (req, res) => {
    try {
      const resultado = await servicio.crearCuenta(req.body);
      res.status(201).json(resultado);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.patch("/:id", async (req, res) => {
    try {
      const cuenta = await servicio.editarCuenta(req.params.id, req.body);
      res.status(200).json(cuenta);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.patch("/:id/estado", async (req, res) => {
    try {
      const cuenta = await servicio.cambiarEstado(req.params.id, req.body);
      res.status(200).json(cuenta);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.post("/:id/restablecer", async (req, res) => {
    try {
      const resultado = await servicio.restablecerContrasena(req.params.id);
      res.status(200).json(resultado);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  return router;
}
