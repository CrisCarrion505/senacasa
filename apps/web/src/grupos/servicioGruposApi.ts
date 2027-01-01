import type { DetalleError } from '../cuentas/cuenta.ts'
import {
  ErrorGrupos,
  type DatosCrearGrupo,
  type Grupo,
  type ResultadoListarGrupos,
  type ServicioGrupos,
} from './grupo.ts'

interface CuerpoError {
  error?: string
  detalles?: DetalleError[]
}

/**
 * Servicio de grupos que llama a la API de Express (T-24, SCRUM-71).
 * Rutas: /api/grupos, /:id/docente, /:id/familias y /:id/familias/:familiaId.
 */
export function crearServicioGruposApi(
  urlBase = '/api/grupos',
  fetchFn: typeof fetch = (...argumentos) => fetch(...argumentos),
): ServicioGrupos {
  async function pedir<T>(ruta: string, init: RequestInit = {}): Promise<T> {
    let respuesta: Response
    try {
      respuesta = await fetchFn(`${urlBase}${ruta}`, {
        ...init,
        headers: { 'Content-Type': 'application/json', ...init.headers },
      })
    } catch {
      throw new ErrorGrupos('No se pudo conectar con el servidor', 0)
    }

    const cuerpo: unknown = await respuesta.json().catch(() => null)
    if (!respuesta.ok) {
      const { error, detalles } = (cuerpo ?? {}) as CuerpoError
      throw new ErrorGrupos(error ?? 'Error del servidor', respuesta.status, detalles ?? [])
    }
    return cuerpo as T
  }

  const rutaGrupo = (id: string) => `/${encodeURIComponent(id)}`

  return {
    listar() {
      return pedir<ResultadoListarGrupos>('')
    },
    crear(datos: DatosCrearGrupo) {
      return pedir<Grupo>('', { method: 'POST', body: JSON.stringify(datos) })
    },
    asignarDocente(id, docenteId) {
      return pedir<Grupo>(`${rutaGrupo(id)}/docente`, {
        method: 'PATCH',
        body: JSON.stringify({ docenteId }),
      })
    },
    asignarFamilias(id, familiasIds) {
      return pedir<Grupo>(`${rutaGrupo(id)}/familias`, {
        method: 'POST',
        body: JSON.stringify({ familiasIds }),
      })
    },
    quitarFamilia(id, familiaId) {
      return pedir<Grupo>(`${rutaGrupo(id)}/familias/${encodeURIComponent(familiaId)}`, {
        method: 'DELETE',
      })
    },
  }
}
