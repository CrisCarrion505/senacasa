import { useEffect, useRef, useState, type ReactNode } from 'react'
import { mensajeErrorConsentimiento } from '../autenticacion/mensajesConsentimiento.ts'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../componentes/ui/estilos.ts'
import { useEstadoSesion } from '../sesion/contextoSesion.ts'
import { useCerrarSesion } from '../sesion/useCerrarSesion.ts'

interface PropsApartado {
  icono: string
  titulo: string
  children: ReactNode
}

function Apartado({ icono, titulo, children }: PropsApartado) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <h2 className="flex items-center gap-3 text-lg font-extrabold text-marca-900">
        <span aria-hidden="true" className="text-2xl">
          {icono}
        </span>
        {titulo}
      </h2>
      <div className="mt-2 space-y-2 leading-relaxed text-slate-700">{children}</div>
    </section>
  )
}

/**
 * Consentimiento informado en el primer ingreso de la familia (HU-03, T-34).
 * El guardia de rutas la muestra solo si la familia todavía no lo aceptó y, al aceptar,
 * la lleva a la ruta que quería abrir.
 */
export function PaginaConsentimiento() {
  const { usuario, aceptarConsentimiento } = useEstadoSesion()
  const { salir, cerrando } = useCerrarSesion()
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // El estado tarda un render en actualizarse; la referencia evita un segundo envío inmediato.
  const enviandoRef = useRef(false)
  const tituloRef = useRef<HTMLHeadingElement>(null)

  // Foco inicial en el título, para que el lector de pantalla empiece por aquí.
  useEffect(() => {
    tituloRef.current?.focus()
  }, [])

  async function aceptar() {
    if (enviandoRef.current) return
    enviandoRef.current = true
    setEnviando(true)
    setError(null)
    try {
      await aceptarConsentimiento()
      // Con la sesión refrescada, el guardia de rutas lleva a la familia a la plataforma.
    } catch (excepcion) {
      setError(mensajeErrorConsentimiento(excepcion))
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  const ocupado = enviando || cerrando

  return (
    <div className="mx-auto max-w-2xl">
      <h1
        ref={tituloRef}
        tabIndex={-1}
        className="text-2xl font-extrabold text-marca-900 focus:outline-none sm:text-3xl"
      >
        Antes de empezar, cuidemos tus datos
      </h1>
      <p className="mt-3 text-lg leading-relaxed text-slate-700">
        {usuario ? `Hola, ${usuario.nombre}. ` : ''}Queremos contarte, con palabras sencillas, qué
        datos usa SeñaCasa y para qué. Léelo con calma.
      </p>

      <div className="mt-6 space-y-4">
        <Apartado icono="🗂️" titulo="Qué datos guardamos">
          <ul className="list-disc space-y-1 pl-5">
            <li>El nombre y el correo de la cuenta de tu familia.</li>
            <li>
              El apodo y el avatar de cada perfil. Nunca pedimos nombres reales, edad ni datos de
              salud.
            </li>
            <li>El avance en las lecciones.</li>
          </ul>
        </Apartado>

        <Apartado icono="🎯" titulo="Para qué los usamos">
          <p>
            Solo para que tu familia aprenda Lengua de Señas Ecuatoriana (LSEC) y para que el
            docente vea cómo avanza el grupo.
          </p>
        </Apartado>

        <Apartado icono="📷" titulo="La cámara es opcional">
          <p>
            Puedes usar la cámara para practicar las señas, pero no es obligatorio. Las imágenes se
            procesan en tu propio dispositivo: no se envían ni se guardan en el servidor.
          </p>
        </Apartado>

        <Apartado icono="🤝" titulo="Tus derechos">
          <p>
            Según la Ley Orgánica de Protección de Datos Personales (LOPDP), puedes pedir ver,
            corregir o eliminar tus datos cuando quieras. Solo tienes que solicitarlo a la Unidad
            Educativa Especializada Cotopaxi.
          </p>
        </Apartado>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700"
        >
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => void salir()}
          disabled={ocupado}
          className={`${BOTON_SECUNDARIO} disabled:cursor-not-allowed disabled:opacity-60`}
        >
          {cerrando ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
        <button
          type="button"
          onClick={() => void aceptar()}
          disabled={ocupado}
          className={BOTON_PRIMARIO}
        >
          {enviando ? 'Guardando…' : 'Acepto y quiero continuar'}
        </button>
      </div>
    </div>
  )
}
