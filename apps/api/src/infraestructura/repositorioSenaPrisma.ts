import {
  EstadoSena,
  PalabraDuplicadaError,
  RepositorioSena,
  Sena
} from "../dominio/sena.js";
import { normalizarConTildes } from "../dominio/texto.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { SenaModel } from "../generated/prisma/models/Sena.js";
import { esErrorUnicoPrisma, esUuid } from "./utilidadesPrisma.js";

/** Una columna DATE llega como medianoche UTC; se queda solo con AAAA-MM-DD. */
function aFecha(valor: Date): string {
  return valor.toISOString().slice(0, 10);
}

function aDominio(registro: SenaModel): Sena {
  return {
    id: registro.id,
    unidadId: registro.unidadId,
    palabra: registro.palabra,
    descripcion: registro.descripcion,
    estado: registro.estado,
    video: {
      archivo: registro.videoArchivo,
      tamanoBytes: registro.videoTamanoBytes,
      duracionMs: registro.videoDuracionMs
    },
    validacion:
      registro.validadoPor !== null && registro.validadoEn !== null
        ? {
            validador: registro.validadoPor,
            fecha: aFecha(registro.validadoEn)
          }
        : null,
    creadoEn: registro.creadoEn.toISOString(),
    actualizadoEn: registro.actualizadoEn.toISOString()
  };
}

/** Implementación de RepositorioSena respaldada por PostgreSQL vía Prisma. */
export class RepositorioSenaPrisma implements RepositorioSena {
  constructor(private readonly prisma: PrismaClient) {}

  async crear(sena: Sena): Promise<Sena> {
    try {
      const creada = await this.prisma.sena.create({
        data: {
          id: sena.id,
          unidadId: sena.unidadId,
          palabra: sena.palabra,
          palabraNormalizada: normalizarConTildes(sena.palabra),
          descripcion: sena.descripcion,
          estado: sena.estado,
          videoArchivo: sena.video.archivo,
          videoTamanoBytes: sena.video.tamanoBytes,
          videoDuracionMs: sena.video.duracionMs,
          creadoEn: new Date(sena.creadoEn),
          actualizadoEn: new Date(sena.actualizadoEn)
        }
      });
      return aDominio(creada);
    } catch (error) {
      if (esErrorUnicoPrisma(error)) {
        throw new PalabraDuplicadaError();
      }
      throw error;
    }
  }

  async obtenerPorId(id: string): Promise<Sena | null> {
    if (!esUuid(id)) {
      return null;
    }

    const registro = await this.prisma.sena.findUnique({ where: { id } });
    return registro ? aDominio(registro) : null;
  }

  async obtenerPorUnidadYPalabra(
    unidadId: string,
    palabra: string
  ): Promise<Sena | null> {
    if (!esUuid(unidadId)) {
      return null;
    }

    const registro = await this.prisma.sena.findUnique({
      where: {
        unidadId_palabraNormalizada: {
          unidadId,
          palabraNormalizada: normalizarConTildes(palabra)
        }
      }
    });
    return registro ? aDominio(registro) : null;
  }

  async listar(unidadId?: string): Promise<Sena[]> {
    if (unidadId !== undefined && !esUuid(unidadId)) {
      return [];
    }

    const registros = await this.prisma.sena.findMany({ where: { unidadId } });
    return registros.map(aDominio);
  }

  async actualizarEstado(
    sena: Sena,
    estadoAnterior: EstadoSena
  ): Promise<Sena | null> {
    // El estado anterior va en el filtro: si dos peticiones llegan a la vez,
    // solo la primera encuentra la fila.
    const [actualizada] = await this.prisma.sena.updateManyAndReturn({
      where: { id: sena.id, estado: estadoAnterior },
      data: {
        estado: sena.estado,
        validadoPor: sena.validacion?.validador ?? null,
        validadoEn: sena.validacion ? new Date(sena.validacion.fecha) : null,
        actualizadoEn: new Date(sena.actualizadoEn)
      }
    });
    return actualizada ? aDominio(actualizada) : null;
  }
}
