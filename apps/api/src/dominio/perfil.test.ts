import { describe, expect, it } from "vitest";
import {
  crearEntidadPerfil,
  editarEntidadPerfil,
  ErrorDominioPerfil,
  LARGO_MAXIMO_APODO,
  LARGO_MAXIMO_AVATAR,
  LARGO_MINIMO_APODO,
  MAX_PERFILES_POR_CUENTA,
  normalizarApodo,
  ordenarPerfiles
} from "./perfil.js";

const FECHA_1 = new Date("2026-12-27T10:00:00.000Z");
const FECHA_2 = new Date("2026-12-27T11:00:00.000Z");

describe("dominio/perfil", () => {
  it("crea y edita un perfil familiar con apodo y avatar válidos", () => {
    expect(MAX_PERFILES_POR_CUENTA).toBe(6);
    expect(LARGO_MINIMO_APODO).toBe(2);
    expect(LARGO_MAXIMO_APODO).toBe(30);
    expect(normalizarApodo("  Sofía  ")).toBe("sofia");

    const perfil = crearEntidadPerfil(
      "  p-1  ",
      "  cuenta-1  ",
      { apodo: "  Sofía  ", avatar: "  buho  " },
      FECHA_1
    );

    expect(perfil).toEqual({
      id: "p-1",
      cuentaId: "cuenta-1",
      apodo: "Sofía",
      avatar: "buho",
      creadoEn: "2026-12-27T10:00:00.000Z",
      actualizadoEn: "2026-12-27T10:00:00.000Z"
    });

    const editadoSoloAvatar = editarEntidadPerfil(
      perfil,
      { avatar: "zorro" },
      FECHA_2
    );
    expect(editadoSoloAvatar.apodo).toBe("Sofía");
    expect(editadoSoloAvatar.avatar).toBe("zorro");
    expect(editadoSoloAvatar.actualizadoEn).toBe("2026-12-27T11:00:00.000Z");

    const editadoSoloApodo = editarEntidadPerfil(
      perfil,
      { apodo: "Estrella" },
      FECHA_2
    );
    expect(editadoSoloApodo.apodo).toBe("Estrella");
    expect(editadoSoloApodo.avatar).toBe("buho");
  });

  it("valida obligatoriedad y longitudes de id, cuentaId, apodo y avatar", () => {
    expect(() =>
      crearEntidadPerfil("   ", "c-1", { apodo: "Sol", avatar: "oso" })
    ).toThrow(ErrorDominioPerfil);
    expect(() =>
      crearEntidadPerfil("p-1", "   ", { apodo: "Sol", avatar: "oso" })
    ).toThrow(ErrorDominioPerfil);
    expect(() =>
      crearEntidadPerfil("p-1", "c-1", { apodo: "A", avatar: "oso" })
    ).toThrow("El apodo debe tener al menos 2 caracteres");
    expect(() =>
      crearEntidadPerfil("p-1", "c-1", {
        apodo: "a".repeat(LARGO_MAXIMO_APODO + 1),
        avatar: "oso"
      })
    ).toThrow(ErrorDominioPerfil);
    expect(() =>
      crearEntidadPerfil("p-1", "c-1", { apodo: "Sol", avatar: "   " })
    ).toThrow("El avatar es obligatorio");
    expect(() =>
      crearEntidadPerfil("p-1", "c-1", {
        apodo: "Sol",
        avatar: "a".repeat(LARGO_MAXIMO_AVATAR + 1)
      })
    ).toThrow(ErrorDominioPerfil);
  });

  it("ordena perfiles por fecha de creación y luego alfabéticamente por apodo", () => {
    const p1 = crearEntidadPerfil(
      "p-1",
      "c-1",
      { apodo: "Zorro", avatar: "zorro" },
      FECHA_1
    );
    const p2 = crearEntidadPerfil(
      "p-2",
      "c-1",
      { apodo: "Águila", avatar: "buho" },
      FECHA_1
    );
    const p3 = crearEntidadPerfil(
      "p-3",
      "c-1",
      { apodo: "Luna", avatar: "gato" },
      FECHA_2
    );

    expect(ordenarPerfiles([p3, p1, p2]).map((p) => p.id)).toEqual([
      "p-2",
      "p-1",
      "p-3"
    ]);
  });
});
