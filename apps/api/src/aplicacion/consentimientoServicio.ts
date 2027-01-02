import { AccesoDenegadoError } from "../dominio/autorizacion.js";
import { aceptarConsentimientoCuenta } from "../dominio/cuenta.js";
import {
  aUsuarioAutenticado,
  RepositorioConsentimientoUsuario,
  SesionNoValidaError,
  UsuarioAutenticado
} from "../dominio/sesion.js";

export interface OpcionesConsentimientoServicio {
  ahora?: () => Date;
}

/**
 * Caso de uso de aceptación del consentimiento informado (HU-03 / T-33).
 * Solo aplica a cuentas familiares activas y conserva la fecha original de aceptación.
 */
export class ConsentimientoServicio {
  private readonly ahora: () => Date;

  constructor(
    private readonly repositorio: RepositorioConsentimientoUsuario,
    opciones: OpcionesConsentimientoServicio = {}
  ) {
    this.ahora = opciones.ahora ?? (() => new Date());
  }

  async aceptarConsentimiento(usuarioId: string): Promise<UsuarioAutenticado> {
    const cuenta = await this.repositorio.obtenerPorId(usuarioId);
    if (!cuenta || !cuenta.activa) {
      throw new SesionNoValidaError();
    }

    if (cuenta.rol !== "familiar") {
      throw new AccesoDenegadoError(
        "Solo las cuentas familiares deben aceptar el consentimiento informado"
      );
    }

    if (cuenta.consentimientoAceptadoEn !== null) {
      return aUsuarioAutenticado(cuenta);
    }

    const actualizada = aceptarConsentimientoCuenta(cuenta, this.ahora());
    const guardada = await this.repositorio.actualizar(actualizada);
    return aUsuarioAutenticado(guardada);
  }
}
