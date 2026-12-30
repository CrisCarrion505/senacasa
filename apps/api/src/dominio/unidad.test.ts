import { describe, expect, it } from "vitest";
import { RepositorioUnidadMemoria } from "../infraestructura/repositorioUnidadMemoria.js";
import {
  crearEntidadUnidad,
  ErrorDominioUnidad,
  LARGO_MAXIMO_NOMBRE_UNIDAD,
  UnidadDuplicadaError
} from "./unidad.js";

describe("Unidad", () => {
  it("se crea con el nombre limpio", () => {
    expect(crearEntidadUnidad("u-1", "  La   familia ")).toMatchObject({
      id: "u-1",
      nombre: "La familia"
    });
  });

  it("rechaza un id o nombre vacío y un nombre demasiado largo", () => {
    expect(() => crearEntidadUnidad(" ", "Familia")).toThrow(
      ErrorDominioUnidad
    );
    expect(() => crearEntidadUnidad("u-1", " ")).toThrow(ErrorDominioUnidad);
    expect(() =>
      crearEntidadUnidad("u-1", "a".repeat(LARGO_MAXIMO_NOMBRE_UNIDAD + 1))
    ).toThrow(ErrorDominioUnidad);
  });

  it("no se repite el nombre, sin distinguir mayúsculas", async () => {
    const repositorio = new RepositorioUnidadMemoria();
    await repositorio.crear(crearEntidadUnidad("u-1", "Familia"));
    await expect(
      repositorio.crear(crearEntidadUnidad("u-2", "FAMILIA"))
    ).rejects.toThrow(UnidadDuplicadaError);
  });
});
