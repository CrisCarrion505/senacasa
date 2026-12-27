import { Server } from "node:http";
import { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CuentaServicio } from "../aplicacion/cuentaServicio.js";
import { crearApp } from "../app.js";
import { RepositorioCuentaMemoria } from "../infraestructura/repositorioCuentaMemoria.js";

function extraerCookie(setCookie: string | null): string {
  return setCookie ? (setCookie.split(";")[0] ?? "") : "";
}

describe("API HTTP /api/cuentas", () => {
  let server: Server;
  let baseUrl: string;
  let cookieAdmin: string;
  let cookieDocente: string;
  let cookieFamiliar: string;

  async function iniciarSesion(
    correo: string,
    contrasena: string
  ): Promise<string> {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correo, contrasena })
    });
    expect(res.status).toBe(200);
    return extraerCookie(res.headers.get("set-cookie"));
  }

  beforeAll(async () => {
    const repoCuentas = new RepositorioCuentaMemoria();
    const cuentaServicio = new CuentaServicio(repoCuentas);

    const admin = await cuentaServicio.crearCuenta({
      nombre: "Admin Principal",
      correo: "admin.cuentas@ueec.edu.ec",
      rol: "administrador"
    });
    const docente = await cuentaServicio.crearCuenta({
      nombre: "Docente Prueba",
      correo: "docente.cuentas@ueec.edu.ec",
      rol: "docente"
    });
    const familiar = await cuentaServicio.crearCuenta({
      nombre: "Familiar Prueba",
      correo: "familiar.cuentas@ueec.edu.ec",
      rol: "familiar"
    });

    const app = crearApp(undefined, undefined, repoCuentas);
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    cookieAdmin = await iniciarSesion(
      "admin.cuentas@ueec.edu.ec",
      admin.contrasenaTemporal
    );
    cookieDocente = await iniciarSesion(
      "docente.cuentas@ueec.edu.ec",
      docente.contrasenaTemporal
    );
    cookieFamiliar = await iniciarSesion(
      "familiar.cuentas@ueec.edu.ec",
      familiar.contrasenaTemporal
    );
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("rechaza con 401 sin sesión y con 403 a docente o familiar", async () => {
    const resSinSesion = await fetch(`${baseUrl}/api/cuentas`);
    expect(resSinSesion.status).toBe(401);

    const resDocente = await fetch(`${baseUrl}/api/cuentas`, {
      headers: { Cookie: cookieDocente }
    });
    expect(resDocente.status).toBe(403);

    const resFamiliar = await fetch(`${baseUrl}/api/cuentas`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieFamiliar
      },
      body: JSON.stringify({
        nombre: "Intento",
        correo: "intento@ejemplo.com",
        rol: "administrador"
      })
    });
    expect(resFamiliar.status).toBe(403);
  });

  it("permite al administrador crear, listar con búsqueda, editar, desactivar y restablecer contraseña", async () => {
    const resCrear = await fetch(`${baseUrl}/api/cuentas`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieAdmin
      },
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
      `${baseUrl}/api/cuentas?buscar=${encodeURIComponent("maria jose")}`,
      { headers: { Cookie: cookieAdmin } }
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
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieAdmin
        },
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
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieAdmin
        },
        body: JSON.stringify({ activa: false })
      }
    );
    expect(resDesactivar.status).toBe(200);
    const desactivada = (await resDesactivar.json()) as { activa: boolean };
    expect(desactivada.activa).toBe(false);

    const resRestablecer = await fetch(
      `${baseUrl}/api/cuentas/${creada.cuenta.id}/restablecer`,
      {
        method: "POST",
        headers: { Cookie: cookieAdmin }
      }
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
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieAdmin
      },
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
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieAdmin
      },
      body: JSON.stringify({
        nombre: "Carlos",
        correo: "duplicado@ejemplo.com",
        rol: "familiar"
      })
    });

    const resDuplicado = await fetch(`${baseUrl}/api/cuentas`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieAdmin
      },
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
      {
        method: "POST",
        headers: { Cookie: cookieAdmin }
      }
    );
    expect(resNoEncontrada.status).toBe(404);
  });
});
