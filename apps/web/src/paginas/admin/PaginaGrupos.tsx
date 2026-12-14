import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { FormularioGrupo } from '../../componentes/grupos/FormularioGrupo.tsx'
import { SelectorFamilias } from '../../componentes/grupos/SelectorFamilias.tsx'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../../componentes/ui/estilos.ts'
import { Modal } from '../../componentes/ui/Modal.tsx'
import type { Cuenta } from '../../cuentas/cuenta.ts'
import { servicioCuentas } from '../../cuentas/servicioCuentas.ts'
import type { DatosCrearGrupo, Grupo } from '../../grupos/grupo.ts'
import { cambiosDeFamilias, familiasEnOtrosGrupos } from '../../grupos/reglasGrupos.ts'
import { servicioGrupos } from '../../grupos/servicioGrupos.ts'
import { useSesion } from '../../sesion/contextoSesion.ts'

type Dialogo =
  { tipo: 'crear' } | { tipo: 'docente'; grupo: Grupo } | { tipo: 'familias'; grupo: Grupo } | null

interface Datos {
  grupos: Grupo[]
  cuentas: Cuenta[]
}

const BOTON_TARJETA = 'rounded-lg border px-3 py-1.5 text-sm font-semibold whitespace-nowrap'

export function PaginaGrupos() {
  const { rol } = useSesion()
  if (rol !== 'administrador') return <SinPermiso />
  return <GestionGrupos />
}

function SinPermiso() {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-10 text-center">
      <span aria-hidden="true" className="text-5xl">
        🔒
      </span>
      <h1 className="mt-4 text-2xl font-extrabold text-marca-900">
        Solo el administrador gestiona grupos
      </h1>
      <p className="mt-2 text-slate-600">Tu rol no tiene acceso a esta pantalla.</p>
      <Link to="/app" className="mt-6 inline-block font-bold text-marca-600 hover:underline">
        Volver al panel
      </Link>
    </div>
  )
}

