import { describe, expect, it } from "vitest";
import {
  AccesoDenegadoError,
  tieneRolPermitido,
  verificarRolPermitido
} from "./autorizacion.js";
import { UsuarioAutenticado } from "./sesion.js";

function crearUsuario(rol: UsuarioAutenticado["rol"]): UsuarioAutenticado {
  return {
    id: `u-${rol}`,
    nombre: `Usuario ${rol}`,
    rol,
    debeCambiarClave: false,
    consentimientoAceptadoEn: null,
    debeAceptarConsentimiento: rol === "familiar"
  };
}

describe("dominio/autorizacion", () => {
  it("permite cualquier rol cuando la lista de roles permitidos está vacía", () => {
    expect(tieneRolPermitido("familiar", [])).toBe(true);
    expect(tieneRolPermitido("docente", [])).toBe(true);
    expect(tieneRolPermitido("administrador", [])).toBe(true);
    expect(() =>
      verificarRolPermitido(crearUsuario("familiar"), [])
    ).not.toThrow();
  });

  it("permite solo los roles configurados y lanza AccesoDenegadoError para los demás", () => {
    expect(tieneRolPermitido("administrador", ["administrador"])).toBe(true);
    expect(tieneRolPermitido("docente", ["administrador"])).toBe(false);
    expect(tieneRolPermitido("familiar", ["docente", "administrador"])).toBe(
      false
    );
    expect(tieneRolPermitido("docente", ["docente", "administrador"])).toBe(
      true
    );

    expect(() =>
      verificarRolPermitido(crearUsuario("administrador"), ["administrador"])
    ).not.toThrow();

    expect(() =>
      verificarRolPermitido(crearUsuario("docente"), ["administrador"])
    ).toThrow(AccesoDenegadoError);

    expect(() =>
      verificarRolPermitido(crearUsuario("familiar"), [
        "docente",
        "administrador"
      ])
    ).toThrow("No tienes permisos para acceder a este recurso");
  });
});
