import type { Cuenta } from '../../cuentas/cuenta.ts'

interface PropsSelectorFamilias {
  familias: Cuenta[]
  elegidas: string[]
  /** Familias que ya están en otro grupo, con el nombre de ese grupo. */
  ocupadas: Map<string, string>
  alCambiar: (elegidas: string[]) => void
}

/** Lista de familias con casillas. Las que ya tienen grupo aparecen bloqueadas. */
export function SelectorFamilias({
  familias,
  elegidas,
  ocupadas,
  alCambiar,
}: PropsSelectorFamilias) {
  const marcadas = new Set(elegidas)

  function alternar(id: string) {
    alCambiar(marcadas.has(id) ? elegidas.filter((actual) => actual !== id) : [...elegidas, id])
  }

  return (
    <fieldset>
      <legend className="font-semibold text-slate-700">
        Familias{' '}
        <span className="font-normal text-slate-500">
          ({elegidas.length} {elegidas.length === 1 ? 'elegida' : 'elegidas'})
        </span>
      </legend>

      {familias.length === 0 ? (
        <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-500">
          No hay cuentas de familias activas. Créalas en la pantalla de Cuentas.
        </p>
      ) : (
        <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
          {familias.map((familia) => {
            const otroGrupo = ocupadas.get(familia.id)
            const bloqueada = otroGrupo !== undefined && !marcadas.has(familia.id)
            return (
              <li key={familia.id}>
                <label
                  className={`flex items-start gap-3 rounded-lg px-2 py-1.5 ${
                    bloqueada ? 'cursor-not-allowed opacity-60' : 'cursor-pointer hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    className="mt-1 size-4 accent-marca-600"
                    checked={marcadas.has(familia.id)}
                    disabled={bloqueada}
                    onChange={() => alternar(familia.id)}
                  />
                  <span>
                    <span className="block font-semibold text-slate-800">{familia.nombre}</span>
                    <span className="block text-sm text-slate-500">
                      {bloqueada ? `Ya está en «${otroGrupo}»` : familia.correo}
                    </span>
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </fieldset>
  )
}
