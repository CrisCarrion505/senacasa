import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  AlmacenVideos,
  CambioEstadoNoPermitidoError,
  cambiarEstadoSena,
  crearEntidadSena,
  esFechaFutura,
  LARGO_MAXIMO_DESCRIPCION_SENA,
  LARGO_MAXIMO_PALABRA,
  LARGO_MAXIMO_VALIDADOR,
  mensajeLargoMaximo,
  mensajeObligatorio,
  ordenarSenas,
  PalabraDuplicadaError,
  RepositorioSena,
  Sena,
  SenaNoEncontradaError,
  validarSena
} from "../dominio/sena.js";
import { limpiarEspacios } from "../dominio/texto.js";
import {
  RepositorioUnidad,
  UnidadNoEncontradaError
} from "../dominio/unidad.js";
import { validarVideoMp4 } from "../dominio/videoMp4.js";

function esquemaTexto(sujeto: string, largoMaximo: number) {
  return z
    .string({ error: mensajeObligatorio(sujeto) })
    .transform(limpiarEspacios)
    .pipe(
      z
        .string()
        .min(1, mensajeObligatorio(sujeto))
        .max(largoMaximo, mensajeLargoMaximo(sujeto, largoMaximo))
    );
}

export const esquemaRegistrarSena = z.object({
  palabra: esquemaTexto("La palabra", LARGO_MAXIMO_PALABRA),
  descripcion: esquemaTexto("La descripción", LARGO_MAXIMO_DESCRIPCION_SENA),
  unidadId: z
    .string({ error: "La unidad es obligatoria" })
    .trim()
    .min(1, "La unidad es obligatoria"),
  video: z.instanceof(Uint8Array, { error: "El video es obligatorio" })
});

/** Recibe la hora actual para rechazar fechas que todavía no llegan. */
export function crearEsquemaValidarSena(ahora: Date) {
  return z.object({
    validador: esquemaTexto("El validador", LARGO_MAXIMO_VALIDADOR),
    // abort: si el formato no es válido, no se compara con la fecha de hoy.
    fecha: z.iso
      .date({ error: "Escribe una fecha válida (AAAA-MM-DD)", abort: true })
      .refine((fecha) => !esFechaFutura(fecha, ahora), {
        error: "La fecha de validación no puede ser posterior a hoy"
      })
  });
}

export const esquemaCambiarEstadoSena = z.object({
  estado: z.enum(["PUBLICADA", "OCULTA"], {
    error: "El estado debe ser PUBLICADA u OCULTA"
  })
});

export interface ResultadoListarSenas {
  total: number;
  senas: Sena[];
}

export interface OpcionesSenaServicio {
  generarId?: () => string;
  ahora?: () => Date;
}

export class SenaServicio {
  private readonly generarId: () => string;
  private readonly ahora: () => Date;

  constructor(
    private readonly repositorioSena: RepositorioSena,
    private readonly repositorioUnidad: RepositorioUnidad,
    private readonly almacenVideos: AlmacenVideos,
    opciones: OpcionesSenaServicio = {}
  ) {
    this.generarId = opciones.generarId ?? (() => randomUUID());
    this.ahora = opciones.ahora ?? (() => new Date());
  }

  async registrarSena(entrada: unknown): Promise<Sena> {
    const { video, ...datos } = esquemaRegistrarSena.parse(entrada);
    const duracionMs = validarVideoMp4(video);

    const unidad = await this.repositorioUnidad.obtenerPorId(datos.unidadId);
    if (!unidad) {
      throw new UnidadNoEncontradaError();
    }

    const existente = await this.repositorioSena.obtenerPorUnidadYPalabra(
      unidad.id,
      datos.palabra
    );
    if (existente) {
      throw new PalabraDuplicadaError();
    }

    const archivo = `${this.generarId()}.mp4`;
    const sena = crearEntidadSena(
      this.generarId(),
      { ...datos, unidadId: unidad.id },
      { archivo, tamanoBytes: video.byteLength, duracionMs },
      this.ahora()
    );

    try {
      await this.almacenVideos.guardar(archivo, video);
      return await this.repositorioSena.crear(sena);
    } catch (error) {
      // Sin registro, el archivo quedaría huérfano. Si tampoco se puede borrar,
      // importa más informar el error original.
      await this.almacenVideos.eliminar(archivo).catch(() => undefined);
      throw error;
    }
  }

  async listarSenas(unidadId?: string): Promise<ResultadoListarSenas> {
    const senas = ordenarSenas(await this.repositorioSena.listar(unidadId));
    return { total: senas.length, senas };
  }

  async obtenerSenaPorId(id: string): Promise<Sena> {
    const sena = await this.repositorioSena.obtenerPorId(id);
    if (!sena) {
      throw new SenaNoEncontradaError(id);
    }
    return sena;
  }

  async validarSena(id: string, entrada: unknown): Promise<Sena> {
    const actual = await this.obtenerSenaPorId(id);
    const ahora = this.ahora();
    const datos = crearEsquemaValidarSena(ahora).parse(entrada);
    return this.guardarEstado(actual, validarSena(actual, datos, ahora));
  }

  async cambiarEstado(id: string, entrada: unknown): Promise<Sena> {
    const actual = await this.obtenerSenaPorId(id);
    const { estado } = esquemaCambiarEstadoSena.parse(entrada);
    return this.guardarEstado(
      actual,
      cambiarEstadoSena(actual, estado, this.ahora())
    );
  }

  private async guardarEstado(anterior: Sena, nueva: Sena): Promise<Sena> {
    const guardada = await this.repositorioSena.actualizarEstado(
      nueva,
      anterior.estado
    );
    if (!guardada) {
      throw new CambioEstadoNoPermitidoError();
    }
    return guardada;
  }
}
