import type { ServicioCuentas } from './cuenta.ts'
import { CUENTAS_SIMULADAS } from './datosSimulados.ts'
import { crearServicioCuentasSimulado } from './servicioCuentasSimulado.ts'

/**
 * Servicio de cuentas que usa la aplicación.
 *
 * Por ahora usa datos simulados. Cuando la API de T-21 (SCRUM-68) esté integrada,
 * cambia esta línea por:
 *
 *   export const servicioCuentas: ServicioCuentas = crearServicioCuentasApi()
 *
 * (importando crearServicioCuentasApi desde './servicioCuentasApi.ts').
 */
export const servicioCuentas: ServicioCuentas = crearServicioCuentasSimulado({
  cuentasIniciales: CUENTAS_SIMULADAS,
  demoraMs: 250,
})
