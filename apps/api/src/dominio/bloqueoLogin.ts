export const MAX_INTENTOS_FALLIDOS = 5;
export const VENTANA_INTENTOS_MINUTOS = 15;
export const VENTANA_INTENTOS_MS = VENTANA_INTENTOS_MINUTOS * 60 * 1000;
export const DURACION_BLOQUEO_MINUTOS = 15;
export const DURACION_BLOQUEO_MS = DURACION_BLOQUEO_MINUTOS * 60 * 1000;

export interface ConfiguracionBloqueoLogin {
  maxIntentos?: number;
  ventanaMs?: number;
  duracionBloqueoMs?: number;
}

/** Estado persistido de intentos fallidos y bloqueo temporal por correo. */
export interface RegistroIntentosLogin {
  correo: string;
  intentosFallidos: string[];
  bloqueadoHasta: string | null;
}

export interface ResultadoIntentoFallido {
  registro: RegistroIntentosLogin;
  bloqueado: boolean;
  segundosRestantes: number;
}

/** Puerto de persistencia para el estado de bloqueo por correo (DIP / Repository). */
export interface RepositorioBloqueoLogin {
  obtenerPorCorreo(correo: string): Promise<RegistroIntentosLogin | null>;
  guardar(registro: RegistroIntentosLogin): Promise<void>;
  eliminarPorCorreo(correo: string): Promise<void>;
}

/** Puerto de política de bloqueo temporal inyectable en autenticación (OCP / Strategy). */
export interface PoliticaBloqueoLogin {
  verificarPermitido(correo: string, ahora: Date): Promise<void>;
  registrarFallo(correo: string, ahora: Date): Promise<void>;
  limpiar(correo: string): Promise<void>;
}

export class DemasiadosIntentosError extends Error {
  readonly segundosRestantes: number;

  constructor(
    segundosRestantes: number,
    mensaje = "Demasiados intentos fallidos. Intenta nuevamente más tarde"
  ) {
    super(mensaje);
    this.name = "DemasiadosIntentosError";
    this.segundosRestantes = Math.max(1, Math.ceil(segundosRestantes));
  }
}

export function normalizarCorreoBloqueo(correo: string): string {
  return correo.trim().toLowerCase();
}

export function estaBloqueado(
  registro: RegistroIntentosLogin | null,
  ahora: Date = new Date()
): boolean {
  if (!registro?.bloqueadoHasta) {
    return false;
  }

  return ahora.getTime() < new Date(registro.bloqueadoHasta).getTime();
}

export function segundosRestantesBloqueo(
  registro: RegistroIntentosLogin | null,
  ahora: Date = new Date()
): number {
  if (!registro?.bloqueadoHasta) {
    return 0;
  }

  const restanteMs =
    new Date(registro.bloqueadoHasta).getTime() - ahora.getTime();
  return restanteMs > 0 ? Math.ceil(restanteMs / 1000) : 0;
}

/**
 * Aplica la ventana deslizante de 15 minutos y activa el bloqueo temporal
 * al alcanzar el quinto intento fallido.
 */
export function registrarIntentoFallido(
  registroActual: RegistroIntentosLogin | null,
  correo: string,
  ahora: Date = new Date(),
  configuracion: ConfiguracionBloqueoLogin = {}
): ResultadoIntentoFallido {
  const maxIntentos = configuracion.maxIntentos ?? MAX_INTENTOS_FALLIDOS;
  const ventanaMs = configuracion.ventanaMs ?? VENTANA_INTENTOS_MS;
  const duracionBloqueoMs =
    configuracion.duracionBloqueoMs ?? DURACION_BLOQUEO_MS;

  const correoNormalizado = normalizarCorreoBloqueo(correo);
  const ahoraMs = ahora.getTime();

  const intentosPrevios =
    registroActual && !registroActual.bloqueadoHasta
      ? registroActual.intentosFallidos.filter(
          (marca) => ahoraMs - new Date(marca).getTime() < ventanaMs
        )
      : [];

  const intentosVigentes = [...intentosPrevios, ahora.toISOString()];

  if (intentosVigentes.length >= maxIntentos) {
    const bloqueadoHasta = new Date(ahoraMs + duracionBloqueoMs).toISOString();
    return {
      registro: {
        correo: correoNormalizado,
        intentosFallidos: [],
        bloqueadoHasta
      },
      bloqueado: true,
      segundosRestantes: Math.ceil(duracionBloqueoMs / 1000)
    };
  }

  return {
    registro: {
      correo: correoNormalizado,
      intentosFallidos: intentosVigentes,
      bloqueadoHasta: null
    },
    bloqueado: false,
    segundosRestantes: 0
  };
}
