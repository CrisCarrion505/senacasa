import { Link } from 'react-router'

/** Marcador: el formulario real de inicio de sesión llega en el Sprint 1. */
export function PaginaIniciarSesion() {
  return (
    <section className="mx-auto max-w-md px-4 py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-extrabold text-marca-900">Iniciar sesión</h1>
        <p className="mt-2 text-slate-600">
          El inicio de sesión se construye en el Sprint 1. Por ahora puedes entrar con una sesión de
          prueba.
        </p>
        <Link
          to="/app"
          className="mt-6 block rounded-full bg-marca-600 px-6 py-3 text-center font-bold text-white hover:bg-marca-700"
        >
          Entrar con sesión de prueba
        </Link>
      </div>
    </section>
  )
}
