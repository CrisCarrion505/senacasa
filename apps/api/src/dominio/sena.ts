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
export const LARGO_MAXIMO_VALIDADOR = 100;

/** Cambios de estado permitidos (HU-06). */
const TRANSICIONES: Record<EstadoSena, readonly EstadoSena[]> = {
  BORRADOR: ["VALIDADA"],
  VALIDADA: ["PUBLICADA"],
  PUBLICADA: ["OCULTA"],
  OCULTA: ["PUBLICADA"]
};

// Ecuador continental está en UTC-5 todo el año.
const DESFASE_ECUADOR_MS = 5 * 60 * 60 * 1000;

/** Datos del video guardado; el archivo vive en el almacén de videos. */
export interface VideoSena {
  archivo: string;
  tamanoBytes: number;
  duracionMs: number;
}

/** Quién validó la seña y cuándo (HU-06). */
export interface ValidacionSena {
  validador: string;
  /** Fecha sin hora: AAAA-MM-DD. */
  fecha: string;
}

/** Seña de una unidad con su video (HU-05). */
export interface Sena {
  id: string;
  unidadId: string;
  palabra: string;
  descripcion: string;
  estado: EstadoSena;
  video: VideoSena;
  /** null mientras la seña esté en BORRADOR. */
  validacion: ValidacionSena | null;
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
  /**
   * Guarda el estado y la validación solo si la seña sigue en `estadoAnterior`.
   * Devuelve null si otra petición la cambió antes.
   */
  actualizarEstado(
    sena: Sena,
    estadoAnterior: EstadoSena
  ): Promise<Sena | null>;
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

export class CambioEstadoNoPermitidoError extends Error {
  constructor(
    mensaje = "La seña cambió de estado mientras tanto. Vuelve a cargarla"
  ) {
    super(mensaje);
    this.name = "CambioEstadoNoPermitidoError";
  }
}

/** `sujeto` incluye el artículo: "La palabra", "El validador". */
export function mensajeObligatorio(sujeto: string): string {
  return `${sujeto} es ${sujeto.startsWith("El ") ? "obligatorio" : "obligatoria"}`;
}

export function mensajeLargoMaximo(
  sujeto: string,
  largoMaximo: number
): string {
  return `${sujeto} no puede superar los ${largoMaximo} caracteres`;
}

function validarTexto(
  rawTexto: string,
  sujeto: string,
  largoMaximo: number
): string {
  const texto = limpiarEspacios(rawTexto);
  if (!texto) {
    throw new ErrorDominioSena(mensajeObligatorio(sujeto));
  }
  if (texto.length > largoMaximo) {
    throw new ErrorDominioSena(mensajeLargoMaximo(sujeto, largoMaximo));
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
    palabra: validarTexto(datos.palabra, "La palabra", LARGO_MAXIMO_PALABRA),
    descripcion: validarTexto(
      datos.descripcion,
      "La descripción",
      LARGO_MAXIMO_DESCRIPCION_SENA
    ),
    estado: "BORRADOR",
    video: { ...video },
    validacion: null,
    creadoEn: marcaTiempo,
    actualizadoEn: marcaTiempo
  };
}

function explicarCambioNoPermitido(
  actual: EstadoSena,
  nuevo: EstadoSena
): string {
  switch (nuevo) {
    case "BORRADOR":
      return "Una seña no puede volver a borrador";
    case "VALIDADA":
      return "Solo se puede validar una seña en borrador";
    case "PUBLICADA":
      return actual === "PUBLICADA"
        ? "La seña ya está publicada"
        : "Registra quién validó la seña y la fecha antes de publicarla";
    case "OCULTA":
      return actual === "OCULTA"
        ? "La seña ya está oculta"
        : "Solo se puede ocultar una seña publicada";
  }
}

/** Aplica un cambio de estado de HU-06; ninguno se hace sin validador y fecha. */
export function cambiarEstadoSena(
  sena: Sena,
  nuevo: EstadoSena,
  ahora: Date = new Date()
): Sena {
  if (!TRANSICIONES[sena.estado].includes(nuevo) || !sena.validacion) {
    throw new CambioEstadoNoPermitidoError(
      explicarCambioNoPermitido(sena.estado, nuevo)
    );
  }
  return { ...sena, estado: nuevo, actualizadoEn: ahora.toISOString() };
}

/** Indica si una fecha AAAA-MM-DD todavía no llega en Ecuador. */
export function esFechaFutura(fecha: string, ahora: Date): boolean {
  const hoy = new Date(ahora.getTime() - DESFASE_ECUADOR_MS)
    .toISOString()
    .slice(0, 10);
  return fecha > hoy;
}

/** Registra quién validó la seña y la fecha, y la pasa a VALIDADA. */
export function validarSena(
  sena: Sena,
  datos: ValidacionSena,
  ahora: Date = new Date()
): Sena {
  if (esFechaFutura(datos.fecha, ahora)) {
    throw new ErrorDominioSena(
      "La fecha de validación no puede ser posterior a hoy"
    );
  }
  const validacion = {
    validador: validarTexto(
      datos.validador,
      "El validador",
      LARGO_MAXIMO_VALIDADOR
    ),
    fecha: datos.fecha
  };
  return cambiarEstadoSena({ ...sena, validacion }, "VALIDADA", ahora);
}

export function ordenarSenas(senas: Sena[]): Sena[] {
  return [...senas].sort(
    (a, b) =>
      a.palabra.localeCompare(b.palabra, "es") ||
      a.creadoEn.localeCompare(b.creadoEn)
  );
}
