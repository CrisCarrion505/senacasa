import { crearClienteApi } from '../api/clienteApi.ts'
import type { ResultadoListarUnidades, ServicioUnidades } from './unidad.ts'

/** Servicio de unidades que llama a la API de Express (T-41, SCRUM-94). */
export function crearServicioUnidadesApi(
  urlBase = '/api/unidades',
  fetchFn?: typeof fetch,
): ServicioUnidades {
  const pedir = crearClienteApi(urlBase, fetchFn)
  return {
    listar() {
      return pedir<ResultadoListarUnidades>()
    },
  }
}
