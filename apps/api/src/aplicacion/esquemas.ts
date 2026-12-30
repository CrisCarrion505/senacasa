import { z } from "zod";
import {
  limpiarEspacios,
  mensajeLargoMaximo,
  mensajeObligatorio
} from "../dominio/texto.js";

/** Texto obligatorio, sin espacios de más. `sujeto` incluye el artículo. */
export function esquemaTexto(sujeto: string, largoMaximo: number) {
  return z
    .string({ error: mensajeObligatorio(sujeto) })
    .transform(limpiarEspacios)
    .pipe(
      z
        .string()
        .min(1, mensajeObligatorio(sujeto))
        .max(largoMaximo, mensajeLargoMaximo(sujeto, largoMaximo))
    );
}

/** Lista de ids; las reglas de cada lista están en el dominio. */
export function esquemaIds(mensaje: string) {
  return z.array(z.string({ error: mensaje }), { error: mensaje });
}
