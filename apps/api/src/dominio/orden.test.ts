import { describe, expect, it } from "vitest";
import { esReordenamientoCompleto } from "./orden.js";

describe("esReordenamientoCompleto", () => {
  it("acepta los mismos elementos en otro orden", () => {
    expect(esReordenamientoCompleto(["c", "a", "b"], ["a", "b", "c"])).toBe(
      true
    );
    expect(esReordenamientoCompleto([], [])).toBe(true);
  });

  it.each([
    ["falta uno", ["a", "b"]],
    ["sobra uno", ["a", "b", "c", "d"]],
    ["hay un repetido", ["a", "b", "b"]],
    ["hay uno desconocido", ["a", "b", "x"]]
  ])("rechaza la lista si %s", (_caso, ids) => {
    expect(esReordenamientoCompleto(ids, ["a", "b", "c"])).toBe(false);
  });
});
