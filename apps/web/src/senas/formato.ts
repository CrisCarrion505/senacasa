const formatoDecimal = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 })

export function formatearDuracion(milisegundos: number): string {
  return `${formatoDecimal.format(milisegundos / 1000)} s`
}

export function formatearTamano(bytes: number): string {
  return `${formatoDecimal.format(bytes / (1024 * 1024))} MB`
}
