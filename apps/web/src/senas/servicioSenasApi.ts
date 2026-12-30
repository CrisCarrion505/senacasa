import { crearClienteApi } from '../api/clienteApi.ts'
import type { ResultadoListarSenas, Sena, ServicioSenas } from './sena.ts'

/** Servicio de señas que llama a la API de Express (T-37, SCRUM-90). */
export function crearServicioSenasApi(
  urlBase = '/api/senas',
  fetchFn?: typeof fetch,
): ServicioSenas {
  const pedir = crearClienteApi(urlBase, fetchFn)
  return {
    listar(unidadId) {
      return pedir<ResultadoListarSenas>(
        unidadId ? `?unidadId=${encodeURIComponent(unidadId)}` : '',
      )
    },
    registrar({ palabra, descripcion, unidadId, video }) {
      const formulario = new FormData()
      formulario.set('palabra', palabra)
      formulario.set('descripcion', descripcion)
      formulario.set('unidadId', unidadId)
      formulario.set('video', video)
      return pedir<Sena>('', { method: 'POST', body: formulario })
    },
  }
}
