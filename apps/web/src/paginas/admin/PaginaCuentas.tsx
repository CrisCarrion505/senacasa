import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { AvisoContrasena } from '../../componentes/cuentas/AvisoContrasena.tsx'
import { FormularioCuenta } from '../../componentes/cuentas/FormularioCuenta.tsx'
import { Confirmacion } from '../../componentes/ui/Confirmacion.tsx'
import { BOTON_PRIMARIO } from '../../componentes/ui/estilos.ts'
import { Modal } from '../../componentes/ui/Modal.tsx'
import type { Cuenta, DatosCrearCuenta, ResultadoListarCuentas } from '../../cuentas/cuenta.ts'
import { servicioCuentas } from '../../cuentas/servicioCuentas.ts'
import { useSesion } from '../../sesion/contextoSesion.ts'
import { NOMBRE_ROL, type Rol } from '../../sesion/roles.ts'

type Dialogo =
  | { tipo: 'crear' }
  | { tipo: 'editar'; cuenta: Cuenta }
  | { tipo: 'cambiarEstado'; cuenta: Cuenta }
  | { tipo: 'restablecer'; cuenta: Cuenta }
  | { tipo: 'contrasena'; titulo: string; cuenta: Cuenta; contrasena: string; nota?: string }
  | null

interface Listado {
  /** Búsqueda y versión a las que corresponden los datos; sirve para saber si está cargando. */
  clave: string | null
  datos?: ResultadoListarCuentas
  error?: string
}

const ESTILO_ROL: Record<Rol, string> = {
  familiar: 'bg-calido-100 text-amber-800',
  docente: 'bg-marca-100 text-marca-700',
  administrador: 'bg-slate-200 text-slate-700',
}

const formatoFecha = new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium' })

const BOTON_FILA = 'rounded-lg border px-3 py-1.5 text-sm font-semibold whitespace-nowrap'

export function PaginaCuentas() {
  const { rol } = useSesion()
  if (rol !== 'administrador') return <SinPermiso />
  return <GestionCuentas />
}

function SinPermiso() {
  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-10 text-center">
      <span aria-hidden="true" className="text-5xl">
        🔒
      </span>
      <h1 className="mt-4 text-2xl font-extrabold text-marca-900">
        Solo el administrador gestiona cuentas
      </h1>
      <p className="mt-2 text-slate-600">Tu rol no tiene acceso a esta pantalla.</p>
      <Link to="/app" className="mt-6 inline-block font-bold text-marca-600 hover:underline">
        Volver al panel
      </Link>
    </div>
  )
}

