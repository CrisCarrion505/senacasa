import type { ServicioCuentas } from './cuenta.ts'
import { crearServicioCuentasApi } from './servicioCuentasApi.ts'

/** Servicio de cuentas conectado a la API de Express (/api/cuentas). */
export const servicioCuentas: ServicioCuentas = crearServicioCuentasApi()
