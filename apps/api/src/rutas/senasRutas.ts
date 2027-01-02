import { NextFunction, Request, Response, Router } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { SenaServicio } from "../aplicacion/senaServicio.js";
import {
  CambioEstadoNoPermitidoError,
  ErrorDominioSena,
  PalabraDuplicadaError,
  SenaNoEncontradaError
} from "../dominio/sena.js";
import { UnidadNoEncontradaError } from "../dominio/unidad.js";
import {
  TAMANO_MAXIMO_VIDEO_BYTES,
  VideoDemasiadoGrandeError,
  VideoInvalidoError
} from "../dominio/videoMp4.js";

const CAMPO_VIDEO = "video";

// En memoria: el video se valida antes de escribirlo en el volumen.
const subirVideo = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: TAMANO_MAXIMO_VIDEO_BYTES,
    files: 1,
    fields: 10,
    fieldSize: 10 * 1024
  }
}).single(CAMPO_VIDEO);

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

  if (error instanceof VideoDemasiadoGrandeError) {
    responderErrorCampo(res, 413, CAMPO_VIDEO, error.message);
    return;
  }

  if (error instanceof VideoInvalidoError) {
    responderErrorCampo(res, 400, CAMPO_VIDEO, error.message);
    return;
  }

  if (error instanceof UnidadNoEncontradaError) {
    responderErrorCampo(res, 400, "unidadId", error.message);
    return;
  }

  if (error instanceof PalabraDuplicadaError) {
    responderErrorCampo(res, 409, "palabra", error.message);
    return;
  }

  if (error instanceof CambioEstadoNoPermitidoError) {
    res.status(409).json({ error: error.message });
    return;
  }

  if (error instanceof SenaNoEncontradaError) {
    res.status(404).json({ error: error.message });
    return;
  }

  if (error instanceof ErrorDominioSena) {
    res.status(400).json({ error: error.message });
    return;
  }

  res.status(500).json({ error: "Error interno del servidor" });
}

/** Lee el formulario y responde los errores de la subida con la forma de la API. */
function recibirVideo(req: Request, res: Response, next: NextFunction): void {
  subirVideo(req, res, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError) {
      if (error.code === "LIMIT_FILE_SIZE") {
        manejarErrorHttp(new VideoDemasiadoGrandeError(), res);
        return;
      }
      if (error.code === "LIMIT_UNEXPECTED_FILE") {
        responderErrorCampo(
          res,
          400,
          CAMPO_VIDEO,
          "Envía un solo archivo, en el campo 'video'"
        );
        return;
      }
    }
    res.status(400).json({ error: "No se pudo leer el formulario enviado" });
  });
}

export function crearRutasSenas(servicio: SenaServicio): Router {
  const router = Router();

  router.get("/", async (req, res) => {
    try {
      const unidadId =
        typeof req.query.unidadId === "string" && req.query.unidadId.trim()
          ? req.query.unidadId.trim()
          : undefined;
      const resultado = await servicio.listarSenas(unidadId);
      res.status(200).json(resultado);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.post("/", recibirVideo, async (req, res) => {
    try {
      const sena = await servicio.registrarSena({
        ...req.body,
        video: req.file?.buffer
      });
      res.status(201).json(sena);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.get("/:id", async (req, res) => {
    try {
      const sena = await servicio.obtenerSenaPorId(req.params.id);
      res.status(200).json(sena);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.patch("/:id/validacion", async (req, res) => {
    try {
      const sena = await servicio.validarSena(req.params.id, req.body);
      res.status(200).json(sena);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.patch("/:id/estado", async (req, res) => {
    try {
      const sena = await servicio.cambiarEstado(req.params.id, req.body);
      res.status(200).json(sena);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  return router;
}
