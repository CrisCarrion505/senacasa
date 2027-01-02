import {
  normalizarCorreoBloqueo,
  RegistroIntentosLogin,
  RepositorioBloqueoLogin
} from "../dominio/bloqueoLogin.js";

function copiar(registro: RegistroIntentosLogin): RegistroIntentosLogin {
  return {
    correo: registro.correo,
    intentosFallidos: [...registro.intentosFallidos],
    bloqueadoHasta: registro.bloqueadoHasta
  };
}

export class RepositorioBloqueoLoginMemoria implements RepositorioBloqueoLogin {
  private readonly registros = new Map<string, RegistroIntentosLogin>();

  async obtenerPorCorreo(
    correo: string
  ): Promise<RegistroIntentosLogin | null> {
    const registro = this.registros.get(normalizarCorreoBloqueo(correo));
    return registro ? copiar(registro) : null;
  }

  async guardar(registro: RegistroIntentosLogin): Promise<void> {
    const copia = copiar({
      ...registro,
      correo: normalizarCorreoBloqueo(registro.correo)
    });
    this.registros.set(copia.correo, copia);
  }

  async eliminarPorCorreo(correo: string): Promise<void> {
    this.registros.delete(normalizarCorreoBloqueo(correo));
  }
}
