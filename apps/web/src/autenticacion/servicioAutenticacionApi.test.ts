import { describe, expect, it, vi } from 'vitest'
import { ErrorApi } from '../api/clienteApi.ts'
import type { UsuarioSesion } from './autenticacion.ts'
import { crearServicioAutenticacionApi } from './servicioAutenticacionApi.ts'

const USUARIO: UsuarioSesion = {
  id: 'u1',
  nombre: 'Ana Admin',
  rol: 'administrador',
  debeCambiarClave: false,
  consentimientoAceptadoEn: null,
  debeAceptarConsentimiento: false,
}

function respuestaJson(cuerpo: unknown, estado = 200, cabeceras: Record<string, string> = {}) {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { 'Content-Type': 'application/json', ...cabeceras },
  })
}

describe('servicio de autenticación de la API', () => {
  it('inicia sesión con POST /api/auth/login y devuelve el usuario', async () => {
    const fetchFalso = vi.fn(async () => respuestaJson(USUARIO))
    const servicio = crearServicioAutenticacionApi('/api/auth', fetchFalso)

    const usuario = await servicio.iniciarSesion({ correo: 'ana@ejemplo.com', contrasena: 'x' })

    expect(usuario).toEqual(USUARIO)
    expect(fetchFalso).toHaveBeenCalledWith('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"correo":"ana@ejemplo.com","contrasena":"x"}',
    })
  })

  it('obtiene el usuario actual con GET /api/auth/me', async () => {
    const fetchFalso = vi.fn(async () => respuestaJson(USUARIO))
    const servicio = crearServicioAutenticacionApi('/api/auth', fetchFalso)

    expect(await servicio.obtenerUsuarioActual()).toEqual(USUARIO)
    expect(fetchFalso).toHaveBeenCalledWith('/api/auth/me', {})
  })

  it('devuelve null si /me responde 401 (sin sesión)', async () => {
    const servicio = crearServicioAutenticacionApi(
      '/api/auth',
      vi.fn(async () => respuestaJson({ error: 'Sesión no válida' }, 401)),
    )

    expect(await servicio.obtenerUsuarioActual()).toBeNull()
  })

  it('propaga los demás errores de /me', async () => {
    const servicio = crearServicioAutenticacionApi(
      '/api/auth',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )

    await expect(servicio.obtenerUsuarioActual()).rejects.toMatchObject({ estado: 0 })
  })

  it('cierra sesión con POST /api/auth/logout', async () => {
    const fetchFalso = vi.fn(async () => respuestaJson({ mensaje: 'Sesión cerrada' }))
    const servicio = crearServicioAutenticacionApi('/api/auth', fetchFalso)

    await servicio.cerrarSesion()

    expect(fetchFalso).toHaveBeenCalledWith('/api/auth/logout', { method: 'POST' })
  })

  it('acepta el consentimiento con POST /api/auth/consentimiento', async () => {
    const actualizado = { ...USUARIO, rol: 'familiar', debeAceptarConsentimiento: false }
    const fetchFalso = vi.fn(async () => respuestaJson(actualizado))
    const servicio = crearServicioAutenticacionApi('/api/auth', fetchFalso)

    expect(await servicio.aceptarConsentimiento()).toEqual(actualizado)
    expect(fetchFalso).toHaveBeenCalledWith('/api/auth/consentimiento', { method: 'POST' })
  })

  it('en un 429 lee los segundos de Retry-After', async () => {
    const servicio = crearServicioAutenticacionApi(
      '/api/auth',
      vi.fn(async () =>
        respuestaJson({ error: 'Demasiados intentos' }, 429, { 'Retry-After': '540' }),
      ),
    )

    const error = await servicio
      .iniciarSesion({ correo: 'ana@ejemplo.com', contrasena: 'x' })
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ErrorApi)
    expect(error).toMatchObject({ estado: 429, reintentarEnSegundos: 540 })
  })

  it('ignora un Retry-After que no viene en segundos', async () => {
    const servicio = crearServicioAutenticacionApi(
      '/api/auth',
      vi.fn(async () =>
        respuestaJson({ error: 'Demasiados intentos' }, 429, {
          'Retry-After': 'Wed, 21 Oct 2027 07:28:00 GMT',
        }),
      ),
    )

    await expect(
      servicio.iniciarSesion({ correo: 'ana@ejemplo.com', contrasena: 'x' }),
    ).rejects.toMatchObject({ estado: 429, reintentarEnSegundos: null })
  })
})
