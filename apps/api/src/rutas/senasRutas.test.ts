import { Server } from "node:http";
import { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CuentaServicio } from "../aplicacion/cuentaServicio.js";
import { crearApp } from "../app.js";
import { RolCuenta } from "../dominio/cuenta.js";
import { Sena } from "../dominio/sena.js";
import { crearEntidadUnidad } from "../dominio/unidad.js";
import { TAMANO_MAXIMO_VIDEO_BYTES } from "../dominio/videoMp4.js";
import { AlmacenVideosMemoria } from "../infraestructura/almacenVideosMemoria.js";
import { RepositorioCuentaMemoria } from "../infraestructura/repositorioCuentaMemoria.js";
import { RepositorioUnidadMemoria } from "../infraestructura/repositorioUnidadMemoria.js";
import { crearMp4 } from "../pruebas/crearMp4.js";

describe("API HTTP /api/senas", () => {
  let server: Server;
  let baseUrl: string;
  const almacen = new AlmacenVideosMemoria();
  const cookies: Partial<Record<RolCuenta, string>> = {};

  function crearFormulario(
    cambios: Record<string, string> = {},
    video: Buffer | null = crearMp4(),
    campoVideo = "video"
  ): FormData {
    const formulario = new FormData();
    const campos = {
      palabra: "Hola",
      descripcion: "Mano abierta que se agita",
      unidadId: "saludos",
      ...cambios
    };
    for (const [campo, valor] of Object.entries(campos)) {
      formulario.set(campo, valor);
    }
    if (video) {
      formulario.set(
        campoVideo,
        new Blob([new Uint8Array(video)], { type: "video/mp4" }),
        "hola.mp4"
      );
    }
    return formulario;
  }

  function registrar(
    formulario: FormData,
    rol: RolCuenta = "administrador"
  ): Promise<Response> {
    return fetch(`${baseUrl}/api/senas`, {
      method: "POST",
      headers: { Cookie: cookies[rol] ?? "" },
      body: formulario
    });
  }

  function consultar(ruta = ""): Promise<Response> {
    return fetch(`${baseUrl}/api/senas${ruta}`, {
      headers: { Cookie: cookies.administrador ?? "" }
    });
  }

  function cambiar(
    ruta: string,
    cuerpo: unknown,
    rol: RolCuenta = "administrador"
  ): Promise<Response> {
    return fetch(`${baseUrl}/api/senas/${ruta}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookies[rol] ?? ""
      },
      body: JSON.stringify(cuerpo)
    });
  }

  beforeAll(async () => {
    const cuentas = new RepositorioCuentaMemoria();
    const unidades = new RepositorioUnidadMemoria();
    await unidades.crear(crearEntidadUnidad("saludos", "Saludos"));
    await unidades.crear(crearEntidadUnidad("familia", "Familia"));

    const app = crearApp(
      undefined,
      undefined,
      cuentas,
      undefined,
      undefined,
      undefined,
      undefined,
      unidades,
      almacen
    );
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

    const cuentaServicio = new CuentaServicio(cuentas);
    for (const rol of ["administrador", "docente", "familiar"] as const) {
      const correo = `${rol}.senas@ueec.edu.ec`;
      const { contrasenaTemporal } = await cuentaServicio.crearCuenta({
        nombre: rol,
        correo,
        rol
      });
      const res = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo, contrasena: contrasenaTemporal })
      });
      cookies[rol] = res.headers.get("set-cookie")?.split(";")[0];
    }
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("responde 401 sin sesión y 403 a docentes y familias", async () => {
    expect((await fetch(`${baseUrl}/api/senas`)).status).toBe(401);
    for (const rol of ["docente", "familiar"] as const) {
      expect((await registrar(crearFormulario(), rol)).status).toBe(403);
    }
    expect(almacen.listarArchivos()).toEqual([]);
  });

  it("registra una seña en BORRADOR y permite consultarla", async () => {
    const res = await registrar(crearFormulario({ palabra: "Buenos días" }));
    expect(res.status).toBe(201);
    const sena = (await res.json()) as Sena;
    expect(sena).toMatchObject({
      palabra: "Buenos días",
      unidadId: "saludos",
      estado: "BORRADOR",
      video: { duracionMs: 3000 }
    });

    const porId = await consultar(`/${sena.id}`);
    expect(porId.status).toBe(200);
    expect(await porId.json()).toEqual(sena);

    const lista = await consultar("?unidadId=saludos");
    expect(await lista.json()).toEqual({ total: 1, senas: [sena] });
    const otra = await consultar("?unidadId=familia");
    expect(await otra.json()).toEqual({ total: 0, senas: [] });
  });

  it("acepta un video de exactamente 5 MB y responde 413 si lo supera", async () => {
    const justo = await registrar(
      crearFormulario(
        { palabra: "Justo" },
        crearMp4({ tamanoTotal: TAMANO_MAXIMO_VIDEO_BYTES })
      )
    );
    expect(justo.status).toBe(201);

    const grande = await registrar(
      crearFormulario(
        { palabra: "Grande" },
        crearMp4({ tamanoTotal: TAMANO_MAXIMO_VIDEO_BYTES + 1 })
      )
    );
    expect(grande.status).toBe(413);
    const mensaje = "El video no puede superar los 5 MB";
    expect(await grande.json()).toEqual({
      error: mensaje,
      detalles: [{ campo: "video", mensaje }]
    });
  });

  it("responde 400 por campo si el video o los datos no son válidos", async () => {
    const casos: [FormData, string][] = [
      [crearFormulario({}, Buffer.from("no soy un video")), "video"],
      [crearFormulario({}, crearMp4({ duracion: 15001 })), "video"],
      [crearFormulario({}, null), "video"],
      [crearFormulario({}, crearMp4(), "archivo"), "video"],
      [crearFormulario({ palabra: " " }), "palabra"],
      [crearFormulario({ unidadId: "no-existe" }), "unidadId"]
    ];
    for (const [formulario, campo] of casos) {
      const res = await registrar(formulario);
      expect(res.status).toBe(400);
      const cuerpo = (await res.json()) as { detalles: { campo: string }[] };
      expect(cuerpo.detalles.map((detalle) => detalle.campo)).toEqual([campo]);
    }
  });

  it("responde 409 si la palabra ya está en la unidad", async () => {
    expect((await registrar(crearFormulario())).status).toBe(201);
    const repetida = await registrar(crearFormulario({ palabra: "HOLA" }));
    expect(repetida.status).toBe(409);
    expect(await repetida.json()).toMatchObject({
      detalles: [{ campo: "palabra" }]
    });
    const enOtraUnidad = await registrar(
      crearFormulario({ unidadId: "familia" })
    );
    expect(enOtraUnidad.status).toBe(201);
  });

  it("valida, publica y oculta una seña, y responde 409 a los demás cambios", async () => {
    const creada = await registrar(crearFormulario({ palabra: "Adiós" }));
    const { id, validacion } = (await creada.json()) as Sena;
    expect(validacion).toBeNull();
    const datos = { validador: "Rosa Vega", fecha: "2026-12-01" };

    const sinValidar = await cambiar(`${id}/estado`, { estado: "PUBLICADA" });
    expect(sinValidar.status).toBe(409);
    expect(await sinValidar.json()).toEqual({
      error: "Registra quién validó la seña y la fecha antes de publicarla"
    });

    const validada = await cambiar(`${id}/validacion`, datos);
    expect(validada.status).toBe(200);
    expect(await validada.json()).toMatchObject({
      estado: "VALIDADA",
      validacion: datos
    });
    expect((await cambiar(`${id}/validacion`, datos)).status).toBe(409);

    for (const estado of ["PUBLICADA", "OCULTA", "PUBLICADA"]) {
      const res = await cambiar(`${id}/estado`, { estado });
      expect(res.status).toBe(200);
      expect(await res.json()).toMatchObject({ estado, validacion: datos });
    }
    const repetido = await cambiar(`${id}/estado`, { estado: "PUBLICADA" });
    expect(repetido.status).toBe(409);
  });

  it("protege los cambios de estado y responde 400 o 404 según el caso", async () => {
    for (const ruta of ["nada/validacion", "nada/estado"]) {
      expect((await cambiar(ruta, {}, "docente")).status).toBe(403);
      const sinSesion = await fetch(`${baseUrl}/api/senas/${ruta}`, {
        method: "PATCH"
      });
      expect(sinSesion.status).toBe(401);
      expect((await cambiar(ruta, {})).status).toBe(404);
    }

    const creada = await registrar(crearFormulario({ palabra: "Permiso" }));
    const { id } = (await creada.json()) as Sena;
    const res = await cambiar(`${id}/validacion`, {
      validador: "Rosa Vega",
      fecha: "2999-01-01"
    });
    expect(res.status).toBe(400);
    const mensaje = "La fecha de validación no puede ser posterior a hoy";
    expect(await res.json()).toEqual({
      error: "Datos de entrada inválidos",
      detalles: [{ campo: "fecha", mensaje }]
    });
  });

  it("responde 400 si el formulario llega cortado y 404 si la seña no existe", async () => {
    const cortado = await fetch(`${baseUrl}/api/senas`, {
      method: "POST",
      headers: {
        Cookie: cookies.administrador ?? "",
        "Content-Type": "multipart/form-data; boundary=x"
      },
      body: '--x\r\nContent-Disposition: form-data; name="palabra"\r\n\r\nHo'
    });
    expect(cortado.status).toBe(400);
    expect((await consultar("/no-existe")).status).toBe(404);
  });
});
