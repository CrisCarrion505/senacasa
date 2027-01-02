import type { DetalleError } from '../cuentas/cuenta.ts'

// Mismos límites que la API (T-37).
export const LARGO_MAXIMO_PALABRA = 60
export const LARGO_MAXIMO_DESCRIPCION = 300
export const TAMANO_MAXIMO_VIDEO_BYTES = 5 * 1024 * 1024
export const DURACION_MAXIMA_VIDEO_MS = 15_000

/** Duración del video elegido. La lee el navegador al cargar la vista previa. */
export type DuracionVideo = number | 'leyendo' | 'ilegible'

export interface DatosFormularioSena {
  palabra: string
  descripcion: string
  unidadId: string
  video: File | null
}

const esMp4 = (video: File) =>
  /\.mp4$/i.test(video.name) && (video.type === '' || video.type === 'video/mp4')

/** Revisa el formato y el tamaño, que se conocen sin abrir el video. */
export function validarArchivoVideo(video: File): string | null {
  if (!esMp4(video)) return 'El video debe ser un archivo MP4'
  if (video.size > TAMANO_MAXIMO_VIDEO_BYTES) return 'El video no puede superar los 5 MB'
  return null
}

export function validarDuracionVideo(duracion: DuracionVideo): string | null {
  if (duracion === 'leyendo') return 'Espera a que se cargue el video e inténtalo de nuevo'
  if (duracion === 'ilegible') return 'El navegador no puede leer este video. Prueba con otro MP4'
  if (duracion > DURACION_MAXIMA_VIDEO_MS) return 'El video no puede durar más de 15 segundos'
  return null
}

/** Valida los datos de una seña antes de subirla y devuelve los errores por campo. */
export function validarDatosSena(
  datos: DatosFormularioSena,
  duracion: DuracionVideo,
): DetalleError[] {
  const errores: DetalleError[] = []
  const agregar = (campo: string, mensaje: string | null) => {
    if (mensaje) errores.push({ campo, mensaje })
  }

  if (!datos.palabra) agregar('palabra', 'La palabra es obligatoria')
  else if (datos.palabra.length > LARGO_MAXIMO_PALABRA)
    agregar('palabra', `La palabra no puede superar los ${LARGO_MAXIMO_PALABRA} caracteres`)

  if (!datos.descripcion) agregar('descripcion', 'La descripción es obligatoria')
  else if (datos.descripcion.length > LARGO_MAXIMO_DESCRIPCION)
    agregar(
      'descripcion',
      `La descripción no puede superar los ${LARGO_MAXIMO_DESCRIPCION} caracteres`,
    )

  if (!datos.unidadId) agregar('unidadId', 'Elige una unidad')

  if (!datos.video) agregar('video', 'Elige el video de la seña')
  else agregar('video', validarArchivoVideo(datos.video) ?? validarDuracionVideo(duracion))

  return errores
}
