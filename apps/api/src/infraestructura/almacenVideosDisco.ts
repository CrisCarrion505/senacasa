import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { AlmacenVideos } from "../dominio/sena.js";

/** Guarda los videos en una carpeta; en Docker es el volumen senacasa-videos. */
export class AlmacenVideosDisco implements AlmacenVideos {
  constructor(private readonly directorio: string) {}

  async guardar(archivo: string, contenido: Uint8Array): Promise<void> {
    await mkdir(this.directorio, { recursive: true });
    // wx: falla si el archivo ya existe, para no reemplazar otro video.
    await writeFile(join(this.directorio, archivo), contenido, { flag: "wx" });
  }

  async eliminar(archivo: string): Promise<void> {
    await rm(join(this.directorio, archivo), { force: true });
  }
}
