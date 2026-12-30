import { Sena } from "./sena.js";

export const LARGO_MAXIMO_NOMBRE_LECCION = 100;
export const MINIMO_SENAS_LECCION = 4;
export const MAXIMO_SENAS_LECCION = 6;

/** Lección de una unidad con sus señas en orden (HU-07). */
export interface Leccion {
  id: string;
  unidadId: string;
  /** Único dentro de la unidad. */
  nombre: string;
  /** Posición dentro de la unidad, desde 1. Es el orden en que se desbloquea. */
  orden: number;
  /** En el orden en que se aprenden. */
  senasIds: string[];
  creadoEn: string;
  actualizadoEn: string;
}

/** Lección por guardar: el orden lo asigna el repositorio. */
export type LeccionNueva = Omit<Leccion, "orden">;

/** Datos para crear una lección; el nombre ya llega validado y sin espacios de más. */
export interface DatosCrearLeccion {
  unidadId: string;
  nombre: string;
  senasIds: string[];
}

/** Puerto de persistencia de lecciones (DIP / Repository). */
export interface RepositorioLeccion {
  /** Agrega la lección al final de su unidad. */
  crear(leccion: LeccionNueva): Promise<Leccion>;
  obtenerPorId(id: string): Promise<Leccion | null>;
  /** En su orden. */
  listar(unidadId: string): Promise<Leccion[]>;
  /** Numera las lecciones de la unidad desde 1, según la lista. */
  reordenar(unidadId: string, ids: string[]): Promise<void>;
  /** Reemplaza las señas de la lección y su orden. */
  guardarSenas(leccion: Leccion): Promise<Leccion>;
}

/** Las señas elegidas no cumplen las reglas de una lección. */
export class SenasLeccionInvalidasError extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "SenasLeccionInvalidasError";
  }
}

export class LeccionDuplicadaError extends Error {
  constructor(mensaje = "Ya existe una lección con ese nombre en la unidad") {
    super(mensaje);
    this.name = "LeccionDuplicadaError";
  }
}

export class LeccionNoEncontradaError extends Error {
  constructor(id: string) {
    super(`Lección con id '${id}' no encontrada`);
    this.name = "LeccionNoEncontradaError";
  }
}

/** Comprueba las reglas de HU-07 con las señas que tiene la unidad. */
export function validarSenasLeccion(
  senasIds: string[],
  senasUnidad: Sena[]
): void {
  if (
    senasIds.length < MINIMO_SENAS_LECCION ||
    senasIds.length > MAXIMO_SENAS_LECCION
  ) {
    throw new SenasLeccionInvalidasError(
      `La lección debe tener de ${MINIMO_SENAS_LECCION} a ${MAXIMO_SENAS_LECCION} señas`
    );
  }
  if (new Set(senasIds).size !== senasIds.length) {
    throw new SenasLeccionInvalidasError("La lección no puede repetir señas");
  }

  const elegidas = senasUnidad.filter((sena) => senasIds.includes(sena.id));
  if (elegidas.length !== senasIds.length) {
    throw new SenasLeccionInvalidasError(
      "Todas las señas deben existir en la unidad de la lección"
    );
  }

  const sinPublicar = elegidas.filter((sena) => sena.estado !== "PUBLICADA");
  if (sinPublicar.length > 0) {
    const palabras = sinPublicar.map((sena) => sena.palabra).join(", ");
    throw new SenasLeccionInvalidasError(
      `La lección solo puede tener señas publicadas. Sin publicar: ${palabras}`
    );
  }
}

export function crearEntidadLeccion(
  id: string,
  datos: DatosCrearLeccion,
  senasUnidad: Sena[],
  ahora: Date = new Date()
): LeccionNueva {
  validarSenasLeccion(datos.senasIds, senasUnidad);
  const marcaTiempo = ahora.toISOString();
  return {
    id,
    unidadId: datos.unidadId,
    nombre: datos.nombre,
    senasIds: [...datos.senasIds],
    creadoEn: marcaTiempo,
    actualizadoEn: marcaTiempo
  };
}

export function cambiarSenasLeccion(
  leccion: Leccion,
  senasIds: string[],
  senasUnidad: Sena[],
  ahora: Date = new Date()
): Leccion {
  validarSenasLeccion(senasIds, senasUnidad);
  return {
    ...leccion,
    senasIds: [...senasIds],
    actualizadoEn: ahora.toISOString()
  };
}
