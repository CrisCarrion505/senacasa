import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'
import { useEstadoSesion, useSesion } from '../../sesion/contextoSesion.ts'
import { MENU_POR_ROL, NOMBRE_ROL } from '../../sesion/roles.ts'
import { Logo } from './Logo.tsx'

export function LayoutApp() {
  const { nombre, rol } = useSesion()
  const { cerrarSesion } = useEstadoSesion()
  const navegar = useNavigate()
  const [menuAbierto, setMenuAbierto] = useState(false)
  const [cerrando, setCerrando] = useState(false)
  const opciones = MENU_POR_ROL[rol]

  async function salir() {
    setCerrando(true)
    setMenuAbierto(false)
    try {
      await cerrarSesion()
    } catch {
      // Si falla la red, cerrarSesion ya limpió la sesión en este navegador.
    }
    navegar('/iniciar-sesion', { replace: true })
  }

  return (
    <div className="min-h-screen md:grid md:grid-cols-[16rem_1fr]">
      {/* Menú lateral */}
      <aside
        className={`${menuAbierto ? 'block' : 'hidden'} border-r border-slate-200 bg-white md:block`}
      >
        <div className="hidden px-5 py-4 md:block">
          <Logo destino="/app" />
        </div>
        <nav aria-label="Menú principal" className="px-3 pb-4">
          <ul className="space-y-1">
            {opciones.map((opcion) => (
              <li key={opcion.ruta}>
                <NavLink
                  to={opcion.ruta}
                  end={opcion.ruta === '/app'}
                  onClick={() => setMenuAbierto(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold ${
                      isActive ? 'bg-marca-100 text-marca-700' : 'text-slate-600 hover:bg-slate-100'
                    }`
                  }
                >
                  <span aria-hidden="true">{opcion.icono}</span>
                  {opcion.etiqueta}
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="mt-4 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={salir}
              disabled={cerrando}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left font-semibold text-slate-600 hover:bg-slate-100 disabled:cursor-wait disabled:opacity-60"
            >
              <span aria-hidden="true">🚪</span>
              {cerrando ? 'Cerrando sesión…' : 'Cerrar sesión'}
            </button>
          </div>
        </nav>
      </aside>

      {/* min-w-0: evita que una tabla ancha estire la columna y desborde la página */}
      <div className="flex min-h-screen min-w-0 flex-col">
        {/* Barra superior */}
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              className="rounded-lg border border-slate-200 px-3 py-1.5 md:hidden"
              aria-expanded={menuAbierto}
              onClick={() => setMenuAbierto((abierto) => !abierto)}
            >
              ☰ <span className="sr-only">Abrir menú</span>
            </button>
            <span className="md:hidden">
              <Logo destino="/app" />
            </span>
          </div>

          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden min-w-0 text-right sm:block">
              <p className="truncate text-sm font-bold text-slate-700">{nombre}</p>
              <p className="text-xs text-slate-500">{NOMBRE_ROL[rol]}</p>
            </div>
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-marca-500 font-bold text-white"
            >
              {nombre.charAt(0).toUpperCase()}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
