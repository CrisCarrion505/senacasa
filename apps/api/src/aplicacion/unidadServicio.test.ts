import { beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { OrdenInvalidoError } from "../dominio/orden.js";
import { UnidadDuplicadaError } from "../dominio/unidad.js";
import { RepositorioUnidadMemoria } from "../infraestructura/repositorioUnidadMemoria.js";
import { UnidadServicio } from "./unidadServicio.js";

describe("UnidadServicio", () => {
  let servicio: UnidadServicio;

  beforeEach(() => {
    servicio = new UnidadServicio(new RepositorioUnidadMemoria());
  });

  async function crear(...nombres: string[]): Promise<string[]> {
    const ids: string[] = [];
    for (const nombre of nombres) {
      ids.push((await servicio.crearUnidad({ nombre })).id);
    }
    return ids;
  }

  it("agrega cada unidad al final", async () => {
    await crear("Saludos", "  La   familia ", "Comida");
    const { total, unidades } = await servicio.listarUnidades();
    expect(total).toBe(3);
    expect(unidades.map(({ nombre, orden }) => [nombre, orden])).toEqual([
      ["Saludos", 1],
      ["La familia", 2],
      ["Comida", 3]
    ]);
  });

  it("rechaza un nombre vacío, demasiado largo o repetido", async () => {
    for (const entrada of [
      undefined,
      {},
      { nombre: "  " },
      { nombre: "a".repeat(101) }
    ]) {
      await expect(servicio.crearUnidad(entrada)).rejects.toThrow(ZodError);
    }
    await crear("Saludos");
    await expect(servicio.crearUnidad({ nombre: "SALUDOS" })).rejects.toThrow(
      UnidadDuplicadaError
    );
  });

  it("reordena las unidades y las numera desde 1", async () => {
    const [a, b, c] = await crear("Saludos", "Familia", "Comida");
    const { unidades } = await servicio.reordenarUnidades({
      unidadesIds: [c, a, b]
    });
    expect(unidades.map(({ id, orden }) => [id, orden])).toEqual([
      [c, 1],
      [a, 2],
      [b, 3]
    ]);
  });

  it("no cambia nada si la lista está incompleta", async () => {
    const [a, b] = await crear("Saludos", "Familia");
    for (const unidadesIds of [[b], [b, b], [b, a, "otra"], []]) {
      await expect(servicio.reordenarUnidades({ unidadesIds })).rejects.toThrow(
        OrdenInvalidoError
      );
    }
    await expect(servicio.reordenarUnidades({})).rejects.toThrow(ZodError);
    const { unidades } = await servicio.listarUnidades();
    expect(unidades.map(({ id }) => id)).toEqual([a, b]);
  });
});
