import { useState } from 'react'
import type { Cuenta } from '../../cuentas/cuenta.ts'
import { BOTON_PRIMARIO } from '../ui/estilos.ts'
import { Modal } from '../ui/Modal.tsx'

interface PropsAvisoContrasena {
  titulo: string
  cuenta: Cuenta
  contrasena: string
  nota?: string
  alCerrar: () => void
}

/**
 * Muestra la contraseña temporal una sola vez. Al cerrar, la pantalla la descarta
 * y no hay forma de volver a verla (criterio de aceptación de HU-30).
 */
export function AvisoContrasena({
  titulo,
  cuenta,
  contrasena,
  nota,
  alCerrar,
}: PropsAvisoContrasena) {
  const [copiada, setCopiada] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(contrasena)
      setCopiada(true)
    } catch {
      setCopiada(false)
    }
  }

  return (
    <Modal titulo={titulo} alCerrar={alCerrar} soloConBoton>
      <p className="text-slate-600">
        Entrega esta contraseña temporal a{' '}
        <strong className="text-slate-800">{cuenta.nombre}</strong> ({cuenta.correo}).
      </p>
      {nota && <p className="mt-2 text-sm text-slate-500">{nota}</p>}

      <div className="mt-4 flex items-center gap-3 rounded-xl border-2 border-dashed border-calido-400 bg-calido-100 p-4">
        <code
          aria-label="Contraseña temporal"
          className="flex-1 font-mono text-2xl font-bold tracking-wider break-all text-slate-800 select-all"
        >
          {contrasena}
        </code>
        <button
          type="button"
          onClick={copiar}
          autoFocus
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          {copiada ? 'Copiada ✓' : 'Copiar'}
        </button>
      </div>

      <p className="mt-3 flex gap-2 rounded-xl bg-amber-100 px-3 py-2 text-sm font-semibold text-amber-800">
        <span aria-hidden="true">⚠️</span>
        Por seguridad, esta contraseña no se volverá a mostrar. Cópiala o anótala antes de cerrar.
      </p>

      <div className="mt-6 flex justify-end">
        <button type="button" onClick={alCerrar} className={BOTON_PRIMARIO}>
          Ya la guardé, cerrar
        </button>
      </div>
    </Modal>
  )
}
