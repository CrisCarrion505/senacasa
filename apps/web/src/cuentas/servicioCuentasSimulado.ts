import { generarContrasenaTemporal } from './contrasenaTemporal.ts'
import {
  ErrorCuentas,
  type Cuenta,
  type DatosEditarCuenta,
  type ServicioCuentas,
} from './cuenta.ts'
import { normalizarTexto, validarDatosCuenta } from './validacion.ts'

export interface OpcionesServicioSimulado {
  cuentasIniciales?: Cuenta[]
  generarId?: () => string
  generarContrasena?: () => string
  ahora?: () => Date
  /** Espera artificial para imitar la red y ver los estados de carga. */
  demoraMs?: number
}

const MENSAJE_CORREO_REPETIDO = 'Ya existe una cuenta con ese correo'

function esperar(ms: number): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, ms))
}

function copiar(cuenta: Cuenta): Cuenta {
  return { ...cuenta }
}

/**
 * Servicio de cuentas en memoria, con las mismas respuestas y errores que tendrá la API.
 * Sirve mientras Christopher termina T-21 (SCRUM-68).
 */
export function crearServicioCuentasSimulado(
  opciones: OpcionesServicioSimulado = {},
): ServicioCuentas {
  const {
    cuentasIniciales = [],
    generarId = () => crypto.randomUUID(),
    generarContrasena = generarContrasenaTemporal,
    ahora = () => new Date(),
    demoraMs = 0,
  } = opciones

  const cuentas = new Map<string, Cuenta>(
    cuentasIniciales.map((cuenta) => [cuenta.id, copiar(cuenta)]),
  )

  async function simularRed(): Promise<void> {
    if (demoraMs > 0) await esperar(demoraMs)
  }

  function obtener(id: string): Cuenta {
    const cuenta = cuentas.get(id)
    if (!cuenta) throw new ErrorCuentas(`Cuenta con id '${id}' no encontrada`, 404)
    return cuenta
  }

  function validar(datos: DatosEditarCuenta, parcial: boolean): void {
    const detalles = validarDatosCuenta(datos, parcial)
    if (detalles.length > 0) throw new ErrorCuentas('Datos de entrada inválidos', 400, detalles)
  }

  function comprobarCorreoLibre(correo: string, idExcluido?: string): void {
    for (const cuenta of cuentas.values()) {
      if (cuenta.id !== idExcluido && cuenta.correo === correo) {
        throw new ErrorCuentas(MENSAJE_CORREO_REPETIDO, 409, [
          { campo: 'correo', mensaje: MENSAJE_CORREO_REPETIDO },
        ])
      }
    }
  }

  return {
    async listar(buscar = '') {
      await simularRed()
      const texto = normalizarTexto(buscar)
      const lista = [...cuentas.values()]
        .filter(
          (cuenta) =>
            !texto ||
            normalizarTexto(cuenta.nombre).includes(texto) ||
            normalizarTexto(cuenta.correo).includes(texto),
        )
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
        .map(copiar)
      return { total: lista.length, cuentas: lista }
    },

    async crear(datos) {
      await simularRed()
      validar(datos, false)
      const correo = datos.correo.trim().toLowerCase()
      comprobarCorreoLibre(correo)

      const marcaTiempo = ahora().toISOString()
      const cuenta: Cuenta = {
        id: generarId(),
        nombre: datos.nombre.trim(),
        correo,
        rol: datos.rol,
        activa: true,
        creadoEn: marcaTiempo,
        actualizadoEn: marcaTiempo,
      }
      cuentas.set(cuenta.id, cuenta)
      return { cuenta: copiar(cuenta), contrasenaTemporal: generarContrasena() }
    },

    async editar(id, datos) {
      await simularRed()
      const actual = obtener(id)
      validar(datos, true)
      const correo = datos.correo?.trim().toLowerCase()
      if (correo !== undefined) comprobarCorreoLibre(correo, id)

      const actualizada: Cuenta = {
        ...actual,
        nombre: datos.nombre?.trim() ?? actual.nombre,
        correo: correo ?? actual.correo,
        rol: datos.rol ?? actual.rol,
        actualizadoEn: ahora().toISOString(),
      }
      cuentas.set(id, actualizada)
      return copiar(actualizada)
    },

    async cambiarEstado(id, activa) {
      await simularRed()
      const actualizada: Cuenta = {
        ...obtener(id),
        activa,
        actualizadoEn: ahora().toISOString(),
      }
      cuentas.set(id, actualizada)
      return copiar(actualizada)
    },

    async restablecerContrasena(id) {
      await simularRed()
      obtener(id)
      // En la API real, esto además cierra las sesiones abiertas de la cuenta.
      return { contrasenaTemporal: generarContrasena() }
    },
  }
}
