import { Link } from 'react-router'

export function Logo({ destino = '/' }: { destino?: string }) {
  return (
    <Link
      to={destino}
      className="flex items-center gap-2 text-xl font-extrabold text-marca-700"
    >
      <span
        aria-hidden="true"
        className="grid size-9 place-items-center rounded-xl bg-calido-400 text-lg"
      >
        🤟
      </span>
      SeñaCasa
    </Link>
  )
}
