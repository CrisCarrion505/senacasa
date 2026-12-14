import { useEffect, useState } from 'react'

type Estado = 'comprobando' | 'ok' | 'sin-conexion'

/** Muestra si la API (/api/health) responde. Útil para comprobar el entorno. */
export function EstadoApi() {
  const [estado, setEstado] = useState<Estado>('comprobando')

  useEffect(() => {
    const controlador = new AbortController()
    fetch('/api/health', { signal: controlador.signal })
      .then((respuesta) => setEstado(respuesta.ok ? 'ok' : 'sin-conexion'))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return
        setEstado('sin-conexion')
      })
    return () => controlador.abort()
  }, [])

  const estilos: Record<Estado, string> = {
    comprobando: 'bg-slate-100 text-slate-600',
    ok: 'bg-green-100 text-green-800',
    'sin-conexion': 'bg-amber-100 text-amber-800',
  }
  const textos: Record<Estado, string> = {
    comprobando: 'Comprobando la API…',
    ok: 'API conectada',
    'sin-conexion': 'API sin conexión',
  }

  return (
    <span
      role="status"
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${estilos[estado]}`}
    >
      <span aria-hidden="true">●</span>
      {textos[estado]}
    </span>
  )
}
