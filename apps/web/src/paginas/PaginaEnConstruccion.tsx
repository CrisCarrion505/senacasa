import { Link } from 'react-router'

export function PaginaEnConstruccion() {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <span aria-hidden="true" className="text-5xl">
        🚧
      </span>
      <h1 className="mt-4 text-2xl font-extrabold text-marca-900">Pantalla en construcción</h1>
      <p className="mt-2 text-slate-600">Esta sección llega en un próximo sprint.</p>
      <Link to="/app" className="mt-6 inline-block font-bold text-marca-600 hover:underline">
        Volver al panel
      </Link>
    </div>
  )
}