function GestionCuentas() {
  const [buscar, setBuscar] = useState('')
  const [version, setVersion] = useState(0)
  const [listado, setListado] = useState<Listado>({ clave: null })
  const [dialogo, setDialogo] = useState<Dialogo>(null)
  const [mensaje, setMensaje] = useState<string | null>(null)

  const consulta = buscar.trim()
  const clave = `${consulta}|${version}`
  const cargando = listado.clave !== clave
  const cuentas = listado.datos?.cuentas ?? []

  useEffect(() => {
    let vigente = true
    const claveConsulta = `${consulta}|${version}`
    servicioCuentas.listar(consulta).then(
      (datos) => {
        if (vigente) setListado({ clave: claveConsulta, datos })
      },
      (error: unknown) => {
        if (!vigente) return
        setListado((anterior) => ({
          clave: claveConsulta,
          datos: anterior.datos,
          error: error instanceof Error ? error.message : 'No se pudieron cargar las cuentas.',
        }))
      },
    )
    return () => {
      vigente = false
    }
  }, [consulta, version])

  const refrescar = () => setVersion((actual) => actual + 1)

  // Botón que abrió el diálogo. Al cerrar se le devuelve el foco, aunque en medio
  // se haya pasado de una ventana a otra (por ejemplo, del formulario a la contraseña).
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

  async function crear(datos: DatosCrearCuenta) {
    const { cuenta, contrasenaTemporal } = await servicioCuentas.crear(datos)
    setMensaje(`Se creó la cuenta de ${cuenta.nombre}.`)
    setDialogo({
      tipo: 'contrasena',
      titulo: 'Cuenta creada',
      cuenta,
      contrasena: contrasenaTemporal,
    })
    refrescar()
  }

  async function editar(cuenta: Cuenta, datos: DatosCrearCuenta) {
    const actualizada = await servicioCuentas.editar(cuenta.id, datos)
    setMensaje(`Se guardaron los cambios de ${actualizada.nombre}.`)
    cerrarDialogo()
    refrescar()
  }

  async function cambiarEstado(cuenta: Cuenta) {
    const actualizada = await servicioCuentas.cambiarEstado(cuenta.id, !cuenta.activa)
    setMensaje(
      actualizada.activa
        ? `Se activó la cuenta de ${actualizada.nombre}.`
        : `Se desactivó la cuenta de ${actualizada.nombre}.`,
    )
    cerrarDialogo()
    refrescar()
  }

  async function restablecer(cuenta: Cuenta) {
    const { contrasenaTemporal } = await servicioCuentas.restablecerContrasena(cuenta.id)
    setMensaje(`Se restableció la contraseña de ${cuenta.nombre}.`)
    setDialogo({
      tipo: 'contrasena',
      titulo: 'Contraseña restablecida',
      cuenta,
      contrasena: contrasenaTemporal,
      nota: 'Las sesiones abiertas de esta cuenta se cerraron.',
    })
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-marca-900">Cuentas</h1>
          <p className="mt-1 text-slate-600">
            Crea y administra las cuentas de familias, docentes y administradores.
          </p>
        </div>
        <button type="button" onClick={() => abrir({ tipo: 'crear' })} className={BOTON_PRIMARIO}>
          + Nueva cuenta
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <label className="w-full max-w-sm">
          <span className="sr-only">Buscar cuentas</span>
          <input
            type="search"
            value={buscar}
            onChange={(evento) => setBuscar(evento.target.value)}
            placeholder="🔍 Buscar por nombre o correo"
            className="w-full rounded-full border border-slate-300 bg-white px-4 py-2.5"
          />
        </label>
        <p className="text-sm text-slate-500" aria-live="polite">
          {cargando
            ? 'Buscando…'
            : `${cuentas.length} ${cuentas.length === 1 ? 'cuenta' : 'cuentas'}`}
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

      <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-[44rem] text-left" aria-busy={cargando}>
          <thead className="border-b border-slate-200 bg-slate-50 text-sm text-slate-500">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                Nombre
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Rol
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Estado
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Creada
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody className={`divide-y divide-slate-100 ${cargando ? 'opacity-60' : ''}`}>
            {cuentas.map((cuenta) => (
              <FilaCuenta
                key={cuenta.id}
                cuenta={cuenta}
                alEditar={() => abrir({ tipo: 'editar', cuenta })}
                alCambiarEstado={() => abrir({ tipo: 'cambiarEstado', cuenta })}
                alRestablecer={() => abrir({ tipo: 'restablecer', cuenta })}
              />
            ))}
          </tbody>
        </table>

        {cuentas.length === 0 && (
          <p className="px-4 py-10 text-center text-slate-500">
            {!listado.datos
              ? 'Cargando cuentas…'
              : consulta
                ? `No hay cuentas que coincidan con «${consulta}».`
                : 'Todavía no hay cuentas.'}
          </p>
        )}
      </div>

      {dialogo?.tipo === 'crear' && (
        <Modal titulo="Nueva cuenta" alCerrar={cerrarDialogo}>
          <FormularioCuenta
            textoGuardar="Crear cuenta"
            alGuardar={crear}
            alCancelar={cerrarDialogo}
          />
        </Modal>
      )}

      {dialogo?.tipo === 'editar' && (
        <Modal titulo="Editar cuenta" alCerrar={cerrarDialogo}>
          <FormularioCuenta
            cuenta={dialogo.cuenta}
            textoGuardar="Guardar cambios"
            alGuardar={(datos) => editar(dialogo.cuenta, datos)}
            alCancelar={cerrarDialogo}
          />
        </Modal>
      )}

      {dialogo?.tipo === 'cambiarEstado' && (
        <Confirmacion
          titulo={dialogo.cuenta.activa ? 'Desactivar cuenta' : 'Activar cuenta'}
          textoConfirmar={dialogo.cuenta.activa ? 'Desactivar' : 'Activar'}
          peligro={dialogo.cuenta.activa}
          alConfirmar={() => cambiarEstado(dialogo.cuenta)}
          alCancelar={cerrarDialogo}
        >
          {dialogo.cuenta.activa ? (
            <p>
              <strong className="text-slate-800">{dialogo.cuenta.nombre}</strong> ya no podrá
              iniciar sesión. Puedes volver a activar la cuenta cuando quieras.
            </p>
          ) : (
            <p>
              <strong className="text-slate-800">{dialogo.cuenta.nombre}</strong> podrá volver a
              iniciar sesión.
            </p>
          )}
        </Confirmacion>
      )}

      {dialogo?.tipo === 'restablecer' && (
        <Confirmacion
          titulo="Restablecer contraseña"
          textoConfirmar="Restablecer"
          alConfirmar={() => restablecer(dialogo.cuenta)}
          alCancelar={cerrarDialogo}
        >
          <p>
            Se generará una contraseña temporal nueva para{' '}
            <strong className="text-slate-800">{dialogo.cuenta.nombre}</strong> y se cerrarán sus
            sesiones abiertas.
          </p>
        </Confirmacion>
      )}

      {dialogo?.tipo === 'contrasena' && (
        <AvisoContrasena
          titulo={dialogo.titulo}
          cuenta={dialogo.cuenta}
          contrasena={dialogo.contrasena}
          nota={dialogo.nota}
          alCerrar={cerrarDialogo}
        />
      )}
    </div>
  )
}

