import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  AlmacenVideos,
  crearEntidadSena,
  LARGO_MAXIMO_DESCRIPCION_SENA,
  LARGO_MAXIMO_PALABRA,
  ordenarSenas,
  PalabraDuplicadaError,
  RepositorioSena,
  Sena,
  SenaNoEncontradaError
} from "../dominio/sena.js";
import { limpiarEspacios } from "../dominio/texto.js";
import {
  RepositorioUnidad,
  UnidadNoEncontradaError
} from "../dominio/unidad.js";
import { validarVideoMp4 } from "../dominio/videoMp4.js";

function esquemaTexto(etiqueta: string, largoMaximo: number) {
  return z
    .string({ error: `La ${etiqueta} es obligatoria` })
    .transform(limpiarEspacios)
    .pipe(
      z
        .string()
        .min(1, `La ${etiqueta} es obligatoria`)
        .max(
          largoMaximo,
          `La ${etiqueta} no puede superar los ${largoMaximo} caracteres`
        )
    );
}

export const esquemaRegistrarSena = z.object({
  palabra: esquemaTexto("palabra", LARGO_MAXIMO_PALABRA),
  descripcion: esquemaTexto("descripción", LARGO_MAXIMO_DESCRIPCION_SENA),
  unidadId: z
    .string({ error: "La unidad es obligatoria" })
    .trim()
    .min(1, "La unidad es obligatoria"),
  video: z.instanceof(Uint8Array, { error: "El video es obligatorio" })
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
}
