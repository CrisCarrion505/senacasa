import {
  ApodoDuplicadoError,
  normalizarApodo,
  Perfil,
  RepositorioPerfil
} from "../dominio/perfil.js";

function copiar(perfil: Perfil): Perfil {
  return { ...perfil };
}

export class RepositorioPerfilMemoria implements RepositorioPerfil {
  private readonly perfiles = new Map<string, Perfil>();

  async listarPorCuenta(cuentaId: string): Promise<Perfil[]> {
    const resultado: Perfil[] = [];
    for (const perfil of this.perfiles.values()) {
      if (perfil.cuentaId === cuentaId) {
        resultado.push(copiar(perfil));
      }
    }
    return resultado;
  }

  async obtenerPorId(id: string): Promise<Perfil | null> {
    const perfil = this.perfiles.get(id);
    return perfil ? copiar(perfil) : null;
  }

  async obtenerPorCuentaYApodo(
    cuentaId: string,
    apodoNormalizado: string
  ): Promise<Perfil | null> {
    const buscado = normalizarApodo(apodoNormalizado);
    for (const perfil of this.perfiles.values()) {
      if (
        perfil.cuentaId === cuentaId &&
        normalizarApodo(perfil.apodo) === buscado
      ) {
        return copiar(perfil);
      }
    }
    return null;
  }

  async crear(perfil: Perfil): Promise<Perfil> {
    const duplicado = await this.obtenerPorCuentaYApodo(
      perfil.cuentaId,
      perfil.apodo
    );
    if (duplicado) {
      throw new ApodoDuplicadoError();
    }

    const copia = copiar(perfil);
    this.perfiles.set(copia.id, copia);
    return copiar(copia);
  }

  async actualizar(perfil: Perfil): Promise<Perfil> {
    const duplicado = await this.obtenerPorCuentaYApodo(
      perfil.cuentaId,
      perfil.apodo
    );
    if (duplicado && duplicado.id !== perfil.id) {
      throw new ApodoDuplicadoError();
    }

    const copia = copiar(perfil);
    this.perfiles.set(copia.id, copia);
    return copiar(copia);
  }

  async eliminar(id: string): Promise<void> {
    this.perfiles.delete(id);
  }
}
