/** Quita espacios de los extremos y repetidos, y unifica cómo se escriben las tildes. */
export function limpiarEspacios(texto: string): string {
  return texto.normalize("NFC").trim().replace(/\s+/g, " ");
}

/**
 * Texto para comparar sin distinguir mayúsculas ni espacios de más.
 * Conserva las tildes: en español cambian la palabra (papa y papá).
 */
export function normalizarConTildes(texto: string): string {
  return limpiarEspacios(texto).toLowerCase();
}

/** `sujeto` incluye el artículo: "La palabra", "El validador". */
export function mensajeObligatorio(sujeto: string): string {
  return `${sujeto} es ${sujeto.startsWith("El ") ? "obligatorio" : "obligatoria"}`;
}

export function mensajeLargoMaximo(
  sujeto: string,
  largoMaximo: number
): string {
  return `${sujeto} no puede superar los ${largoMaximo} caracteres`;
}
