import { ErrorApi } from '../api/clienteApi.ts'

export const MENSAJE_CREDENCIALES = 'Correo o contraseña incorrectos'
export const MENSAJE_SIN_CONEXION =
  'No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.'
const MENSAJE_DATOS_INVALIDOS = 'Revisa el correo y la contraseña e intenta de nuevo.'
const MENSAJE_GENERICO = 'No se pudo iniciar sesión. Intenta de nuevo en unos segundos.'

function mensajeDemasiadosIntentos(segundos: number | null): string {
  if (segundos === null) return 'Demasiados intentos. Intenta de nuevo en unos minutos'
  const minutos = Math.max(1, Math.ceil(segundos / 60))
  return `Demasiados intentos. Intenta de nuevo en ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}`
}

/**
 * Traduce el error del login a un mensaje para la persona. Con 401 el mensaje es genérico:
 * nunca dice si falló el correo o la contraseña.
 */
export function mensajeErrorInicioSesion(error: unknown): string {
  if (!(error instanceof ErrorApi)) return MENSAJE_GENERICO

  switch (error.estado) {
    // 0: el navegador no llegó al servidor; 502-504: Nginx o Vite no llegaron a la API.
    case 0:
    case 502:
    case 503:
    case 504:
      return MENSAJE_SIN_CONEXION
    case 400:
      return MENSAJE_DATOS_INVALIDOS
    case 401:
      return MENSAJE_CREDENCIALES
    case 403:
      // La API explica que la cuenta está desactivada.
      return error.message
    case 429:
      return mensajeDemasiadosIntentos(error.reintentarEnSegundos)
    default:
      return MENSAJE_GENERICO
  }
}
