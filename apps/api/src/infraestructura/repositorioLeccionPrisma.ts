import {
  Leccion,
  LeccionDuplicadaError,
  LeccionNueva,
  RepositorioLeccion
} from "../dominio/leccion.js";
import { OrdenOcupadoError } from "../dominio/orden.js";
import { normalizarConTildes } from "../dominio/texto.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { LeccionModel } from "../generated/prisma/models/Leccion.js";
import { esErrorUnicoPrisma, esUuid } from "./utilidadesPrisma.js";

const incluirSenas = {
  senas: { select: { senaId: true }, orderBy: { posicion: "asc" } }
} as const;

function aDominio(
  registro: LeccionModel & { senas: { senaId: string }[] }
): Leccion {
  return {
    id: registro.id,
    unidadId: registro.unidadId,
    nombre: registro.nombre,
    orden: registro.orden,
    senasIds: registro.senas.map(({ senaId }) => senaId),
    creadoEn: registro.creadoEn.toISOString(),
    actualizadoEn: registro.actualizadoEn.toISOString()
  };
}

function aPosiciones(senasIds: string[]) {
  return senasIds.map((senaId, indice) => ({ senaId, posicion: indice + 1 }));
}

/** Implementación de RepositorioLeccion respaldada por PostgreSQL vía Prisma. */
export class RepositorioLeccionPrisma implements RepositorioLeccion {
  constructor(private readonly prisma: PrismaClient) {}

  async crear(leccion: LeccionNueva): Promise<Leccion> {
    const { unidadId } = leccion;
    const nombreNormalizado = normalizarConTildes(leccion.nombre);
    try {
      const { _max } = await this.prisma.leccion.aggregate({
        where: { unidadId },
        _max: { orden: true }
      });
      const creada = await this.prisma.leccion.create({
        data: {
          id: leccion.id,
          unidadId,
          nombre: leccion.nombre,
          nombreNormalizado,
          orden: (_max.orden ?? 0) + 1,
          creadoEn: new Date(leccion.creadoEn),
          actualizadoEn: new Date(leccion.actualizadoEn),
          senas: { create: aPosiciones(leccion.senasIds) }
        },
        include: incluirSenas
      });
      return aDominio(creada);
    } catch (error) {
      if (!esErrorUnicoPrisma(error)) {
        throw error;
      }
      // Hay dos índices únicos en la unidad: el nombre y el orden.
      const duplicada = await this.prisma.leccion.findUnique({
        where: { unidadId_nombreNormalizado: { unidadId, nombreNormalizado } }
      });
      throw duplicada ? new LeccionDuplicadaError() : new OrdenOcupadoError();
    }
  }

  async obtenerPorId(id: string): Promise<Leccion | null> {
    if (!esUuid(id)) {
      return null;
    }

    const registro = await this.prisma.leccion.findUnique({
      where: { id },
      include: incluirSenas
    });
    return registro ? aDominio(registro) : null;
  }

  async listar(unidadId: string): Promise<Leccion[]> {
    if (!esUuid(unidadId)) {
      return [];
    }

    const registros = await this.prisma.leccion.findMany({
      where: { unidadId },
      orderBy: { orden: "asc" },
      include: incluirSenas
    });
    return registros.map(aDominio);
  }

  async reordenar(unidadId: string, ids: string[]): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Bloquea las filas para que dos reordenamientos no se mezclen.
      await tx.$queryRaw`SELECT id FROM lecciones WHERE unidad_id = ${unidadId}::uuid ORDER BY id FOR NO KEY UPDATE`;
      // Los negativos liberan las posiciones: el índice único se revisa fila a fila.
      await tx.leccion.updateMany({
        where: { unidadId, id: { in: ids } },
        data: { orden: { multiply: -1 } }
      });
      for (const [indice, id] of ids.entries()) {
        await tx.leccion.update({
          where: { id, unidadId },
          data: { orden: indice + 1 }
        });
      }
    });
  }

  async guardarSenas(leccion: Leccion): Promise<Leccion> {
    return this.prisma.$transaction(async (tx) => {
      // Actualizar primero bloquea la lección hasta terminar el reemplazo.
      await tx.leccion.update({
        where: { id: leccion.id },
        data: { actualizadoEn: new Date(leccion.actualizadoEn) }
      });
      await tx.leccionSena.deleteMany({ where: { leccionId: leccion.id } });
      const guardada = await tx.leccion.update({
        where: { id: leccion.id },
        data: {
          actualizadoEn: new Date(leccion.actualizadoEn),
          senas: { create: aPosiciones(leccion.senasIds) }
        },
        include: incluirSenas
      });
      return aDominio(guardada);
    });
  }
}
