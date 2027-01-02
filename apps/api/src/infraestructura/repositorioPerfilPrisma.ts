import {
  ApodoDuplicadoError,
  normalizarApodo,
  Perfil,
  RepositorioPerfil
} from "../dominio/perfil.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { PerfilModel } from "../generated/prisma/models/Perfil.js";

const PATRON_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function aDominio(registro: PerfilModel): Perfil {
  return {
    id: registro.id,
    cuentaId: registro.usuarioId,
    apodo: registro.apodo,
    avatar: registro.avatar,
    creadoEn: registro.creadoEn.toISOString(),
    actualizadoEn: registro.actualizadoEn.toISOString()
  };
}

function esErrorUnicoPrisma(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

/** Implementación de RepositorioPerfil respaldada por PostgreSQL vía Prisma. */
export class RepositorioPerfilPrisma implements RepositorioPerfil {
  constructor(private readonly prisma: PrismaClient) {}

  async listarPorCuenta(cuentaId: string): Promise<Perfil[]> {
    if (!PATRON_UUID.test(cuentaId)) {
      return [];
    }

    const registros = await this.prisma.perfil.findMany({
      where: { usuarioId: cuentaId }
    });
    return registros.map(aDominio);
  }

  async obtenerPorId(id: string): Promise<Perfil | null> {
    if (!PATRON_UUID.test(id)) {
      return null;
    }

    const registro = await this.prisma.perfil.findUnique({
      where: { id }
    });
    return registro ? aDominio(registro) : null;
  }

  async obtenerPorCuentaYApodo(
    cuentaId: string,
    apodoNormalizado: string
  ): Promise<Perfil | null> {
    if (!PATRON_UUID.test(cuentaId)) {
      return null;
    }

    const registro = await this.prisma.perfil.findUnique({
      where: {
        usuarioId_apodoNormalizado: {
          usuarioId: cuentaId,
          apodoNormalizado: normalizarApodo(apodoNormalizado)
        }
      }
    });
    return registro ? aDominio(registro) : null;
  }

  async crear(perfil: Perfil): Promise<Perfil> {
    try {
      const creado = await this.prisma.perfil.create({
        data: {
          id: perfil.id,
          usuarioId: perfil.cuentaId,
          apodo: perfil.apodo,
          apodoNormalizado: normalizarApodo(perfil.apodo),
          avatar: perfil.avatar,
          creadoEn: new Date(perfil.creadoEn),
          actualizadoEn: new Date(perfil.actualizadoEn)
        }
      });
      return aDominio(creado);
    } catch (error) {
      if (esErrorUnicoPrisma(error)) {
        throw new ApodoDuplicadoError();
      }
      throw error;
    }
  }

  async actualizar(perfil: Perfil): Promise<Perfil> {
    try {
      const actualizado = await this.prisma.perfil.update({
        where: { id: perfil.id },
        data: {
          apodo: perfil.apodo,
          apodoNormalizado: normalizarApodo(perfil.apodo),
          avatar: perfil.avatar,
          actualizadoEn: new Date(perfil.actualizadoEn)
        }
      });
      return aDominio(actualizado);
    } catch (error) {
      if (esErrorUnicoPrisma(error)) {
        throw new ApodoDuplicadoError();
      }
      throw error;
    }
  }

  async eliminar(id: string): Promise<void> {
    if (!PATRON_UUID.test(id)) {
      return;
    }

    await this.prisma.perfil.deleteMany({
      where: { id }
    });
  }
}