function GestionGrupos() {
  const [version, setVersion] = useState(0)
  const [datos, setDatos] = useState<Datos | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dialogo, setDialogo] = useState<Dialogo>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  useEffect(() => {
    let vigente = true
    Promise.all([servicioGrupos.listar(), servicioCuentas.listar()]).then(
      ([{ grupos }, { cuentas }]) => {
        if (!vigente) return
        setDatos({ grupos, cuentas })
        setError(null)
      },
      (excepcion: unknown) => {
        if (!vigente) return
        setError(
          excepcion instanceof Error ? excepcion.message : 'No se pudieron cargar los grupos.',
        )
      },
    )
    return () => {
      vigente = false
    }
  }, [version])

  const refrescar = () => setVersion((actual) => actual + 1)

  // Igual que en Cuentas: al cerrar una ventana, el foco vuelve al botón que la abrió.
  const origenFoco = useRef<HTMLElement | null>(null)
  const abrir = (nuevo: Dialogo) => {
    origenFoco.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    setMensaje(null)
    setDialogo(nuevo)
  }
  const cerrarDialogo = () => {
    setDialogo(null)
    origenFoco.current?.focus()
  }

  const grupos = datos?.grupos ?? []
  const cuentas = datos?.cuentas ?? []
  const cuentaPorId = new Map(cuentas.map((cuenta) => [cuenta.id, cuenta]))
  const docentes = cuentas.filter((cuenta) => cuenta.rol === 'docente' && cuenta.activa)
  const familias = cuentas.filter((cuenta) => cuenta.rol === 'familiar' && cuenta.activa)
  const familiasConGrupo = familiasEnOtrosGrupos(grupos)
  const familiasSinGrupo = familias.filter((familia) => !familiasConGrupo.has(familia.id)).length

  async function crear(nuevo: DatosCrearGrupo) {
    const grupo = await servicioGrupos.crear(nuevo)
    setMensaje(`Se creó el grupo ${grupo.nombre}.`)
    cerrarDialogo()
    refrescar()
  }

  async function cambiarDocente(grupo: Grupo, docenteId: string) {
    await servicioGrupos.asignarDocente(grupo.id, docenteId)
    const docente = cuentaPorId.get(docenteId)?.nombre ?? 'el docente elegido'
    setMensaje(`${docente} es ahora responsable de ${grupo.nombre}.`)
    cerrarDialogo()
    refrescar()
  }

  async function guardarFamilias(grupo: Grupo, elegidas: string[]) {
    const { agregar, quitar } = cambiosDeFamilias(grupo.familiasIds, elegidas)
    if (agregar.length > 0) await servicioGrupos.asignarFamilias(grupo.id, agregar)
    for (const familiaId of quitar) await servicioGrupos.quitarFamilia(grupo.id, familiaId)
    setMensaje(`Se actualizaron las familias de ${grupo.nombre}.`)
    cerrarDialogo()
    refrescar()
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-marca-900">Grupos</h1>
          <p className="mt-1 text-slate-600">
            Crea las aulas del período lectivo, asígnales un docente responsable y sus familias.
          </p>
        </div>
        <button type="button" onClick={() => abrir({ tipo: 'crear' })} className={BOTON_PRIMARIO}>
          + Nuevo grupo
        </button>
      </div>

      <p className="mt-6 text-sm text-slate-500" aria-live="polite">
        {!datos
          ? 'Cargando…'
          : `${grupos.length} ${grupos.length === 1 ? 'grupo' : 'grupos'} · ${familiasSinGrupo} ${
              familiasSinGrupo === 1 ? 'familia' : 'familias'
            } sin grupo`}
      </p>

      {mensaje && (
        <p
          role="status"
          className="mt-4 rounded-xl bg-green-100 px-4 py-3 font-semibold text-green-800"
        >
          ✓ {mensaje}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-amber-100 px-4 py-3 font-semibold text-amber-800"
        >
          {error}
        </p>
      )}

      {datos && grupos.length === 0 && (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center text-slate-500">
          Todavía no hay grupos. Crea el primero con «+ Nuevo grupo».
        </div>
      )}

      <ul className="mt-4 grid gap-4 md:grid-cols-2">
        {grupos.map((grupo) => (
          <TarjetaGrupo
            key={grupo.id}
            grupo={grupo}
            cuentaPorId={cuentaPorId}
            alCambiarDocente={() => abrir({ tipo: 'docente', grupo })}
            alEditarFamilias={() => abrir({ tipo: 'familias', grupo })}
          />
        ))}
      </ul>

      {dialogo?.tipo === 'crear' && (
        <Modal titulo="Nuevo grupo" alCerrar={cerrarDialogo}>
          <FormularioGrupo
            docentes={docentes}
            familias={familias}
            familiasOcupadas={familiasConGrupo}
            alGuardar={crear}
            alCancelar={cerrarDialogo}
          />
        </Modal>
      )}

      {dialogo?.tipo === 'docente' && (
        <Modal titulo={`Docente de ${dialogo.grupo.nombre}`} alCerrar={cerrarDialogo}>
          <FormularioDocente
            grupo={dialogo.grupo}
            docentes={docentes}
            alGuardar={(docenteId) => cambiarDocente(dialogo.grupo, docenteId)}
            alCancelar={cerrarDialogo}
          />
        </Modal>
      )}

      {dialogo?.tipo === 'familias' && (
        <Modal titulo={`Familias de ${dialogo.grupo.nombre}`} alCerrar={cerrarDialogo}>
          <FormularioFamilias
            grupo={dialogo.grupo}
            familias={familias}
            ocupadas={familiasEnOtrosGrupos(grupos, dialogo.grupo.id)}
            alGuardar={(elegidas) => guardarFamilias(dialogo.grupo, elegidas)}
            alCancelar={cerrarDialogo}
          />
        </Modal>
      )}
    </div>
  )
}

interface PropsTarjetaGrupo {
  grupo: Grupo
  cuentaPorId: Map<string, Cuenta>
  alCambiarDocente: () => void
  alEditarFamilias: () => void
}

