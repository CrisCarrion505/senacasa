import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AlmacenVideosDisco } from "./almacenVideosDisco.js";

describe("AlmacenVideosDisco", () => {
  let raiz: string;
  let carpeta: string;

  beforeEach(async () => {
    raiz = await mkdtemp(join(tmpdir(), "senacasa-videos-"));
    carpeta = join(raiz, "videos");
  });

  afterEach(async () => {
    await rm(raiz, { recursive: true, force: true });
  });

  it("crea la carpeta, guarda el video y lo elimina", async () => {
    const almacen = new AlmacenVideosDisco(carpeta);
    await almacen.guardar("a.mp4", Buffer.from("video"));
    expect(await readFile(join(carpeta, "a.mp4"), "utf8")).toBe("video");

    await almacen.eliminar("a.mp4");
    await almacen.eliminar("a.mp4");
    expect(await readdir(carpeta)).toEqual([]);
  });

  it("no reemplaza un video que ya existe", async () => {
    const almacen = new AlmacenVideosDisco(carpeta);
    await almacen.guardar("a.mp4", Buffer.from("uno"));
    await expect(
      almacen.guardar("a.mp4", Buffer.from("dos"))
    ).rejects.toThrow();
    expect(await readFile(join(carpeta, "a.mp4"), "utf8")).toBe("uno");
  });
});
