import { describe, expect, it } from "vitest";
import {
  aceptarConsentimientoCuenta,
  aCuentaPublica,
  cambiarEstadoCuenta,
  crearEntidadCuenta,
  editarEntidadCuenta,
  ErrorDominioCuenta,
  filtrarYOrdenarCuentas,
  LARGO_MAXIMO_CORREO,
  LARGO_MAXIMO_NOMBRE,
  normalizarTexto,
  restablecerClaveCuenta
} from "./cuenta.js";

const FECHA_INICIAL = new Date("2026-12-14T10:00:00.000Z");
const FECHA_POSTERIOR = new Date("2026-12-14T12:00:00.000Z");

describe("Dominio de Cuentas", () => {
  it("crea una cuenta activa normalizando nombre y correo y exige cambio de clave", () => {
    const cuenta = crearEntidadCuenta(
      "  id-1  ",
      {
        nombre: "  María José Pérez  ",
        correo: "  Maria.Perez@UEEC.edu.ec ",
        rol: "docente"
      },
      "scrypt$sal$hash",
      FECHA_INICIAL
    );

    expect(cuenta).toEqual({
      id: "id-1",
      nombre: "María José Pérez",
      correo: "maria.perez@ueec.edu.ec",
      rol: "docente",
      activa: true,
      contrasenaHash: "scrypt$sal$hash",
      debeCambiarClave: true,
      consentimientoAceptadoEn: null,
      creadoEn: "2026-12-14T10:00:00.000Z",
      actualizadoEn: "2026-12-14T10:00:00.000Z"
    });
  });

  it("omite contrasenaHash y debeCambiarClave al convertir a cuenta pública", () => {
    const persistida = crearEntidadCuenta(
      "id-1",
      { nombre: "Ana", correo: "ana@ejemplo.com", rol: "familiar" },
      "scrypt$sal$hash",
      FECHA_INICIAL
    );

    const publica = aCuentaPublica(persistida);
    expect(publica).not.toHaveProperty("contrasenaHash");
    expect(publica).not.toHaveProperty("debeCambiarClave");
    expect(publica.correo).toBe("ana@ejemplo.com");
  });

  it("valida campos obligatorios, longitudes, correo y rol", () => {
    expect(() =>
      crearEntidadCuenta(
        "  ",
        { nombre: "Ana", correo: "ana@ejemplo.com", rol: "familiar" },
        "hash"
      )
    ).toThrow(ErrorDominioCuenta);

    expect(() =>
      crearEntidadCuenta(
        "id-1",
        { nombre: "Ana", correo: "ana@ejemplo.com", rol: "familiar" },
        "   "
      )
    ).toThrow(ErrorDominioCuenta);

    expect(() =>
      crearEntidadCuenta(
        "id-1",
        { nombre: "   ", correo: "ana@ejemplo.com", rol: "familiar" },
        "hash"
      )
    ).toThrow("El nombre es obligatorio");

    expect(() =>
      crearEntidadCuenta(
        "id-1",
        {
          nombre: "a".repeat(LARGO_MAXIMO_NOMBRE + 1),
          correo: "ana@ejemplo.com",
          rol: "familiar"
        },
        "hash"
      )
    ).toThrow(ErrorDominioCuenta);

    expect(() =>
      crearEntidadCuenta(
        "id-1",
        { nombre: "Ana", correo: "   ", rol: "familiar" },
        "hash"
      )
    ).toThrow("El correo es obligatorio");

    expect(() =>
      crearEntidadCuenta(
        "id-1",
        {
          nombre: "Ana",
          correo: `${"a".repeat(LARGO_MAXIMO_CORREO)}@x.com`,
          rol: "familiar"
        },
        "hash"
      )
    ).toThrow(ErrorDominioCuenta);

    expect(() =>
      crearEntidadCuenta(
        "id-1",
        { nombre: "Ana", correo: "correo-invalido", rol: "familiar" },
        "hash"
      )
    ).toThrow("El correo no tiene un formato válido");

    expect(() =>
      crearEntidadCuenta(
        "id-1",
        {
          nombre: "Ana",
          correo: "ana@ejemplo.com",
          rol: "invitado" as "familiar"
        },
        "hash"
      )
    ).toThrow("Elige un rol válido");
  });

  it("edita parcialmente una cuenta conservando los campos no enviados", () => {
    const original = crearEntidadCuenta(
      "id-1",
      { nombre: "Ana", correo: "ana@ejemplo.com", rol: "familiar" },
      "hash-1",
      FECHA_INICIAL
    );

    const editada = editarEntidadCuenta(
      original,
      { nombre: "  Ana Belén  ", rol: "docente" },
      FECHA_POSTERIOR
    );

    expect(editada.nombre).toBe("Ana Belén");
    expect(editada.correo).toBe("ana@ejemplo.com");
    expect(editada.rol).toBe("docente");
    expect(editada.actualizadoEn).toBe("2026-12-14T12:00:00.000Z");
    expect(original.nombre).toBe("Ana");
  });

  it("cambia el estado y restablece el hash marcando cambio obligatorio de clave", () => {
    const original = crearEntidadCuenta(
      "id-1",
      { nombre: "Ana", correo: "ana@ejemplo.com", rol: "familiar" },
      "hash-1",
      FECHA_INICIAL
    );

    const desactivada = cambiarEstadoCuenta(original, false, FECHA_POSTERIOR);
    expect(desactivada.activa).toBe(false);
    expect(desactivada.actualizadoEn).toBe("2026-12-14T12:00:00.000Z");

    const restablecida = restablecerClaveCuenta(
      { ...original, debeCambiarClave: false },
      "hash-2",
      FECHA_POSTERIOR
    );
    expect(restablecida.contrasenaHash).toBe("hash-2");
    expect(restablecida.debeCambiarClave).toBe(true);

    expect(() => restablecerClaveCuenta(original, "  ")).toThrow(
      ErrorDominioCuenta
    );
  });

  it("filtra sin distinguir tildes ni mayúsculas y ordena alfabéticamente en español", () => {
    const cuentas = [
      crearEntidadCuenta(
        "id-1",
        { nombre: "Zoila", correo: "zoila@ejemplo.com", rol: "familiar" },
        "h1",
        FECHA_INICIAL
      ),
      crearEntidadCuenta(
        "id-2",
        { nombre: "Álvaro", correo: "alvaro@ueec.ec", rol: "docente" },
        "h2",
        FECHA_INICIAL
      ),
      crearEntidadCuenta(
        "id-3",
        { nombre: "María", correo: "maria@ueec.ec", rol: "administrador" },
        "h3",
        FECHA_INICIAL
      )
    ];

    expect(normalizarTexto("  María José  ")).toBe("maria jose");
    expect(filtrarYOrdenarCuentas(cuentas).map((c) => c.nombre)).toEqual([
      "Álvaro",
      "María",
      "Zoila"
    ]);
    expect(filtrarYOrdenarCuentas(cuentas, "MARIA").map((c) => c.id)).toEqual([
      "id-3"
    ]);
    expect(filtrarYOrdenarCuentas(cuentas, "ueec.ec").map((c) => c.id)).toEqual(
      ["id-2", "id-3"]
    );
  });

  it("registra la fecha de aceptación del consentimiento una sola vez (idempotente)", () => {
    const familiar = crearEntidadCuenta(
      "id-fam",
      { nombre: "Rosa", correo: "rosa@ejemplo.com", rol: "familiar" },
      "hash-1",
      FECHA_INICIAL
    );

    const aceptada = aceptarConsentimientoCuenta(familiar, FECHA_POSTERIOR);
    expect(aceptada.consentimientoAceptadoEn).toBe("2026-12-14T12:00:00.000Z");
    expect(aceptada.actualizadoEn).toBe("2026-12-14T12:00:00.000Z");

    const fechaMasTarde = new Date("2026-12-20T09:00:00.000Z");
    const segundaVez = aceptarConsentimientoCuenta(aceptada, fechaMasTarde);
    expect(segundaVez).toBe(aceptada);
    expect(segundaVez.consentimientoAceptadoEn).toBe(
      "2026-12-14T12:00:00.000Z"
    );
  });
});
