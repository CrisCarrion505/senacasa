import { describe, expect, it } from 'vitest'
import { ErrorApi } from '../api/clienteApi.ts'
import { mensajeErrorInicioSesion } from './mensajesInicioSesion.ts'

describe('mensajes de error del inicio de sesión', () => {
  it('con 401 da un mensaje genérico que no dice qué dato falló', () => {
    const mensaje = mensajeErrorInicioSesion(new ErrorApi('La contraseña no coincide', 401))
    expect(mensaje).toBe('Correo o contraseña incorrectos')
  })

  it('con 403 muestra el mensaje de la API', () => {
    expect(mensajeErrorInicioSesion(new ErrorApi('La cuenta está desactivada', 403))).toBe(
      'La cuenta está desactivada',
    )
  })

  it.each([
    [540, 'Demasiados intentos. Intenta de nuevo en 9 minutos'],
    [61, 'Demasiados intentos. Intenta de nuevo en 2 minutos'],
    [30, 'Demasiados intentos. Intenta de nuevo en 1 minuto'],
    [null, 'Demasiados intentos. Intenta de nuevo en unos minutos'],
  ])('con 429 y Retry-After %s da "%s"', (segundos, esperado) => {
    expect(mensajeErrorInicioSesion(new ErrorApi('x', 429, [], segundos))).toBe(esperado)
  })

  it.each([0, 502, 503, 504])(
    'sin conexión con la API (%s) da el mensaje de conexión',
    (estado) => {
      expect(mensajeErrorInicioSesion(new ErrorApi('x', estado))).toMatch(
        /conectar con el servidor/,
      )
    },
  )

  it('con 400 pide revisar los datos', () => {
    expect(mensajeErrorInicioSesion(new ErrorApi('Datos de entrada inválidos', 400))).toBe(
      'Revisa el correo y la contraseña e intenta de nuevo.',
    )
  })

  it.each([new ErrorApi('Error interno', 500), new Error('raro'), 'texto'])(
    'con otros errores da un mensaje genérico (%s)',
    (error) => {
      expect(mensajeErrorInicioSesion(error)).toBe(
        'No se pudo iniciar sesión. Intenta de nuevo en unos segundos.',
      )
    },
  )
})
