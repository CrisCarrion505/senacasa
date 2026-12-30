import { useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { ErrorApi } from '../../api/clienteApi.ts'
import type { DetalleError } from '../../cuentas/cuenta.ts'
import { formatearDuracion, formatearTamano } from '../../senas/formato.ts'
import type { DatosRegistrarSena } from '../../senas/sena.ts'
import {
  LARGO_MAXIMO_DESCRIPCION,
  LARGO_MAXIMO_PALABRA,
  validarArchivoVideo,
  validarDatosSena,
  validarDuracionVideo,
  type DuracionVideo,
} from '../../senas/validacion.ts'
import type { Unidad } from '../../unidades/unidad.ts'
import { Confirmacion } from '../ui/Confirmacion.tsx'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/estilos.ts'
import { Modal } from '../ui/Modal.tsx'
import { VistaPreviaVideo } from './VistaPreviaVideo.tsx'

interface PropsFormularioSena {
  unidades: Unidad[]
  /** Unidad elegida al abrir; vacío si no hay ninguna. */
  unidadInicial: string
  alRegistrar: (datos: DatosRegistrarSena) => Promise<void>
  alCancelar: () => void
}

type Campo = keyof DatosRegistrarSena
type ErroresPorCampo = Partial<Record<Campo, string>>

const CAMPOS: readonly string[] = ['palabra', 'descripcion', 'unidadId', 'video'] satisfies Campo[]

function agruparErrores(detalles: DetalleError[]): ErroresPorCampo {
  const errores: ErroresPorCampo = {}
  for (const { campo, mensaje } of detalles) {
    if (CAMPOS.includes(campo)) errores[campo as Campo] ??= mensaje
  }
  return errores
}

const claseCampo = (conError: boolean) =>
  `mt-1 w-full rounded-xl border bg-white px-3 py-2.5 text-slate-800 ${
    conError ? 'border-red-500' : 'border-slate-300'
  }`

/** Ventana para registrar una seña. Pide confirmación antes de subir el video. */
export function FormularioSena({
  unidades,
  unidadInicial,
  alRegistrar,
  alCancelar,
}: PropsFormularioSena) {
  const id = useId()
  const [palabra, setPalabra] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [unidadId, setUnidadId] = useState(unidadInicial)
  const [video, setVideo] = useState<File | null>(null)
  const [duracion, setDuracion] = useState<DuracionVideo>('leyendo')
  const [errores, setErrores] = useState<ErroresPorCampo>({})
  const [porConfirmar, setPorConfirmar] = useState<DatosRegistrarSena | null>(null)
  const enviando = useRef(false)
  const botonRegistrar = useRef<HTMLButtonElement>(null)

  const cambiarError = (campo: Campo, mensaje: string | null = null) =>
    setErrores((actuales) => ({ ...actuales, [campo]: mensaje ?? undefined }))

  function elegirVideo(evento: ChangeEvent<HTMLInputElement>) {
    const elegido = evento.target.files?.[0] ?? null
    setVideo(elegido)
    setDuracion('leyendo')
    cambiarError('video', elegido && validarArchivoVideo(elegido))
  }

  function guardarDuracion(leida: DuracionVideo) {
    setDuracion(leida)
    cambiarError('video', validarDuracionVideo(leida))
  }

  function revisar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const datos = { palabra: palabra.trim(), descripcion: descripcion.trim(), unidadId, video }
    const detalles = validarDatosSena(datos, duracion)
    setErrores(agruparErrores(detalles))
    if (detalles.length === 0 && datos.video) setPorConfirmar({ ...datos, video: datos.video })
  }

  function volverAlFormulario() {
    // Mientras sube no se puede volver: la seña quedaría registrada sin aviso.
    if (enviando.current) return
    setPorConfirmar(null)
    botonRegistrar.current?.focus()
  }

  async function registrar(datos: DatosRegistrarSena) {
    enviando.current = true
    try {
      await alRegistrar(datos)
    } catch (excepcion) {
      enviando.current = false
      const deCampos = excepcion instanceof ErrorApi ? agruparErrores(excepcion.detalles) : {}
      // Sin un campo que corregir, el error se muestra en la confirmación.
      if (Object.keys(deCampos).length === 0) throw excepcion
      setErrores(deCampos)
      volverAlFormulario()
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
      <p id={idError(campo)} role="alert" className="mt-1 text-sm font-semibold text-red-700">
        {errores[campo]}
      </p>
    )

  const conVistaPrevia = video !== null && validarArchivoVideo(video) === null
  const nombreUnidad = unidades.find((unidad) => unidad.id === porConfirmar?.unidadId)?.nombre

  return (
    <>
      <Modal titulo="Nueva seña" alCerrar={alCancelar} soloConBoton={porConfirmar !== null}>
        <form onSubmit={revisar} noValidate className="space-y-4">
          <div>
            <label htmlFor={`${id}-palabra`} className="font-semibold text-slate-700">
              Palabra en español
            </label>
            <input
              {...propsCampo('palabra')}
              type="text"
              value={palabra}
              onChange={(evento) => {
                setPalabra(evento.target.value)
                cambiarError('palabra')
              }}
              maxLength={LARGO_MAXIMO_PALABRA}
              autoComplete="off"
              autoFocus
            />
            {mensajeError('palabra')}
          </div>

          <div>
            <label htmlFor={`${id}-descripcion`} className="font-semibold text-slate-700">
              Cómo se ejecuta
            </label>
            <textarea
              {...propsCampo('descripcion')}
              value={descripcion}
              onChange={(evento) => {
                setDescripcion(evento.target.value)
                cambiarError('descripcion')
              }}
              maxLength={LARGO_MAXIMO_DESCRIPCION}
              rows={3}
            />
            {mensajeError('descripcion')}
          </div>

          <div>
            <label htmlFor={`${id}-unidadId`} className="font-semibold text-slate-700">
              Unidad
            </label>
            <select
              {...propsCampo('unidadId')}
              value={unidadId}
              onChange={(evento) => {
                setUnidadId(evento.target.value)
                cambiarError('unidadId')
              }}
            >
              <option value="">Elige una unidad</option>
              {unidades.map((unidad) => (
                <option key={unidad.id} value={unidad.id}>
                  {unidad.nombre}
                </option>
              ))}
            </select>
            {mensajeError('unidadId')}
          </div>

          <div>
            <label htmlFor={`${id}-video`} className="font-semibold text-slate-700">
              Video
            </label>
            <p className="text-sm text-slate-500">MP4 de hasta 5 MB y 15 segundos.</p>
            <input
              {...propsCampo('video')}
              type="file"
              accept="video/mp4,.mp4"
              onChange={elegirVideo}
            />
            {mensajeError('video')}
            {conVistaPrevia && (
              <>
                <VistaPreviaVideo video={video} alLeerDuracion={guardarDuracion} />
                <p className="mt-1 text-sm text-slate-500">
                  {typeof duracion === 'number' && `${formatearDuracion(duracion)} · `}
                  {formatearTamano(video.size)}
                </p>
              </>
            )}
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button type="button" onClick={alCancelar} className={BOTON_SECUNDARIO}>
              Cancelar
            </button>
            <button ref={botonRegistrar} type="submit" className={BOTON_PRIMARIO}>
              Registrar seña
            </button>
          </div>
        </form>
      </Modal>

      {porConfirmar && (
        <Confirmacion
          titulo="¿Registrar la seña?"
          textoConfirmar="Sí, registrar"
          alConfirmar={() => registrar(porConfirmar)}
          alCancelar={volverAlFormulario}
        >
          <p>
            Se subirá el video de <strong className="text-slate-800">{porConfirmar.palabra}</strong>{' '}
            a la unidad <strong className="text-slate-800">{nombreUnidad}</strong> y la seña quedará
            en borrador. Después no podrás editarla ni eliminarla.
          </p>
        </Confirmacion>
      )}
    </>
  )
}
