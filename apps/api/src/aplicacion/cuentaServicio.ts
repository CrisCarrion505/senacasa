import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  aCuentaPublica,
  cambiarEstadoCuenta,
  CorreoDuplicadoError,
  crearEntidadCuenta,
  Cuenta,
  CuentaNoEncontradaError,
  CuentaPersistida,
  editarEntidadCuenta,
  filtrarYOrdenarCuentas,
  LARGO_MAXIMO_CORREO,
  LARGO_MAXIMO_NOMBRE,
  PATRON_CORREO,
  RepositorioCuenta,
  restablecerClaveCuenta,
  ROLES_CUENTA
} from "../dominio/cuenta.js";
import {
  generarContrasenaTemporal,
  hashearContrasena
} from "../dominio/seguridadContrasena.js";

const esquemaNombre = z
  .string({ error: "El nombre es obligatorio" })
  .trim()
  .min(1, "El nombre es obligatorio")
  .max(
    LARGO_MAXIMO_NOMBRE,
    `El nombre no puede superar los ${LARGO_MAXIMO_NOMBRE} caracteres`
  );

const esquemaCorreo = z
  .string({ error: "El correo es obligatorio" })
  .trim()
  .min(1, "El correo es obligatorio")
  .max(
    LARGO_MAXIMO_CORREO,
    `El correo no puede superar los ${LARGO_MAXIMO_CORREO} caracteres`
  )
  .regex(PATRON_CORREO, "El correo no tiene un formato válido")
  .transform((correo) => correo.toLowerCase());

const esquemaRol = z.enum(ROLES_CUENTA, { error: "Elige un rol válido" });

export const esquemaCrearCuenta = z.object({
  nombre: esquemaNombre,
  correo: esquemaCorreo,
  rol: esquemaRol
});

export const esquemaEditarCuenta = z
  .object({
    nombre: esquemaNombre.optional(),
    correo: esquemaCorreo.optional(),
    rol: esquemaRol.optional()
  })
  .refine(
    (datos) =>
      datos.nombre !== undefined ||
      datos.correo !== undefined ||
      datos.rol !== undefined,
    { message: "Debe enviar al menos un campo para editar" }
  );

export const esquemaCambiarEstadoCuenta = z.object({
  activa: z.boolean({
    error: "El estado 'activa' debe ser verdadero o falso"
  })
});

export interface ResultadoListarCuentas {
  total: number;
  cuentas: Cuenta[];
}

export interface ResultadoCrearCuenta {
  cuenta: Cuenta;
  contrasenaTemporal: string;
}

export interface ResultadoRestablecerContrasena {
  contrasenaTemporal: string;
}

export interface OpcionesCuentaServicio {
  generarId?: () => string;
  generarContrasena?: () => string;
  hashear?: (contrasena: string) => string;
  ahora?: () => Date;
  revocarSesionesDeUsuario?: (usuarioId: string) => Promise<void>;
  limpiarBloqueoPorCorreo?: (correo: string) => Promise<void>;
}

export class CuentaServicio {
  private readonly generarId: () => string;
  private readonly generarContrasena: () => string;
  private readonly hashear: (contrasena: string) => string;
  private readonly ahora: () => Date;
  private readonly revocarSesionesDeUsuario: (
    usuarioId: string
  ) => Promise<void>;
  private readonly limpiarBloqueoPorCorreo: (correo: string) => Promise<void>;

  constructor(
    private readonly repositorio: RepositorioCuenta,
    opciones: OpcionesCuentaServicio = {}
  ) {
    this.generarId = opciones.generarId ?? (() => randomUUID());
    this.generarContrasena =
      opciones.generarContrasena ?? (() => generarContrasenaTemporal());
    this.hashear = opciones.hashear ?? hashearContrasena;
    this.ahora = opciones.ahora ?? (() => new Date());
    this.revocarSesionesDeUsuario =
      opciones.revocarSesionesDeUsuario ?? (async () => {});
    this.limpiarBloqueoPorCorreo =
      opciones.limpiarBloqueoPorCorreo ?? (async () => {});
  }

  private async obtenerCuentaPersistida(id: string): Promise<CuentaPersistida> {
    const cuenta = await this.repositorio.obtenerPorId(id);
    if (!cuenta) {
      throw new CuentaNoEncontradaError(id);
    }
    return cuenta;
  }

  private async comprobarCorreoDisponible(
    correo: string,
    idExcluido?: string
  ): Promise<void> {
    const existente = await this.repositorio.obtenerPorCorreo(correo);
    if (existente && existente.id !== idExcluido) {
      throw new CorreoDuplicadoError();
    }
  }

  async listarCuentas(buscar = ""): Promise<ResultadoListarCuentas> {
    const todas = await this.repositorio.listar();
    const cuentas = filtrarYOrdenarCuentas(todas, buscar);
    return { total: cuentas.length, cuentas };
  }

  async crearCuenta(entrada: unknown): Promise<ResultadoCrearCuenta> {
    const datos = esquemaCrearCuenta.parse(entrada);
    await this.comprobarCorreoDisponible(datos.correo);

    const contrasenaTemporal = this.generarContrasena();
    const contrasenaHash = this.hashear(contrasenaTemporal);

    const entidad = crearEntidadCuenta(
      this.generarId(),
      datos,
      contrasenaHash,
      this.ahora()
    );
    const guardada = await this.repositorio.crear(entidad);

    return {
      cuenta: aCuentaPublica(guardada),
      contrasenaTemporal
    };
  }

  async editarCuenta(id: string, entrada: unknown): Promise<Cuenta> {
    const actual = await this.obtenerCuentaPersistida(id);
    const datos = esquemaEditarCuenta.parse(entrada);

    if (datos.correo !== undefined) {
      await this.comprobarCorreoDisponible(datos.correo, id);
    }

    const actualizada = editarEntidadCuenta(actual, datos, this.ahora());
    const guardada = await this.repositorio.actualizar(actualizada);
    return aCuentaPublica(guardada);
  }

  async cambiarEstado(id: string, entrada: unknown): Promise<Cuenta> {
    const actual = await this.obtenerCuentaPersistida(id);
    const { activa } = esquemaCambiarEstadoCuenta.parse(entrada);

    const actualizada = cambiarEstadoCuenta(actual, activa, this.ahora());
    const guardada = await this.repositorio.actualizar(actualizada);
    if (!activa) {
      await this.revocarSesionesDeUsuario(actual.id);
    }
    return aCuentaPublica(guardada);
  }

  async restablecerContrasena(
    id: string
  ): Promise<ResultadoRestablecerContrasena> {
    const actual = await this.obtenerCuentaPersistida(id);

    const contrasenaTemporal = this.generarContrasena();
    const nuevoHash = this.hashear(contrasenaTemporal);

    const actualizada = restablecerClaveCuenta(actual, nuevoHash, this.ahora());
    await this.repositorio.actualizar(actualizada);
    await this.revocarSesionesDeUsuario(actual.id);
    await this.limpiarBloqueoPorCorreo(actual.correo);

    return { contrasenaTemporal };
  }
}
