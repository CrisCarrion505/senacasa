import { describe, expect, it } from "vitest";
import { DemasiadosIntentosError } from "../dominio/bloqueoLogin.js";
import { RepositorioBloqueoLoginMemoria } from "../infraestructura/repositorioBloqueoLoginMemoria.js";
import { ControladorBloqueoLogin } from "./controladorBloqueoLogin.js";

describe("ControladorBloqueoLogin", () => {
  it("bloquea al 5.º fallo en 15 min, rechaza durante el bloqueo y limpia al expirar", async () => {
    const repo = new RepositorioBloqueoLoginMemoria();
    const controlador = new ControladorBloqueoLogin(repo);
    const correo = "usuario@ueec.edu.ec";
    const base = new Date("2026-12-27T12:00:00.000Z");

    for (let i = 0; i < 4; i += 1) {
      const momento = new Date(base.getTime() + i * 30_000);
      await expect(
        controlador.verificarPermitido(correo, momento)
      ).resolves.toBeUndefined();
      await expect(
        controlador.registrarFallo(correo, momento)
      ).resolves.toBeUndefined();
    }

    const quinto = new Date(base.getTime() + 120_000);
    await expect(controlador.registrarFallo(correo, quinto)).rejects.toThrow(
      DemasiadosIntentosError
    );

    const duranteBloqueo = new Date(quinto.getTime() + 5 * 60_000);
    await expect(
      controlador.verificarPermitido(correo, duranteBloqueo)
    ).rejects.toMatchObject({
      name: "DemasiadosIntentosError",
      segundosRestantes: 600
    });

    const trasExpirar = new Date(quinto.getTime() + 15 * 60_000);
    await expect(
      controlador.verificarPermitido(correo, trasExpirar)
    ).resolves.toBeUndefined();
    expect(await repo.obtenerPorCorreo(correo)).toBeNull();
  });

  it("limpia los intentos fallidos acumulados al invocar limpiar", async () => {
    const repo = new RepositorioBloqueoLoginMemoria();
    const controlador = new ControladorBloqueoLogin(repo);
    const ahora = new Date("2026-12-27T12:00:00.000Z");

    await controlador.registrarFallo("familia@ueec.edu.ec", ahora);
    await controlador.registrarFallo("familia@ueec.edu.ec", ahora);
    expect(await repo.obtenerPorCorreo("familia@ueec.edu.ec")).not.toBeNull();

    await controlador.limpiar("FAMILIA@UEEC.EDU.EC");
    expect(await repo.obtenerPorCorreo("familia@ueec.edu.ec")).toBeNull();
  });
});
