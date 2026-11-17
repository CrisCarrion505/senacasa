
import { describe, it, expect } from "vitest";
import { calcularEstrellas } from "./calculadoraEstrellas.js";

describe("Pruebas de la calculadora de estrellas", () => {

  it("Debe asignar 3 estrellas con 90 puntos", () => {
    expect(calcularEstrellas(90)).toBe(3);
  });

  it("Debe asignar 2 estrellas con 70 puntos", () => {
    expect(calcularEstrellas(70)).toBe(2);
  });

  it("Debe asignar 1 estrella con 50 puntos", () => {
    expect(calcularEstrellas(50)).toBe(1);
  });

  it("Debe asignar 0 estrellas con 40 puntos", () => {
    expect(calcularEstrellas(40)).toBe(0);
  });

  it("Debe rechazar porcentajes mayores a 100", () => {
    expect(() => calcularEstrellas(110)).toThrow();
  });

});
