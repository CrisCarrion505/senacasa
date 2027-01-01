import { Link } from 'react-router'
import { useSesion } from '../sesion/contextoSesion.ts'
import { MENU_POR_ROL, NOMBRE_ROL } from '../sesion/roles.ts'

export function PaginaPanel() {
  const { nombre, rol } = useSesion()
  const accesos = MENU_POR_ROL[rol].filter((opcion) => opcion.ruta !== '/app')

  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="text-3xl font-extrabold text-marca-900">¡Hola, {nombre}!</h1>
      <p className="mt-1 text-slate-600">
        Estás en el panel de <strong>{NOMBRE_ROL[rol]}</strong>.
      </p>

      <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {accesos.map((opcion) => (
          <li key={opcion.ruta}>
            <Link
              to={opcion.ruta}
              className="block rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-marca-200 hover:shadow"
            >
              <span aria-hidden="true" className="text-3xl">
                {opcion.icono}
              </span>
              <p className="mt-3 font-bold text-slate-800">{opcion.etiqueta}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
