import { useId, useState, type FormEvent } from 'react'
import type { Cuenta, DetalleError } from '../../cuentas/cuenta.ts'
import { ErrorGrupos, type DatosCrearGrupo } from '../../grupos/grupo.ts'
import {
  LARGO_MAXIMO_DESCRIPCION_GRUPO,
  LARGO_MAXIMO_NOMBRE_GRUPO,
  validarDatosGrupo,
} from '../../grupos/reglasGrupos.ts'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/estilos.ts'
import { SelectorFamilias } from './SelectorFamilias.tsx'

interface PropsFormularioGrupo {
  docentes: Cuenta[]
  familias: Cuenta[]
  /** Familias que ya están en otro grupo, con el nombre de ese grupo. */
  familiasOcupadas: Map<string, string>
  alGuardar: (datos: DatosCrearGrupo) => Promise<void>
  alCancelar: () => void
}

type Campo = 'nombre' | 'descripcion' | 'docenteId'
type ErroresPorCampo = Partial<Record<Campo, string>>

function agruparErrores(detalles: DetalleError[]): ErroresPorCampo {
  const errores: ErroresPorCampo = {}
  for (const { campo, mensaje } of detalles) {
    if (campo === 'nombre' || campo === 'descripcion' || campo === 'docenteId') {
      errores[campo] ??= mensaje
    }
  }
  return errores
}

const claseCampo = (conError: boolean) =>
  `mt-1 w-full rounded-xl border bg-white px-3 py-2.5 text-slate-800 ${
    conError ? 'border-red-500' : 'border-slate-300'
  }`

/** Formulario para crear un grupo con su docente responsable y sus familias. */
export function FormularioGrupo({
  docentes,
  familias,
  familiasOcupadas,
  alGuardar,
  alCancelar,
}: PropsFormularioGrupo) {
  const id = useId()
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [docenteId, setDocenteId] = useState('')
  const [familiasIds, setFamiliasIds] = useState<string[]>([])
  const [errores, setErrores] = useState<ErroresPorCampo>({})
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const datos: DatosCrearGrupo = {
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
      docenteId: docenteId || null,
      familiasIds,
    }

    const detalles = validarDatosGrupo(datos)
    setErrores(agruparErrores(detalles))
    setErrorGeneral(null)
    if (detalles.length > 0) return

    setEnviando(true)
    try {
      await alGuardar(datos)
    } catch (excepcion) {
      const porCampo =
        excepcion instanceof ErrorGrupos
          ? agruparErrores(excepcion.detalles)
          : ({} as ErroresPorCampo)
      if (Object.keys(porCampo).length > 0) {
        setErrores(porCampo)
      } else {
        setErrorGeneral(
          excepcion instanceof Error ? excepcion.message : 'No se pudo crear el grupo.',
        )
      }
      setEnviando(false)
    }
  }

  const idError = (campo: Campo) => `${id}-${campo}-error`
  const propsCampo = (campo: Campo) => ({
    id: `${id}-${campo}`,
    'aria-invalid': errores[campo] ? true : undefined,
    'aria-describedby': errores[campo] ? idError(campo) : undefined,
    className: claseCampo(Boolean(errores[campo])),
  })
  const mensajeError = (campo: Campo) =>
    errores[campo] && (
      <p id={idError(campo)} className="mt-1 text-sm font-semibold text-red-700">
        {errores[campo]}
      </p>
    )

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <div>
        <label htmlFor={`${id}-nombre`} className="font-semibold text-slate-700">
          Nombre del grupo
        </label>
        <input
          {...propsCampo('nombre')}
          type="text"
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
          maxLength={LARGO_MAXIMO_NOMBRE_GRUPO}
          placeholder="Ej.: Primero de básica A"
          autoComplete="off"
          autoFocus
        />
        {mensajeError('nombre')}
      </div>

      <div>
        <label htmlFor={`${id}-descripcion`} className="font-semibold text-slate-700">
          Descripción <span className="font-normal text-slate-500">(opcional)</span>
        </label>
        <textarea
          {...propsCampo('descripcion')}
          value={descripcion}
          onChange={(evento) => setDescripcion(evento.target.value)}
          maxLength={LARGO_MAXIMO_DESCRIPCION_GRUPO}
          rows={2}
        />
        {mensajeError('descripcion')}
      </div>

      <div>
        <label htmlFor={`${id}-docenteId`} className="font-semibold text-slate-700">
          Docente responsable
        </label>
        <select
          {...propsCampo('docenteId')}
          value={docenteId}
          onChange={(evento) => setDocenteId(evento.target.value)}
        >
          <option value="">Elige un docente</option>
          {docentes.map((docente) => (
            <option key={docente.id} value={docente.id}>
              {docente.nombre}
            </option>
          ))}
        </select>
        {mensajeError('docenteId')}
      </div>

      <SelectorFamilias
        familias={familias}
        elegidas={familiasIds}
        ocupadas={familiasOcupadas}
        alCambiar={setFamiliasIds}
      />

      {errorGeneral && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700"
        >
          {errorGeneral}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button type="button" onClick={alCancelar} className={BOTON_SECUNDARIO}>
          Cancelar
        </button>
        <button type="submit" disabled={enviando} className={BOTON_PRIMARIO}>
          {enviando ? 'Creando…' : 'Crear grupo'}
        </button>
      </div>
    </form>
  )
}
