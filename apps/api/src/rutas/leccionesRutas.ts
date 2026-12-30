import { Router } from "express";
import { LeccionServicio } from "../aplicacion/leccionServicio.js";
import { manejarErrorHttp } from "./erroresUnidades.js";

export function crearRutasLecciones(servicio: LeccionServicio): Router {
  const router = Router();

  router.get("/:id", async (req, res) => {
    try {
      const leccion = await servicio.obtenerLeccionPorId(req.params.id);
      res.status(200).json(leccion);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.put("/:id/senas", async (req, res) => {
    try {
      const leccion = await servicio.cambiarSenas(req.params.id, req.body);
      res.status(200).json(leccion);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  return router;
}
