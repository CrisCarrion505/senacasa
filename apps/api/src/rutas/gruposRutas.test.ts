import { AddressInfo } from "node:net";
import { Server } from "node:http";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { crearApp } from "../app.js";

describe("API HTTP /api/grupos", () => {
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

  it("Debe crear un grupo, asignar docente y familias, y consultarlo", async () => {
    const resCrear = await fetch(`${baseUrl}/api/grupos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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
        headers: { "Content-Type": "application/json" },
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
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ familiasIds: ["fam-1", "fam-2"] })
      }
    );
    expect(resFamilias.status).toBe(200);
    const conFamilias = (await resFamilias.json()) as { familiasIds: string[] };
    expect(conFamilias.familiasIds).toEqual(["fam-1", "fam-2"]);

    const resListar = await fetch(`${baseUrl}/api/grupos`);
    expect(resListar.status).toBe(200);
    const listado = (await resListar.json()) as {
      total: number;
      grupos: unknown[];
    };
    expect(listado.total).toBe(1);

    const resQuitar = await fetch(
      `${baseUrl}/api/grupos/${grupoCreado.id}/familias/fam-1`,
      {
        method: "DELETE"
      }
    );
    expect(resQuitar.status).toBe(200);
    const sinFamilia1 = (await resQuitar.json()) as { familiasIds: string[] };
    expect(sinFamilia1.familiasIds).toEqual(["fam-2"]);
  });

  it("Debe responder 400 para datos inválidos y 404 para grupo inexistente", async () => {
    const resInvalido = await fetch(`${baseUrl}/api/grupos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre: "" })
    });
    expect(resInvalido.status).toBe(400);

    const resNoEncontrado = await fetch(`${baseUrl}/api/grupos/no-existe`);
    expect(resNoEncontrado.status).toBe(404);
  });
});
