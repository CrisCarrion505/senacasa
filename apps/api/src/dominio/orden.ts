/** La lista enviada no tiene exactamente los elementos que existen. */
export class OrdenInvalidoError extends Error {
  constructor(
    readonly campo: string,
    mensaje: string
  ) {
    super(mensaje);
    this.name = "OrdenInvalidoError";
  }
}

/** Otra petición ocupó la misma posición a la vez. */
export class OrdenOcupadoError extends Error {
  constructor(mensaje = "El orden cambió mientras tanto. Vuelve a intentarlo") {
    super(mensaje);
    this.name = "OrdenOcupadoError";
  }
}

/** Indica si `ids` tiene todos los elementos actuales, una sola vez cada uno. */
export function esReordenamientoCompleto(
  ids: string[],
  actuales: string[]
): boolean {
  const enviados = new Set(ids);
  return (
    ids.length === actuales.length &&
    enviados.size === ids.length &&
    actuales.every((id) => enviados.has(id))
  );
}
