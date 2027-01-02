export const TAMANO_MAXIMO_VIDEO_MB = 5;
export const TAMANO_MAXIMO_VIDEO_BYTES = TAMANO_MAXIMO_VIDEO_MB * 1024 * 1024;
export const DURACION_MAXIMA_VIDEO_SEGUNDOS = 15;
export const DURACION_MAXIMA_VIDEO_MS = DURACION_MAXIMA_VIDEO_SEGUNDOS * 1000;

export class VideoInvalidoError extends Error {
  constructor(mensaje = "El archivo debe ser un video MP4 válido") {
    super(mensaje);
    this.name = "VideoInvalidoError";
  }
}

export class VideoDemasiadoGrandeError extends Error {
  constructor(
    mensaje = `El video no puede superar los ${TAMANO_MAXIMO_VIDEO_MB} MB`
  ) {
    super(mensaje);
    this.name = "VideoDemasiadoGrandeError";
  }
}

const BYTES_ENCABEZADO = 8;
const BYTES_ENCABEZADO_64_BITS = 16;
// Marca de los .mov de QuickTime: usan las mismas cajas, pero no son MP4.
const MARCA_QUICKTIME = "qt  ";
const DURACION_DESCONOCIDA_32_BITS = 0xffffffff;
const DURACION_DESCONOCIDA_64_BITS = 0xffffffffffffffffn;

/** Un MP4 es una secuencia de cajas: tamaño, tipo de 4 letras y contenido. */
interface Caja {
  tipo: string;
  contenido: Buffer;
}

function leerCaja(datos: Buffer, inicio: number): Caja & { fin: number } {
  const disponible = datos.length - inicio;
  if (disponible < BYTES_ENCABEZADO) {
    throw new VideoInvalidoError();
  }

  const tamano32 = datos.readUInt32BE(inicio);
  const tipo = datos.toString("latin1", inicio + 4, inicio + 8);
  let encabezado = BYTES_ENCABEZADO;
  let tamano = tamano32;

  if (tamano32 === 0) {
    // La caja llega hasta el final del archivo.
    tamano = disponible;
  } else if (tamano32 === 1) {
    // El tamaño real viene en 64 bits después del tipo.
    if (disponible < BYTES_ENCABEZADO_64_BITS) {
      throw new VideoInvalidoError();
    }
    encabezado = BYTES_ENCABEZADO_64_BITS;
    tamano = Number(datos.readBigUInt64BE(inicio + BYTES_ENCABEZADO));
  }

  if (tamano < encabezado || tamano > disponible) {
    throw new VideoInvalidoError();
  }

  const fin = inicio + tamano;
  return { tipo, contenido: datos.subarray(inicio + encabezado, fin), fin };
}

function leerCajas(datos: Buffer): Caja[] {
  const cajas: Caja[] = [];
  let posicion = 0;
  while (posicion < datos.length) {
    const { fin, ...caja } = leerCaja(datos, posicion);
    cajas.push(caja);
    posicion = fin;
  }
  return cajas;
}

function buscarCaja(cajas: Caja[], tipo: string): Buffer | undefined {
  return cajas.find((caja) => caja.tipo === tipo)?.contenido;
}

/** Lee un entero de 32 o 64 bits; undefined si es el valor "desconocido" o falta. */
function leerDuracion(
  datos: Buffer,
  posicion: number,
  es64Bits: boolean
): number | undefined {
  if (datos.length < posicion + (es64Bits ? 8 : 4)) {
    return undefined;
  }
  if (es64Bits) {
    const valor = datos.readBigUInt64BE(posicion);
    return valor === DURACION_DESCONOCIDA_64_BITS ? undefined : Number(valor);
  }
  const valor = datos.readUInt32BE(posicion);
  return valor === DURACION_DESCONOCIDA_32_BITS ? undefined : valor;
}

/** Duración total de un MP4 fragmentado: moov/mvex/mehd. */
function leerDuracionFragmentada(moov: Caja[]): number | undefined {
  const mvex = buscarCaja(moov, "mvex");
  const mehd = mvex && buscarCaja(leerCajas(mvex), "mehd");
  return mehd && leerDuracion(mehd, 4, mehd[0] === 1);
}

function tienePistaDeVideo(moov: Caja[]): boolean {
  return moov.some((caja) => {
    if (caja.tipo !== "trak") {
      return false;
    }
    const mdia = buscarCaja(leerCajas(caja.contenido), "mdia");
    const hdlr = mdia && buscarCaja(leerCajas(mdia), "hdlr");
    // hdlr: versión y banderas (4), reservado (4) y tipo de pista (4)
    return hdlr?.toString("latin1", 8, 12) === "vide";
  });
}

/**
 * Comprueba que el contenido sea un MP4 con video y devuelve su duración en
 * milisegundos (redondeada hacia arriba). Lee moov/mvhd, que puede estar al
 * inicio o al final del archivo, en su versión de 32 o de 64 bits.
 */
export function leerDuracionMp4(contenido: Uint8Array): number {
  const datos = Buffer.from(
    contenido.buffer,
    contenido.byteOffset,
    contenido.byteLength
  );
  const cajas = leerCajas(datos);

  const [primera] = cajas;
  if (
    primera?.tipo !== "ftyp" ||
    primera.contenido.length < 4 ||
    primera.contenido.toString("latin1", 0, 4) === MARCA_QUICKTIME
  ) {
    throw new VideoInvalidoError();
  }

  const contenidoMoov = buscarCaja(cajas, "moov");
  const moov = contenidoMoov ? leerCajas(contenidoMoov) : [];
  const mvhd = buscarCaja(moov, "mvhd");
  if (!mvhd || !tienePistaDeVideo(moov)) {
    throw new VideoInvalidoError();
  }

  // mvhd: versión y banderas (4), creación y modificación (4 u 8 cada una),
  // escala de tiempo (4) y duración (4 u 8).
  const es64Bits = mvhd[0] === 1;
  const posicionEscala = es64Bits ? 20 : 12;
  if (mvhd.length < posicionEscala + 4) {
    throw new VideoInvalidoError();
  }
  const escala = mvhd.readUInt32BE(posicionEscala);
  const duracion =
    leerDuracion(mvhd, posicionEscala + 4, es64Bits) ||
    leerDuracionFragmentada(moov);

  if (!escala || !duracion) {
    throw new VideoInvalidoError("No se pudo leer la duración del video");
  }

  return Math.ceil((duracion * 1000) / escala);
}

/** Aplica las reglas del video de HU-05 y devuelve su duración en milisegundos. */
export function validarVideoMp4(contenido: Uint8Array): number {
  if (contenido.byteLength > TAMANO_MAXIMO_VIDEO_BYTES) {
    throw new VideoDemasiadoGrandeError();
  }

  const duracionMs = leerDuracionMp4(contenido);
  if (duracionMs > DURACION_MAXIMA_VIDEO_MS) {
    throw new VideoInvalidoError(
      `El video no puede durar más de ${DURACION_MAXIMA_VIDEO_SEGUNDOS} segundos`
    );
  }
  return duracionMs;
}
