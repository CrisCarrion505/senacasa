import { describe, expect, it } from "vitest";
import { AccesoDenegadoError } from "../dominio/autorizacion.js";
import { SesionNoValidaError } from "../dominio/sesion.js";
import { RepositorioCuentaMemoria } from "../infraestructura/repositorioCuentaMemoria.js";
import { ConsentimientoServicio } from "./consentimientoServicio.js";
import { CuentaServicio } from "./cuentaServicio.js";

describe("ConsentimientoServicio", () => {
  it("guarda la fecha de aceptación para una cuenta familiar y es idempotente", async () => {
    const repo = new RepositorioCuentaMemoria();
    const cuentaServicio = new CuentaServicio(repo);
    const { cuenta } = await cuentaServicio.crearCuenta({
      nombre: "Carmen López",
      correo: "carmen@ueec.edu.ec",
      rol: "familiar"
    });

    let reloj = new Date("2026-12-27T18:00:00.000Z");
    const servicio = new ConsentimientoServicio(repo, { ahora: () => reloj });

    const primera = await servicio.aceptarConsentimiento(cuenta.id);
    expect(primera).toEqual({
      id: cuenta.id,
      nombre: "Carmen López",
      rol: "familiar",
      debeCambiarClave: true,
      consentimientoAceptadoEn: "2026-12-27T18:00:00.000Z",
      debeAceptarConsentimiento: false
    });

    reloj = new Date("2026-12-28T09:00:00.000Z");
    const segunda = await servicio.aceptarConsentimiento(cuenta.id);
    expect(segunda.consentimientoAceptadoEn).toBe("2026-12-27T18:00:00.000Z");
    expect(segunda.debeAceptarConsentimiento).toBe(false);
  });

  it("rechaza cuentas no familiares con AccesoDenegadoError y cuentas inexistentes o inactivas con SesionNoValidaError", async () => {
    const repo = new RepositorioCuentaMemoria();
    const cuentaServicio = new CuentaServicio(repo);
    const servicio = new ConsentimientoServicio(repo);

    const { cuenta: docente } = await cuentaServicio.crearCuenta({
      nombre: "Docente",
      correo: "doc@ueec.edu.ec",
      rol: "docente"
    });
    const { cuenta: familiar } = await cuentaServicio.crearCuenta({
      nombre: "Familia",
      correo: "fam@ueec.edu.ec",
      rol: "familiar"
    });
    await cuentaServicio.cambiarEstado(familiar.id, { activa: false });

    await expect(servicio.aceptarConsentimiento(docente.id)).rejects.toThrow(
      AccesoDenegadoError
    );
    await expect(servicio.aceptarConsentimiento(familiar.id)).rejects.toThrow(
      SesionNoValidaError
    );
    await expect(
      servicio.aceptarConsentimiento("id-inexistente")
    ).rejects.toThrow(SesionNoValidaError);
  });
});
