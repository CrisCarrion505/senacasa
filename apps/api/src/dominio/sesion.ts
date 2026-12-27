import { CuentaPersistida, RepositorioCuenta, RolCuenta } from "./cuenta.js";

export const DURACION_SESION_HORAS = 8;
export const DURACION_SESION_MS = DURACION_SESION_HORAS * 60 * 60 * 1000;

/** Datos mínimos de sesión expuestos por /api/auth/login y /api/auth/me. */
export interface UsuarioAutenticado {
  id: string;
  nombre: string;
  rol: RolCuenta;
  debeCambiarClave: boolean;
}

/** Modelo interno de sesión persistida (solo guarda el hash del token). */
export interface SesionPersistida {
  id: string;
  tokenHash: string;
  usuarioId: string;
  creadaEn: string;
  expiraEn: string;
}

/** Puerto segregado (ISP): la autenticación solo necesita consultar cuentas. */
export type LectorCuentaAutenticacion = Pick<
  RepositorioCuenta,
  "obtenerPorCorreo" | "obtenerPorId"
>;

/** Puerto de persistencia de sesiones (DIP / Repository). */
export interface RepositorioSesion {
  crear(sesion: SesionPersistida): Promise<void>;
  obtenerPorTokenHash(tokenHash: string): Promise<SesionPersistida | null>;
  eliminarPorTokenHash(tokenHash: string): Promise<void>;
  eliminarPorUsuarioId(usuarioId: string): Promise<void>;
}

/** Estrategia de generación y hashing de tokens de sesión (Strategy / DIP). */
export interface ProveedorTokenSesion {
  generarToken(): string;
  hashearToken(token: string): string;
}

/** Estrategia de verificación de contraseñas (Strategy / DIP). */
export type VerificadorContrasena = (
  contrasena: string,
  hashAlmacenado: string
) => boolean;

export class ErrorDominioSesion extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorDominioSesion";
  }
}

export class CredencialesInvalidasError extends Error {
  constructor(mensaje = "Correo o contraseña incorrectos") {
    super(mensaje);
    this.name = "CredencialesInvalidasError";
  }
}

export class CuentaDesactivadaError extends Error {
  constructor(
    mensaje = "Tu cuenta está desactivada. Contacta al administrador"
  ) {
    super(mensaje);
    this.name = "CuentaDesactivadaError";
  }
}

export class SesionNoValidaError extends Error {
  constructor(mensaje = "No autenticado") {
    super(mensaje);
    this.name = "SesionNoValidaError";
  }
}

export function aUsuarioAutenticado(
  cuenta: CuentaPersistida
): UsuarioAutenticado {
  return {
    id: cuenta.id,
    nombre: cuenta.nombre,
    rol: cuenta.rol,
    debeCambiarClave: cuenta.debeCambiarClave
  };
}

export function crearEntidadSesion(
  id: string,
  tokenHash: string,
  usuarioId: string,
  ahora: Date = new Date(),
  duracionMs: number = DURACION_SESION_MS
): SesionPersistida {
  const idLimpio = id.trim();
  if (!idLimpio) {
    throw new ErrorDominioSesion("El id de la sesión es obligatorio");
  }

  const hashLimpio = tokenHash.trim();
  if (!hashLimpio) {
    throw new ErrorDominioSesion("El hash del token de sesión es obligatorio");
  }

  const usuarioIdLimpio = usuarioId.trim();
  if (!usuarioIdLimpio) {
    throw new ErrorDominioSesion("El id del usuario es obligatorio");
  }

  if (!Number.isFinite(duracionMs) || duracionMs <= 0) {
    throw new ErrorDominioSesion(
      "La duración de la sesión debe ser un número positivo"
    );
  }

  const expiraEn = new Date(ahora.getTime() + duracionMs);

  return {
    id: idLimpio,
    tokenHash: hashLimpio,
    usuarioId: usuarioIdLimpio,
    creadaEn: ahora.toISOString(),
    expiraEn: expiraEn.toISOString()
  };
}

export function estaSesionExpirada(
  sesion: SesionPersistida,
  ahora: Date = new Date()
): boolean {
  return ahora.getTime() >= new Date(sesion.expiraEn).getTime();
}
