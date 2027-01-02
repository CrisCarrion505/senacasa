import { normalizarConTildes } from "../dominio/texto.js";
import {
  RepositorioUnidad,
  Unidad,
  UnidadDuplicadaError,
  UnidadNueva
} from "../dominio/unidad.js";

export class RepositorioUnidadMemoria implements RepositorioUnidad {
  private readonly unidades = new Map<string, Unidad>();

  async crear(unidad: UnidadNueva): Promise<Unidad> {
    const buscado = normalizarConTildes(unidad.nombre);
    for (const existente of this.unidades.values()) {
      if (normalizarConTildes(existente.nombre) === buscado) {
        throw new UnidadDuplicadaError();
      }
    }
    const orden =
      Math.max(0, ...[...this.unidades.values()].map((u) => u.orden)) + 1;
    this.unidades.set(unidad.id, { ...unidad, orden });
    return { ...unidad, orden };
  }

  async listar(): Promise<Unidad[]> {
    return [...this.unidades.values()]
      .sort((a, b) => a.orden - b.orden)
      .map((unidad) => ({ ...unidad }));
  }

  async reordenar(ids: string[]): Promise<void> {
    ids.forEach((id, indice) => {
      const unidad = this.unidades.get(id);
      if (unidad) {
        unidad.orden = indice + 1;
      }
    });
  }

  async obtenerPorId(id: string): Promise<Unidad | null> {
    const unidad = this.unidades.get(id);
    return unidad ? { ...unidad } : null;
  }
}
