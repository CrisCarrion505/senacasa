import { Router } from "express";
import { LeccionServicio } from "../aplicacion/leccionServicio.js";
import { UnidadServicio } from "../aplicacion/unidadServicio.js";
import { manejarErrorHttp } from "./erroresUnidades.js";

export function crearRutasUnidades(
  unidadServicio: UnidadServicio,
  leccionServicio: LeccionServicio
): Router {
  const router = Router();

  router.get("/", async (_req, res) => {
    try {
      const resultado = await unidadServicio.listarUnidades();
      res.status(200).json(resultado);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.post("/", async (req, res) => {
    try {
      const unidad = await unidadServicio.crearUnidad(req.body);
      res.status(201).json(unidad);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.put("/orden", async (req, res) => {
    try {
      const resultado = await unidadServicio.reordenarUnidades(req.body);
      res.status(200).json(resultado);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.get("/:id/lecciones", async (req, res) => {
    try {
      const resultado = await leccionServicio.listarLecciones(req.params.id);
      res.status(200).json(resultado);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.post("/:id/lecciones", async (req, res) => {
    try {
      const leccion = await leccionServicio.crearLeccion(
        req.params.id,
        req.body
      );
      res.status(201).json(leccion);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  router.put("/:id/lecciones/orden", async (req, res) => {
    try {
      const resultado = await leccionServicio.reordenarLecciones(
        req.params.id,
        req.body
      );
      res.status(200).json(resultado);
    } catch (error) {
      manejarErrorHttp(error, res);
    }
  });

  return router;
}
