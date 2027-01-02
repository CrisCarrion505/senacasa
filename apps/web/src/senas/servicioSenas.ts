import type { ServicioSenas } from './sena.ts'
import { crearServicioSenasApi } from './servicioSenasApi.ts'

/** Servicio de señas conectado a la API de Express (/api/senas). */
export const servicioSenas: ServicioSenas = crearServicioSenasApi()
