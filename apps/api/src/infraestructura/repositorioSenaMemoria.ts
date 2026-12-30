import {
  EstadoSena,
  PalabraDuplicadaError,
  RepositorioSena,
  Sena
} from "../dominio/sena.js";
import { normalizarConTildes } from "../dominio/texto.js";

function copiar(sena: Sena): Sena {
  return {
    ...sena,
    video: { ...sena.video },
    validacion: sena.validacion && { ...sena.validacion }
  };
}

export class RepositorioSenaMemoria implements RepositorioSena {
  private readonly senas = new Map<string, Sena>();

  async crear(sena: Sena): Promise<Sena> {
    const duplicada = await this.obtenerPorUnidadYPalabra(
      sena.unidadId,
      sena.palabra
    );
    if (duplicada) {
      throw new PalabraDuplicadaError();
    }
    this.senas.set(sena.id, copiar(sena));
    return copiar(sena);
  }

  async obtenerPorId(id: string): Promise<Sena | null> {
    const sena = this.senas.get(id);
    return sena ? copiar(sena) : null;
  }

  async obtenerPorUnidadYPalabra(
    unidadId: string,
    palabra: string
  ): Promise<Sena | null> {
    const buscada = normalizarConTildes(palabra);
    for (const sena of this.senas.values()) {
      if (
        sena.unidadId === unidadId &&
        normalizarConTildes(sena.palabra) === buscada
      ) {
        return copiar(sena);
      }
    }
    return null;
  }

  async listar(unidadId?: string): Promise<Sena[]> {
    return [...this.senas.values()]
      .filter((sena) => unidadId === undefined || sena.unidadId === unidadId)
      .map(copiar);
  }

  async actualizarEstado(
    sena: Sena,
    estadoAnterior: EstadoSena
  ): Promise<Sena | null> {
    const guardada = this.senas.get(sena.id);
    if (guardada?.estado !== estadoAnterior) {
      return null;
    }
    this.senas.set(sena.id, copiar(sena));
    return copiar(sena);
  }
}
