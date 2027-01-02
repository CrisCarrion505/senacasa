import { crearClienteApi, ErrorApi } from '../api/clienteApi.ts'
import type { CredencialesInicio, ServicioAutenticacion, UsuarioSesion } from './autenticacion.ts'

const CABECERAS_JSON = { 'Content-Type': 'application/json' }

/**
 * Servicio de autenticación que llama a la API (T-28, SCRUM-81).
 * Rutas: POST /login, GET /me, POST /logout y POST /consentimiento (T-33).
 * La sesión viaja en la cookie httpOnly.
 */
export function crearServicioAutenticacionApi(
  urlBase = '/api/auth',
  fetchFn?: typeof fetch,
): ServicioAutenticacion {
  const pedir = crearClienteApi(urlBase, fetchFn)

  return {
    iniciarSesion: (credenciales: CredencialesInicio) =>
      pedir<UsuarioSesion>('/login', {
        method: 'POST',
        headers: CABECERAS_JSON,
        body: JSON.stringify(credenciales),
      }),

    async obtenerUsuarioActual() {
      try {
        return await pedir<UsuarioSesion>('/me')
      } catch (error) {
        if (error instanceof ErrorApi && error.estado === 401) return null
        throw error
      }
    },

    async cerrarSesion() {
      await pedir('/logout', { method: 'POST' })
    },

    aceptarConsentimiento: () => pedir<UsuarioSesion>('/consentimiento', { method: 'POST' }),
  }
}
