import { Grupo, RepositorioGrupo } from "../dominio/grupo.js";

function clonarGrupo(grupo: Grupo): Grupo {
  return {
    ...grupo,
    familiasIds: [...grupo.familiasIds]
  };
}

export class RepositorioGrupoMemoria implements RepositorioGrupo {
  private readonly grupos = new Map<string, Grupo>();

  async guardar(grupo: Grupo): Promise<Grupo> {
    const copia = clonarGrupo(grupo);
    this.grupos.set(copia.id, copia);
    return clonarGrupo(copia);
  }

  async obtenerPorId(id: string): Promise<Grupo | null> {
    const encontrado = this.grupos.get(id);
    return encontrado ? clonarGrupo(encontrado) : null;
  }

  async listar(): Promise<Grupo[]> {
    return Array.from(this.grupos.values(), clonarGrupo);
  }

  async existePorNombre(nombre: string): Promise<boolean> {
    const objetivo = nombre.trim().toLowerCase();
    for (const grupo of this.grupos.values()) {
      if (grupo.nombre.trim().toLowerCase() === objetivo) {
        return true;
      }
    }
    return false;
  }
}
