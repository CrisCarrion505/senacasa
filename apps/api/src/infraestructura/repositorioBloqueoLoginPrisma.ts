import {
  normalizarCorreoBloqueo,
  RegistroIntentosLogin,
  RepositorioBloqueoLogin
} from "../dominio/bloqueoLogin.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { BloqueoLoginModel } from "../generated/prisma/models/BloqueoLogin.js";

function aDominio(registro: BloqueoLoginModel): RegistroIntentosLogin {
  return {
    correo: registro.correo,
    intentosFallidos: registro.intentosFallidos.map((fecha) =>
      fecha.toISOString()
    ),
    bloqueadoHasta: registro.bloqueadoHasta
      ? registro.bloqueadoHasta.toISOString()
      : null
  };
}

/** Implementación de RepositorioBloqueoLogin respaldada por PostgreSQL vía Prisma. */
export class RepositorioBloqueoLoginPrisma implements RepositorioBloqueoLogin {
  constructor(private readonly prisma: PrismaClient) {}

  async obtenerPorCorreo(
    correo: string
  ): Promise<RegistroIntentosLogin | null> {
    const registro = await this.prisma.bloqueoLogin.findUnique({
      where: { correo: normalizarCorreoBloqueo(correo) }
    });
    return registro ? aDominio(registro) : null;
  }

  async guardar(registro: RegistroIntentosLogin): Promise<void> {
    const correoNormalizado = normalizarCorreoBloqueo(registro.correo);
    const intentosFallidos = registro.intentosFallidos.map(
      (marca) => new Date(marca)
    );
    const bloqueadoHasta = registro.bloqueadoHasta
      ? new Date(registro.bloqueadoHasta)
      : null;

    await this.prisma.bloqueoLogin.upsert({
      where: { correo: correoNormalizado },
      create: {
        correo: correoNormalizado,
        intentosFallidos,
        bloqueadoHasta
      },
      update: {
        intentosFallidos,
        bloqueadoHasta
      }
    });
  }

  async eliminarPorCorreo(correo: string): Promise<void> {
    await this.prisma.bloqueoLogin.deleteMany({
      where: { correo: normalizarCorreoBloqueo(correo) }
    });
  }
}
