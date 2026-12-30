/** Opciones para armar un MP4 mínimo en las pruebas, sin guardar videos en el repositorio. */
export interface OpcionesMp4 {
  duracion?: number;
  escala?: number;
  /** Versión 1 de mvhd: fechas y duración en 64 bits. */
  mvhd64Bits?: boolean;
  /** moov después de mdat, como lo dejan las cámaras y muchos editores. */
  moovAlFinal?: boolean;
  /** Tamaño de la caja mdat escrito en 64 bits. */
  mdat64Bits?: boolean;
  marca?: string;
  tipoPista?: string;
  /** Duración en moov/mvex/mehd, como en los MP4 fragmentados. */
  duracionFragmentada?: number;
  /** Completa el archivo hasta este tamaño exacto. */
  tamanoTotal?: number;
}

function entero32(valor: number): Buffer {
  const datos = Buffer.alloc(4);
  datos.writeUInt32BE(valor);
  return datos;
}

function entero64(valor: number | bigint): Buffer {
  const datos = Buffer.alloc(8);
  datos.writeBigUInt64BE(BigInt(valor));
  return datos;
}

export function crearCaja(tipo: string, ...contenido: Buffer[]): Buffer {
  const cuerpo = Buffer.concat(contenido);
  return Buffer.concat([
    entero32(cuerpo.length + 8),
    Buffer.from(tipo, "latin1"),
    cuerpo
  ]);
}

function crearCaja64Bits(tipo: string, cuerpo: Buffer): Buffer {
  return Buffer.concat([
    entero32(1),
    Buffer.from(tipo, "latin1"),
    entero64(cuerpo.length + 16),
    cuerpo
  ]);
}

function crearMvhd(
  duracion: number,
  escala: number,
  en64Bits: boolean
): Buffer {
  const entero = en64Bits ? entero64 : entero32;
  return crearCaja(
    "mvhd",
    Buffer.from([en64Bits ? 1 : 0, 0, 0, 0]),
    entero(0),
    entero(0),
    entero32(escala),
    entero(duracion),
    Buffer.alloc(80)
  );
}

export function crearMp4(opciones: OpcionesMp4 = {}): Buffer {
  const {
    duracion = 3000,
    escala = 1000,
    mvhd64Bits = false,
    moovAlFinal = false,
    mdat64Bits = false,
    marca = "isom",
    tipoPista = "vide",
    duracionFragmentada,
    tamanoTotal
  } = opciones;

  const ftyp = crearCaja("ftyp", Buffer.from(marca, "latin1"), entero32(0));
  const hdlr = crearCaja(
    "hdlr",
    Buffer.alloc(8),
    Buffer.from(tipoPista, "latin1"),
    Buffer.alloc(13)
  );
  const moov = crearCaja(
    "moov",
    crearMvhd(duracion, escala, mvhd64Bits),
    crearCaja("trak", crearCaja("mdia", hdlr)),
    ...(duracionFragmentada === undefined
      ? []
      : [
          crearCaja(
            "mvex",
            crearCaja("mehd", entero32(0), entero32(duracionFragmentada))
          )
        ])
  );

  const encabezadoMdat = mdat64Bits ? 16 : 8;
  const largoMdat =
    tamanoTotal === undefined
      ? 64
      : tamanoTotal - ftyp.length - moov.length - encabezadoMdat;
  const cuerpoMdat = Buffer.alloc(largoMdat);
  const mdat = mdat64Bits
    ? crearCaja64Bits("mdat", cuerpoMdat)
    : crearCaja("mdat", cuerpoMdat);

  return Buffer.concat(moovAlFinal ? [ftyp, mdat, moov] : [ftyp, moov, mdat]);
}
