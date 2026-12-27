import { RepositorioSesion, SesionPersistida } from "../dominio/sesion.js";

function copiar(sesion: SesionPersistida): SesionPersistida {
  return { ...sesion };
}

export class RepositorioSesionMemoria implements RepositorioSesion {
  private readonly sesionesPorHash = new Map<string, SesionPersistida>();

  async crear(sesion: SesionPersistida): Promise<void> {
    this.sesionesPorHash.set(sesion.tokenHash, copiar(sesion));
  }

  async obtenerPorTokenHash(
    tokenHash: string
  ): Promise<SesionPersistida | null> {
    const sesion = this.sesionesPorHash.get(tokenHash);
    return sesion ? copiar(sesion) : null;
  }

  async eliminarPorTokenHash(tokenHash: string): Promise<void> {
    this.sesionesPorHash.delete(tokenHash);
  }

  async eliminarPorUsuarioId(usuarioId: string): Promise<void> {
    for (const [tokenHash, sesion] of this.sesionesPorHash.entries()) {
      if (sesion.usuarioId === usuarioId) {
        this.sesionesPorHash.delete(tokenHash);
      }
    }
  }
}
