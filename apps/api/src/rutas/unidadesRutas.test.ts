import { Server } from "node:http";
import { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CuentaServicio } from "../aplicacion/cuentaServicio.js";
import {
  LeccionConSenas,
  ResultadoListarLecciones
} from "../aplicacion/leccionServicio.js";
import { ResultadoListarUnidades } from "../aplicacion/unidadServicio.js";
import { crearApp } from "../app.js";
import { RolCuenta } from "../dominio/cuenta.js";
import { OrdenOcupadoError } from "../dominio/orden.js";
import { Unidad } from "../dominio/unidad.js";
import { RepositorioCuentaMemoria } from "../infraestructura/repositorioCuentaMemoria.js";
import { RepositorioLeccionMemoria } from "../infraestructura/repositorioLeccionMemoria.js";
import { RepositorioSenaMemoria } from "../infraestructura/repositorioSenaMemoria.js";
import { crearSenas } from "../pruebas/crearSenas.js";

describe("API HTTP /api/unidades y /api/lecciones", () => {
  let server: Server;
  let baseUrl: string;
  let unidad: Unidad;
  let senasIds: string[];
  const repositorioSena = new RepositorioSenaMemoria();
  const repositorioLeccion = new RepositorioLeccionMemoria();
  const cookies: Partial<Record<RolCuenta, string>> = {};

  function pedir(
    metodo: string,
    ruta: string,
    cuerpo?: unknown,
    rol: RolCuenta = "administrador"
  ): Promise<Response> {
    return fetch(`${baseUrl}/api/${ruta}`, {
      method: metodo,
      headers: {
        "Content-Type": "application/json",
        Cookie: cookies[rol] ?? ""
      },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo)
    });
  }

  async function crearUnidad(nombre: string): Promise<Unidad> {
    const res = await pedir("POST", "unidades", { nombre });
    expect(res.status).toBe(201);
    return (await res.json()) as Unidad;
  }

  beforeAll(async () => {
    const cuentas = new RepositorioCuentaMemoria();
    const app = crearApp(
      undefined,
      undefined,
      cuentas,
      undefined,
      undefined,
      undefined,
      repositorioSena,
      undefined,
      undefined,
      repositorioLeccion
    );
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    const cuentaServicio = new CuentaServicio(cuentas);
    for (const rol of ["administrador", "docente", "familiar"] as const) {
      const correo = `${rol}.unidades@ueec.edu.ec`;
      const { contrasenaTemporal } = await cuentaServicio.crearCuenta({
        nombre: rol,
        correo,
        rol
      });
      const res = await pedir("POST", "auth/login", {
        correo,
        contrasena: contrasenaTemporal
      });
      cookies[rol] = res.headers.get("set-cookie")?.split(";")[0];
    }

    unidad = await crearUnidad("Letras");
    senasIds = await crearSenas(repositorioSena, unidad.id, [
      "A",
      "B",
      "C",
      "D",
      "E"
    ]);
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("responde 401 sin sesión y 403 a docentes y familias", async () => {
    for (const ruta of ["unidades", "lecciones/x"]) {
      expect((await fetch(`${baseUrl}/api/${ruta}`)).status).toBe(401);
      for (const rol of ["docente", "familiar"] as const) {
        const res = await pedir("GET", ruta, undefined, rol);
        expect(res.status).toBe(403);
      }
    }
  });

  it("crea, lista y reordena unidades", async () => {
    const otra = await crearUnidad("Números");
    expect(otra.orden).toBe(2);

    const res = await pedir("PUT", "unidades/orden", {
      unidadesIds: [otra.id, unidad.id]
    });
    expect(res.status).toBe(200);
    const reordenadas = (await res.json()) as ResultadoListarUnidades;
    expect(reordenadas.unidades.map((u) => u.nombre)).toEqual([
      "Números",
      "Letras"
    ]);

    const lista = await pedir("GET", "unidades");
    expect(lista.status).toBe(200);
    expect(await lista.json()).toEqual(reordenadas);
  });

  it("crea, consulta, cambia y reordena lecciones", async () => {
    const ruta = `unidades/${unidad.id}/lecciones`;
    const creadas: LeccionConSenas[] = [];
    for (const [nombre, lista] of [
      ["Vocales", senasIds.slice(0, 4)],
      ["Repaso", senasIds]
    ] as const) {
      const res = await pedir("POST", ruta, { nombre, senasIds: lista });
      expect(res.status).toBe(201);
      creadas.push((await res.json()) as LeccionConSenas);
    }

    const cambio = await pedir("PUT", `lecciones/${creadas[0]?.id}/senas`, {
      senasIds: ["d", "c", "b", "a"]
    });
    expect(cambio.status).toBe(200);
    const cambiada = (await cambio.json()) as LeccionConSenas;
    expect(cambiada.senas.map((s) => s.palabra)).toEqual(["D", "C", "B", "A"]);
    const porId = await pedir("GET", `lecciones/${cambiada.id}`);
    expect(await porId.json()).toEqual(cambiada);

    const orden = await pedir("PUT", `${ruta}/orden`, {
      leccionesIds: creadas.map((l) => l.id).reverse()
    });
    expect(orden.status).toBe(200);
    const lista = (await (
      await pedir("GET", ruta)
    ).json()) as ResultadoListarLecciones;
    expect(await orden.json()).toEqual(lista);
    expect(lista.total).toBe(2);
    expect(
      lista.lecciones.map((l) => [l.orden, l.nombre, l.senas.length])
    ).toEqual([
      [1, "Repaso", 5],
      [2, "Vocales", 4]
    ]);

    const repetida = await pedir("POST", ruta, {
      nombre: "  VOCALES ",
      senasIds
    });
    expect(repetida.status).toBe(409);
    expect(await repetida.json()).toEqual({
      error: "Ya existe una lección con ese nombre en la unidad",
      detalles: [
        {
          campo: "nombre",
          mensaje: "Ya existe una lección con ese nombre en la unidad"
        }
      ]
    });
  });

  it("responde 400 con el campo que tiene el error", async () => {
    const casos: [string, string, unknown, string][] = [
      ["POST", "unidades", {}, "nombre"],
      ["PUT", "unidades/orden", { unidadesIds: [unidad.id] }, "unidadesIds"],
      [
        "POST",
        `unidades/${unidad.id}/lecciones`,
        { nombre: "Vacía", senasIds: [] },
        "senasIds"
      ],
      [
        "POST",
        `unidades/${unidad.id}/lecciones`,
        { nombre: "Vacía" },
        "senasIds"
      ],
      ["POST", `unidades/${unidad.id}/lecciones`, { senasIds }, "nombre"],
      [
        "PUT",
        `unidades/${unidad.id}/lecciones/orden`,
        { leccionesIds: ["x"] },
        "leccionesIds"
      ]
    ];
    for (const [metodo, ruta, cuerpo, campo] of casos) {
      const res = await pedir(metodo, ruta, cuerpo);
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ detalles: [{ campo }] });
    }
  });

  it("responde 404 si no existe la unidad o la lección", async () => {
    for (const [metodo, ruta] of [
      ["GET", "unidades/nada/lecciones"],
      ["GET", "lecciones/nada"]
    ] as const) {
      expect((await pedir(metodo, ruta)).status).toBe(404);
    }
    const res = await pedir("PUT", "lecciones/nada/senas", { senasIds });
    expect(res.status).toBe(404);
  });

  it("responde 409 si el nombre se repite o el orden está ocupado", async () => {
    const repetida = await pedir("POST", "unidades", { nombre: "LETRAS" });
    expect(repetida.status).toBe(409);
    expect(await repetida.json()).toMatchObject({
      detalles: [{ campo: "nombre" }]
    });

    const crear = repositorioLeccion.crear;
    repositorioLeccion.crear = async () => {
      throw new OrdenOcupadoError();
    };
    const ocupado = await pedir("POST", `unidades/${unidad.id}/lecciones`, {
      nombre: "Otra",
      senasIds
    });
    repositorioLeccion.crear = crear;
    expect(ocupado.status).toBe(409);
    expect(await ocupado.json()).toEqual({
      error: "El orden cambió mientras tanto. Vuelve a intentarlo"
    });
  });

  it("responde 500 sin mostrar el detalle de un error inesperado", async () => {
    const obtener = repositorioLeccion.obtenerPorId;
    repositorioLeccion.obtenerPorId = async () => {
      throw new Error("sin conexión");
    };
    const res = await pedir("GET", "lecciones/x");
    repositorioLeccion.obtenerPorId = obtener;
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "Error interno del servidor" });
  });
});
