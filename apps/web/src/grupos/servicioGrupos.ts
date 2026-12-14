import type { ServicioGrupos } from './grupo.ts'
import { crearServicioGruposApi } from './servicioGruposApi.ts'

/** Servicio de grupos que usa la aplicación: la API de grupos ya existe (T-24, SCRUM-71). */
export const servicioGrupos: ServicioGrupos = crearServicioGruposApi()
