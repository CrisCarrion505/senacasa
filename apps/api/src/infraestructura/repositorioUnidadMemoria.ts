import { normalizarConTildes } from "../dominio/texto.js";
import {
  RepositorioUnidad,
  Unidad,
  UnidadDuplicadaError
} from "../dominio/unidad.js";

export class RepositorioUnidadMemoria implements RepositorioUnidad {
  private readonly unidades = new Map<string, Unidad>();

  async crear(unidad: Unidad): Promise<Unidad> {
    const buscado = normalizarConTildes(unidad.nombre);
    for (const existente of this.unidades.values()) {
      if (normalizarConTildes(existente.nombre) === buscado) {
        throw new UnidadDuplicadaError();
      }
    }
    this.unidades.set(unidad.id, { ...unidad });
    return { ...unidad };
  }

  async obtenerPorId(id: string): Promise<Unidad | null> {
    const unidad = this.unidades.get(id);
    return unidad ? { ...unidad } : null;
  }
}
