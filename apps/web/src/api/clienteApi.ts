import type { DetalleError } from '../cuentas/cuenta.ts'

interface CuerpoError {
  error?: string
  detalles?: DetalleError[]
}

/** Error con la misma forma que responde la API: `{ error, detalles: [{ campo, mensaje }] }`. */
export class ErrorApi extends Error {
  readonly estado: number
  readonly detalles: DetalleError[]
  /** Segundos de la cabecera Retry-After (por ejemplo, en un 429), o null si no vino. */
  readonly reintentarEnSegundos: number | null

  constructor(
    mensaje: string,
    estado = 400,
    detalles: DetalleError[] = [],
    reintentarEnSegundos: number | null = null,
  ) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.estado = estado
    this.detalles = detalles
    this.reintentarEnSegundos = reintentarEnSegundos
  }
}

/** Lee Retry-After cuando viene en segundos; la API no usa el formato de fecha. */
function leerReintentarEn(respuesta: Response): number | null {
  const valor = respuesta.headers.get('Retry-After')?.trim()
  if (!valor || !/^\d+$/.test(valor)) return null
  return Number(valor)
}

/**
 * Crea la función que llama a la API. La cookie de sesión viaja sola porque la web y la
 * API comparten dominio. Con FormData, el navegador pone el Content-Type.
 */
export function crearClienteApi(
  urlBase: string,
  fetchFn: typeof fetch = (...argumentos) => fetch(...argumentos),
) {
  return async function pedir<T>(ruta = '', init: RequestInit = {}): Promise<T> {
    let respuesta: Response
    try {
      respuesta = await fetchFn(`${urlBase}${ruta}`, init)
    } catch {
      throw new ErrorApi('No se pudo conectar con el servidor', 0)
    }

    const cuerpo: unknown = await respuesta.json().catch(() => null)
    if (!respuesta.ok) {
      const { error, detalles } = (cuerpo ?? {}) as CuerpoError
      throw new ErrorApi(
        error ?? 'Error del servidor',
        respuesta.status,
        detalles ?? [],
        leerReintentarEn(respuesta),
      )
    }
    return cuerpo as T
  }
}
