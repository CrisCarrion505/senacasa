import {
  randomBytes,
  randomInt,
  scryptSync,
  timingSafeEqual
} from "node:crypto";

// Sin caracteres ambiguos al dictarlos o copiarlos a mano (0/O, 1/l/I).
const CARACTERES_TEMPORALES =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";

const LONGITUD_SAL_BYTES = 16;
const LONGITUD_CLAVE_BYTES = 64;

/** Genera una contraseña temporal criptográficamente segura. */
export function generarContrasenaTemporal(longitud = 10): string {
  if (!Number.isInteger(longitud) || longitud < 8) {
    throw new Error(
      "La longitud de la contraseña temporal debe ser un entero de al menos 8 caracteres"
    );
  }

  let resultado = "";
  for (let i = 0; i < longitud; i += 1) {
    const indice = randomInt(0, CARACTERES_TEMPORALES.length);
    resultado += CARACTERES_TEMPORALES[indice];
  }
  return resultado;
}

/** Deriva un hash seguro con scrypt y sal aleatoria por contraseña. */
export function hashearContrasena(contrasena: string): string {
  const sal = randomBytes(LONGITUD_SAL_BYTES).toString("hex");
  const derivado = scryptSync(contrasena, sal, LONGITUD_CLAVE_BYTES).toString(
    "hex"
  );
  return `scrypt$${sal}$${derivado}`;
}

/** Verifica una contraseña en texto plano contra un hash generado con scrypt. */
export function verificarContrasena(
  contrasena: string,
  hashAlmacenado: string
): boolean {
  const partes = hashAlmacenado.split("$");
  if (partes.length !== 3 || partes[0] !== "scrypt") {
    return false;
  }

  const [, sal, hashHex] = partes;
  if (!sal || !hashHex) {
    return false;
  }

  const esperado = Buffer.from(hashHex, "hex");
  if (esperado.length !== LONGITUD_CLAVE_BYTES) {
    return false;
  }

  const calculado = scryptSync(contrasena, sal, LONGITUD_CLAVE_BYTES);
  return timingSafeEqual(esperado, calculado);
}
