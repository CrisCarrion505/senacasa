import express from "express";
import { Server } from "node:http";
import { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ResolvedorSesion } from "../dominio/autorizacion.js";
import { SesionNoValidaError, UsuarioAutenticado } from "../dominio/sesion.js";
import { NOMBRE_COOKIE_SESION } from "./cookiesSesion.js";
import {
  crearMiddlewareAutorizacion,
  SolicitudAutenticada
} from "./middlewareAuth.js";

describe("middlewareAuth (requiereRol y requiereAutenticacion)", () => {
  const usuariosPorToken = new Map<string, UsuarioAutenticado>([
    [
      "tok-admin",
      {
        id: "u-admin",
        nombre: "Admin",
        rol: "administrador",
        debeCambiarClave: false,
        consentimientoAceptadoEn: null,
        debeAceptarConsentimiento: false
      }
    ],
    [
      "tok-docente",
      {
        id: "u-docente",
        nombre: "Docente",
        rol: "docente",
        debeCambiarClave: false,
        consentimientoAceptadoEn: null,
        debeAceptarConsentimiento: false
      }
    ],
    [
      "tok-familiar",
      {
        id: "u-familiar",
        nombre: "Familiar",
        rol: "familiar",
        debeCambiarClave: false,
        consentimientoAceptadoEn: null,
        debeAceptarConsentimiento: true
      }
    ]
  ]);

  const resolvedorSesion: ResolvedorSesion = {
    async obtenerUsuarioAutenticado(token) {
      if (token === "tok-error-interno") {
        throw new Error("Fallo inesperado en BD");
      }
      const usuario = token ? usuariosPorToken.get(token) : undefined;
      if (!usuario) {
        throw new SesionNoValidaError();
      }
      return usuario;
    }
  };

  let server: Server;
  let baseUrl: string;

  beforeAll(async () => {
    const app = express();
    const { requiereAutenticacion, requiereRol } =
      crearMiddlewareAutorizacion(resolvedorSesion);

    app.get("/solo-admin", requiereRol("administrador"), (req, res) => {
      res.status(200).json({
        usuarioReq: (req as SolicitudAutenticada).usuario,
        usuarioLocals: res.locals.usuario
      });
    });

    app.get(
      "/docente-o-admin",
      requiereRol("docente", "administrador"),
      (req, res) => {
        res
          .status(200)
          .json({ usuario: (req as SolicitudAutenticada).usuario });
      }
    );

    app.get("/autenticado", requiereAutenticacion, (req, res) => {
      res.status(200).json({ usuario: (req as SolicitudAutenticada).usuario });
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it("responde 401 sin sesión o con token inválido (limpiando la cookie inválida)", async () => {
    const resSinCookie = await fetch(`${baseUrl}/solo-admin`);
    expect(resSinCookie.status).toBe(401);
    expect(resSinCookie.headers.get("set-cookie")).toBeNull();

    const resTokenInvalido = await fetch(`${baseUrl}/solo-admin`, {
      headers: { Cookie: `${NOMBRE_COOKIE_SESION}=invalido` }
    });
    expect(resTokenInvalido.status).toBe(401);
    expect(resTokenInvalido.headers.get("set-cookie")).toContain(
      `${NOMBRE_COOKIE_SESION}=;`
    );
  });

  it("responde 403 si el rol no está autorizado sin cerrar la sesión del usuario", async () => {
    const resDocente = await fetch(`${baseUrl}/solo-admin`, {
      headers: { Cookie: `${NOMBRE_COOKIE_SESION}=tok-docente` }
    });
    expect(resDocente.status).toBe(403);
    expect(resDocente.headers.get("set-cookie")).toBeNull();
    expect(await resDocente.json()).toEqual({
      error: "No tienes permisos para acceder a este recurso"
    });

    const resFamiliar = await fetch(`${baseUrl}/docente-o-admin`, {
      headers: { Cookie: `${NOMBRE_COOKIE_SESION}=tok-familiar` }
    });
    expect(resFamiliar.status).toBe(403);
  });

  it("permite acceso a roles autorizados y expone el usuario en req y res.locals", async () => {
    const resAdmin = await fetch(`${baseUrl}/solo-admin`, {
      headers: { Cookie: `${NOMBRE_COOKIE_SESION}=tok-admin` }
    });
    expect(resAdmin.status).toBe(200);
    expect(await resAdmin.json()).toEqual({
      usuarioReq: usuariosPorToken.get("tok-admin"),
      usuarioLocals: usuariosPorToken.get("tok-admin")
    });

    const resDocente = await fetch(`${baseUrl}/docente-o-admin`, {
      headers: { Cookie: `${NOMBRE_COOKIE_SESION}=tok-docente` }
    });
    expect(resDocente.status).toBe(200);

    const resFamiliar = await fetch(`${baseUrl}/autenticado`, {
      headers: { Cookie: `${NOMBRE_COOKIE_SESION}=tok-familiar` }
    });
    expect(resFamiliar.status).toBe(200);
  });

  it("responde 500 ante un error inesperado al resolver la sesión", async () => {
    const resError = await fetch(`${baseUrl}/solo-admin`, {
      headers: { Cookie: `${NOMBRE_COOKIE_SESION}=tok-error-interno` }
    });
    expect(resError.status).toBe(500);
    expect(await resError.json()).toEqual({
      error: "Error interno del servidor"
    });
  });
});
