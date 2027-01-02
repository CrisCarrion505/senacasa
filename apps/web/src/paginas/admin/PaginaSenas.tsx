import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { ErrorApi } from '../../api/clienteApi.ts'
import { FormularioSena } from '../../componentes/senas/FormularioSena.tsx'
import { BOTON_PRIMARIO } from '../../componentes/ui/estilos.ts'
import { normalizarTexto } from '../../cuentas/validacion.ts'
import { formatearDuracion } from '../../senas/formato.ts'
import {
  NOMBRE_ESTADO,
  type DatosRegistrarSena,
  type EstadoSena,
  type Sena,
} from '../../senas/sena.ts'
import { servicioSenas } from '../../senas/servicioSenas.ts'
import { useSesion } from '../../sesion/contextoSesion.ts'
import { servicioUnidades } from '../../unidades/servicioUnidades.ts'
import type { Unidad } from '../../unidades/unidad.ts'

interface Listado {
  /** Unidad y versión a las que corresponden los datos; sirve para saber si está cargando. */
  clave: string | null
  datos?: { senas: Sena[]; unidades: Unidad[] }
  error?: string
}

const ESTILO_ESTADO: Record<EstadoSena, string> = {
  BORRADOR: 'bg-slate-200 text-slate-700',
  VALIDADA: 'bg-marca-100 text-marca-700',
  PUBLICADA: 'bg-green-100 text-green-800',
  OCULTA: 'bg-amber-100 text-amber-800',
}

const COLUMNAS = ['Palabra', 'Unidad', 'Estado', 'Duración', 'Creada']

const formatoFecha = new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium' })

function explicarError(error: unknown): string {
  if (error instanceof ErrorApi && error.estado === 401) {
    return 'Inicia sesión como administrador para ver las señas.'
  }
  return error instanceof Error ? error.message : 'No se pudieron cargar las señas.'
}

export function PaginaSenas() {
  const { rol } = useSesion()
  if (rol !== 'administrador') return <SinPermiso />
  return <GestionSenas />
}

function SinPermiso() {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-10 text-center">
      <span aria-hidden="true" className="text-5xl">
        🔒
      </span>
      <h1 className="mt-4 text-2xl font-extrabold text-marca-900">
        Solo el administrador gestiona señas
      </h1>
      <p className="mt-2 text-slate-600">Tu rol no tiene acceso a esta pantalla.</p>
      <Link to="/app" className="mt-6 inline-block font-bold text-marca-600 hover:underline">
        Volver al panel
      </Link>
    </div>
  )
}

