import { useState, type ReactNode } from 'react'
import { BOTON_PELIGRO, BOTON_PRIMARIO, BOTON_SECUNDARIO } from './estilos.ts'
import { Modal } from './Modal.tsx'

interface PropsConfirmacion {
  titulo: string
  children: ReactNode
  textoConfirmar: string
  peligro?: boolean
  alConfirmar: () => Promise<void>
  alCancelar: () => void
}

/** Ventana para confirmar una acción antes de hacerla. Muestra el error si falla. */
export function Confirmacion({
  titulo,
  children,
  textoConfirmar,
  peligro = false,
  alConfirmar,
  alCancelar,
}: PropsConfirmacion) {
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirmar() {
    setEnviando(true)
    setError(null)
    try {
      await alConfirmar()
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo completar la acción.')
      setEnviando(false)
    }
  }

  return (
    <Modal titulo={titulo} alCerrar={alCancelar}>
      <div className="text-slate-600">{children}</div>
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700"
        >
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" onClick={alCancelar} className={BOTON_SECUNDARIO}>
          Cancelar
        </button>
        <button
          type="button"
          onClick={confirmar}
          disabled={enviando}
          autoFocus
          className={peligro ? BOTON_PELIGRO : BOTON_PRIMARIO}
        >
          {enviando ? 'Procesando…' : textoConfirmar}
        </button>
      </div>
    </Modal>
  )
}
