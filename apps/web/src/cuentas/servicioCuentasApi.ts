import {
  ErrorCuentas,
  type Cuenta,
  type DetalleError,
  type ResultadoCrearCuenta,
  type ResultadoListarCuentas,
  type ResultadoRestablecerContrasena,
  type ServicioCuentas,
} from './cuenta.ts'

interface CuerpoError {
  error?: string
  detalles?: DetalleError[]
}

/**
 * Servicio de cuentas que llama a la API de Express (T-21, SCRUM-68).
 * Rutas acordadas: /api/cuentas, /api/cuentas/:id, /:id/estado y /:id/restablecer.
 */
export function crearServicioCuentasApi(
  urlBase = '/api/cuentas',
  fetchFn: typeof fetch = (...argumentos) => fetch(...argumentos),
): ServicioCuentas {
  async function pedir<T>(ruta: string, init: RequestInit = {}): Promise<T> {
    let respuesta: Response
    try {
      respuesta = await fetchFn(`${urlBase}${ruta}`, {
        ...init,
        headers: { 'Content-Type': 'application/json', ...init.headers },
      })
    } catch {
      throw new ErrorCuentas('No se pudo conectar con el servidor', 0)
    }

    const cuerpo: unknown = await respuesta.json().catch(() => null)
    if (!respuesta.ok) {
      const { error, detalles } = (cuerpo ?? {}) as CuerpoError
      throw new ErrorCuentas(error ?? 'Error del servidor', respuesta.status, detalles ?? [])
    }
    return cuerpo as T
  }

  const rutaCuenta = (id: string) => `/${encodeURIComponent(id)}`

  return {
    listar(buscar = '') {
      const texto = buscar.trim()
      return pedir<ResultadoListarCuentas>(texto ? `?buscar=${encodeURIComponent(texto)}` : '')
    },
    crear(datos) {
      return pedir<ResultadoCrearCuenta>('', { method: 'POST', body: JSON.stringify(datos) })
    },
    editar(id, datos) {
      return pedir<Cuenta>(rutaCuenta(id), { method: 'PATCH', body: JSON.stringify(datos) })
    },
    cambiarEstado(id, activa) {
      return pedir<Cuenta>(`${rutaCuenta(id)}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ activa }),
      })
    },
    restablecerContrasena(id) {
      return pedir<ResultadoRestablecerContrasena>(`${rutaCuenta(id)}/restablecer`, {
        method: 'POST',
      })
    },
  }
}
