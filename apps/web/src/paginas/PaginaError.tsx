import { isRouteErrorResponse, Link, useRouteError } from 'react-router'

export function PaginaError() {
  const error = useRouteError()
  const noEncontrada = isRouteErrorResponse(error) && error.status === 404

  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-4">
      <div className="max-w-md text-center">
        <span aria-hidden="true" className="text-6xl">
          {noEncontrada ? '🔎' : '⚠️'}
        </span>
        <h1 className="mt-4 text-3xl font-extrabold text-marca-900">
          {noEncontrada ? 'No encontramos esta página' : 'Algo salió mal'}
        </h1>
        <p className="mt-2 text-slate-600">
          {noEncontrada
            ? 'Revisa la dirección o vuelve al inicio.'
            : 'Intenta de nuevo en unos segundos.'}
        </p>
        <Link
          to="/"
          className="mt-6 inline-block rounded-full bg-marca-600 px-6 py-3 font-bold text-white hover:bg-marca-700"
        >
          Ir al inicio
        </Link>
      </div>
    </main>
  )
}
