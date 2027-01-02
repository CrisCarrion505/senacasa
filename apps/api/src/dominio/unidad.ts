import { limpiarEspacios } from "./texto.js";

export const LARGO_MAXIMO_NOMBRE_UNIDAD = 100;

/** Unidad temática que agrupa señas (HU-07). */
export interface Unidad {
  id: string;
  nombre: string;
  /** Posición entre las unidades, desde 1. */
  orden: number;
  creadoEn: string;
  actualizadoEn: string;
}

/** Unidad por guardar: el orden lo asigna el repositorio. */
export type UnidadNueva = Omit<Unidad, "orden">;

/** Puerto de persistencia de unidades (DIP / Repository). */
export interface RepositorioUnidad {
  /** Agrega la unidad al final. */
  crear(unidad: UnidadNueva): Promise<Unidad>;
  /** En su orden. */
  listar(): Promise<Unidad[]>;
  /** Numera las unidades desde 1, según la lista. */
  reordenar(ids: string[]): Promise<void>;
  obtenerPorId(id: string): Promise<Unidad | null>;
}

export class ErrorDominioUnidad extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorDominioUnidad";
  }
}

export class UnidadNoEncontradaError extends Error {
  constructor(mensaje = "La unidad no existe") {
    super(mensaje);
    this.name = "UnidadNoEncontradaError";
  }
}

export class UnidadDuplicadaError extends Error {
  constructor(mensaje = "Ya existe una unidad con ese nombre") {
    super(mensaje);
    this.name = "UnidadDuplicadaError";
  }
}

export function crearEntidadUnidad(
  id: string,
  rawNombre: string,
  ahora: Date = new Date()
): UnidadNueva {
  const idLimpio = id.trim();
  if (!idLimpio) {
    throw new ErrorDominioUnidad("El id de la unidad es obligatorio");
  }

  const nombre = limpiarEspacios(rawNombre);
  if (!nombre) {
    throw new ErrorDominioUnidad("El nombre de la unidad es obligatorio");
  }
  if (nombre.length > LARGO_MAXIMO_NOMBRE_UNIDAD) {
    throw new ErrorDominioUnidad(
      `El nombre de la unidad no puede superar los ${LARGO_MAXIMO_NOMBRE_UNIDAD} caracteres`
    );
  }

  const marcaTiempo = ahora.toISOString();
  return {
    id: idLimpio,
    nombre,
    creadoEn: marcaTiempo,
    actualizadoEn: marcaTiempo
  };
}
