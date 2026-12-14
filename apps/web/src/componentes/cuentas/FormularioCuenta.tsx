import { useId, useState, type FormEvent } from 'react'
import {
  ErrorCuentas,
  type Cuenta,
  type DatosCrearCuenta,
  type DetalleError,
} from '../../cuentas/cuenta.ts'
import { LARGO_MAXIMO_NOMBRE, validarDatosCuenta } from '../../cuentas/validacion.ts'
import { NOMBRE_ROL, ROLES, type Rol } from '../../sesion/roles.ts'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/estilos.ts'

interface PropsFormularioCuenta {
  /** Si se pasa, el formulario edita esa cuenta; si no, crea una nueva. */
  cuenta?: Cuenta
  textoGuardar: string
  alGuardar: (datos: DatosCrearCuenta) => Promise<void>
  alCancelar: () => void
}

type ErroresPorCampo = Partial<Record<keyof DatosCrearCuenta, string>>

function agruparErrores(detalles: DetalleError[]): ErroresPorCampo {
  const errores: ErroresPorCampo = {}
  for (const { campo, mensaje } of detalles) {
    if (campo === 'nombre' || campo === 'correo' || campo === 'rol') {
      errores[campo] ??= mensaje
    }
  }
  return errores
}

const claseCampo = (conError: boolean) =>
  `mt-1 w-full rounded-xl border bg-white px-3 py-2.5 text-slate-800 ${
    conError ? 'border-red-500' : 'border-slate-300'
  }`

export function FormularioCuenta({
  cuenta,
  textoGuardar,
  alGuardar,
  alCancelar,
}: PropsFormularioCuenta) {
  const id = useId()
  const [nombre, setNombre] = useState(cuenta?.nombre ?? '')
  const [correo, setCorreo] = useState(cuenta?.correo ?? '')
  const [rol, setRol] = useState<Rol>(cuenta?.rol ?? 'familiar')
  const [errores, setErrores] = useState<ErroresPorCampo>({})
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const datos: DatosCrearCuenta = { nombre: nombre.trim(), correo: correo.trim(), rol }

    const detalles = validarDatosCuenta(datos)
    setErrores(agruparErrores(detalles))
    setErrorGeneral(null)
    if (detalles.length > 0) return

    setEnviando(true)
    try {
      await alGuardar(datos)
    } catch (excepcion) {
      if (excepcion instanceof ErrorCuentas && excepcion.detalles.length > 0) {
        setErrores(agruparErrores(excepcion.detalles))
      } else {
        setErrorGeneral(
          excepcion instanceof Error ? excepcion.message : 'No se pudo guardar la cuenta.',
        )
      }
      setEnviando(false)
    }
  }

  const idError = (campo: keyof DatosCrearCuenta) => `${id}-${campo}-error`
  const propsCampo = (campo: keyof DatosCrearCuenta) => ({
    id: `${id}-${campo}`,
    'aria-invalid': errores[campo] ? true : undefined,
    'aria-describedby': errores[campo] ? idError(campo) : undefined,
    className: claseCampo(Boolean(errores[campo])),
  })
  const mensajeError = (campo: keyof DatosCrearCuenta) =>
    errores[campo] && (
      <p id={idError(campo)} className="mt-1 text-sm font-semibold text-red-700">
        {errores[campo]}
      </p>
    )

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <div>
        <label htmlFor={`${id}-nombre`} className="font-semibold text-slate-700">
          Nombre completo
        </label>
        <input
          {...propsCampo('nombre')}
          type="text"
          value={nombre}
          onChange={(evento) => setNombre(evento.target.value)}
          maxLength={LARGO_MAXIMO_NOMBRE}
          autoComplete="off"
          autoFocus
        />
        {mensajeError('nombre')}
      </div>

      <div>
        <label htmlFor={`${id}-correo`} className="font-semibold text-slate-700">
          Correo electrónico
        </label>
        <input
          {...propsCampo('correo')}
          type="email"
          value={correo}
          onChange={(evento) => setCorreo(evento.target.value)}
          autoComplete="off"
        />
        {mensajeError('correo')}
      </div>

      <div>
        <label htmlFor={`${id}-rol`} className="font-semibold text-slate-700">
          Rol
        </label>
        <select
          {...propsCampo('rol')}
          value={rol}
          onChange={(evento) => setRol(evento.target.value as Rol)}
        >
          {ROLES.map((opcion) => (
            <option key={opcion} value={opcion}>
              {NOMBRE_ROL[opcion]}
            </option>
          ))}
        </select>
        {mensajeError('rol')}
      </div>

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
          {enviando ? 'Guardando…' : textoGuardar}
        </button>
      </div>
    </form>
  )
}
