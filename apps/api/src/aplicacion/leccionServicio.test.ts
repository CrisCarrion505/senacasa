import { beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  LeccionDuplicadaError,
  LeccionNoEncontradaError,
  SenasLeccionInvalidasError
} from "../dominio/leccion.js";
import { OrdenInvalidoError } from "../dominio/orden.js";
import { CambioEstadoNoPermitidoError, EstadoSena } from "../dominio/sena.js";
import {
  crearEntidadUnidad,
  UnidadNoEncontradaError
} from "../dominio/unidad.js";
import { AlmacenVideosMemoria } from "../infraestructura/almacenVideosMemoria.js";
import { RepositorioLeccionMemoria } from "../infraestructura/repositorioLeccionMemoria.js";
import { RepositorioSenaMemoria } from "../infraestructura/repositorioSenaMemoria.js";
import { RepositorioUnidadMemoria } from "../infraestructura/repositorioUnidadMemoria.js";
import { crearSenas } from "../pruebas/crearSenas.js";
import { LeccionConSenas, LeccionServicio } from "./leccionServicio.js";
import { SenaServicio } from "./senaServicio.js";

describe("LeccionServicio", () => {
  let repositorioSena: RepositorioSenaMemoria;
  let repositorioUnidad: RepositorioUnidadMemoria;
  let servicio: LeccionServicio;
  let ids: string[];

  const palabras = (leccion: LeccionConSenas) =>
    leccion.senas.map((sena) => sena.palabra);

  beforeEach(async () => {
    repositorioSena = new RepositorioSenaMemoria();
    repositorioUnidad = new RepositorioUnidadMemoria();
    servicio = new LeccionServicio(
      new RepositorioLeccionMemoria(),
      repositorioUnidad,
      repositorioSena
    );
    await repositorioUnidad.crear(crearEntidadUnidad("letras", "Letras"));
    await repositorioUnidad.crear(crearEntidadUnidad("comida", "Comida"));
    ids = await crearSenas(repositorioSena, "letras", [
      "A",
      "B",
      "C",
      "D",
      "E",
      "F",
      "G"
    ]);
  });

  it.each([4, 5, 6])("crea una lección con %i señas", async (cantidad) => {
    const leccion = await servicio.crearLeccion("letras", {
      nombre: "  Las   vocales ",
      senasIds: ids.slice(0, cantidad)
    });
    expect(leccion).toMatchObject({
      unidadId: "letras",
      nombre: "Las vocales",
      orden: 1
    });
    expect(leccion.senas).toHaveLength(cantidad);
    expect(await servicio.obtenerLeccionPorId(leccion.id)).toEqual(leccion);
  });

  it.each([0, 3, 7])("rechaza una lección con %i señas", async (cantidad) => {
    await expect(
      servicio.crearLeccion("letras", {
        nombre: "Vocales",
        senasIds: ids.slice(0, cantidad)
      })
    ).rejects.toThrow("La lección debe tener de 4 a 6 señas");
    expect((await servicio.listarLecciones("letras")).total).toBe(0);
  });

  it.each<EstadoSena>(["BORRADOR", "VALIDADA", "OCULTA"])(
    "rechaza una seña en %s y dice cuál es",
    async (estado) => {
      const [otra] = await crearSenas(
        repositorioSena,
        "letras",
        ["Zeta"],
        estado
      );
      await expect(
        servicio.crearLeccion("letras", {
          nombre: "Vocales",
          senasIds: [...ids.slice(0, 3), otra]
        })
      ).rejects.toThrow("Sin publicar: Zeta");
    }
  );

  it("rechaza señas repetidas, inexistentes o de otra unidad", async () => {
    const [ajena] = await crearSenas(repositorioSena, "comida", ["Pan"]);
    for (const cuarta of [ids[0], "no-existe", ajena]) {
      await expect(
        servicio.crearLeccion("letras", {
          nombre: "Vocales",
          senasIds: [...ids.slice(0, 3), cuarta]
        })
      ).rejects.toThrow(SenasLeccionInvalidasError);
    }
    await expect(servicio.crearLeccion("letras", {})).rejects.toThrow(ZodError);
  });

  it("numera las lecciones por unidad y permite repetir señas entre ellas", async () => {
    const senasIds = ids.slice(0, 4);
    const pan = await crearSenas(repositorioSena, "comida", [
      "Pan",
      "Leche",
      "Agua",
      "Arroz"
    ]);
    const primera = await servicio.crearLeccion("letras", {
      nombre: "Inicio",
      senasIds
    });
    const segunda = await servicio.crearLeccion("letras", {
      nombre: "Repaso",
      senasIds
    });
    const deComida = await servicio.crearLeccion("comida", {
      nombre: "Inicio",
      senasIds: pan
    });
    expect([primera.orden, segunda.orden, deComida.orden]).toEqual([1, 2, 1]);
  });

  it("no repite el nombre en la unidad, sin distinguir mayúsculas ni espacios", async () => {
    const senasIds = ids.slice(0, 4);
    await servicio.crearLeccion("letras", { nombre: "Las vocales", senasIds });
    await expect(
      servicio.crearLeccion("letras", {
        nombre: "  LAS   vocales ",
        senasIds
      })
    ).rejects.toThrow(LeccionDuplicadaError);

    const { total, lecciones } = await servicio.listarLecciones("letras");
    expect(total).toBe(1);
    expect(lecciones[0]?.nombre).toBe("Las vocales");
  });

  it("rechaza un nombre vacío o demasiado largo", async () => {
    const senasIds = ids.slice(0, 4);
    for (const nombre of [undefined, "  ", "a".repeat(101)]) {
      await expect(
        servicio.crearLeccion("letras", { nombre, senasIds })
      ).rejects.toThrow(ZodError);
    }
  });

  it("reordena las lecciones de una unidad", async () => {
    const lecciones: string[] = [];
    for (let i = 0; i < 3; i++) {
      const { id } = await servicio.crearLeccion("letras", {
        nombre: `Parte ${i}`,
        senasIds: ids.slice(i, i + 4)
      });
      lecciones.push(id);
    }
    const [a, b, c] = lecciones;
    const resultado = await servicio.reordenarLecciones("letras", {
      leccionesIds: [c, a, b]
    });
    expect(resultado.lecciones.map(({ id, orden }) => [id, orden])).toEqual([
      [c, 1],
      [a, 2],
      [b, 3]
    ]);

    for (const leccionesIds of [
      [a, b],
      [a, b, b],
      [a, b, c, "otra"]
    ]) {
      await expect(
        servicio.reordenarLecciones("letras", { leccionesIds })
      ).rejects.toThrow(OrdenInvalidoError);
    }
  });

  it("cambia y reordena las señas de una lección con las mismas reglas", async () => {
    const { id } = await servicio.crearLeccion("letras", {
      nombre: "Vocales",
      senasIds: ["a", "b", "c", "d"]
    });
    const reordenada = await servicio.cambiarSenas(id, {
      senasIds: ["d", "b", "a", "c"]
    });
    expect(palabras(reordenada)).toEqual(["D", "B", "A", "C"]);

    const ampliada = await servicio.cambiarSenas(id, {
      senasIds: ["g", "d", "b", "a", "c"]
    });
    expect(palabras(ampliada)).toEqual(["G", "D", "B", "A", "C"]);

    await expect(
      servicio.cambiarSenas(id, { senasIds: ["a", "b", "c"] })
    ).rejects.toThrow(SenasLeccionInvalidasError);
    expect(await servicio.obtenerLeccionPorId(id)).toEqual(ampliada);
  });

  it("una seña usada en una lección solo se puede ocultar", async () => {
    const senas = new SenaServicio(
      repositorioSena,
      repositorioUnidad,
      new AlmacenVideosMemoria()
    );
    const { id } = await servicio.crearLeccion("letras", {
      nombre: "Vocales",
      senasIds: ["a", "b", "c", "d"]
    });

    await expect(
      senas.validarSena("a", { validador: "Ana", fecha: "2026-12-30" })
    ).rejects.toThrow(CambioEstadoNoPermitidoError);
    await expect(
      senas.cambiarEstado("a", { estado: "BORRADOR" })
    ).rejects.toThrow(ZodError);
    await senas.cambiarEstado("a", { estado: "OCULTA" });

    // Sigue en la lección, con su estado a la vista.
    const leccion = await servicio.obtenerLeccionPorId(id);
    expect(leccion.senas.map((sena) => sena.estado)).toEqual([
      "OCULTA",
      "PUBLICADA",
      "PUBLICADA",
      "PUBLICADA"
    ]);

    // Para volver a guardar hay que reemplazarla o publicarla.
    await expect(
      servicio.cambiarSenas(id, { senasIds: ["b", "a", "c", "d"] })
    ).rejects.toThrow("Sin publicar: A");
    const corregida = await servicio.cambiarSenas(id, {
      senasIds: ["b", "e", "c", "d"]
    });
    expect(palabras(corregida)).toEqual(["B", "E", "C", "D"]);
  });

  it("informa si no existe la unidad o la lección", async () => {
    await expect(servicio.listarLecciones("nada")).rejects.toThrow(
      UnidadNoEncontradaError
    );
    await expect(servicio.crearLeccion("nada", {})).rejects.toThrow(
      UnidadNoEncontradaError
    );
    await expect(servicio.reordenarLecciones("nada", {})).rejects.toThrow(
      UnidadNoEncontradaError
    );
    await expect(servicio.obtenerLeccionPorId("nada")).rejects.toThrow(
      LeccionNoEncontradaError
    );
    await expect(servicio.cambiarSenas("nada", {})).rejects.toThrow(
      LeccionNoEncontradaError
    );
  });
});
