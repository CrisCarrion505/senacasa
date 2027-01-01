import type { Rol } from '../sesion/roles.ts'

/**
 * Forma de los datos de cuentas acordada para la API de T-21 (SCRUM-68).
 * Sigue las convenciones de la API de grupos: ids UUID y fechas ISO.
 */
export interface Cuenta {
  id: string
  nombre: string
  correo: string
  rol: Rol
  activa: boolean
  creadoEn: string
  actualizadoEn: string
}

export interface DatosCrearCuenta {
  nombre: string
  correo: string
  rol: Rol
}

export type DatosEditarCuenta = Partial<DatosCrearCuenta>

export interface ResultadoListarCuentas {
  total: number
  cuentas: Cuenta[]
}

/** La contraseña temporal solo llega al crear y al restablecer, nunca en el listado. */
export interface ResultadoCrearCuenta {
  cuenta: Cuenta
  contrasenaTemporal: string
}

export interface ResultadoRestablecerContrasena {
  contrasenaTemporal: string
}

export interface DetalleError {
  campo: string
  mensaje: string
}

/** Error con la misma forma que responde la API: `{ error, detalles: [{ campo, mensaje }] }`. */
export class ErrorCuentas extends Error {
  readonly estado: number
  readonly detalles: DetalleError[]

  constructor(mensaje: string, estado = 400, detalles: DetalleError[] = []) {
    super(mensaje)
    this.name = 'ErrorCuentas'
    this.estado = estado
    this.detalles = detalles
  }
}

/** Operaciones de la pantalla de cuentas. La implementan el servicio simulado y el de la API. */
export interface ServicioCuentas {
  listar(buscar?: string): Promise<ResultadoListarCuentas>
  crear(datos: DatosCrearCuenta): Promise<ResultadoCrearCuenta>
  editar(id: string, datos: DatosEditarCuenta): Promise<Cuenta>
  cambiarEstado(id: string, activa: boolean): Promise<Cuenta>
  restablecerContrasena(id: string): Promise<ResultadoRestablecerContrasena>
}
