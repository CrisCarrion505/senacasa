import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  cambiarSenasLeccion,
  crearEntidadLeccion,
  LARGO_MAXIMO_NOMBRE_LECCION,
  Leccion,
  LeccionNoEncontradaError,
  RepositorioLeccion
} from "../dominio/leccion.js";
import {
  esReordenamientoCompleto,
  OrdenInvalidoError
} from "../dominio/orden.js";
import { RepositorioSena, Sena } from "../dominio/sena.js";
import {
  RepositorioUnidad,
  UnidadNoEncontradaError
} from "../dominio/unidad.js";
import { esquemaIds, esquemaTexto } from "./esquemas.js";

const MENSAJE_ORDEN =
  "Envía todas las lecciones de la unidad, una sola vez cada una";

export const esquemaSenasLeccion = z.object({
  senasIds: esquemaIds("Envía la lista de señas de la lección")
});

export const esquemaCrearLeccion = esquemaSenasLeccion.extend({
  nombre: esquemaTexto("El nombre de la lección", LARGO_MAXIMO_NOMBRE_LECCION)
});

export const esquemaReordenarLecciones = z.object({
  leccionesIds: esquemaIds(MENSAJE_ORDEN)
});

/** Lección con los datos completos de sus señas, en orden. */
export type LeccionConSenas = Omit<Leccion, "senasIds"> & { senas: Sena[] };

export interface ResultadoListarLecciones {
  total: number;
  lecciones: LeccionConSenas[];
}

function agregarSenas(
  { senasIds, ...leccion }: Leccion,
  senasUnidad: Sena[]
): LeccionConSenas {
  const porId = new Map(senasUnidad.map((sena) => [sena.id, sena]));
  const senas = senasIds.flatMap((id) => porId.get(id) ?? []);
  return { ...leccion, senas };
}

export class LeccionServicio {
  constructor(
    private readonly repositorioLeccion: RepositorioLeccion,
    private readonly repositorioUnidad: RepositorioUnidad,
    private readonly repositorioSena: RepositorioSena
  ) {}

  async crearLeccion(
    unidadId: string,
    entrada: unknown
  ): Promise<LeccionConSenas> {
    await this.comprobarUnidad(unidadId);
    const datos = esquemaCrearLeccion.parse(entrada);
    const senasUnidad = await this.repositorioSena.listar(unidadId);
    const leccion = await this.repositorioLeccion.crear(
      crearEntidadLeccion(randomUUID(), { ...datos, unidadId }, senasUnidad)
    );
    return agregarSenas(leccion, senasUnidad);
  }

  async listarLecciones(unidadId: string): Promise<ResultadoListarLecciones> {
    await this.comprobarUnidad(unidadId);
    const [lecciones, senasUnidad] = await Promise.all([
      this.repositorioLeccion.listar(unidadId),
      this.repositorioSena.listar(unidadId)
    ]);
    return {
      total: lecciones.length,
      lecciones: lecciones.map((leccion) => agregarSenas(leccion, senasUnidad))
    };
  }

  async obtenerLeccionPorId(id: string): Promise<LeccionConSenas> {
    const leccion = await this.buscarLeccion(id);
    return agregarSenas(
      leccion,
      await this.repositorioSena.listar(leccion.unidadId)
    );
  }

  /** Sirve para reemplazar señas y para cambiar su orden. */
  async cambiarSenas(id: string, entrada: unknown): Promise<LeccionConSenas> {
    const leccion = await this.buscarLeccion(id);
    const { senasIds } = esquemaSenasLeccion.parse(entrada);
    const senasUnidad = await this.repositorioSena.listar(leccion.unidadId);
    const guardada = await this.repositorioLeccion.guardarSenas(
      cambiarSenasLeccion(leccion, senasIds, senasUnidad)
    );
    return agregarSenas(guardada, senasUnidad);
  }

  async reordenarLecciones(
    unidadId: string,
    entrada: unknown
  ): Promise<ResultadoListarLecciones> {
    await this.comprobarUnidad(unidadId);
    const { leccionesIds } = esquemaReordenarLecciones.parse(entrada);
    const lecciones = await this.repositorioLeccion.listar(unidadId);
    const actuales = lecciones.map((leccion) => leccion.id);
    if (!esReordenamientoCompleto(leccionesIds, actuales)) {
      throw new OrdenInvalidoError("leccionesIds", MENSAJE_ORDEN);
    }
    await this.repositorioLeccion.reordenar(unidadId, leccionesIds);
    return this.listarLecciones(unidadId);
  }

  private async comprobarUnidad(id: string): Promise<void> {
    if (!(await this.repositorioUnidad.obtenerPorId(id))) {
      throw new UnidadNoEncontradaError();
    }
  }

  private async buscarLeccion(id: string): Promise<Leccion> {
    const leccion = await this.repositorioLeccion.obtenerPorId(id);
    if (!leccion) {
      throw new LeccionNoEncontradaError(id);
    }
    return leccion;
  }
}
