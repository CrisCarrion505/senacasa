import type { Rol } from '../sesion/roles.ts'

/** Usuario con sesión iniciada, tal como lo devuelven POST /api/auth/login y GET /api/auth/me. */
export interface UsuarioSesion {
  id: string
  nombre: string
  rol: Rol
  debeCambiarClave: boolean
  consentimientoAceptadoEn: string | null
  debeAceptarConsentimiento: boolean
}

export interface CredencialesInicio {
  correo: string
  contrasena: string
}

/** Lo que la web necesita de la autenticación; se puede simular en las pruebas. */
export interface ServicioAutenticacion {
  iniciarSesion(credenciales: CredencialesInicio): Promise<UsuarioSesion>
  /** Devuelve null si no hay sesión (la API responde 401). */
  obtenerUsuarioActual(): Promise<UsuarioSesion | null>
  cerrarSesion(): Promise<void>
  /** Guarda que la familia aceptó el consentimiento informado (HU-03). Solo rol familiar. */
  aceptarConsentimiento(): Promise<UsuarioSesion>
}
