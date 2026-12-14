import { useEffect, useId, useRef, type ReactNode } from 'react'

interface PropsModal {
  titulo: string
  alCerrar: () => void
  children: ReactNode
  /** Si es verdadero, solo se cierra con un botón (no con Escape ni al pulsar fuera). */
  soloConBoton?: boolean
}

/**
 * Ventana modal. Al abrirse lleva el foco dentro (al elemento con autoFocus o a la
 * propia ventana). Devolver el foco al botón que la abrió es tarea de quien la usa.
 */
export function Modal({ titulo, alCerrar, children, soloConBoton = false }: PropsModal) {
  const idTitulo = useId()
  const ventana = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const elemento = ventana.current
    if (elemento && !elemento.contains(document.activeElement)) elemento.focus()
  }, [])

  useEffect(() => {
    if (soloConBoton) return
    const alPulsarTecla = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') alCerrar()
    }
    document.addEventListener('keydown', alPulsarTecla)
    return () => document.removeEventListener('keydown', alPulsarTecla)
  }, [alCerrar, soloConBoton])

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-900/40 p-4"
      onMouseDown={(evento) => {
        if (!soloConBoton && evento.target === evento.currentTarget) alCerrar()
      }}
    >
      <div
        ref={ventana}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl focus:outline-none"
      >
        <h2 id={idTitulo} className="text-xl font-extrabold text-marca-900">
          {titulo}
        </h2>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  )
}
