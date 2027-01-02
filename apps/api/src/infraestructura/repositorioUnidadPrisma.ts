import { OrdenOcupadoError } from "../dominio/orden.js";
import { normalizarConTildes } from "../dominio/texto.js";
import {
  RepositorioUnidad,
  Unidad,
  UnidadDuplicadaError,
  UnidadNueva
} from "../dominio/unidad.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { UnidadModel } from "../generated/prisma/models/Unidad.js";
import { esErrorUnicoPrisma, esUuid } from "./utilidadesPrisma.js";

function aDominio(registro: UnidadModel): Unidad {
  return {
    id: registro.id,
    nombre: registro.nombre,
    orden: registro.orden,
    creadoEn: registro.creadoEn.toISOString(),
    actualizadoEn: registro.actualizadoEn.toISOString()
  };
}

/** Implementación de RepositorioUnidad respaldada por PostgreSQL vía Prisma. */
export class RepositorioUnidadPrisma implements RepositorioUnidad {
  constructor(private readonly prisma: PrismaClient) {}

  async crear(unidad: UnidadNueva): Promise<Unidad> {
    const nombreNormalizado = normalizarConTildes(unidad.nombre);
    try {
      const { _max } = await this.prisma.unidad.aggregate({
        _max: { orden: true }
      });
      const creada = await this.prisma.unidad.create({
        data: {
          id: unidad.id,
          nombre: unidad.nombre,
          nombreNormalizado,
          orden: (_max.orden ?? 0) + 1,
          creadoEn: new Date(unidad.creadoEn),
          actualizadoEn: new Date(unidad.actualizadoEn)
        }
      });
      return aDominio(creada);
    } catch (error) {
      if (!esErrorUnicoPrisma(error)) {
        throw error;
      }
      // Hay dos índices únicos: el nombre y el orden.
      const duplicada = await this.prisma.unidad.findUnique({
        where: { nombreNormalizado }
      });
      throw duplicada ? new UnidadDuplicadaError() : new OrdenOcupadoError();
    }
  }

  async listar(): Promise<Unidad[]> {
    const registros = await this.prisma.unidad.findMany({
      orderBy: { orden: "asc" }
    });
    return registros.map(aDominio);
  }

  async reordenar(ids: string[]): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Bloquea las filas para que dos reordenamientos no se mezclen.
      await tx.$queryRaw`SELECT id FROM unidades ORDER BY id FOR NO KEY UPDATE`;
      // Los negativos liberan las posiciones: el índice único se revisa fila a fila.
      await tx.unidad.updateMany({
        where: { id: { in: ids } },
        data: { orden: { multiply: -1 } }
      });
      for (const [indice, id] of ids.entries()) {
        await tx.unidad.update({ where: { id }, data: { orden: indice + 1 } });
      }
    });
  }

  async obtenerPorId(id: string): Promise<Unidad | null> {
    if (!esUuid(id)) {
      return null;
    }

    const registro = await this.prisma.unidad.findUnique({ where: { id } });
    return registro ? aDominio(registro) : null;
  }
}
