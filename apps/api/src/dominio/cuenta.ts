export const ROLES_CUENTA = ["familiar", "docente", "administrador"] as const;

export type RolCuenta = (typeof ROLES_CUENTA)[number];

export const LARGO_MAXIMO_NOMBRE = 100;
export const LARGO_MAXIMO_CORREO = 254;
export const PATRON_CORREO = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

/** Forma pública de una cuenta expuesta por la API (nunca incluye el hash). */
export interface Cuenta {
  id: string;
  nombre: string;
  correo: string;
  rol: RolCuenta;
  activa: boolean;
  creadoEn: string;
  actualizadoEn: string;
}

/** Modelo interno que incluye el hash de contraseña, cambio de clave y consentimiento. */
export interface CuentaPersistida extends Cuenta {
  contrasenaHash: string;
  debeCambiarClave: boolean;
  consentimientoAceptadoEn: string | null;
}

export interface DatosCrearCuenta {
  nombre: string;
  correo: string;
  rol: RolCuenta;
}

export type DatosEditarCuenta = Partial<DatosCrearCuenta>;

export interface RepositorioCuenta {
  crear(cuenta: CuentaPersistida): Promise<CuentaPersistida>;
  actualizar(cuenta: CuentaPersistida): Promise<CuentaPersistida>;
  obtenerPorId(id: string): Promise<CuentaPersistida | null>;
  obtenerPorCorreo(correo: string): Promise<CuentaPersistida | null>;
  listar(): Promise<CuentaPersistida[]>;
}

export class ErrorDominioCuenta extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorDominioCuenta";
  }
}

export class CuentaNoEncontradaError extends Error {
  constructor(id: string) {
    super(`Cuenta con id '${id}' no encontrada`);
    this.name = "CuentaNoEncontradaError";
  }
}

export class CorreoDuplicadoError extends Error {
  constructor(mensaje = "Ya existe una cuenta con ese correo") {
    super(mensaje);
    this.name = "CorreoDuplicadoError";
  }
}

/** Quita tildes, espacios en los extremos y mayúsculas para búsquedas. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function aCuentaPublica(cuenta: CuentaPersistida): Cuenta {
  return {
    id: cuenta.id,
    nombre: cuenta.nombre,
    correo: cuenta.correo,
    rol: cuenta.rol,
    activa: cuenta.activa,
    creadoEn: cuenta.creadoEn,
    actualizadoEn: cuenta.actualizadoEn
  };
}

function validarNombre(rawNombre: string): string {
  const nombre = rawNombre.trim();
  if (!nombre) {
    throw new ErrorDominioCuenta("El nombre es obligatorio");
  }
  if (nombre.length > LARGO_MAXIMO_NOMBRE) {
    throw new ErrorDominioCuenta(
      `El nombre no puede superar los ${LARGO_MAXIMO_NOMBRE} caracteres`
    );
  }
  return nombre;
}

function validarCorreo(rawCorreo: string): string {
  const correo = rawCorreo.trim().toLowerCase();
  if (!correo) {
    throw new ErrorDominioCuenta("El correo es obligatorio");
  }
  if (correo.length > LARGO_MAXIMO_CORREO) {
    throw new ErrorDominioCuenta(
      `El correo no puede superar los ${LARGO_MAXIMO_CORREO} caracteres`
    );
  }
  if (!PATRON_CORREO.test(correo)) {
    throw new ErrorDominioCuenta("El correo no tiene un formato válido");
  }
  return correo;
}

function validarRol(rol: string): RolCuenta {
  if (!ROLES_CUENTA.includes(rol as RolCuenta)) {
    throw new ErrorDominioCuenta("Elige un rol válido");
  }
  return rol as RolCuenta;
}

export function crearEntidadCuenta(
  id: string,
  datos: DatosCrearCuenta,
  contrasenaHash: string,
  ahora: Date = new Date()
): CuentaPersistida {
  const idLimpio = id.trim();
  if (!idLimpio) {
    throw new ErrorDominioCuenta("El id de la cuenta es obligatorio");
  }

  const hashLimpio = contrasenaHash.trim();
  if (!hashLimpio) {
    throw new ErrorDominioCuenta("El hash de la contraseña es obligatorio");
  }

  const marcaTiempo = ahora.toISOString();

  return {
    id: idLimpio,
    nombre: validarNombre(datos.nombre),
    correo: validarCorreo(datos.correo),
    rol: validarRol(datos.rol),
    activa: true,
    contrasenaHash: hashLimpio,
    debeCambiarClave: true,
    consentimientoAceptadoEn: null,
    creadoEn: marcaTiempo,
    actualizadoEn: marcaTiempo
  };
}

export function editarEntidadCuenta(
  cuenta: CuentaPersistida,
  datos: DatosEditarCuenta,
  ahora: Date = new Date()
): CuentaPersistida {
  const nombre =
    datos.nombre !== undefined ? validarNombre(datos.nombre) : cuenta.nombre;
  const correo =
    datos.correo !== undefined ? validarCorreo(datos.correo) : cuenta.correo;
  const rol = datos.rol !== undefined ? validarRol(datos.rol) : cuenta.rol;

  return {
    ...cuenta,
    nombre,
    correo,
    rol,
    actualizadoEn: ahora.toISOString()
  };
}

export function cambiarEstadoCuenta(
  cuenta: CuentaPersistida,
  activa: boolean,
  ahora: Date = new Date()
): CuentaPersistida {
  return {
    ...cuenta,
    activa,
    actualizadoEn: ahora.toISOString()
  };
}

export function restablecerClaveCuenta(
  cuenta: CuentaPersistida,
  nuevoHash: string,
  ahora: Date = new Date()
): CuentaPersistida {
  const hashLimpio = nuevoHash.trim();
  if (!hashLimpio) {
    throw new ErrorDominioCuenta("El hash de la contraseña es obligatorio");
  }

  return {
    ...cuenta,
    contrasenaHash: hashLimpio,
    debeCambiarClave: true,
    actualizadoEn: ahora.toISOString()
  };
}

/**
 * Registra la aceptación del consentimiento informado (HU-03 / LOPDP).
 * Es idempotente: si ya existe una fecha previa, se conserva sin sobrescribirla.
 */
export function aceptarConsentimientoCuenta(
  cuenta: CuentaPersistida,
  ahora: Date = new Date()
): CuentaPersistida {
  if (cuenta.consentimientoAceptadoEn !== null) {
    return cuenta;
  }

  const marcaTiempo = ahora.toISOString();
  return {
    ...cuenta,
    consentimientoAceptadoEn: marcaTiempo,
    actualizadoEn: marcaTiempo
  };
}

export function filtrarYOrdenarCuentas(
  cuentas: CuentaPersistida[],
  buscar = ""
): Cuenta[] {
  const texto = normalizarTexto(buscar);

  return cuentas
    .filter(
      (cuenta) =>
        !texto ||
        normalizarTexto(cuenta.nombre).includes(texto) ||
        normalizarTexto(cuenta.correo).includes(texto)
    )
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"))
    .map(aCuentaPublica);
}
