import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type {
  CredencialesInicio,
  ServicioAutenticacion,
  UsuarioSesion,
} from '../autenticacion/autenticacion.ts'
import { servicioAutenticacion } from '../autenticacion/servicioAutenticacion.ts'
import { ContextoSesion, type EstadoSesion } from './contextoSesion.ts'

interface PropsProveedorSesion {
  children: ReactNode
  /** Se reemplaza en las pruebas por un servicio simulado. */
  servicio?: ServicioAutenticacion
}

/**
 * Sesión real: al cargar la app pregunta a GET /api/auth/me si hay una sesión abierta
 * (la cookie httpOnly viaja sola) y mientras tanto muestra un aviso de carga.
 */
export function ProveedorSesion({
  children,
  servicio = servicioAutenticacion,
}: PropsProveedorSesion) {
  const [cargando, setCargando] = useState(true)
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null)

  const refrescar = useCallback(async () => {
    try {
      setUsuario(await servicio.obtenerUsuarioActual())
    } catch {
      // Sin conexión: se trata como sin sesión; el login mostrará el error al intentar entrar.
      setUsuario(null)
    }
  }, [servicio])

  useEffect(() => {
    let vigente = true
    servicio
      .obtenerUsuarioActual()
      .catch(() => null)
      .then((actual) => {
        if (!vigente) return
        setUsuario(actual)
        setCargando(false)
      })
    return () => {
      vigente = false
    }
  }, [servicio])

  const iniciarSesion = useCallback(
    async (credenciales: CredencialesInicio) => {
      const nuevo = await servicio.iniciarSesion(credenciales)
      setUsuario(nuevo)
      return nuevo
    },
    [servicio],
  )

  const cerrarSesion = useCallback(async () => {
    try {
      await servicio.cerrarSesion()
    } finally {
      // Aunque falle la red, la persona deja de ver sus datos en este navegador.
      setUsuario(null)
    }
  }, [servicio])

  const aceptarConsentimiento = useCallback(async () => {
    // Si falla, el error llega a la pantalla de consentimiento para mostrarlo.
    await servicio.aceptarConsentimiento()
    await refrescar()
  }, [servicio, refrescar])

  const estado = useMemo<EstadoSesion>(
    () => ({ usuario, iniciarSesion, cerrarSesion, refrescar, aceptarConsentimiento }),
    [usuario, iniciarSesion, cerrarSesion, refrescar, aceptarConsentimiento],
  )

  if (cargando) return <PantallaCargando />

  return <ContextoSesion value={estado}>{children}</ContextoSesion>
}

function PantallaCargando() {
  return (
    <div role="status" aria-live="polite" className="grid min-h-screen place-items-center px-4">
      <div className="flex flex-col items-center gap-3 text-slate-600">
        <span
          aria-hidden="true"
          className="size-10 animate-spin rounded-full border-4 border-marca-200 border-t-marca-600"
        />
        <p className="font-semibold">Cargando SeñaCasa…</p>
      </div>
    </div>
  )
}
