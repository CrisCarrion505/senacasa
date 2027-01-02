import { describe, expect, it } from "vitest";
import { aceptarConsentimientoCuenta, crearEntidadCuenta } from "./cuenta.js";
import { generarTokenSesion, hashearTokenSesion } from "./seguridadSesion.js";
import {
  aUsuarioAutenticado,
  crearEntidadSesion,
  debeAceptarConsentimientoCuenta,
  DURACION_SESION_HORAS,
  DURACION_SESION_MS,
  ErrorDominioSesion,
  estaSesionExpirada
} from "./sesion.js";

describe("dominio/sesion", () => {
  it("crea una sesión válida con duración por defecto de 8 horas", () => {
    const ahora = new Date("2026-12-27T10:00:00.000Z");
    const sesion = crearEntidadSesion(
      "sesion-1",
      "hash-token-123",
      "usuario-1",
      ahora
    );

    expect(DURACION_SESION_HORAS).toBe(8);
    expect(DURACION_SESION_MS).toBe(8 * 60 * 60 * 1000);
    expect(sesion).toEqual({
      id: "sesion-1",
      tokenHash: "hash-token-123",
      usuarioId: "usuario-1",
      creadaEn: "2026-12-27T10:00:00.000Z",
      expiraEn: "2026-12-27T18:00:00.000Z"
    });
  });

  it("evalúa correctamente si una sesión expiró", () => {
    const inicio = new Date("2026-12-27T10:00:00.000Z");
    const sesion = crearEntidadSesion("s-1", "hash-1", "u-1", inicio);

    expect(
      estaSesionExpirada(sesion, new Date("2026-12-27T17:59:59.999Z"))
    ).toBe(false);
    expect(
      estaSesionExpirada(sesion, new Date("2026-12-27T18:00:00.000Z"))
    ).toBe(true);
    expect(
      estaSesionExpirada(sesion, new Date("2026-12-27T19:00:00.000Z"))
    ).toBe(true);
  });

  it("proyecta datos de sesión e indica debeAceptarConsentimiento solo para familia sin aceptar", () => {
    const docente = crearEntidadCuenta(
      "u-1",
      { nombre: "Ana Pérez", correo: "ana@ejemplo.com", rol: "docente" },
      "scrypt$sal$hash"
    );

    const usuarioDocente = aUsuarioAutenticado(docente);
    expect(usuarioDocente).toEqual({
      id: "u-1",
      nombre: "Ana Pérez",
      rol: "docente",
      debeCambiarClave: true,
      consentimientoAceptadoEn: null,
      debeAceptarConsentimiento: false
    });
    expect(usuarioDocente).not.toHaveProperty("contrasenaHash");
    expect(usuarioDocente).not.toHaveProperty("correo");

    const familiarSinAceptar = crearEntidadCuenta(
      "u-2",
      { nombre: "Luis", correo: "luis@ejemplo.com", rol: "familiar" },
      "scrypt$sal$hash"
    );
    expect(debeAceptarConsentimientoCuenta(familiarSinAceptar)).toBe(true);
    expect(aUsuarioAutenticado(familiarSinAceptar)).toMatchObject({
      rol: "familiar",
      consentimientoAceptadoEn: null,
      debeAceptarConsentimiento: true
    });

    const familiarAceptado = aceptarConsentimientoCuenta(
      familiarSinAceptar,
      new Date("2026-12-27T18:00:00.000Z")
    );
    expect(debeAceptarConsentimientoCuenta(familiarAceptado)).toBe(false);
    expect(aUsuarioAutenticado(familiarAceptado)).toMatchObject({
      consentimientoAceptadoEn: "2026-12-27T18:00:00.000Z",
      debeAceptarConsentimiento: false
    });
  });

  it("rechaza parámetros inválidos al crear una entidad de sesión", () => {
    expect(() => crearEntidadSesion("   ", "hash", "u-1")).toThrow(
      ErrorDominioSesion
    );
    expect(() => crearEntidadSesion("s-1", "   ", "u-1")).toThrow(
      ErrorDominioSesion
    );
    expect(() => crearEntidadSesion("s-1", "hash", "   ")).toThrow(
      ErrorDominioSesion
    );
    expect(() =>
      crearEntidadSesion("s-1", "hash", "u-1", new Date(), 0)
    ).toThrow(ErrorDominioSesion);
    expect(() =>
      crearEntidadSesion("s-1", "hash", "u-1", new Date(), -1000)
    ).toThrow(ErrorDominioSesion);
  });

  it("genera tokens opacos únicos y produce hash SHA-256 determinista", () => {
    const tokenA = generarTokenSesion();
    const tokenB = generarTokenSesion();

    expect(tokenA).toMatch(/^[0-9a-f]{64}$/);
    expect(tokenB).toMatch(/^[0-9a-f]{64}$/);
    expect(tokenA).not.toBe(tokenB);

    const hash1 = hashearTokenSesion(tokenA);
    const hash2 = hashearTokenSesion(tokenA);
    expect(hash1).toMatch(/^[0-9a-f]{64}$/);
    expect(hash1).toBe(hash2);
    expect(hash1).not.toBe(tokenA);
  });
});
