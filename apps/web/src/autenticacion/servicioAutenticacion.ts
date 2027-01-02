import type { ServicioAutenticacion } from './autenticacion.ts'
import { crearServicioAutenticacionApi } from './servicioAutenticacionApi.ts'

/** Servicio de autenticación que usa la aplicación: la API ya existe (T-28, SCRUM-81). */
export const servicioAutenticacion: ServicioAutenticacion = crearServicioAutenticacionApi()
