import { useMemo, useState, type ReactNode } from 'react'
import { ContextoSesion, type Sesion } from './contextoSesion.ts'
import type { Rol } from './roles.ts'

/**
 * Sesión simulada mientras no exista el inicio de sesión real (Sprint 1).
 * Permite cambiar de rol para revisar el menú de cada uno.
 */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [rol, setRol] = useState<Rol>('familiar')

  const sesion = useMemo<Sesion>(
    () => ({ nombre: 'Usuario de prueba', rol, cambiarRol: setRol }),
    [rol],
  )

  return <ContextoSesion value={sesion}>{children}</ContextoSesion>
}
