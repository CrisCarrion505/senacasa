import { Link, Outlet } from 'react-router'
import { Logo } from './Logo.tsx'

export function LayoutPublico() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Logo />
          <nav className="flex items-center gap-3">
            <Link
              to="/iniciar-sesion"
              className="rounded-full bg-marca-600 px-5 py-2 font-semibold text-white hover:bg-marca-700"
            >
              Iniciar sesión
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
        SeñaCasa · Unidad Educativa Especializada Cotopaxi · ESPE Sede Latacunga
      </footer>
    </div>
  )
}
