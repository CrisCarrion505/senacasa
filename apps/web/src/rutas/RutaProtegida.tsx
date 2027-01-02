import type { ReactNode } from 'react'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { useEstadoSesion } from '../sesion/contextoSesion.ts'
import type { Rol } from '../sesion/roles.ts'

/** Lo que guarda el guardia para volver a la página que la persona quería abrir. */
export interface EstadoRedireccion {
  desde?: string
}

interface PropsRutaProtegida {
  /** Roles que pueden entrar; si no se indica, basta con tener sesión. */
  roles?: Rol[]
  /** Sin children, muestra las rutas hijas (<Outlet />). */
  children?: ReactNode
}

/**
 * Guardia de rutas: sin sesión manda a /iniciar-sesion recordando a dónde iba;
 * con sesión pero sin el rol, muestra "No tienes permiso".
 */
export function RutaProtegida({ roles, children }: PropsRutaProtegida) {
  const { usuario } = useEstadoSesion()
  const ubicacion = useLocation()

  if (!usuario) {
    const estado: EstadoRedireccion = {
      desde: `${ubicacion.pathname}${ubicacion.search}${ubicacion.hash}`,
    }
    return <Navigate to="/iniciar-sesion" replace state={estado} />
  }

  // TODO(T-34): si usuario.debeAceptarConsentimiento es true, redirigir aquí a la pantalla
  // de consentimiento (salvo que ya se esté en ella) antes de mostrar cualquier página de /app.

  if (roles && !roles.includes(usuario.rol)) {
    return <SinPermiso />
  }

  return children ?? <Outlet />
}

function SinPermiso() {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-10 text-center">
      <span aria-hidden="true" className="text-5xl">
        🔒
      </span>
      <h1 className="mt-4 text-2xl font-extrabold text-marca-900">No tienes permiso</h1>
      <p className="mt-2 text-slate-600">Tu rol no tiene acceso a esta pantalla.</p>
      <Link to="/app" className="mt-6 inline-block font-bold text-marca-600 hover:underline">
        Ir a Mi panel
      </Link>
    </div>
  )
}
