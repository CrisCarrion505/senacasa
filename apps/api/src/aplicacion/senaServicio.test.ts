import { beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  PalabraDuplicadaError,
  SenaNoEncontradaError
} from "../dominio/sena.js";
import {
  crearEntidadUnidad,
  UnidadNoEncontradaError
} from "../dominio/unidad.js";
import {
  VideoDemasiadoGrandeError,
  VideoInvalidoError
} from "../dominio/videoMp4.js";
import { AlmacenVideosMemoria } from "../infraestructura/almacenVideosMemoria.js";
import { RepositorioSenaMemoria } from "../infraestructura/repositorioSenaMemoria.js";
import { RepositorioUnidadMemoria } from "../infraestructura/repositorioUnidadMemoria.js";
import { crearMp4 } from "../pruebas/crearMp4.js";
import { SenaServicio } from "./senaServicio.js";

describe("SenaServicio", () => {
  let repositorioSena: RepositorioSenaMemoria;
  let repositorioUnidad: RepositorioUnidadMemoria;
  let almacen: AlmacenVideosMemoria;
  let servicio: SenaServicio;

  const entrada = (cambios: Record<string, unknown> = {}) => ({
    palabra: "Mamá",
    descripcion: "Pulgar en la barbilla",
    unidadId: "familia",
    video: crearMp4(),
    ...cambios
  });

  beforeEach(async () => {
    repositorioSena = new RepositorioSenaMemoria();
    repositorioUnidad = new RepositorioUnidadMemoria();
    almacen = new AlmacenVideosMemoria();
    servicio = new SenaServicio(repositorioSena, repositorioUnidad, almacen);
    await repositorioUnidad.crear(crearEntidadUnidad("familia", "Familia"));
    await repositorioUnidad.crear(crearEntidadUnidad("comida", "Comida"));
  });

  it("registra la seña en BORRADOR y guarda su video con un nombre propio", async () => {
    const video = crearMp4({ duracion: 4000 });
    const sena = await servicio.registrarSena(entrada({ video }));

    expect(sena).toMatchObject({
      palabra: "Mamá",
      unidadId: "familia",
      estado: "BORRADOR",
      video: { tamanoBytes: video.length, duracionMs: 4000 }
    });
    expect(sena.video.archivo).toMatch(/^[0-9a-f-]{36}\.mp4$/);
    expect(almacen.listarArchivos()).toEqual([sena.video.archivo]);
    expect(await servicio.obtenerSenaPorId(sena.id)).toEqual(sena);
  });

  it("ignora un estado enviado por el cliente", async () => {
    const sena = await servicio.registrarSena(entrada({ estado: "PUBLICADA" }));
    expect(sena.estado).toBe("BORRADOR");
  });

  it("rechaza la palabra repetida en la unidad y la permite en otra", async () => {
    await servicio.registrarSena(entrada());
    await expect(
      servicio.registrarSena(entrada({ palabra: "  MAMÁ " }))
    ).rejects.toThrow(PalabraDuplicadaError);

    const enOtraUnidad = await servicio.registrarSena(
      entrada({ unidadId: "comida" })
    );
    expect(enOtraUnidad.unidadId).toBe("comida");
    expect(almacen.listarArchivos()).toHaveLength(2);
  });

  it("trata papa y papá como palabras distintas", async () => {
    await servicio.registrarSena(entrada({ palabra: "papa" }));
    await servicio.registrarSena(entrada({ palabra: "papá" }));
    expect((await servicio.listarSenas("familia")).total).toBe(2);
  });

  it("informa todos los campos que faltan", async () => {
    const error = await servicio.registrarSena({}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ZodError);
    expect(
      (error as ZodError).issues.map((issue) => issue.path.join("."))
    ).toEqual(["palabra", "descripcion", "unidadId", "video"]);
  });

  it("rechaza textos en blanco o demasiado largos", async () => {
    for (const cambios of [
      { palabra: "   " },
      { palabra: "a".repeat(61) },
      { descripcion: "a".repeat(301) }
    ]) {
      await expect(servicio.registrarSena(entrada(cambios))).rejects.toThrow(
        ZodError
      );
    }
  });

  it("rechaza videos inválidos y unidades inexistentes sin guardar nada", async () => {
    await expect(
      servicio.registrarSena(entrada({ video: Buffer.from("falso") }))
    ).rejects.toThrow(VideoInvalidoError);
    await expect(
      servicio.registrarSena(entrada({ video: crearMp4({ duracion: 15001 }) }))
    ).rejects.toThrow(VideoInvalidoError);
    await expect(
      servicio.registrarSena(
        entrada({ video: crearMp4({ tamanoTotal: 5 * 1024 * 1024 + 1 }) })
      )
    ).rejects.toThrow(VideoDemasiadoGrandeError);
    await expect(
      servicio.registrarSena(entrada({ unidadId: "no-existe" }))
    ).rejects.toThrow(UnidadNoEncontradaError);

    expect(almacen.listarArchivos()).toEqual([]);
    expect((await servicio.listarSenas()).total).toBe(0);
  });

  it("borra el video si falla el registro en la base", async () => {
    repositorioSena.crear = async () => {
      throw new PalabraDuplicadaError();
    };
    await expect(servicio.registrarSena(entrada())).rejects.toThrow(
      PalabraDuplicadaError
    );
    expect(almacen.listarArchivos()).toEqual([]);
  });

  it("conserva el error original si tampoco se puede borrar el video", async () => {
    almacen.guardar = async () => {
      throw new Error("disco lleno");
    };
    almacen.eliminar = async () => {
      throw new Error("sin permisos");
    };
    await expect(servicio.registrarSena(entrada())).rejects.toThrow(
      "disco lleno"
    );
  });

  it("lista por unidad, en orden alfabético", async () => {
    await servicio.registrarSena(entrada({ palabra: "Tío" }));
    await servicio.registrarSena(entrada({ palabra: "Abuela" }));
    await servicio.registrarSena(
      entrada({ palabra: "Pan", unidadId: "comida" })
    );

    const familia = await servicio.listarSenas("familia");
    expect(familia.senas.map((sena) => sena.palabra)).toEqual([
      "Abuela",
      "Tío"
    ]);
    expect((await servicio.listarSenas()).total).toBe(3);
  });

  it("avisa si la seña no existe", async () => {
    await expect(servicio.obtenerSenaPorId("nada")).rejects.toThrow(
      SenaNoEncontradaError
    );
  });
});
