import {
  CorreoDuplicadoError,
  CuentaPersistida,
  RepositorioCuenta
} from "../dominio/cuenta.js";

function copiar(cuenta: CuentaPersistida): CuentaPersistida {
  return { ...cuenta };
}

export class RepositorioCuentaMemoria implements RepositorioCuenta {
  private readonly cuentas = new Map<string, CuentaPersistida>();

  async crear(cuenta: CuentaPersistida): Promise<CuentaPersistida> {
    const duplicada = await this.obtenerPorCorreo(cuenta.correo);
    if (duplicada) {
      throw new CorreoDuplicadoError();
    }

    const copia = copiar(cuenta);
    this.cuentas.set(copia.id, copia);
    return copiar(copia);
  }

  async actualizar(cuenta: CuentaPersistida): Promise<CuentaPersistida> {
    const duplicada = await this.obtenerPorCorreo(cuenta.correo);
    if (duplicada && duplicada.id !== cuenta.id) {
      throw new CorreoDuplicadoError();
    }

    const copia = copiar(cuenta);
    this.cuentas.set(copia.id, copia);
    return copiar(copia);
  }

  async obtenerPorId(id: string): Promise<CuentaPersistida | null> {
    const cuenta = this.cuentas.get(id);
    return cuenta ? copiar(cuenta) : null;
  }

  async obtenerPorCorreo(correo: string): Promise<CuentaPersistida | null> {
    const correoNormalizado = correo.trim().toLowerCase();
    for (const cuenta of this.cuentas.values()) {
      if (cuenta.correo === correoNormalizado) {
        return copiar(cuenta);
      }
    }
    return null;
  }

  async listar(): Promise<CuentaPersistida[]> {
    return Array.from(this.cuentas.values(), copiar);
  }
}
