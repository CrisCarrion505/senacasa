import { AlmacenVideos } from "../dominio/sena.js";

export class AlmacenVideosMemoria implements AlmacenVideos {
  private readonly videos = new Map<string, Uint8Array>();

  async guardar(archivo: string, contenido: Uint8Array): Promise<void> {
    this.videos.set(archivo, Uint8Array.from(contenido));
  }

  async eliminar(archivo: string): Promise<void> {
    this.videos.delete(archivo);
  }

  listarArchivos(): string[] {
    return [...this.videos.keys()];
  }
}
