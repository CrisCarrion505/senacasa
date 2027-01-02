import { createContext, useContext } from 'react'
import type { CredencialesInicio, UsuarioSesion } from '../autenticacion/autenticacion.ts'
import type { Rol } from './roles.ts'

/** Estado de la sesión real que comparte <ProveedorSesion> con toda la app. */
export interface EstadoSesion {
  /** null si no hay sesión iniciada. */
  usuario: UsuarioSesion | null
  iniciarSesion: (credenciales: CredencialesInicio) => Promise<UsuarioSesion>
  cerrarSesion: () => Promise<void>
  /** Vuelve a pedir /me, por ejemplo después de aceptar el consentimiento (T-34). */
  refrescar: () => Promise<void>
  /** Guarda el consentimiento en la API y luego refresca la sesión (T-34). */
  aceptarConsentimiento: () => Promise<void>
}

export const ContextoSesion = createContext<EstadoSesion | null>(null)

/** Acceso completo a la sesión, haya o no usuario (login, guardia de rutas, layout). */
export function useEstadoSesion(): EstadoSesion {
  const estado = useContext(ContextoSesion)
  if (!estado) {
    throw new Error('useEstadoSesion debe usarse dentro de <ProveedorSesion>')
  }
  return estado
}

export interface Sesion {
  usuario: UsuarioSesion
  nombre: string
  rol: Rol
}

/**
 * Usuario con sesión iniciada, para las pantallas dentro de /app (ahí el guardia de rutas
 * asegura que existe). Mantiene `nombre` y `rol` como la sesión simulada del Sprint 0.
 */
export function useSesion(): Sesion {
  const { usuario } = useEstadoSesion()
  if (!usuario) {
    throw new Error(
      'useSesion necesita una sesión iniciada: usa la página dentro de <RutaProtegida>',
    )
  }
  return { usuario, nombre: usuario.nombre, rol: usuario.rol }
}
