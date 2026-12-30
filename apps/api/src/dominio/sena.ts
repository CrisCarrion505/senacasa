import { limpiarEspacios } from "./texto.js";

export const ESTADOS_SENA = [
  "BORRADOR",
  "VALIDADA",
  "PUBLICADA",
  "OCULTA"
] as const;

export type EstadoSena = (typeof ESTADOS_SENA)[number];

export const LARGO_MAXIMO_PALABRA = 60;
export const LARGO_MAXIMO_DESCRIPCION_SENA = 300;

/** Datos del video guardado; el archivo vive en el almacén de videos. */
export interface VideoSena {
  archivo: string;
  tamanoBytes: number;
  duracionMs: number;
}

/** Seña de una unidad con su video (HU-05). */
export interface Sena {
  id: string;
  unidadId: string;
  palabra: string;
  descripcion: string;
  estado: EstadoSena;
  video: VideoSena;
  creadoEn: string;
  actualizadoEn: string;
}

export interface DatosCrearSena {
  unidadId: string;
  palabra: string;
  descripcion: string;
}

/** Puerto de persistencia de señas (DIP / Repository). */
export interface RepositorioSena {
  crear(sena: Sena): Promise<Sena>;
  obtenerPorId(id: string): Promise<Sena | null>;
  obtenerPorUnidadYPalabra(
    unidadId: string,
    palabra: string
  ): Promise<Sena | null>;
  listar(unidadId?: string): Promise<Sena[]>;
}

/** Puerto para guardar los archivos de video (DIP). */
export interface AlmacenVideos {
  guardar(archivo: string, contenido: Uint8Array): Promise<void>;
  /** No falla si el archivo no existe. */
  eliminar(archivo: string): Promise<void>;
}

export class ErrorDominioSena extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorDominioSena";
  }
}

export class SenaNoEncontradaError extends Error {
  constructor(id: string) {
    super(`Seña con id '${id}' no encontrada`);
    this.name = "SenaNoEncontradaError";
  }
}

export class PalabraDuplicadaError extends Error {
  constructor(mensaje = "Ya existe una seña con esa palabra en la unidad") {
    super(mensaje);
    this.name = "PalabraDuplicadaError";
  }
}

function validarTexto(
  rawTexto: string,
  etiqueta: string,
  largoMaximo: number
): string {
  const texto = limpiarEspacios(rawTexto);
  if (!texto) {
    throw new ErrorDominioSena(`La ${etiqueta} es obligatoria`);
  }
  if (texto.length > largoMaximo) {
    throw new ErrorDominioSena(
      `La ${etiqueta} no puede superar los ${largoMaximo} caracteres`
    );
  }
  return texto;
}

/** Crea una seña nueva: siempre nace en BORRADOR (HU-05). */
export function crearEntidadSena(
  id: string,
  datos: DatosCrearSena,
  video: VideoSena,
  ahora: Date = new Date()
): Sena {
  const idLimpio = id.trim();
  if (!idLimpio) {
    throw new ErrorDominioSena("El id de la seña es obligatorio");
  }

  const unidadId = datos.unidadId.trim();
  if (!unidadId) {
    throw new ErrorDominioSena("La unidad es obligatoria");
  }

  const marcaTiempo = ahora.toISOString();
  return {
    id: idLimpio,
    unidadId,
    palabra: validarTexto(datos.palabra, "palabra", LARGO_MAXIMO_PALABRA),
    descripcion: validarTexto(
      datos.descripcion,
      "descripción",
      LARGO_MAXIMO_DESCRIPCION_SENA
    ),
    estado: "BORRADOR",
    video: { ...video },
    creadoEn: marcaTiempo,
    actualizadoEn: marcaTiempo
  };
}

export function ordenarSenas(senas: Sena[]): Sena[] {
  return [...senas].sort(
    (a, b) =>
      a.palabra.localeCompare(b.palabra, "es") ||
      a.creadoEn.localeCompare(b.creadoEn)
  );
}
