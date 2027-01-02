import { esErrorDeConexion, MENSAJE_SIN_CONEXION } from './mensajesInicioSesion.ts'

const MENSAJE_GENERICO = 'No pudimos guardar tu respuesta. Intenta de nuevo en unos segundos.'

/** Mensaje para la familia si no se pudo guardar el consentimiento. */
export function mensajeErrorConsentimiento(error: unknown): string {
  return esErrorDeConexion(error) ? MENSAJE_SIN_CONEXION : MENSAJE_GENERICO
}