interface PropsFilaCuenta {
  cuenta: Cuenta
  alEditar: () => void
  alCambiarEstado: () => void
  alRestablecer: () => void
}

function FilaCuenta({ cuenta, alEditar, alCambiarEstado, alRestablecer }: PropsFilaCuenta) {
  return (
    <tr className={cuenta.activa ? '' : 'bg-slate-50'}>
      <td className="px-4 py-3">
        <p className={`font-bold ${cuenta.activa ? 'text-slate-800' : 'text-slate-500'}`}>
          {cuenta.nombre}
        </p>
        <p className="text-sm text-slate-500">{cuenta.correo}</p>
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${ESTILO_ROL[cuenta.rol]}`}
        >
          {NOMBRE_ROL[cuenta.rol]}
        </span>
      </td>
      <td className="px-4 py-3">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${
            cuenta.activa ? 'bg-green-100 text-green-800' : 'bg-slate-200 text-slate-600'
          }`}
        >
          <span aria-hidden="true">●</span>
          {cuenta.activa ? 'Activa' : 'Desactivada'}
        </span>
      </td>
      <td className="px-4 py-3 text-sm whitespace-nowrap text-slate-600">
        {formatoFecha.format(new Date(cuenta.creadoEn))}
      </td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={alEditar}
            aria-label={`Editar la cuenta de ${cuenta.nombre}`}
            className={`${BOTON_FILA} border-slate-200 text-slate-700 hover:bg-slate-100`}
          >
            Editar
          </button>
          <button
            type="button"
            onClick={alCambiarEstado}
            aria-label={`${cuenta.activa ? 'Desactivar' : 'Activar'} la cuenta de ${cuenta.nombre}`}
            className={`${BOTON_FILA} ${
              cuenta.activa
                ? 'border-red-200 text-red-700 hover:bg-red-50'
                : 'border-green-200 text-green-800 hover:bg-green-50'
            }`}
          >
            {cuenta.activa ? 'Desactivar' : 'Activar'}
          </button>
          <button
            type="button"
            onClick={alRestablecer}
            aria-label={`Restablecer la contraseña de ${cuenta.nombre}`}
            className={`${BOTON_FILA} border-marca-200 text-marca-700 hover:bg-marca-50`}
          >
            Restablecer
          </button>
        </div>
      </td>
    </tr>
  )
}
