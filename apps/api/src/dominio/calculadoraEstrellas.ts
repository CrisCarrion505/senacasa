
export function calcularEstrellas(porcentaje: number): number {

  if (!Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 100) {
    throw new Error("Porcentaje inválido");
  }

  if (porcentaje >= 90) return 3;
  if (porcentaje >= 70) return 2;
  if (porcentaje >= 50) return 1;

  return 0;
}