function GestionSenas() {
  const [unidadId, setUnidadId] = useState('')
  const [buscar, setBuscar] = useState('')
  const [version, setVersion] = useState(0)
  const [listado, setListado] = useState<Listado>({ clave: null })
  const [creando, setCreando] = useState(false)
  const [mensaje, setMensaje] = useState<string | null>(null)
  const botonNueva = useRef<HTMLButtonElement>(null)

  const clave = `${unidadId}|${version}`
  const cargando = listado.clave !== clave
  const unidades = listado.datos?.unidades ?? []
  const consulta = normalizarTexto(buscar)
  const senas = (listado.datos?.senas ?? []).filter((sena) =>
    normalizarTexto(sena.palabra).includes(consulta),
  )
  const nombreUnidad = new Map(unidades.map((unidad) => [unidad.id, unidad.nombre]))
  const sinUnidades = listado.datos !== undefined && unidades.length === 0

  useEffect(() => {
    let vigente = true
    const claveConsulta = `${unidadId}|${version}`
    Promise.all([servicioSenas.listar(unidadId), servicioUnidades.listar()]).then(
      ([{ senas: recibidas }, { unidades: lista }]) => {
        if (vigente) {
          setListado({ clave: claveConsulta, datos: { senas: recibidas, unidades: lista } })
        }
      },
      (error: unknown) => {
        if (!vigente) return
        setListado((anterior) => ({
          clave: claveConsulta,
          datos: anterior.datos,
          error: explicarError(error),
        }))
      },
    )
    return () => {
      vigente = false
    }
  }, [unidadId, version])

  function abrirFormulario() {
    setMensaje(null)
    setCreando(true)
  }

  function cerrarFormulario() {
    setCreando(false)
    botonNueva.current?.focus()
  }

  async function registrar(datos: DatosRegistrarSena) {
    const sena = await servicioSenas.registrar(datos)
    setMensaje(`Se registró la seña ${sena.palabra} en borrador.`)
    cerrarFormulario()
    setVersion((actual) => actual + 1)
  }

  function textoVacio(): string {
    if (!listado.datos) return listado.error ? 'No se pudo cargar la lista.' : 'Cargando señas…'
    if (consulta) return `No hay señas que coincidan con «${buscar.trim()}».`
    return unidadId ? 'Esta unidad todavía no tiene señas.' : 'Todavía no hay señas.'
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-marca-900">Señas</h1>
          <p className="mt-1 text-slate-600">
            Registra las señas de cada unidad con su video y su descripción.
          </p>
        </div>
        <button
          ref={botonNueva}
          type="button"
          onClick={abrirFormulario}
          disabled={unidades.length === 0}
          className={BOTON_PRIMARIO}
        >
          + Nueva seña
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className="w-full sm:w-56">
          <span className="sr-only">Unidad</span>
          <select
            value={unidadId}
            onChange={(evento) => setUnidadId(evento.target.value)}
            className="w-full rounded-full border border-slate-300 bg-white px-4 py-2.5"
          >
            <option value="">Todas las unidades</option>
            {unidades.map((unidad) => (
              <option key={unidad.id} value={unidad.id}>
                {unidad.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="w-full max-w-sm">
          <span className="sr-only">Buscar señas</span>
          <input
            type="search"
            value={buscar}
            onChange={(evento) => setBuscar(evento.target.value)}
            placeholder="🔍 Buscar por palabra"
            className="w-full rounded-full border border-slate-300 bg-white px-4 py-2.5"
          />
        </label>
        <p className="text-sm text-slate-500 sm:ml-auto" aria-live="polite">
          {cargando ? 'Buscando…' : `${senas.length} ${senas.length === 1 ? 'seña' : 'señas'}`}
        </p>
      </div>

      {mensaje && (
        <p
          role="status"
          className="mt-4 rounded-xl bg-green-100 px-4 py-3 font-semibold text-green-800"
        >
          ✓ {mensaje}
        </p>
      )}
      {listado.error && !cargando && (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-amber-100 px-4 py-3 font-semibold text-amber-800"
        >
          {listado.error}
        </p>
      )}
      {sinUnidades && (
        <p className="mt-4 rounded-xl bg-amber-100 px-4 py-3 font-semibold text-amber-800">
          Todavía no hay unidades. Crea una antes de registrar señas.
        </p>
      )}

      <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[44rem] text-left" aria-busy={cargando}>
          <thead className="border-b border-slate-200 bg-slate-50 text-sm text-slate-500">
            <tr>
              {COLUMNAS.map((columna) => (
                <th key={columna} scope="col" className="px-4 py-3 font-semibold">
                  {columna}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className={`divide-y divide-slate-100 ${cargando ? 'opacity-60' : ''}`}>
            {senas.map((sena) => (
              <FilaSena key={sena.id} sena={sena} unidad={nombreUnidad.get(sena.unidadId) ?? '—'} />
            ))}
          </tbody>
        </table>

        {senas.length === 0 && (
          <p className="px-4 py-10 text-center text-slate-500">{textoVacio()}</p>
        )}
      </div>

      {creando && (
        <FormularioSena
          unidades={unidades}
          unidadInicial={unidadId}
          alRegistrar={registrar}
          alCancelar={cerrarFormulario}
        />
      )}
    </div>
  )
}

function FilaSena({ sena, unidad }: { sena: Sena; unidad: string }) {
  return (
    <tr>
      <td className="max-w-sm px-4 py-3">
        <p className="font-bold text-slate-800">{sena.palabra}</p>
        <p className="text-sm break-words text-slate-500">{sena.descripcion}</p>
      </td>
      <td className="px-4 py-3 text-slate-600">{unidad}</td>
      <td className="px-4 py-3">
        <span
          className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${ESTILO_ESTADO[sena.estado]}`}
        >
          {NOMBRE_ESTADO[sena.estado]}
        </span>
      </td>
      <td className="px-4 py-3 text-sm whitespace-nowrap text-slate-600">
        {formatearDuracion(sena.video.duracionMs)}
      </td>
      <td className="px-4 py-3 text-sm whitespace-nowrap text-slate-600">
        {formatoFecha.format(new Date(sena.creadoEn))}
      </td>
    </tr>
  )
}
