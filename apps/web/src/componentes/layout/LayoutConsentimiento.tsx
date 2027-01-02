import { Outlet } from 'react-router'
import { Logo } from './Logo.tsx'

/**
 * Marco de la pantalla de consentimiento: solo el logo, sin el menú lateral, para que la
 * familia no navegue por la plataforma antes de aceptar. "Cerrar sesión" está en la página.
 */
export function LayoutConsentimiento() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center px-4 py-3">
          {/* Sin enlace útil todavía: /app devolvería aquí mismo hasta aceptar */}
          <Logo destino="/app/consentimiento" />
        </div>
      </header>
      <main className="flex-1 px-4 py-6 sm:py-10">
        <Outlet />
      </main>
    </div>
  )
}
