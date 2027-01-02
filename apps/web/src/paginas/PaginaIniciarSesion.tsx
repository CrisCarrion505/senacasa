import { useId, useRef, useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { mensajeErrorInicioSesion } from '../autenticacion/mensajesInicioSesion.ts'
import { BOTON_PRIMARIO } from '../componentes/ui/estilos.ts'
import type { EstadoRedireccion } from '../rutas/RutaProtegida.tsx'
import { useEstadoSesion } from '../sesion/contextoSesion.ts'

type Campo = 'correo' | 'contrasena'
type ErroresPorCampo = Partial<Record<Campo, string>>

const claseCampo = (conError: boolean) =>
  `mt-1 block w-full rounded-xl border bg-white px-3 py-2.5 text-slate-800 focus:ring-2 focus:outline-none ${
    conError
      ? 'border-red-500 focus:ring-red-200'
      : 'border-slate-300 focus:border-marca-500 focus:ring-marca-200'
  }`

/** Solo se vuelve a rutas internas de la app, nunca a otra dirección. */
function destinoSeguro(estado: unknown): string {
  const desde = (estado as EstadoRedireccion | null)?.desde
  return desde?.startsWith('/app') ? desde : '/app'
}

export function PaginaIniciarSesion() {
  const { usuario, iniciarSesion } = useEstadoSesion()
  const navegar = useNavigate()
  const ubicacion = useLocation()
  const id = useId()

  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [mostrarContrasena, setMostrarContrasena] = useState(false)
  const [errores, setErrores] = useState<ErroresPorCampo>({})
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  // El estado tarda un render en actualizarse; la referencia evita un segundo envío inmediato.
  const enviandoRef = useRef(false)

  // Si ya hay sesión (y no es porque acaba de entrar desde este formulario), va a la app.
  if (usuario && !enviando) return <Navigate to="/app" replace />

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    if (enviandoRef.current) return

    const nuevosErrores: ErroresPorCampo = {}
    if (!correo.trim()) nuevosErrores.correo = 'Escribe tu correo'
    if (!contrasena) nuevosErrores.contrasena = 'Escribe tu contraseña'
    setErrores(nuevosErrores)
    setErrorGeneral(null)
    if (Object.keys(nuevosErrores).length > 0) return

    enviandoRef.current = true
    setEnviando(true)
    try {
      await iniciarSesion({ correo: correo.trim(), contrasena })
      navegar(destinoSeguro(ubicacion.state), { replace: true })
    } catch (error) {
      setErrorGeneral(mensajeErrorInicioSesion(error))
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  const idError = (campo: Campo) => `${id}-${campo}-error`
  const propsError = (campo: Campo) => ({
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
    <section className="mx-auto max-w-md px-4 py-10 sm:py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-extrabold text-marca-900">Iniciar sesión</h1>
        <p className="mt-2 text-slate-600">Entra con el correo y la contraseña de tu cuenta.</p>

        <form onSubmit={enviar} noValidate className="mt-6 space-y-4">
          <div>
            <label htmlFor={`${id}-correo`} className="font-semibold text-slate-700">
              Correo electrónico
            </label>
            <input
              {...propsError('correo')}
              id={`${id}-correo`}
              name="correo"
              type="email"
              inputMode="email"
              autoComplete="username"
              value={correo}
              onChange={(evento) => setCorreo(evento.target.value)}
              autoFocus
            />
            {mensajeError('correo')}
          </div>

          <div>
            <label htmlFor={`${id}-contrasena`} className="font-semibold text-slate-700">
              Contraseña
            </label>
            <input
              {...propsError('contrasena')}
              id={`${id}-contrasena`}
              name="contrasena"
              type={mostrarContrasena ? 'text' : 'password'}
              autoComplete="current-password"
              value={contrasena}
              onChange={(evento) => setContrasena(evento.target.value)}
            />
            {mensajeError('contrasena')}
            <button
              type="button"
              aria-pressed={mostrarContrasena}
              aria-controls={`${id}-contrasena`}
              onClick={() => setMostrarContrasena((visible) => !visible)}
              className="mt-2 rounded-lg px-1 text-sm font-semibold text-marca-600 hover:underline"
            >
              {mostrarContrasena ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            </button>
          </div>

          {errorGeneral && (
            <p
              role="alert"
              className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700"
            >
              {errorGeneral}
            </p>
          )}

          <button type="submit" disabled={enviando} className={`${BOTON_PRIMARIO} w-full py-3`}>
            {enviando ? 'Entrando…' : 'Entrar'}
          </button>
        </form>
      </div>
    </section>
  )
}
