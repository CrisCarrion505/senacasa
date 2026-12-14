import { Link } from 'react-router'
import { EstadoApi } from './EstadoApi.tsx'

const BENEFICIOS = [
  {
    icono: '📚',
    titulo: 'Lecciones cortas',
    texto: 'Cursos por niveles con videos de señas de la LSEC, pensados para aprender en casa.',
  },
  {
    icono: '📷',
    titulo: 'Practica con la cámara',
    texto: 'Haz la seña frente a tu computadora y recibe una guía al instante, sin grabar video.',
  },
  {
    icono: '🏅',
    titulo: 'Aprende jugando',
    texto: 'Gana estrellas, mantén tu racha y desbloquea insignias junto a tu familia.',
  },
  {
    icono: '👩‍🏫',
    titulo: 'Acompañados por la escuela',
    texto: 'Los docentes de la UEEC siguen el avance de cada familia y proponen retos.',
  },
]

export function PaginaInicio() {
  return (
    <>
      <section className="bg-gradient-to-b from-marca-50 to-slate-50">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2">
          <div>
            <p className="mb-3 inline-block rounded-full bg-calido-100 px-3 py-1 text-sm font-bold text-calido-500">
              Lengua de Señas Ecuatoriana
            </p>
            <h1 className="text-4xl font-extrabold leading-tight text-marca-900 md:text-5xl">
              Aprende a comunicarte con tu hijo, en familia.
            </h1>
            <p className="mt-4 text-lg text-slate-600">
              SeñaCasa ayuda a las familias de estudiantes sordos a aprender la LSEC con lecciones
              cortas, práctica con cámara y retos que motivan cada día.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/iniciar-sesion"
                className="rounded-full bg-marca-600 px-6 py-3 font-bold text-white shadow-sm hover:bg-marca-700"
              >
                Empezar a aprender
              </Link>
              <Link
                to="/app"
                className="rounded-full border border-marca-200 bg-white px-6 py-3 font-bold text-marca-700 hover:bg-marca-50"
              >
                Ver la plataforma
              </Link>
            </div>
            {/* Indicador de la API: solo en desarrollo, no aparece en producción */}
            {import.meta.env.DEV && (
              <div className="mt-6">
                <EstadoApi />
              </div>
            )}
          </div>

          <div
            aria-hidden="true"
            className="grid aspect-square place-items-center rounded-3xl bg-white text-[9rem] shadow-sm"
          >
            🤟
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-2xl font-extrabold text-marca-900">
          ¿Cómo funciona?
        </h2>
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {BENEFICIOS.map((beneficio) => (
            <li
              key={beneficio.titulo}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <span aria-hidden="true" className="text-3xl">
                {beneficio.icono}
              </span>
              <h3 className="mt-3 font-bold text-slate-800">{beneficio.titulo}</h3>
              <p className="mt-1 text-sm text-slate-600">{beneficio.texto}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
