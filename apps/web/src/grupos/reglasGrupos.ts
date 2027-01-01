import type { DetalleError } from '../cuentas/cuenta.ts'
import type { DatosCrearGrupo, Grupo } from './grupo.ts'

export const LARGO_MAXIMO_NOMBRE_GRUPO = 100
export const LARGO_MAXIMO_DESCRIPCION_GRUPO = 500

/**
 * Valida un grupo nuevo y devuelve los errores por campo.
 * Además de los límites de la API, exige un docente: cada grupo tiene un docente responsable (HU-31).
 */
export function validarDatosGrupo(datos: DatosCrearGrupo): DetalleError[] {
  const errores: DetalleError[] = []

  const nombre = datos.nombre.trim()
  if (!nombre) {
    errores.push({ campo: 'nombre', mensaje: 'El nombre del grupo es obligatorio' })
  } else if (nombre.length > LARGO_MAXIMO_NOMBRE_GRUPO) {
    errores.push({
      campo: 'nombre',
      mensaje: `El nombre no puede superar los ${LARGO_MAXIMO_NOMBRE_GRUPO} caracteres`,
    })
  }

  if ((datos.descripcion ?? '').trim().length > LARGO_MAXIMO_DESCRIPCION_GRUPO) {
    errores.push({
      campo: 'descripcion',
      mensaje: `La descripción no puede superar los ${LARGO_MAXIMO_DESCRIPCION_GRUPO} caracteres`,
    })
  }

  if (!datos.docenteId) {
    errores.push({ campo: 'docenteId', mensaje: 'Elige el docente responsable del grupo' })
  }

  return errores
}

/**
 * Familias que ya están en otro grupo, con el nombre de ese grupo.
 * Sirve para no repetirlas: cada familia pertenece a un solo grupo (HU-31).
 */
export function familiasEnOtrosGrupos(
  grupos: Grupo[],
  grupoActualId?: string,
): Map<string, string> {
  const ocupadas = new Map<string, string>()
  for (const grupo of grupos) {
    if (grupo.id === grupoActualId) continue
    for (const familiaId of grupo.familiasIds) {
      ocupadas.set(familiaId, grupo.nombre)
    }
  }
  return ocupadas
}

/** Compara las familias actuales del grupo con las elegidas y dice cuáles agregar y quitar. */
export function cambiosDeFamilias(
  actuales: string[],
  elegidas: string[],
): { agregar: string[]; quitar: string[] } {
  const conjuntoActuales = new Set(actuales)
  const conjuntoElegidas = new Set(elegidas)
  return {
    agregar: elegidas.filter((id) => !conjuntoActuales.has(id)),
    quitar: actuales.filter((id) => !conjuntoElegidas.has(id)),
  }
}
