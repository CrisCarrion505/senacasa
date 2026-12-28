import { normalizarTexto } from "./cuenta.js";

export const MAX_PERFILES_POR_CUENTA = 6;
export const LARGO_MINIMO_APODO = 2;
export const LARGO_MAXIMO_APODO = 30;
export const LARGO_MAXIMO_AVATAR = 50;

/**
 * Perfil familiar (HU-04): solo contiene apodo y avatar,
 * nunca nombres reales, edad ni datos de salud.
 */
export interface Perfil {
  id: string;
  cuentaId: string;
  apodo: string;
  avatar: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface DatosCrearPerfil {
  apodo: string;
  avatar: string;
}

export type DatosEditarPerfil = Partial<DatosCrearPerfil>;

/** Puerto de persistencia de perfiles familiares (DIP / Repository). */
export interface RepositorioPerfil {
  listarPorCuenta(cuentaId: string): Promise<Perfil[]>;
  obtenerPorId(id: string): Promise<Perfil | null>;
  obtenerPorCuentaYApodo(
    cuentaId: string,
    apodoNormalizado: string
  ): Promise<Perfil | null>;
  crear(perfil: Perfil): Promise<Perfil>;
  actualizar(perfil: Perfil): Promise<Perfil>;
  eliminar(id: string): Promise<void>;
}

export class ErrorDominioPerfil extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorDominioPerfil";
  }
}

export class PerfilNoEncontradoError extends Error {
  constructor(id: string) {
    super(`Perfil con id '${id}' no encontrado`);
    this.name = "PerfilNoEncontradoError";
  }
}

export class ApodoDuplicadoError extends Error {
  constructor(mensaje = "Ya existe un perfil con ese apodo en tu cuenta") {
    super(mensaje);
    this.name = "ApodoDuplicadoError";
  }
}

export class LimitePerfilesAlcanzadoError extends Error {
  constructor(
    mensaje = `No puedes tener más de ${MAX_PERFILES_POR_CUENTA} perfiles en tu cuenta`
  ) {
    super(mensaje);
    this.name = "LimitePerfilesAlcanzadoError";
  }
}

export function normalizarApodo(apodo: string): string {
  return normalizarTexto(apodo);
}

function validarApodo(rawApodo: string): string {
  const apodo = rawApodo.trim();
  if (apodo.length < LARGO_MINIMO_APODO) {
    throw new ErrorDominioPerfil(
      `El apodo debe tener al menos ${LARGO_MINIMO_APODO} caracteres`
    );
  }
  if (apodo.length > LARGO_MAXIMO_APODO) {
    throw new ErrorDominioPerfil(
      `El apodo no puede superar los ${LARGO_MAXIMO_APODO} caracteres`
    );
  }
  return apodo;
}

function validarAvatar(rawAvatar: string): string {
  const avatar = rawAvatar.trim();
  if (!avatar) {
    throw new ErrorDominioPerfil("El avatar es obligatorio");
  }
  if (avatar.length > LARGO_MAXIMO_AVATAR) {
    throw new ErrorDominioPerfil(
      `El avatar no puede superar los ${LARGO_MAXIMO_AVATAR} caracteres`
    );
  }
  return avatar;
}

export function crearEntidadPerfil(
  id: string,
  cuentaId: string,
  datos: DatosCrearPerfil,
  ahora: Date = new Date()
): Perfil {
  const idLimpio = id.trim();
  if (!idLimpio) {
    throw new ErrorDominioPerfil("El id del perfil es obligatorio");
  }

  const cuentaIdLimpio = cuentaId.trim();
  if (!cuentaIdLimpio) {
    throw new ErrorDominioPerfil("El id de la cuenta es obligatorio");
  }

  const marcaTiempo = ahora.toISOString();

  return {
    id: idLimpio,
    cuentaId: cuentaIdLimpio,
    apodo: validarApodo(datos.apodo),
    avatar: validarAvatar(datos.avatar),
    creadoEn: marcaTiempo,
    actualizadoEn: marcaTiempo
  };
}

export function editarEntidadPerfil(
  perfil: Perfil,
  datos: DatosEditarPerfil,
  ahora: Date = new Date()
): Perfil {
  const apodo =
    datos.apodo !== undefined ? validarApodo(datos.apodo) : perfil.apodo;
  const avatar =
    datos.avatar !== undefined ? validarAvatar(datos.avatar) : perfil.avatar;

  return {
    ...perfil,
    apodo,
    avatar,
    actualizadoEn: ahora.toISOString()
  };
}

export function ordenarPerfiles(perfiles: Perfil[]): Perfil[] {
  return [...perfiles].sort(
    (a, b) =>
      a.creadoEn.localeCompare(b.creadoEn) ||
      a.apodo.localeCompare(b.apodo, "es")
  );
}
