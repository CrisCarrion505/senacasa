import { RepositorioSesion, SesionPersistida } from "../dominio/sesion.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { SesionModel } from "../generated/prisma/models/Sesion.js";

function aDominio(registro: SesionModel): SesionPersistida {
  return {
    id: registro.id,
    tokenHash: registro.tokenHash,
    usuarioId: registro.usuarioId,
    creadaEn: registro.creadaEn.toISOString(),
    expiraEn: registro.expiraEn.toISOString()
  };
}

/** Implementación de RepositorioSesion respaldada por PostgreSQL vía Prisma. */
export class RepositorioSesionPrisma implements RepositorioSesion {
  constructor(private readonly prisma: PrismaClient) {}

  async crear(sesion: SesionPersistida): Promise<void> {
    await this.prisma.sesion.create({
      data: {
        id: sesion.id,
        tokenHash: sesion.tokenHash,
        usuarioId: sesion.usuarioId,
        creadaEn: new Date(sesion.creadaEn),
        expiraEn: new Date(sesion.expiraEn)
      }
    });
  }

  async obtenerPorTokenHash(
    tokenHash: string
  ): Promise<SesionPersistida | null> {
    const registro = await this.prisma.sesion.findUnique({
      where: { tokenHash }
    });
    return registro ? aDominio(registro) : null;
  }

  async eliminarPorTokenHash(tokenHash: string): Promise<void> {
    await this.prisma.sesion.deleteMany({
      where: { tokenHash }
    });
  }

  async eliminarPorUsuarioId(usuarioId: string): Promise<void> {
    await this.prisma.sesion.deleteMany({
      where: { usuarioId }
    });
  }
}
