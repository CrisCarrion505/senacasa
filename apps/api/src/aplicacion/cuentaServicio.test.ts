import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  CorreoDuplicadoError,
  CuentaNoEncontradaError
} from "../dominio/cuenta.js";
import { verificarContrasena } from "../dominio/seguridadContrasena.js";
import { RepositorioCuentaMemoria } from "../infraestructura/repositorioCuentaMemoria.js";
import { CuentaServicio } from "./cuentaServicio.js";

describe("CuentaServicio", () => {
  it("crea una cuenta con contraseña temporal y guarda solo su hash", async () => {
    const repo = new RepositorioCuentaMemoria();
    const servicio = new CuentaServicio(repo, {
      generarContrasena: () => "AbCd2345Ef"
    });

    const resultado = await servicio.crearCuenta({
      nombre: "  Lucía Quishpe  ",
      correo: "  Lucia@UEEC.edu.ec ",
      rol: "docente"
    });

    expect(resultado.contrasenaTemporal).toBe("AbCd2345Ef");
    expect(resultado.cuenta).toMatchObject({
      nombre: "Lucía Quishpe",
      correo: "lucia@ueec.edu.ec",
      rol: "docente",
      activa: true
    });
    expect(resultado.cuenta).not.toHaveProperty("contrasenaHash");

    const persistida = await repo.obtenerPorId(resultado.cuenta.id);
    expect(persistida?.debeCambiarClave).toBe(true);
    expect(
      verificarContrasena("AbCd2345Ef", persistida?.contrasenaHash ?? "")
    ).toBe(true);
  });

  it("rechaza crear o editar con un correo ya registrado", async () => {
    const repo = new RepositorioCuentaMemoria();
    const servicio = new CuentaServicio(repo);

    const { cuenta: primera } = await servicio.crearCuenta({
      nombre: "Ana",
      correo: "ana@ejemplo.com",
      rol: "familiar"
    });
    const { cuenta: segunda } = await servicio.crearCuenta({
      nombre: "Luis",
      correo: "luis@ejemplo.com",
      rol: "docente"
    });

    await expect(
      servicio.crearCuenta({
        nombre: "Ana 2",
        correo: "ANA@EJEMPLO.COM",
        rol: "familiar"
      })
    ).rejects.toThrow(CorreoDuplicadoError);

    await expect(
      servicio.editarCuenta(segunda.id, { correo: "ana@ejemplo.com" })
    ).rejects.toThrow(CorreoDuplicadoError);

    const sinConflicto = await servicio.editarCuenta(primera.id, {
      correo: "ana@ejemplo.com",
      nombre: "Ana María"
    });
    expect(sinConflicto.nombre).toBe("Ana María");
  });

  it("lista con filtro de búsqueda, edita, cambia estado y restablece contraseña", async () => {
    const repo = new RepositorioCuentaMemoria();
    let secuencia = 0;
    const claves = ["ClaveIni23", "ClaveNew45"];
    const servicio = new CuentaServicio(repo, {
      generarContrasena: () => claves[secuencia++]
    });

    const { cuenta } = await servicio.crearCuenta({
      nombre: "María Toapanta",
      correo: "maria@ejemplo.com",
      rol: "familiar"
    });

    const listado = await servicio.listarCuentas("maria");
    expect(listado.total).toBe(1);
    expect(listado.cuentas[0].id).toBe(cuenta.id);

    const editada = await servicio.editarCuenta(cuenta.id, {
      rol: "administrador"
    });
    expect(editada.rol).toBe("administrador");

    const desactivada = await servicio.cambiarEstado(cuenta.id, {
      activa: false
    });
    expect(desactivada.activa).toBe(false);

    const reactivada = await servicio.cambiarEstado(cuenta.id, {
      activa: true
    });
    expect(reactivada.activa).toBe(true);

    const { contrasenaTemporal } = await servicio.restablecerContrasena(
      cuenta.id
    );
    expect(contrasenaTemporal).toBe("ClaveNew45");

    const persistida = await repo.obtenerPorId(cuenta.id);
    expect(
      verificarContrasena("ClaveNew45", persistida?.contrasenaHash ?? "")
    ).toBe(true);
    expect(
      verificarContrasena("ClaveIni23", persistida?.contrasenaHash ?? "")
    ).toBe(false);
  });

  it("lanza ZodError ante datos inválidos y CuentaNoEncontradaError si no existe", async () => {
    const repo = new RepositorioCuentaMemoria();
    const servicio = new CuentaServicio(repo);

    await expect(
      servicio.crearCuenta({ nombre: "", correo: "mal", rol: "otro" })
    ).rejects.toThrow(ZodError);

    const { cuenta } = await servicio.crearCuenta({
      nombre: "Carlos",
      correo: "carlos@ejemplo.com",
      rol: "docente"
    });

    await expect(servicio.editarCuenta(cuenta.id, {})).rejects.toThrow(
      ZodError
    );

    await expect(
      servicio.cambiarEstado(cuenta.id, { activa: "si" })
    ).rejects.toThrow(ZodError);

    await expect(
      servicio.editarCuenta("id-inexistente", { nombre: "Otro" })
    ).rejects.toThrow(CuentaNoEncontradaError);

    await expect(
      servicio.cambiarEstado("id-inexistente", { activa: false })
    ).rejects.toThrow(CuentaNoEncontradaError);

    await expect(
      servicio.restablecerContrasena("id-inexistente")
    ).rejects.toThrow(CuentaNoEncontradaError);
  });

  it("revoca las sesiones activas al desactivar la cuenta o restablecer la contraseña", async () => {
    const repo = new RepositorioCuentaMemoria();
    const revocadas: string[] = [];
    const servicio = new CuentaServicio(repo, {
      revocarSesionesDeUsuario: async (usuarioId) => {
        revocadas.push(usuarioId);
      }
    });

    const { cuenta } = await servicio.crearCuenta({
      nombre: "Elena",
      correo: "elena@ejemplo.com",
      rol: "familiar"
    });

    await servicio.cambiarEstado(cuenta.id, { activa: true });
    expect(revocadas).toEqual([]);

    await servicio.cambiarEstado(cuenta.id, { activa: false });
    expect(revocadas).toEqual([cuenta.id]);

    await servicio.restablecerContrasena(cuenta.id);
    expect(revocadas).toEqual([cuenta.id, cuenta.id]);
  });
});
