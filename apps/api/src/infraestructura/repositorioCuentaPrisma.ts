import {
  CorreoDuplicadoError,
  CuentaPersistida,
  RepositorioCuenta
} from "../dominio/cuenta.js";
import type { PrismaClient } from "../generated/prisma/client.js";
import type { UsuarioModel } from "../generated/prisma/models/Usuario.js";

const PATRON_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function aDominio(registro: UsuarioModel): CuentaPersistida {
  return {
    id: registro.id,
    nombre: registro.nombre,
    correo: registro.correo,
    rol: registro.rol,
    activa: registro.activo,
    contrasenaHash: registro.contrasenaHash,
    debeCambiarClave: registro.debeCambiarClave,
    consentimientoAceptadoEn: registro.consentimientoAceptadoEn
      ? registro.consentimientoAceptadoEn.toISOString()
      : null,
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

/** Implementación de RepositorioCuenta respaldada por PostgreSQL vía Prisma. */
export class RepositorioCuentaPrisma implements RepositorioCuenta {
  constructor(private readonly prisma: PrismaClient) {}

  async crear(cuenta: CuentaPersistida): Promise<CuentaPersistida> {
    try {
      const creado = await this.prisma.usuario.create({
        data: {
          id: cuenta.id,
          nombre: cuenta.nombre,
          correo: cuenta.correo,
          rol: cuenta.rol,
          activo: cuenta.activa,
          contrasenaHash: cuenta.contrasenaHash,
          debeCambiarClave: cuenta.debeCambiarClave,
          consentimientoAceptadoEn: cuenta.consentimientoAceptadoEn
            ? new Date(cuenta.consentimientoAceptadoEn)
            : null,
          creadoEn: new Date(cuenta.creadoEn),
          actualizadoEn: new Date(cuenta.actualizadoEn)
        }
      });
      return aDominio(creado);
    } catch (error) {
      if (esErrorUnicoPrisma(error)) {
        throw new CorreoDuplicadoError();
      }
      throw error;
    }
  }

  async actualizar(cuenta: CuentaPersistida): Promise<CuentaPersistida> {
    try {
      const actualizado = await this.prisma.usuario.update({
        where: { id: cuenta.id },
        data: {
          nombre: cuenta.nombre,
          correo: cuenta.correo,
          rol: cuenta.rol,
          activo: cuenta.activa,
          contrasenaHash: cuenta.contrasenaHash,
          debeCambiarClave: cuenta.debeCambiarClave,
          consentimientoAceptadoEn: cuenta.consentimientoAceptadoEn
            ? new Date(cuenta.consentimientoAceptadoEn)
            : null,
          actualizadoEn: new Date(cuenta.actualizadoEn)
        }
      });
      return aDominio(actualizado);
    } catch (error) {
      if (esErrorUnicoPrisma(error)) {
        throw new CorreoDuplicadoError();
      }
      throw error;
    }
  }

  async obtenerPorId(id: string): Promise<CuentaPersistida | null> {
    if (!PATRON_UUID.test(id)) {
      return null;
    }

    const registro = await this.prisma.usuario.findUnique({
      where: { id }
    });
    return registro ? aDominio(registro) : null;
  }

  async obtenerPorCorreo(correo: string): Promise<CuentaPersistida | null> {
    const registro = await this.prisma.usuario.findUnique({
      where: { correo: correo.trim().toLowerCase() }
    });
    return registro ? aDominio(registro) : null;
  }

  async listar(): Promise<CuentaPersistida[]> {
    const registros = await this.prisma.usuario.findMany();
    return registros.map(aDominio);
  }
}
