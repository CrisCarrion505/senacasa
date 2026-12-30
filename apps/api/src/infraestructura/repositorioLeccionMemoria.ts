import {
  Leccion,
  LeccionDuplicadaError,
  LeccionNueva,
  RepositorioLeccion
} from "../dominio/leccion.js";
import { normalizarConTildes } from "../dominio/texto.js";

function copiar(leccion: Leccion): Leccion {
  return { ...leccion, senasIds: [...leccion.senasIds] };
}

export class RepositorioLeccionMemoria implements RepositorioLeccion {
  private readonly lecciones = new Map<string, Leccion>();

  async crear(leccion: LeccionNueva): Promise<Leccion> {
    const deLaUnidad = await this.listar(leccion.unidadId);
    const buscado = normalizarConTildes(leccion.nombre);
    if (deLaUnidad.some((l) => normalizarConTildes(l.nombre) === buscado)) {
      throw new LeccionDuplicadaError();
    }
    const creada = { ...leccion, orden: (deLaUnidad.at(-1)?.orden ?? 0) + 1 };
    this.lecciones.set(creada.id, copiar(creada));
    return copiar(creada);
  }

  async obtenerPorId(id: string): Promise<Leccion | null> {
    const leccion = this.lecciones.get(id);
    return leccion ? copiar(leccion) : null;
  }

  async listar(unidadId: string): Promise<Leccion[]> {
    return [...this.lecciones.values()]
      .filter((leccion) => leccion.unidadId === unidadId)
      .sort((a, b) => a.orden - b.orden)
      .map(copiar);
  }

  async reordenar(unidadId: string, ids: string[]): Promise<void> {
    ids.forEach((id, indice) => {
      const leccion = this.lecciones.get(id);
      if (leccion?.unidadId === unidadId) {
        leccion.orden = indice + 1;
      }
    });
  }

  async guardarSenas(leccion: Leccion): Promise<Leccion> {
    this.lecciones.set(leccion.id, copiar(leccion));
    return copiar(leccion);
  }
}
