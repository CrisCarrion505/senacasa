// Sin letras ni números que se confunden al dictarlos o copiarlos a mano (0/O, 1/l/I).
const CARACTERES = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'

/** Genera una contraseña temporal aleatoria. Solo la usa el servicio simulado. */
export function generarContrasenaTemporal(longitud = 10): string {
  const valores = crypto.getRandomValues(new Uint32Array(longitud))
  return Array.from(valores, (valor) => CARACTERES[valor % CARACTERES.length]).join('')
}
