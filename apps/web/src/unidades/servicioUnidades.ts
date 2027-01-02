import { crearServicioUnidadesApi } from './servicioUnidadesApi.ts'
import type { ServicioUnidades } from './unidad.ts'

/** Servicio de unidades conectado a la API de Express (/api/unidades). */
export const servicioUnidades: ServicioUnidades = crearServicioUnidadesApi()
