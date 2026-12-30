import { describe, expect, it } from "vitest";
import {
  crearEntidadSena,
  ErrorDominioSena,
  LARGO_MAXIMO_DESCRIPCION_SENA,
  LARGO_MAXIMO_PALABRA,
  ordenarSenas
} from "./sena.js";
import { normalizarConTildes } from "./texto.js";

const video = { archivo: "v.mp4", tamanoBytes: 100, duracionMs: 3000 };
const datos = {
  unidadId: "unidad-1",
  palabra: "  Buenos   días ",
  descripcion: "Mano abierta desde la barbilla"
};

describe("crearEntidadSena", () => {
  it("nace en BORRADOR, con los textos limpios y su video", () => {
    const ahora = new Date("2026-12-30T10:00:00.000Z");
    expect(crearEntidadSena("sena-1", datos, video, ahora)).toEqual({
      id: "sena-1",
      unidadId: "unidad-1",
      palabra: "Buenos días",
      descripcion: "Mano abierta desde la barbilla",
      estado: "BORRADOR",
      video,
      creadoEn: ahora.toISOString(),
      actualizadoEn: ahora.toISOString()
    });
  });

  it("rechaza datos vacíos o demasiado largos", () => {
    expect(() => crearEntidadSena(" ", datos, video)).toThrow(ErrorDominioSena);

    const invalidos = [
      { unidadId: " " },
      { palabra: " " },
      { palabra: "a".repeat(LARGO_MAXIMO_PALABRA + 1) },
      { descripcion: "" },
      { descripcion: "a".repeat(LARGO_MAXIMO_DESCRIPCION_SENA + 1) }
    ];
    for (const invalido of invalidos) {
      expect(() =>
        crearEntidadSena("sena-1", { ...datos, ...invalido }, video)
      ).toThrow(ErrorDominioSena);
    }
  });
});

describe("normalizarConTildes", () => {
  it("ignora mayúsculas y espacios, pero respeta las tildes y la ñ", () => {
    expect(normalizarConTildes("  PAPÁ ")).toBe("papá");
    expect(normalizarConTildes("Buenos   Días")).toBe("buenos días");
    expect(normalizarConTildes("papá")).not.toBe(normalizarConTildes("papa"));
    expect(normalizarConTildes("año")).not.toBe(normalizarConTildes("ano"));
  });

  it("trata igual una tilde escrita como una letra o como dos caracteres", () => {
    expect(normalizarConTildes("papa\u0301")).toBe(normalizarConTildes("papá"));
  });
});

describe("ordenarSenas", () => {
  it("ordena por palabra en español", () => {
    const senas = ["Zapato", "Árbol", "Casa"].map((palabra, indice) =>
      crearEntidadSena(`sena-${indice}`, { ...datos, palabra }, video)
    );
    expect(ordenarSenas(senas).map((sena) => sena.palabra)).toEqual([
      "Árbol",
      "Casa",
      "Zapato"
    ]);
  });
});
