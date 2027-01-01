import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { useSesion } from '../../sesion/contextoSesion.ts'
import { MENU_POR_ROL, NOMBRE_ROL, ROLES, type Rol } from '../../sesion/roles.ts'
import { Logo } from './Logo.tsx'

export function LayoutApp() {
  const { nombre, rol, cambiarRol } = useSesion()
  const [menuAbierto, setMenuAbierto] = useState(false)
  const opciones = MENU_POR_ROL[rol]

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

          {/* Sprint 1: este enlace se convertirá en "Cerrar sesión" cuando exista el inicio de sesión real */}
          <div className="mt-4 border-t border-slate-200 pt-4">
            <Link
              to="/"
              onClick={() => setMenuAbierto(false)}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold text-slate-600 hover:bg-slate-100"
            >
              <span aria-hidden="true">🚪</span>
              Salir al inicio
            </Link>
          </div>
        </nav>
      </aside>

      {/* min-w-0: evita que una tabla ancha estire la columna y desborde la página */}
      <div className="flex min-h-screen min-w-0 flex-col">
        {/* Barra superior */}
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-3">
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

          <div className="flex items-center gap-3">
            {/* Selector temporal: se quita cuando exista el inicio de sesión */}
            <label className="flex items-center gap-2 text-sm text-slate-500">
              Ver como
              <select
                value={rol}
                onChange={(evento) => cambiarRol(evento.target.value as Rol)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-slate-700"
              >
                {ROLES.map((opcion) => (
                  <option key={opcion} value={opcion}>
                    {NOMBRE_ROL[opcion]}
                  </option>
                ))}
              </select>
            </label>
            <div className="hidden text-right sm:block">
              <p className="text-sm font-bold text-slate-700">{nombre}</p>
              <p className="text-xs text-slate-500">{NOMBRE_ROL[rol]}</p>
            </div>
            <span
              aria-hidden="true"
              className="grid size-9 place-items-center rounded-full bg-marca-500 font-bold text-white"
            >
              {nombre.charAt(0)}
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
