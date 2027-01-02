import type { ReactNode } from 'react'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import type { UsuarioSesion } from '../autenticacion/autenticacion.ts'
import { useEstadoSesion } from '../sesion/contextoSesion.ts'
import type { Rol } from '../sesion/roles.ts'
import { destinoSeguro, recordarRuta, RUTA_CONSENTIMIENTO } from './redireccion.ts'

interface PropsRutaProtegida {
  /** Roles que pueden entrar; si no se indica, basta con tener sesión. */
  roles?: Rol[]
  /** Sin children, muestra las rutas hijas (<Outlet />). */
  children?: ReactNode
}

/** Solo las familias aceptan el consentimiento informado (HU-03). */
function debeAceptarConsentimiento(usuario: UsuarioSesion): boolean {
  return usuario.rol === 'familiar' && usuario.debeAceptarConsentimiento
}

/**
 * Guardia de rutas:
 * - sin sesión, manda a /iniciar-sesion recordando a dónde iba;
 * - una familia que no aceptó el consentimiento solo puede estar en /app/consentimiento;
 * - quien ya aceptó (o no es familia) no vuelve a ver el consentimiento;
 * - con sesión pero sin el rol, muestra "No tienes permiso".
 */
export function RutaProtegida({ roles, children }: PropsRutaProtegida) {
  const { usuario } = useEstadoSesion()
  const ubicacion = useLocation()

  if (!usuario) {
    return <Navigate to="/iniciar-sesion" replace state={recordarRuta(ubicacion)} />
  }

  // Sin la barra final, para que /app/consentimiento/ cuente como la misma pantalla.
  const enConsentimiento = ubicacion.pathname.replace(/\/+$/, '') === RUTA_CONSENTIMIENTO
  if (debeAceptarConsentimiento(usuario)) {
    if (!enConsentimiento) {
      return <Navigate to={RUTA_CONSENTIMIENTO} replace state={recordarRuta(ubicacion)} />
    }
  } else if (enConsentimiento) {
    // Al aceptar, la sesión se refresca y aquí se vuelve a la ruta que quería abrir.
    return <Navigate to={destinoSeguro(ubicacion.state)} replace />
  }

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
