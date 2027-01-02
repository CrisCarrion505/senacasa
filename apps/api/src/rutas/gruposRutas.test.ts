import { AddressInfo } from "node:net";
import { Server } from "node:http";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { CuentaServicio } from "../aplicacion/cuentaServicio.js";
import { crearApp } from "../app.js";
import { RepositorioCuentaMemoria } from "../infraestructura/repositorioCuentaMemoria.js";

function extraerCookie(setCookie: string | null): string {
  return setCookie ? (setCookie.split(";")[0] ?? "") : "";
}

describe("API HTTP /api/grupos", () => {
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
      nombre: "Admin Grupos",
      correo: "admin.grupos@ueec.edu.ec",
      rol: "administrador"
    });
    const docente = await cuentaServicio.crearCuenta({
      nombre: "Docente Grupos",
      correo: "docente.grupos@ueec.edu.ec",
      rol: "docente"
    });
    const familiar = await cuentaServicio.crearCuenta({
      nombre: "Familiar Grupos",
      correo: "familiar.grupos@ueec.edu.ec",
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
      "admin.grupos@ueec.edu.ec",
      admin.contrasenaTemporal
    );
    cookieDocente = await iniciarSesion(
      "docente.grupos@ueec.edu.ec",
      docente.contrasenaTemporal
    );
    cookieFamiliar = await iniciarSesion(
      "familiar.grupos@ueec.edu.ec",
      familiar.contrasenaTemporal
    );
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("rechaza con 401 sin sesión y con 403 a docente o familiar", async () => {
    const resSinSesion = await fetch(`${baseUrl}/api/grupos`);
    expect(resSinSesion.status).toBe(401);

    const resDocente = await fetch(`${baseUrl}/api/grupos`, {
      headers: { Cookie: cookieDocente }
    });
    expect(resDocente.status).toBe(403);

    const resFamiliar = await fetch(`${baseUrl}/api/grupos`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieFamiliar
      },
      body: JSON.stringify({ nombre: "Grupo no autorizado" })
    });
    expect(resFamiliar.status).toBe(403);
  });

  it("Debe crear un grupo, asignar docente y familias, y consultarlo como administrador", async () => {
    const resCrear = await fetch(`${baseUrl}/api/grupos`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieAdmin
      },
      body: JSON.stringify({
        nombre: "Grupo Piloto",
        descripcion: "Primer grupo de familias"
      })
    });
    expect(resCrear.status).toBe(201);
    const grupoCreado = (await resCrear.json()) as {
      id: string;
      nombre: string;
      docenteId: string | null;
      familiasIds: string[];
    };
    expect(grupoCreado.nombre).toBe("Grupo Piloto");
    expect(grupoCreado.docenteId).toBeNull();

    const resDocente = await fetch(
      `${baseUrl}/api/grupos/${grupoCreado.id}/docente`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieAdmin
        },
        body: JSON.stringify({ docenteId: "doc-7" })
      }
    );
    expect(resDocente.status).toBe(200);
    const conDocente = (await resDocente.json()) as {
      docenteId: string | null;
    };
    expect(conDocente.docenteId).toBe("doc-7");

    const resFamilias = await fetch(
      `${baseUrl}/api/grupos/${grupoCreado.id}/familias`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: cookieAdmin
        },
        body: JSON.stringify({ familiasIds: ["fam-1", "fam-2"] })
      }
    );
    expect(resFamilias.status).toBe(200);
    const conFamilias = (await resFamilias.json()) as { familiasIds: string[] };
    expect(conFamilias.familiasIds).toEqual(["fam-1", "fam-2"]);

    const resListar = await fetch(`${baseUrl}/api/grupos`, {
      headers: { Cookie: cookieAdmin }
    });
    expect(resListar.status).toBe(200);
    const listado = (await resListar.json()) as {
      total: number;
      grupos: unknown[];
    };
    expect(listado.total).toBe(1);

    const resQuitar = await fetch(
      `${baseUrl}/api/grupos/${grupoCreado.id}/familias/fam-1`,
      {
        method: "DELETE",
        headers: { Cookie: cookieAdmin }
      }
    );
    expect(resQuitar.status).toBe(200);
    const sinFamilia1 = (await resQuitar.json()) as { familiasIds: string[] };
    expect(sinFamilia1.familiasIds).toEqual(["fam-2"]);
  });

  it("Debe responder 400 para datos inválidos y 404 para grupo inexistente", async () => {
    const resInvalido = await fetch(`${baseUrl}/api/grupos`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieAdmin
      },
      body: JSON.stringify({ nombre: "" })
    });
    expect(resInvalido.status).toBe(400);

    const resNoEncontrado = await fetch(`${baseUrl}/api/grupos/no-existe`, {
      headers: { Cookie: cookieAdmin }
    });
    expect(resNoEncontrado.status).toBe(404);
  });
});
