import { Server } from "node:http";
import { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { crearApp } from "../app.js";

describe("API HTTP /api/cuentas", () => {
  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    const app = crearApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("permite crear, listar con búsqueda, editar, desactivar y restablecer contraseña", async () => {
    const resCrear = await fetch(`${baseUrl}/api/cuentas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: "María José Quishpe",
        correo: "Maria.Quishpe@ejemplo.com",
        rol: "docente"
      })
    });
    expect(resCrear.status).toBe(201);
    const creada = (await resCrear.json()) as {
      cuenta: Record<string, unknown> & {
        id: string;
        nombre: string;
        correo: string;
        rol: string;
        activa: boolean;
      };
      contrasenaTemporal: string;
    };
    expect(creada.cuenta.correo).toBe("maria.quishpe@ejemplo.com");
    expect(creada.cuenta.activa).toBe(true);
    expect(creada.cuenta).not.toHaveProperty("contrasenaHash");
    expect(creada.contrasenaTemporal).toHaveLength(10);

    const resListar = await fetch(
      `${baseUrl}/api/cuentas?buscar=${encodeURIComponent("maria jose")}`
    );
    expect(resListar.status).toBe(200);
    const listado = (await resListar.json()) as {
      total: number;
      cuentas: Array<Record<string, unknown>>;
    };
    expect(listado.total).toBe(1);
    expect(listado.cuentas[0]).not.toHaveProperty("contrasenaHash");

    const resEditar = await fetch(
      `${baseUrl}/api/cuentas/${creada.cuenta.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: "María Quishpe", rol: "administrador" })
      }
    );
    expect(resEditar.status).toBe(200);
    const editada = (await resEditar.json()) as {
      nombre: string;
      rol: string;
    };
    expect(editada.nombre).toBe("María Quishpe");
    expect(editada.rol).toBe("administrador");

    const resDesactivar = await fetch(
      `${baseUrl}/api/cuentas/${creada.cuenta.id}/estado`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ activa: false })
      }
    );
    expect(resDesactivar.status).toBe(200);
    const desactivada = (await resDesactivar.json()) as { activa: boolean };
    expect(desactivada.activa).toBe(false);

    const resRestablecer = await fetch(
      `${baseUrl}/api/cuentas/${creada.cuenta.id}/restablecer`,
      { method: "POST" }
    );
    expect(resRestablecer.status).toBe(200);
    const restablecida = (await resRestablecer.json()) as {
      contrasenaTemporal: string;
    };
    expect(restablecida.contrasenaTemporal).toHaveLength(10);
  });

  it("responde 400 con detalles, 409 por correo duplicado y 404 para cuenta inexistente", async () => {
    const resInvalido = await fetch(`${baseUrl}/api/cuentas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre: "", correo: "no-es-correo", rol: "x" })
    });
    expect(resInvalido.status).toBe(400);
    const cuerpoInvalido = (await resInvalido.json()) as {
      error: string;
      detalles: Array<{ campo: string; mensaje: string }>;
    };
    expect(cuerpoInvalido.error).toBe("Datos de entrada inválidos");
    expect(cuerpoInvalido.detalles.length).toBeGreaterThanOrEqual(3);

    await fetch(`${baseUrl}/api/cuentas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: "Carlos",
        correo: "duplicado@ejemplo.com",
        rol: "familiar"
      })
    });

    const resDuplicado = await fetch(`${baseUrl}/api/cuentas`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nombre: "Carlos 2",
        correo: "DUPLICADO@ejemplo.com",
        rol: "familiar"
      })
    });
    expect(resDuplicado.status).toBe(409);
    const cuerpoDuplicado = (await resDuplicado.json()) as {
      error: string;
      detalles: Array<{ campo: string; mensaje: string }>;
    };
    expect(cuerpoDuplicado.detalles).toEqual([
      { campo: "correo", mensaje: "Ya existe una cuenta con ese correo" }
    ]);

    const resNoEncontrada = await fetch(
      `${baseUrl}/api/cuentas/no-existe/restablecer`,
      { method: "POST" }
    );
    expect(resNoEncontrada.status).toBe(404);
  });
});
