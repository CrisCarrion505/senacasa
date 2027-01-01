import { describe, expect, it } from "vitest";
import {
  generarContrasenaTemporal,
  hashearContrasena,
  verificarContrasena
} from "./seguridadContrasena.js";

describe("Seguridad de contraseñas", () => {
  it("genera contraseñas temporales con la longitud pedida y sin caracteres ambiguos", () => {
    const clave = generarContrasenaTemporal();
    expect(clave).toHaveLength(10);
    expect(clave).not.toMatch(/[0Ol1I]/);

    const claveLarga = generarContrasenaTemporal(14);
    expect(claveLarga).toHaveLength(14);
  });

  it("rechaza longitudes inválidas al generar contraseñas temporales", () => {
    expect(() => generarContrasenaTemporal(4)).toThrow();
    expect(() => generarContrasenaTemporal(10.5)).toThrow();
  });

  it("hashea contraseñas con sal distinta cada vez y las verifica correctamente", () => {
    const hash1 = hashearContrasena("ClaveTemp23");
    const hash2 = hashearContrasena("ClaveTemp23");

    expect(hash1).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(hash1).not.toBe(hash2);

    expect(verificarContrasena("ClaveTemp23", hash1)).toBe(true);
    expect(verificarContrasena("ClaveTemp23", hash2)).toBe(true);
    expect(verificarContrasena("OtraClave99", hash1)).toBe(false);
  });

  it("devuelve false si el hash almacenado tiene formato inválido", () => {
    expect(verificarContrasena("abc", "formato-invalido")).toBe(false);
    expect(verificarContrasena("abc", "bcrypt$sal$hash")).toBe(false);
    expect(verificarContrasena("abc", "scrypt$$abcd")).toBe(false);
    expect(verificarContrasena("abc", "scrypt$sal$abcd")).toBe(false);
  });
});
