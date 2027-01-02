import { describe, expect, it } from "vitest";
import {
  CambioEstadoNoPermitidoError,
  cambiarEstadoSena,
  crearEntidadSena,
  ErrorDominioSena,
  esFechaFutura,
  ESTADOS_SENA,
  EstadoSena,
  LARGO_MAXIMO_DESCRIPCION_SENA,
  LARGO_MAXIMO_PALABRA,
  LARGO_MAXIMO_VALIDADOR,
  ordenarSenas,
  Sena,
  validarSena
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
      validacion: null,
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

describe("estados de la seña (HU-06)", () => {
  const ahora = new Date("2026-12-30T15:00:00.000Z");
  const validacion = { validador: "Rosa Vega", fecha: "2026-12-30" };

  const enEstado = (estado: EstadoSena): Sena => ({
    ...crearEntidadSena("sena-1", datos, video),
    estado,
    validacion
  });

  const permitidos = [
    "BORRADOR -> VALIDADA",
    "VALIDADA -> PUBLICADA",
    "PUBLICADA -> OCULTA",
    "OCULTA -> PUBLICADA"
  ];
  const cambios = ESTADOS_SENA.flatMap((desde) =>
    ESTADOS_SENA.map((hacia) => ({ desde, hacia }))
  );

  it.each(cambios)("$desde -> $hacia", ({ desde, hacia }) => {
    const cambiar = () => cambiarEstadoSena(enEstado(desde), hacia, ahora);
    if (permitidos.includes(`${desde} -> ${hacia}`)) {
      expect(cambiar()).toMatchObject({
        estado: hacia,
        validacion,
        actualizadoEn: ahora.toISOString()
      });
    } else {
      expect(cambiar).toThrow(CambioEstadoNoPermitidoError);
    }
  });

  it("no publica sin validador y fecha, aunque el estado sea VALIDADA", () => {
    expect(() =>
      cambiarEstadoSena(
        { ...enEstado("VALIDADA"), validacion: null },
        "PUBLICADA"
      )
    ).toThrow("Registra quién validó la seña y la fecha antes de publicarla");
  });

  it("valida un borrador con el nombre limpio y su fecha", () => {
    const borrador = crearEntidadSena("sena-1", datos, video);
    expect(
      validarSena(
        borrador,
        { validador: "  Rosa   Vega ", fecha: "2026-12-29" },
        ahora
      )
    ).toMatchObject({
      estado: "VALIDADA",
      validacion: { validador: "Rosa Vega", fecha: "2026-12-29" }
    });
    expect(borrador.estado).toBe("BORRADOR");
  });

  it("rechaza un validador vacío o largo y una fecha futura", () => {
    const borrador = crearEntidadSena("sena-1", datos, video);
    for (const invalido of [
      { validador: " " },
      { validador: "a".repeat(LARGO_MAXIMO_VALIDADOR + 1) },
      { fecha: "2026-12-31" }
    ]) {
      expect(() =>
        validarSena(borrador, { ...validacion, ...invalido }, ahora)
      ).toThrow(ErrorDominioSena);
    }
  });

  it("calcula el día de hoy con la hora de Ecuador", () => {
    // 31 de diciembre en UTC, pero todavía 30 en Ecuador.
    const noche = new Date("2026-12-31T04:59:59.000Z");
    expect(esFechaFutura("2026-12-30", noche)).toBe(false);
    expect(esFechaFutura("2026-12-31", noche)).toBe(true);
    const medianoche = new Date("2026-12-31T05:00:00.000Z");
    expect(esFechaFutura("2026-12-31", medianoche)).toBe(false);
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
