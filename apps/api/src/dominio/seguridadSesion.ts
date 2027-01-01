import { createHash, randomBytes } from "node:crypto";
import { ProveedorTokenSesion } from "./sesion.js";

const LONGITUD_TOKEN_BYTES = 32;

/** Genera un token opaco criptográficamente seguro (256 bits en hexadecimal). */
export function generarTokenSesion(): string {
  return randomBytes(LONGITUD_TOKEN_BYTES).toString("hex");
}

/** Calcula el hash SHA-256 del token para no almacenarlo en claro. */
export function hashearTokenSesion(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export const proveedorTokenSesionPorDefecto: ProveedorTokenSesion = {
  generarToken: generarTokenSesion,
  hashearToken: hashearTokenSesion
};
