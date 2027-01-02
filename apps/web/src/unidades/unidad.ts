/** Unidad temática de la API (T-41, SCRUM-94). */
export interface Unidad {
  id: string
  nombre: string
  orden: number
  creadoEn: string
  actualizadoEn: string
}

export interface ResultadoListarUnidades {
  total: number
  unidades: Unidad[]
}

export interface ServicioUnidades {
  /** En su orden. */
  listar(): Promise<ResultadoListarUnidades>
}
