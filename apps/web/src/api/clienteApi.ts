import type { DetalleError } from '../cuentas/cuenta.ts'

interface CuerpoError {
  error?: string
  detalles?: DetalleError[]
}

/** Error con la misma forma que responde la API: `{ error, detalles: [{ campo, mensaje }] }`. */
export class ErrorApi extends Error {
  readonly estado: number
  readonly detalles: DetalleError[]

  constructor(mensaje: string, estado = 400, detalles: DetalleError[] = []) {
    super(mensaje)
    this.name = 'ErrorApi'
    this.estado = estado
    this.detalles = detalles
  }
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
      throw new ErrorApi(error ?? 'Error del servidor', respuesta.status, detalles ?? [])
    }
    return cuerpo as T
  }
}
