import { normalizarConTildes } from "../dominio/texto.js";
import {
  RepositorioUnidad,
  Unidad,
  UnidadDuplicadaError
} from "../dominio/unidad.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { UnidadModel } from "../generated/prisma/models/Unidad.js";
import { esErrorUnicoPrisma, esUuid } from "./utilidadesPrisma.js";

function aDominio(registro: UnidadModel): Unidad {
  return {
    id: registro.id,
    nombre: registro.nombre,
    creadoEn: registro.creadoEn.toISOString(),
    actualizadoEn: registro.actualizadoEn.toISOString()
  };
}

/** Implementación de RepositorioUnidad respaldada por PostgreSQL vía Prisma. */
export class RepositorioUnidadPrisma implements RepositorioUnidad {
  constructor(private readonly prisma: PrismaClient) {}

  async crear(unidad: Unidad): Promise<Unidad> {
    try {
      const creada = await this.prisma.unidad.create({
        data: {
          id: unidad.id,
          nombre: unidad.nombre,
          nombreNormalizado: normalizarConTildes(unidad.nombre),
          creadoEn: new Date(unidad.creadoEn),
          actualizadoEn: new Date(unidad.actualizadoEn)
        }
      });
      return aDominio(creada);
    } catch (error) {
      if (esErrorUnicoPrisma(error)) {
        throw new UnidadDuplicadaError();
      }
      throw error;
    }
  }

  async obtenerPorId(id: string): Promise<Unidad | null> {
    if (!esUuid(id)) {
      return null;
    }

    const registro = await this.prisma.unidad.findUnique({ where: { id } });
    return registro ? aDominio(registro) : null;
  }
}
