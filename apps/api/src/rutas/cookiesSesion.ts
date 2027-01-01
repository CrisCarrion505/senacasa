import { CookieOptions, Request, Response } from "express";

export const NOMBRE_COOKIE_SESION = "senacasa_sesion";

function decodificarSeguro(valor: string): string {
  try {
    return decodeURIComponent(valor);
  } catch {
    return valor;
  }
}

export function esPeticionSegura(
  req: Request,
  cookieSegura?: boolean
): boolean {
  if (cookieSegura !== undefined) {
    return cookieSegura;
  }

  return req.secure || req.get("x-forwarded-proto") === "https";
}

function crearOpcionesBaseCookie(
  req: Request,
  cookieSegura?: boolean
): CookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: esPeticionSegura(req, cookieSegura),
    path: "/"
  };
}

/** Extrae el token de sesión de la cabecera Cookie sin dependencias externas. */
export function extraerTokenSesion(req: Request): string | undefined {
  const cabeceraCookie = req.headers.cookie;
  if (!cabeceraCookie) {
    return undefined;
  }

  for (const segmento of cabeceraCookie.split(";")) {
    const separador = segmento.indexOf("=");
    if (separador === -1) {
      continue;
    }

    const nombre = segmento.slice(0, separador).trim();
    if (nombre === NOMBRE_COOKIE_SESION) {
      const valorCrudo = segmento.slice(separador + 1).trim();
      return valorCrudo ? decodificarSeguro(valorCrudo) : undefined;
    }
  }

  return undefined;
}

export function establecerCookieSesion(
  req: Request,
  res: Response,
  token: string,
  duracionMs: number,
  cookieSegura?: boolean
): void {
  res.cookie(NOMBRE_COOKIE_SESION, token, {
    ...crearOpcionesBaseCookie(req, cookieSegura),
    maxAge: duracionMs
  });
}

export function limpiarCookieSesion(
  req: Request,
  res: Response,
  cookieSegura?: boolean
): void {
  res.clearCookie(
    NOMBRE_COOKIE_SESION,
    crearOpcionesBaseCookie(req, cookieSegura)
  );
}