function TarjetaGrupo({
  grupo,
  cuentaPorId,
  alCambiarDocente,
  alEditarFamilias,
}: PropsTarjetaGrupo) {
  const docente = grupo.docenteId ? cuentaPorId.get(grupo.docenteId) : undefined
  const nombreDocente = docente?.nombre ?? grupo.docenteId

  return (
    <li className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-xl font-extrabold text-slate-800">{grupo.nombre}</h2>
      {grupo.descripcion && <p className="mt-1 text-slate-600">{grupo.descripcion}</p>}

      <p className="mt-4 text-sm font-semibold text-slate-500">Docente responsable</p>
      {nombreDocente ? (
        <p className="mt-1 font-bold text-marca-700">👩‍🏫 {nombreDocente}</p>
      ) : (
        <p className="mt-1 inline-block w-fit rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">
          Sin docente asignado
        </p>
      )}

      <p className="mt-4 text-sm font-semibold text-slate-500">
        Familias ({grupo.familiasIds.length})
      </p>
      {grupo.familiasIds.length === 0 ? (
        <p className="mt-1 text-sm text-slate-500">Sin familias todavía.</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-2">
          {grupo.familiasIds.map((familiaId) => (
            <li
              key={familiaId}
              className="rounded-full bg-calido-100 px-3 py-1 text-sm font-semibold text-amber-800"
            >
              {cuentaPorId.get(familiaId)?.nombre ?? familiaId}
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={alCambiarDocente}
          aria-label={`Cambiar el docente de ${grupo.nombre}`}
          className={`${BOTON_TARJETA} border-marca-200 text-marca-700 hover:bg-marca-50`}
        >
          Cambiar docente
        </button>
        <button
          type="button"
          onClick={alEditarFamilias}
          aria-label={`Elegir las familias de ${grupo.nombre}`}
          className={`${BOTON_TARJETA} border-slate-200 text-slate-700 hover:bg-slate-100`}
        >
          Familias
        </button>
      </div>
    </li>
  )
}

interface PropsFormularioDocente {
  grupo: Grupo
  docentes: Cuenta[]
  alGuardar: (docenteId: string) => Promise<void>
  alCancelar: () => void
}

function FormularioDocente({ grupo, docentes, alGuardar, alCancelar }: PropsFormularioDocente) {
  const id = useId()
  const [docenteId, setDocenteId] = useState(grupo.docenteId ?? '')
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (!docenteId) {
      setError('Elige el docente responsable del grupo')
      return
    }
    setEnviando(true)
    setError(null)
    try {
      await alGuardar(docenteId)
    } catch (excepcion) {
      setError(excepcion instanceof Error ? excepcion.message : 'No se pudo cambiar el docente.')
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <div>
        <label htmlFor={`${id}-docente`} className="font-semibold text-slate-700">
          Docente responsable
        </label>
        <select
          id={`${id}-docente`}
          value={docenteId}
          onChange={(evento) => setDocenteId(evento.target.value)}
          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-slate-800"
          autoFocus
        >
          <option value="">Elige un docente</option>
          {docentes.map((docente) => (
            <option key={docente.id} value={docente.id}>
              {docente.nombre}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button type="button" onClick={alCancelar} className={BOTON_SECUNDARIO}>
          Cancelar
        </button>
        <button type="submit" disabled={enviando} className={BOTON_PRIMARIO}>
          {enviando ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
    </form>
  )
}

interface PropsFormularioFamilias {
  grupo: Grupo
  familias: Cuenta[]
  ocupadas: Map<string, string>
  alGuardar: (elegidas: string[]) => Promise<void>
  alCancelar: () => void
}

function FormularioFamilias({
  grupo,
  familias,
  ocupadas,
  alGuardar,
  alCancelar,
}: PropsFormularioFamilias) {
  const [elegidas, setElegidas] = useState<string[]>(grupo.familiasIds)
  const [error, setError] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setEnviando(true)
    setError(null)
    try {
      await alGuardar(elegidas)
    } catch (excepcion) {
      setError(
        excepcion instanceof Error ? excepcion.message : 'No se pudieron guardar las familias.',
      )
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      <SelectorFamilias
        familias={familias}
        elegidas={elegidas}
        ocupadas={ocupadas}
        alCambiar={setElegidas}
      />

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button type="button" onClick={alCancelar} className={BOTON_SECUNDARIO}>
          Cancelar
        </button>
        <button type="submit" disabled={enviando} className={BOTON_PRIMARIO}>
          {enviando ? 'Guardando…' : 'Guardar familias'}
        </button>
      </div>
    </form>
  )
}
