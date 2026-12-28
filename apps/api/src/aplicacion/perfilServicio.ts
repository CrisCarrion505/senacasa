import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  ApodoDuplicadoError,
  crearEntidadPerfil,
  editarEntidadPerfil,
  LARGO_MAXIMO_APODO,
  LARGO_MAXIMO_AVATAR,
  LARGO_MINIMO_APODO,
  LimitePerfilesAlcanzadoError,
  MAX_PERFILES_POR_CUENTA,
  normalizarApodo,
  ordenarPerfiles,
  Perfil,
  PerfilNoEncontradoError,
  RepositorioPerfil
} from "../dominio/perfil.js";

const esquemaApodo = z
  .string({ error: "El apodo es obligatorio" })
  .trim()
  .min(
    LARGO_MINIMO_APODO,
    `El apodo debe tener al menos ${LARGO_MINIMO_APODO} caracteres`
  )
  .max(
    LARGO_MAXIMO_APODO,
    `El apodo no puede superar los ${LARGO_MAXIMO_APODO} caracteres`
  );

const esquemaAvatar = z
  .string({ error: "El avatar es obligatorio" })
  .trim()
  .min(1, "El avatar es obligatorio")
  .max(
    LARGO_MAXIMO_AVATAR,
    `El avatar no puede superar los ${LARGO_MAXIMO_AVATAR} caracteres`
  );

// .strict() impide recibir campos sensibles no permitidos (nombre real, edad, salud).
export const esquemaCrearPerfil = z
  .object({
    apodo: esquemaApodo,
    avatar: esquemaAvatar
  })
  .strict();

export const esquemaEditarPerfil = z
  .object({
    apodo: esquemaApodo.optional(),
    avatar: esquemaAvatar.optional()
  })
  .strict()
  .refine((datos) => datos.apodo !== undefined || datos.avatar !== undefined, {
    message: "Debe enviar al menos un campo para editar"
  });

export interface ResultadoListarPerfiles {
  total: number;
  limite: number;
  perfiles: Perfil[];
}

export interface OpcionesPerfilServicio {
  generarId?: () => string;
  ahora?: () => Date;
}

export class PerfilServicio {
  private readonly generarId: () => string;
  private readonly ahora: () => Date;

  constructor(
    private readonly repositorio: RepositorioPerfil,
    opciones: OpcionesPerfilServicio = {}
  ) {
    this.generarId = opciones.generarId ?? (() => randomUUID());
    this.ahora = opciones.ahora ?? (() => new Date());
  }

  private async obtenerPerfilDeCuenta(
    cuentaId: string,
    perfilId: string
  ): Promise<Perfil> {
    const perfil = await this.repositorio.obtenerPorId(perfilId);
    if (!perfil || perfil.cuentaId !== cuentaId) {
      throw new PerfilNoEncontradoError(perfilId);
    }
    return perfil;
  }

  private async comprobarApodoDisponible(
    cuentaId: string,
    apodo: string,
    idExcluido?: string
  ): Promise<void> {
    const existente = await this.repositorio.obtenerPorCuentaYApodo(
      cuentaId,
      normalizarApodo(apodo)
    );
    if (existente && existente.id !== idExcluido) {
      throw new ApodoDuplicadoError();
    }
  }

  async listarPerfiles(cuentaId: string): Promise<ResultadoListarPerfiles> {
    const encontrados = await this.repositorio.listarPorCuenta(cuentaId);
    const perfiles = ordenarPerfiles(encontrados);
    return {
      total: perfiles.length,
      limite: MAX_PERFILES_POR_CUENTA,
      perfiles
    };
  }

  async crearPerfil(cuentaId: string, entrada: unknown): Promise<Perfil> {
    const datos = esquemaCrearPerfil.parse(entrada);
    const existentes = await this.repositorio.listarPorCuenta(cuentaId);
    if (existentes.length >= MAX_PERFILES_POR_CUENTA) {
      throw new LimitePerfilesAlcanzadoError();
    }

    await this.comprobarApodoDisponible(cuentaId, datos.apodo);

    const entidad = crearEntidadPerfil(
      this.generarId(),
      cuentaId,
      datos,
      this.ahora()
    );
    return this.repositorio.crear(entidad);
  }

  async editarPerfil(
    cuentaId: string,
    perfilId: string,
    entrada: unknown
  ): Promise<Perfil> {
    const actual = await this.obtenerPerfilDeCuenta(cuentaId, perfilId);
    const datos = esquemaEditarPerfil.parse(entrada);

    if (datos.apodo !== undefined) {
      await this.comprobarApodoDisponible(cuentaId, datos.apodo, perfilId);
    }

    const actualizado = editarEntidadPerfil(actual, datos, this.ahora());
    return this.repositorio.actualizar(actualizado);
  }

  async eliminarPerfil(cuentaId: string, perfilId: string): Promise<void> {
    await this.obtenerPerfilDeCuenta(cuentaId, perfilId);
    await this.repositorio.eliminar(perfilId);
  }
}
