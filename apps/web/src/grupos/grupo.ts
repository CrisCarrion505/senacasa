import type { DetalleError } from '../cuentas/cuenta.ts'

/** Grupo (aula) tal como lo responde la API de T-24 (SCRUM-71): ids UUID y fechas ISO. */
export interface Grupo {
  id: string
  nombre: string
  descripcion: string
  docenteId: string | null
  familiasIds: string[]
  creadoEn: string
  actualizadoEn: string
}

export interface DatosCrearGrupo {
  nombre: string
  descripcion?: string
  docenteId?: string | null
  familiasIds?: string[]
}

export interface ResultadoListarGrupos {
  total: number
  grupos: Grupo[]
}

/** Error con la misma forma que responde la API: `{ error, detalles: [{ campo, mensaje }] }`. */
export class ErrorGrupos extends Error {
  readonly estado: number
  readonly detalles: DetalleError[]

  constructor(mensaje: string, estado = 400, detalles: DetalleError[] = []) {
    super(mensaje)
    this.name = 'ErrorGrupos'
    this.estado = estado
    this.detalles = detalles
  }
}

/** Operaciones de la pantalla de grupos, una por cada ruta de /api/grupos. */
export interface ServicioGrupos {
  listar(): Promise<ResultadoListarGrupos>
  crear(datos: DatosCrearGrupo): Promise<Grupo>
  asignarDocente(id: string, docenteId: string): Promise<Grupo>
  asignarFamilias(id: string, familiasIds: string[]): Promise<Grupo>
  quitarFamilia(id: string, familiaId: string): Promise<Grupo>
}
