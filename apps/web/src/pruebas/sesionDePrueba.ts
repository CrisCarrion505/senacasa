// Ayudantes para las pruebas que necesitan una sesión (real o simulada).
import { vi } from 'vitest'
import type { ServicioAutenticacion, UsuarioSesion } from '../autenticacion/autenticacion.ts'
import type { EstadoSesion } from '../sesion/contextoSesion.ts'
import type { Rol } from '../sesion/roles.ts'

export function usuarioDePrueba(rol: Rol = 'administrador', nombre = 'Prueba'): UsuarioSesion {
  return {
    id: `id-${rol}`,
    nombre,
    rol,
    debeCambiarClave: false,
    consentimientoAceptadoEn: null,
    debeAceptarConsentimiento: false,
  }
}

/** Familia que todavía no aceptó el consentimiento informado. */
export function familiaSinConsentimiento(nombre = 'María Toapanta'): UsuarioSesion {
  return { ...usuarioDePrueba('familiar', nombre), debeAceptarConsentimiento: true }
}

/** Valor para <ContextoSesion value={...}> en pruebas de páginas sueltas. */
export function estadoSesionDePrueba(rol: Rol = 'administrador'): EstadoSesion {
  return {
    usuario: usuarioDePrueba(rol),
    iniciarSesion: vi.fn(),
    cerrarSesion: vi.fn(async () => {}),
    refrescar: vi.fn(async () => {}),
    aceptarConsentimiento: vi.fn(async () => {}),
  }
}

/** Servicio de autenticación simulado; `usuarioActual` es lo que responde /me. */
export function servicioAutenticacionFalso(usuarioActual: UsuarioSesion | null = null) {
  return {
    iniciarSesion: vi.fn<ServicioAutenticacion['iniciarSesion']>(),
    obtenerUsuarioActual: vi.fn<ServicioAutenticacion['obtenerUsuarioActual']>(
      async () => usuarioActual,
    ),
    cerrarSesion: vi.fn<ServicioAutenticacion['cerrarSesion']>(async () => {}),
    aceptarConsentimiento: vi.fn<ServicioAutenticacion['aceptarConsentimiento']>(),
  } satisfies ServicioAutenticacion
}
