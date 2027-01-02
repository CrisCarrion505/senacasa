import { beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  CambioEstadoNoPermitidoError,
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

  describe("estados (HU-06)", () => {
    const validacion = { validador: "Rosa Vega", fecha: "2026-12-30" };

    beforeEach(() => {
      servicio = new SenaServicio(repositorioSena, repositorioUnidad, almacen, {
        ahora: () => new Date("2026-12-30T15:00:00.000Z")
      });
    });

    it("recorre BORRADOR, VALIDADA, PUBLICADA, OCULTA y PUBLICADA sin perder la validación", async () => {
      const { id } = await servicio.registrarSena(entrada());
      expect(await servicio.validarSena(id, validacion)).toMatchObject({
        estado: "VALIDADA",
        validacion
      });
      for (const estado of ["PUBLICADA", "OCULTA", "PUBLICADA"]) {
        await servicio.cambiarEstado(id, { estado });
        expect(await servicio.obtenerSenaPorId(id)).toMatchObject({
          estado,
          validacion
        });
      }
    });

    it("no publica ni oculta un borrador", async () => {
      const { id } = await servicio.registrarSena(entrada());
      for (const estado of ["PUBLICADA", "OCULTA"]) {
        await expect(servicio.cambiarEstado(id, { estado })).rejects.toThrow(
          CambioEstadoNoPermitidoError
        );
      }
      expect(await servicio.obtenerSenaPorId(id)).toMatchObject({
        estado: "BORRADOR",
        validacion: null
      });
    });

    it("rechaza datos de validación incompletos, fechas imposibles o futuras", async () => {
      const { id } = await servicio.registrarSena(entrada());
      const casos: [unknown, string[]][] = [
        [undefined, [""]],
        [{}, ["validador", "fecha"]],
        [{ ...validacion, validador: "  " }, ["validador"]],
        [{ ...validacion, fecha: "2026-02-30" }, ["fecha"]],
        [{ ...validacion, fecha: "30/12/2026" }, ["fecha"]],
        [{ ...validacion, fecha: "2026-12-31" }, ["fecha"]]
      ];
      for (const [datos, campos] of casos) {
        const error = await servicio
          .validarSena(id, datos)
          .catch((e: unknown) => e);
        expect(error).toBeInstanceOf(ZodError);
        expect(
          (error as ZodError).issues.map((issue) => issue.path.join("."))
        ).toEqual(campos);
      }
      expect((await servicio.obtenerSenaPorId(id)).estado).toBe("BORRADOR");
    });

    it("solo permite pedir PUBLICADA u OCULTA", async () => {
      const { id } = await servicio.registrarSena(entrada());
      for (const estado of ["VALIDADA", "BORRADOR", undefined]) {
        await expect(servicio.cambiarEstado(id, { estado })).rejects.toThrow(
          ZodError
        );
      }
    });

    it("si dos validaciones llegan a la vez, solo se guarda la primera", async () => {
      const { id } = await servicio.registrarSena(entrada());
      const resultados = await Promise.allSettled([
        servicio.validarSena(id, validacion),
        servicio.validarSena(id, { ...validacion, validador: "Otra persona" })
      ]);
      expect(resultados.map((resultado) => resultado.status)).toEqual([
        "fulfilled",
        "rejected"
      ]);
      expect((resultados[1] as PromiseRejectedResult).reason).toBeInstanceOf(
        CambioEstadoNoPermitidoError
      );
      expect((await servicio.obtenerSenaPorId(id)).validacion).toEqual(
        validacion
      );
    });

    it("avisa si la seña no existe", async () => {
      await expect(servicio.validarSena("nada", validacion)).rejects.toThrow(
        SenaNoEncontradaError
      );
      await expect(
        servicio.cambiarEstado("nada", { estado: "OCULTA" })
      ).rejects.toThrow(SenaNoEncontradaError);
    });
  });

  it("avisa si la seña no existe", async () => {
    await expect(servicio.obtenerSenaPorId("nada")).rejects.toThrow(
      SenaNoEncontradaError
    );
  });
});
