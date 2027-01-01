import { describe, it, expect } from "vitest";
import {
  asignarDocenteAGrupo,
  asignarFamiliasAGrupo,
  crearEntidadGrupo,
  ErrorDominioGrupo,
  quitarFamiliaDeGrupo
} from "./grupo.js";

describe("Modelo de dominio Grupo", () => {
  it("Debe crear un grupo válido limpiando espacios y deduplicando familias", () => {
    const fecha = new Date("2026-04-13T10:00:00.000Z");
    const grupo = crearEntidadGrupo(
      "grp-1",
      {
        nombre: "  Grupo Inicial LSC  ",
        descripcion: "  Nivel básico  ",
        docenteId: "  doc-1  ",
        familiasIds: ["fam-1", " fam-2 ", "fam-1"]
      },
      fecha
    );

    expect(grupo).toEqual({
      id: "grp-1",
      nombre: "Grupo Inicial LSC",
      descripcion: "Nivel básico",
      docenteId: "doc-1",
      familiasIds: ["fam-1", "fam-2"],
      creadoEn: "2026-04-13T10:00:00.000Z",
      actualizadoEn: "2026-04-13T10:00:00.000Z"
    });
  });

  it("Debe crear un grupo sin docente ni familias opcionales", () => {
    const grupo = crearEntidadGrupo("grp-2", { nombre: "Grupo B" });

    expect(grupo.docenteId).toBeNull();
    expect(grupo.descripcion).toBe("");
    expect(grupo.familiasIds).toEqual([]);
  });

  it("Debe rechazar id vacío, nombre vacío o muy largo, descripción muy larga y docente vacío", () => {
    expect(() => crearEntidadGrupo("   ", { nombre: "Grupo A" })).toThrow(
      ErrorDominioGrupo
    );
    expect(() => crearEntidadGrupo("grp-1", { nombre: "   " })).toThrow(
      ErrorDominioGrupo
    );
    expect(() =>
      crearEntidadGrupo("grp-1", { nombre: "a".repeat(101) })
    ).toThrow(ErrorDominioGrupo);
    expect(() =>
      crearEntidadGrupo("grp-1", {
        nombre: "Grupo A",
        descripcion: "d".repeat(501)
      })
    ).toThrow(ErrorDominioGrupo);
    expect(() =>
      crearEntidadGrupo("grp-1", { nombre: "Grupo A", docenteId: "   " })
    ).toThrow(ErrorDominioGrupo);
    expect(() =>
      crearEntidadGrupo("grp-1", {
        nombre: "Grupo A",
        familiasIds: ["fam-1", "  "]
      })
    ).toThrow(ErrorDominioGrupo);
  });

  it("Debe asignar y actualizar el docente del grupo", () => {
    const inicial = crearEntidadGrupo("grp-1", { nombre: "Grupo A" });
    const fechaCambio = new Date("2026-04-13T12:00:00.000Z");

    const actualizado = asignarDocenteAGrupo(
      inicial,
      "  doc-99  ",
      fechaCambio
    );

    expect(actualizado.docenteId).toBe("doc-99");
    expect(actualizado.actualizadoEn).toBe("2026-04-13T12:00:00.000Z");
    expect(() => asignarDocenteAGrupo(inicial, "   ")).toThrow(
      ErrorDominioGrupo
    );
  });

  it("Debe asignar familias nuevas sin duplicar las existentes", () => {
    const inicial = crearEntidadGrupo("grp-1", {
      nombre: "Grupo A",
      familiasIds: ["fam-1"]
    });

    const actualizado = asignarFamiliasAGrupo(inicial, [
      "fam-1",
      "fam-2",
      "fam-3"
    ]);

    expect(actualizado.familiasIds).toEqual(["fam-1", "fam-2", "fam-3"]);
    expect(() => asignarFamiliasAGrupo(inicial, [])).toThrow(ErrorDominioGrupo);
  });

  it("Debe quitar una familia asignada y fallar si no existe o está vacía", () => {
    const inicial = crearEntidadGrupo("grp-1", {
      nombre: "Grupo A",
      familiasIds: ["fam-1", "fam-2"]
    });

    const actualizado = quitarFamiliaDeGrupo(inicial, "fam-1");

    expect(actualizado.familiasIds).toEqual(["fam-2"]);
    expect(() => quitarFamiliaDeGrupo(actualizado, "fam-99")).toThrow(
      ErrorDominioGrupo
    );
    expect(() => quitarFamiliaDeGrupo(actualizado, "   ")).toThrow(
      ErrorDominioGrupo
    );
  });
});
