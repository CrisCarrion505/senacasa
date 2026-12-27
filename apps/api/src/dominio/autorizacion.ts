import { RolCuenta } from "./cuenta.js";
import { UsuarioAutenticado } from "./sesion.js";

/** Puerto segregado (ISP/DIP): los middlewares solo necesitan resolver la sesión. */
export interface ResolvedorSesion {
  obtenerUsuarioAutenticado(
    token: string | undefined
  ): Promise<UsuarioAutenticado>;
}

export class AccesoDenegadoError extends Error {
  constructor(mensaje = "No tienes permisos para acceder a este recurso") {
    super(mensaje);
    this.name = "AccesoDenegadoError";
  }
}

export function tieneRolPermitido(
  rol: RolCuenta,
  rolesPermitidos: readonly RolCuenta[]
): boolean {
  if (rolesPermitidos.length === 0) {
    return true;
  }

  return rolesPermitidos.includes(rol);
}

export function verificarRolPermitido(
  usuario: UsuarioAutenticado,
  rolesPermitidos: readonly RolCuenta[]
): void {
  if (!tieneRolPermitido(usuario.rol, rolesPermitidos)) {
    throw new AccesoDenegadoError();
  }
}
