import { ROLES, type Rol } from '../sesion/roles.ts'
import type { DatosEditarCuenta, DetalleError } from './cuenta.ts'

export const LARGO_MAXIMO_NOMBRE = 100

const PATRON_CORREO = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/

/** Quita tildes, espacios de los extremos y mayúsculas para comparar textos al buscar. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

/**
 * Valida los datos de una cuenta y devuelve la lista de errores por campo.
 * Con `parcial` (al editar) solo revisa los campos que vienen en los datos.
 */
export function validarDatosCuenta(datos: DatosEditarCuenta, parcial = false): DetalleError[] {
  const errores: DetalleError[] = []

  if (!parcial || datos.nombre !== undefined) {
    const nombre = (datos.nombre ?? '').trim()
    if (!nombre) {
      errores.push({ campo: 'nombre', mensaje: 'El nombre es obligatorio' })
    } else if (nombre.length > LARGO_MAXIMO_NOMBRE) {
      errores.push({
        campo: 'nombre',
        mensaje: `El nombre no puede superar los ${LARGO_MAXIMO_NOMBRE} caracteres`,
      })
    }
  }

  if (!parcial || datos.correo !== undefined) {
    const correo = (datos.correo ?? '').trim()
    if (!correo) {
      errores.push({ campo: 'correo', mensaje: 'El correo es obligatorio' })
    } else if (!PATRON_CORREO.test(correo)) {
      errores.push({ campo: 'correo', mensaje: 'El correo no tiene un formato válido' })
    }
  }

  if (!parcial || datos.rol !== undefined) {
    if (!datos.rol || !ROLES.includes(datos.rol as Rol)) {
      errores.push({ campo: 'rol', mensaje: 'Elige un rol válido' })
    }
  }

  return errores
}
