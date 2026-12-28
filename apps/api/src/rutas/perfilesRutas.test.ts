import { Server } from "node:http";
import { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CuentaServicio } from "../aplicacion/cuentaServicio.js";
import { crearApp } from "../app.js";
import { RepositorioCuentaMemoria } from "../infraestructura/repositorioCuentaMemoria.js";

function extraerCookie(setCookie: string | null): string {
  return setCookie ? (setCookie.split(";")[0] ?? "") : "";
}

describe("API HTTP /api/perfiles", () => {
  let server: Server;
  let baseUrl: string;
  let cookieFamiliaA: string;
  let cookieFamiliaB: string;
  let cookieDocente: string;
  let cookieAdmin: string;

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

    const famA = await cuentaServicio.crearCuenta({
      nombre: "Familia A",
      correo: "familia.a@ueec.edu.ec",
      rol: "familiar"
    });
    const famB = await cuentaServicio.crearCuenta({
      nombre: "Familia B",
      correo: "familia.b@ueec.edu.ec",
      rol: "familiar"
    });
    const docente = await cuentaServicio.crearCuenta({
      nombre: "Docente",
      correo: "docente.perfiles@ueec.edu.ec",
      rol: "docente"
    });
    const admin = await cuentaServicio.crearCuenta({
      nombre: "Admin",
      correo: "admin.perfiles@ueec.edu.ec",
      rol: "administrador"
    });

    const app = crearApp(undefined, undefined, repoCuentas);
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    cookieFamiliaA = await iniciarSesion(
      "familia.a@ueec.edu.ec",
      famA.contrasenaTemporal
    );
    cookieFamiliaB = await iniciarSesion(
      "familia.b@ueec.edu.ec",
      famB.contrasenaTemporal
    );
    cookieDocente = await iniciarSesion(
      "docente.perfiles@ueec.edu.ec",
      docente.contrasenaTemporal
    );
    cookieAdmin = await iniciarSesion(
      "admin.perfiles@ueec.edu.ec",
      admin.contrasenaTemporal
    );
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("rechaza con 401 sin sesión y con 403 a docente o administrador", async () => {
    const resSinSesion = await fetch(`${baseUrl}/api/perfiles`);
    expect(resSinSesion.status).toBe(401);

    const resDocente = await fetch(`${baseUrl}/api/perfiles`, {
      headers: { Cookie: cookieDocente }
    });
    expect(resDocente.status).toBe(403);

    const resAdmin = await fetch(`${baseUrl}/api/perfiles`, {
      headers: { Cookie: cookieAdmin }
    });
    expect(resAdmin.status).toBe(403);
  });

  it("permite listar, crear, editar y borrar perfiles propios y aísla entre familias", async () => {
    const resCrear = await fetch(`${baseUrl}/api/perfiles`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieFamiliaA
      },
      body: JSON.stringify({ apodo: "Sofía", avatar: "buho" })
    });
    expect(resCrear.status).toBe(201);
    const creado = (await resCrear.json()) as {
      id: string;
      apodo: string;
      avatar: string;
    };
    expect(creado.apodo).toBe("Sofía");
    expect(creado.avatar).toBe("buho");

    const resListarA = await fetch(`${baseUrl}/api/perfiles`, {
      headers: { Cookie: cookieFamiliaA }
    });
    expect(resListarA.status).toBe(200);
    expect(await resListarA.json()).toMatchObject({ total: 1, limite: 6 });

    // Familia B no ve ni puede editar o borrar perfiles de Familia A
    const resListarB = await fetch(`${baseUrl}/api/perfiles`, {
      headers: { Cookie: cookieFamiliaB }
    });
    expect(await resListarB.json()).toMatchObject({ total: 0, perfiles: [] });

    const resEditarAjeno = await fetch(`${baseUrl}/api/perfiles/${creado.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieFamiliaB
      },
      body: JSON.stringify({ avatar: "oso" })
    });
    expect(resEditarAjeno.status).toBe(404);

    const resBorrarAjeno = await fetch(`${baseUrl}/api/perfiles/${creado.id}`, {
      method: "DELETE",
      headers: { Cookie: cookieFamiliaB }
    });
    expect(resBorrarAjeno.status).toBe(404);

    // Familia A edita y borra su propio perfil
    const resEditar = await fetch(`${baseUrl}/api/perfiles/${creado.id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieFamiliaA
      },
      body: JSON.stringify({ apodo: "Estrella", avatar: "zorro" })
    });
    expect(resEditar.status).toBe(200);
    expect(await resEditar.json()).toMatchObject({
      apodo: "Estrella",
      avatar: "zorro"
    });

    const resBorrar = await fetch(`${baseUrl}/api/perfiles/${creado.id}`, {
      method: "DELETE",
      headers: { Cookie: cookieFamiliaA }
    });
    expect(resBorrar.status).toBe(200);
  });

  it("aplica límite de 6, apodo único y rechaza datos sensibles (nombre real, edad, salud)", async () => {
    const resSensible = await fetch(`${baseUrl}/api/perfiles`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieFamiliaB
      },
      body: JSON.stringify({
        apodo: "Sol",
        avatar: "oso",
        nombreReal: "Juan Pérez",
        edad: 7,
        salud: "implante"
      })
    });
    expect(resSensible.status).toBe(400);

    const resPrimero = await fetch(`${baseUrl}/api/perfiles`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieFamiliaB
      },
      body: JSON.stringify({ apodo: "Mateo", avatar: "oso" })
    });
    expect(resPrimero.status).toBe(201);

    const resDuplicado = await fetch(`${baseUrl}/api/perfiles`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieFamiliaB
      },
      body: JSON.stringify({ apodo: "MATEO", avatar: "gato" })
    });
    expect(resDuplicado.status).toBe(409);

    for (let i = 2; i <= 6; i += 1) {
      const res = await fetch(`${baseUrl}/api/perfiles`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieFamiliaB
        },
        body: JSON.stringify({ apodo: `Peque ${i}`, avatar: "buho" })
      });
      expect(res.status).toBe(201);
    }

    const resSeptimo = await fetch(`${baseUrl}/api/perfiles`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieFamiliaB
      },
      body: JSON.stringify({ apodo: "Peque 7", avatar: "zorro" })
    });
    expect(resSeptimo.status).toBe(409);
  });
});
