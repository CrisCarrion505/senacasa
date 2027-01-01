import { AddressInfo } from "node:net";
import { Server } from "node:http";
import { afterEach, describe, expect, it } from "vitest";
import { Express } from "express";
import { crearApp } from "./app.js";

describe("GET /api/health", () => {
  let server: Server | undefined;

  async function iniciar(app: Express): Promise<string> {
    return new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server!.address() as AddressInfo;
        resolve(`http://127.0.0.1:${port}`);
      });
    });
  }

  afterEach(async () => {
    await new Promise<void>((resolve, reject) => {
      if (!server) return resolve();
      server.close((err) => (err ? reject(err) : resolve()));
    });
    server = undefined;
  });

  it("responde 200 aunque no haya base de datos configurada", async () => {
    const baseUrl = await iniciar(crearApp());

    const respuesta = await fetch(`${baseUrl}/api/health`);

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toMatchObject({
      estado: "ok",
      baseDatos: "no configurada"
    });
  });

  it("responde 200 y 'conectada' cuando la base de datos responde", async () => {
    const baseUrl = await iniciar(crearApp(undefined, async () => {}));

    const respuesta = await fetch(`${baseUrl}/api/health`);

    expect(respuesta.status).toBe(200);
    expect(await respuesta.json()).toMatchObject({
      estado: "ok",
      baseDatos: "conectada"
    });
  });

  it("responde 503 cuando no hay conexión con la base de datos", async () => {
    const baseUrl = await iniciar(
      crearApp(undefined, async () => {
        throw new Error("connect ECONNREFUSED 127.0.0.1:5432");
      })
    );

    const respuesta = await fetch(`${baseUrl}/api/health`);

    expect(respuesta.status).toBe(503);
    expect(await respuesta.json()).toMatchObject({
      estado: "error",
      baseDatos: "sin conexión"
    });
  });
});
