import type { Location } from 'react-router'

export const RUTA_CONSENTIMIENTO = '/app/consentimiento'

/** Lo que guardan los guardias para volver a la página que la persona quería abrir. */
export interface EstadoRedireccion {
  desde?: string
}

/** Recuerda la ruta actual (con búsqueda y ancla) para volver a ella después. */
export function recordarRuta(ubicacion: Location): EstadoRedireccion {
  return { desde: `${ubicacion.pathname}${ubicacion.search}${ubicacion.hash}` }
}

/**
 * A dónde volver: solo rutas internas de /app (nunca otra dirección) y nunca otra vez
 * a la pantalla de consentimiento.
 */
export function destinoSeguro(estado: unknown): string {
  const desde = (estado as EstadoRedireccion | null)?.desde
  if (!desde?.startsWith('/app') || desde.startsWith(RUTA_CONSENTIMIENTO)) return '/app'
  return desde
}
