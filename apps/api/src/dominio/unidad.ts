import { limpiarEspacios } from "./texto.js";

export const LARGO_MAXIMO_NOMBRE_UNIDAD = 100;

/** Unidad temática que agrupa señas (HU-07). */
export interface Unidad {
  id: string;
  nombre: string;
  creadoEn: string;
  actualizadoEn: string;
}

/** Puerto de persistencia de unidades (DIP / Repository). */
export interface RepositorioUnidad {
  crear(unidad: Unidad): Promise<Unidad>;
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
): Unidad {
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
