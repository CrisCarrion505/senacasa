import { Response, Router } from "express";
import { ZodError } from "zod";
import { GrupoServicio } from "../aplicacion/grupoServicio.js";
import { ErrorDominioGrupo, GrupoNoEncontradoError } from "../dominio/grupo.js";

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

  if (error instanceof GrupoNoEncontradoError) {
    res.status(404).json({ error: error.message });
    return;
  }

  if (error instanceof ErrorDominioGrupo) {
    res.status(400).json({ error: error.message });
    return;
  }

  res.status(500).json({ error: "Error interno del servidor" });
}

export function crearRutasGrupos(servicio: GrupoServicio): Router {
  const router = Router();

  router.post("/", async (req, res) => {
    try {
      const grupo = await servicio.crearGrupo(req.body);
      res.status(201).json(grupo);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.get("/", async (_req, res) => {
    try {
      const grupos = await servicio.listarGrupos();
      res.status(200).json({ total: grupos.length, grupos });
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.get("/:id", async (req, res) => {
    try {
      const grupo = await servicio.obtenerGrupoPorId(req.params.id);
      res.status(200).json(grupo);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.patch("/:id/docente", async (req, res) => {
    try {
      const grupo = await servicio.asignarDocente(req.params.id, req.body);
      res.status(200).json(grupo);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.post("/:id/familias", async (req, res) => {
    try {
      const grupo = await servicio.asignarFamilias(req.params.id, req.body);
      res.status(200).json(grupo);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.delete("/:id/familias/:familiaId", async (req, res) => {
    try {
      const grupo = await servicio.quitarFamilia(
        req.params.id,
        req.params.familiaId
      );
      res.status(200).json(grupo);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  return router;
}
