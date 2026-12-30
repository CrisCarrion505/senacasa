import { describe, expect, it } from 'vitest'
import { TAMANO_MAXIMO_VIDEO_BYTES, validarDatosSena } from './validacion.ts'

function archivo(nombre = 'hola.mp4', tipo = 'video/mp4', tamano = 1000): File {
  const video = new File(['x'], nombre, { type: tipo })
  Object.defineProperty(video, 'size', { value: tamano })
  return video
}

const DATOS = {
  palabra: 'Hola',
  descripcion: 'Mano abierta que se agita',
  unidadId: 'u1',
  video: archivo(),
}

describe('validación de una seña antes de subirla', () => {
  it('acepta un MP4 en los límites de 5 MB y 15 s', () => {
    const video = archivo('HOLA.MP4', '', TAMANO_MAXIMO_VIDEO_BYTES)
    expect(validarDatosSena({ ...DATOS, video }, 15_000)).toEqual([])
  })

  it('informa todos los campos que faltan', () => {
    const vacios = { palabra: '', descripcion: '', unidadId: '', video: null }
    expect(validarDatosSena(vacios, 'leyendo').map(({ campo }) => campo)).toEqual([
      'palabra',
      'descripcion',
      'unidadId',
      'video',
    ])
  })

  it('rechaza textos demasiado largos', () => {
    const largos = { ...DATOS, palabra: 'a'.repeat(61), descripcion: 'a'.repeat(301) }
    expect(validarDatosSena(largos, 1000)).toEqual([
      { campo: 'palabra', mensaje: 'La palabra no puede superar los 60 caracteres' },
      { campo: 'descripcion', mensaje: 'La descripción no puede superar los 300 caracteres' },
    ])
  })

  it.each([
    ['otra extensión', archivo('hola.mov', 'video/quicktime'), 1000, 'debe ser un archivo MP4'],
    ['otro tipo', archivo('hola.mp4', 'image/png'), 1000, 'debe ser un archivo MP4'],
    ['más de 5 MB', archivo(undefined, undefined, TAMANO_MAXIMO_VIDEO_BYTES + 1), 1000, '5 MB'],
    ['más de 15 s', archivo(), 15_001, '15 segundos'],
    ['un video ilegible', archivo(), 'ilegible', 'no puede leer este video'],
    ['un video que sigue cargando', archivo(), 'leyendo', 'Espera a que se cargue'],
  ] as const)('rechaza %s', (_caso, video, duracion, mensaje) => {
    const errores = validarDatosSena({ ...DATOS, video }, duracion)
    expect(errores).toHaveLength(1)
    expect(errores[0].campo).toBe('video')
    expect(errores[0].mensaje).toContain(mensaje)
  })
})
