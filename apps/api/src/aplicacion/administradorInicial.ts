import { randomUUID } from "node:crypto";
import {
  aCuentaPublica,
  crearEntidadCuenta,
  Cuenta,
  ErrorDominioCuenta,
  RepositorioCuenta
} from "../dominio/cuenta.js";
import { hashearContrasena } from "../dominio/seguridadContrasena.js";

/** Largo mínimo de la contraseña del administrador inicial. */
export const LARGO_MINIMO_CLAVE_ADMINISTRADOR = 12;

/** Variables de entorno que usa el seed (todas obligatorias). */
export interface VariablesAdministrador {
  ADMIN_NOMBRE?: string;
  ADMIN_CORREO?: string;
  ADMIN_CLAVE?: string;
}

const NOMBRES_VARIABLES = [
  "ADMIN_NOMBRE",
  "ADMIN_CORREO",
  "ADMIN_CLAVE"
] as const satisfies readonly (keyof VariablesAdministrador)[];

export type ResultadoAdministradorInicial =
  | { estado: "creado"; cuenta: Cuenta }
  | { estado: "ya_existe"; cuenta: Cuenta };

/** Dependencias que se pueden reemplazar en las pruebas. */
export interface OpcionesAdministradorInicial {
  generarId?: () => string;
  hashear?: (contrasena: string) => string;
  ahora?: () => Date;
}

/** Error de configuración del seed: falta una variable o la clave es débil. */
export class ErrorConfiguracionAdministrador extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorConfiguracionAdministrador";
  }
}

/** Salida del seed; en el script real es la consola. */
export interface SalidaSeed {
  info(mensaje: string): void;
  error(mensaje: string): void;
}

function leerVariables(variables: VariablesAdministrador): {
  nombre: string;
  correo: string;
  clave: string;
} {
  const faltantes = NOMBRES_VARIABLES.filter(
    (nombre) => !variables[nombre]?.trim()
  );
  if (faltantes.length > 0) {
    throw new ErrorConfiguracionAdministrador(
      `Faltan variables de entorno: ${faltantes.join(", ")}`
    );
  }

  // La clave no se recorta: los espacios forman parte de ella.
  const clave = variables.ADMIN_CLAVE as string;
  if (clave.length < LARGO_MINIMO_CLAVE_ADMINISTRADOR) {
    throw new ErrorConfiguracionAdministrador(
      `ADMIN_CLAVE debe tener al menos ${LARGO_MINIMO_CLAVE_ADMINISTRADOR} caracteres`
    );
  }

  return {
    nombre: variables.ADMIN_NOMBRE as string,
    correo: variables.ADMIN_CORREO as string,
    clave
  };
}

/**
 * Crea la cuenta del primer administrador si todavía no existe una con ese correo.
 * Es idempotente: si el correo ya está registrado, no modifica la cuenta existente.
 * Las reglas de nombre y correo son las del dominio (`crearEntidadCuenta`).
 */
export async function crearAdministradorInicial(
  repositorio: RepositorioCuenta,
  variables: VariablesAdministrador,
  opciones: OpcionesAdministradorInicial = {}
): Promise<ResultadoAdministradorInicial> {
  const {
    generarId = randomUUID,
    hashear = hashearContrasena,
    ahora = () => new Date()
  } = opciones;
  const { nombre, correo, clave } = leerVariables(variables);

  const existente = await repositorio.obtenerPorCorreo(correo);
  if (existente) {
    return { estado: "ya_existe", cuenta: aCuentaPublica(existente) };
  }

  const entidad = crearEntidadCuenta(
    generarId(),
    { nombre, correo, rol: "administrador" },
    hashear(clave),
    ahora()
  );

  // Todavía no existe la pantalla de cambio de clave, así que no se exige cambiarla.
  const creada = await repositorio.crear({
    ...entidad,
    debeCambiarClave: false
  });
  return { estado: "creado", cuenta: aCuentaPublica(creada) };
}

/**
 * Ejecuta el seed y escribe mensajes claros en la salida. Devuelve el código de
 * salida del proceso: 0 si se creó o ya existía, 1 si hubo un error.
 * Nunca escribe la contraseña.
 */
export async function ejecutarSeedAdministrador(
  repositorio: RepositorioCuenta,
  variables: VariablesAdministrador,
  salida: SalidaSeed,
  opciones: OpcionesAdministradorInicial = {}
): Promise<number> {
  try {
    const resultado = await crearAdministradorInicial(
      repositorio,
      variables,
      opciones
    );
    if (resultado.estado === "creado") {
      salida.info(
        `Administrador creado: ${resultado.cuenta.nombre} <${resultado.cuenta.correo}>`
      );
    } else {
      salida.info(
        `El administrador ya existe: ${resultado.cuenta.correo}. No se modificó la cuenta.`
      );
    }
    return 0;
  } catch (error) {
    if (
      error instanceof ErrorConfiguracionAdministrador ||
      error instanceof ErrorDominioCuenta
    ) {
      salida.error(`No se creó el administrador: ${error.message}`);
    } else {
      // El error puede venir de la base de datos; su mensaje no incluye la clave.
      const detalle = error instanceof Error ? error.message : String(error);
      salida.error(`Error inesperado al crear el administrador: ${detalle}`);
    }
    return 1;
  }
}
