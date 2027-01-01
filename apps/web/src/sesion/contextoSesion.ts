import { createContext, useContext } from 'react'
import type { Rol } from './roles.ts'

export interface Sesion {
  nombre: string
  rol: Rol
  cambiarRol: (rol: Rol) => void
}

export const ContextoSesion = createContext<Sesion | null>(null)

export function useSesion(): Sesion {
  const sesion = useContext(ContextoSesion)
  if (!sesion) {
    throw new Error('useSesion debe usarse dentro de <ProveedorSesion>')
  }
  return sesion
}
