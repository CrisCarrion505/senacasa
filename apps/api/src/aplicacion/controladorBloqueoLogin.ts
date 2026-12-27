import {
  ConfiguracionBloqueoLogin,
  DemasiadosIntentosError,
  estaBloqueado,
  normalizarCorreoBloqueo,
  PoliticaBloqueoLogin,
  registrarIntentoFallido,
  RepositorioBloqueoLogin,
  segundosRestantesBloqueo
} from "../dominio/bloqueoLogin.js";

/**
 * Implementación de la política de bloqueo temporal por correo:
 * tras 5 intentos fallidos en 15 minutos, bloquea durante 15 minutos.
 */
export class ControladorBloqueoLogin implements PoliticaBloqueoLogin {
  constructor(
    private readonly repositorio: RepositorioBloqueoLogin,
    private readonly configuracion: ConfiguracionBloqueoLogin = {}
  ) {}

  async verificarPermitido(correo: string, ahora: Date): Promise<void> {
    const correoNormalizado = normalizarCorreoBloqueo(correo);
    const registro = await this.repositorio.obtenerPorCorreo(correoNormalizado);

    if (estaBloqueado(registro, ahora)) {
      throw new DemasiadosIntentosError(
        segundosRestantesBloqueo(registro, ahora)
      );
    }

    if (registro?.bloqueadoHasta) {
      await this.repositorio.eliminarPorCorreo(correoNormalizado);
    }
  }

  async registrarFallo(correo: string, ahora: Date): Promise<void> {
    const correoNormalizado = normalizarCorreoBloqueo(correo);
    const actual = await this.repositorio.obtenerPorCorreo(correoNormalizado);
    const resultado = registrarIntentoFallido(
      actual,
      correoNormalizado,
      ahora,
      this.configuracion
    );

    await this.repositorio.guardar(resultado.registro);

    if (resultado.bloqueado) {
      throw new DemasiadosIntentosError(resultado.segundosRestantes);
    }
  }

  async limpiar(correo: string): Promise<void> {
    await this.repositorio.eliminarPorCorreo(normalizarCorreoBloqueo(correo));
  }
}
