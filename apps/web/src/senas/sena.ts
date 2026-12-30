export type EstadoSena = 'BORRADOR' | 'VALIDADA' | 'PUBLICADA' | 'OCULTA'

export const NOMBRE_ESTADO: Record<EstadoSena, string> = {
  BORRADOR: 'Borrador',
  VALIDADA: 'Validada',
  PUBLICADA: 'Publicada',
  OCULTA: 'Oculta',
}

/** Seña de la API (T-37 y T-39, SCRUM-90 y SCRUM-92). */
export interface Sena {
  id: string
  unidadId: string
  palabra: string
  descripcion: string
  estado: EstadoSena
  video: { archivo: string; tamanoBytes: number; duracionMs: number }
  validacion: { validador: string; fecha: string } | null
  creadoEn: string
  actualizadoEn: string
}

export interface DatosRegistrarSena {
  palabra: string
  descripcion: string
  unidadId: string
  video: File
}

export interface ResultadoListarSenas {
  total: number
  senas: Sena[]
}

/** Operaciones de la pantalla de señas. */
export interface ServicioSenas {
  /** Sin unidad, lista todas. */
  listar(unidadId?: string): Promise<ResultadoListarSenas>
  registrar(datos: DatosRegistrarSena): Promise<Sena>
}
