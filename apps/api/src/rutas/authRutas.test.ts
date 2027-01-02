import { Server } from "node:http";
import { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CuentaServicio } from "../aplicacion/cuentaServicio.js";
import { crearApp } from "../app.js";
import { RepositorioCuentaMemoria } from "../infraestructura/repositorioCuentaMemoria.js";
import { NOMBRE_COOKIE_SESION } from "./cookiesSesion.js";

function extraerCookieHeader(setCookie: string | null): string {
  if (!setCookie) {
    return "";
  }
  return setCookie.split(";")[0] ?? "";
}

describe("API HTTP /api/auth", () => {
  let server: Server;
  let baseUrl: string;
  let cookieAdmin: string;

  beforeAll(async () => {
    const repoCuentas = new RepositorioCuentaMemoria();
    const cuentaServicio = new CuentaServicio(repoCuentas);
    const admin = await cuentaServicio.crearCuenta({
      nombre: "Admin Auth",
      correo: "admin.auth@ueec.edu.ec",
      rol: "administrador"
    });

    const app = crearApp(undefined, undefined, repoCuentas);
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    const resLoginAdmin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correo: "admin.auth@ueec.edu.ec",
        contrasena: admin.contrasenaTemporal
      })
    });
    expect(resLoginAdmin.status).toBe(200);
    cookieAdmin = extraerCookieHeader(resLoginAdmin.headers.get("set-cookie"));
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  async function crearCuentaPrueba(
    nombre: string,
    correo: string,
    rol: "familiar" | "docente" | "administrador"
  ): Promise<{ id: string; contrasenaTemporal: string }> {
    const res = await fetch(`${baseUrl}/api/cuentas`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieAdmin
      },
      body: JSON.stringify({ nombre, correo, rol })
    });
    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      cuenta: { id: string };
      contrasenaTemporal: string;
    };
    return {
      id: body.cuenta.id,
      contrasenaTemporal: body.contrasenaTemporal
    };
  }

  it("inicia sesión con cookie httpOnly de 8 h, responde /me y revoca en /logout", async () => {
    const { id, contrasenaTemporal } = await crearCuentaPrueba(
      "María Quishpe",
      "maria.auth@ueec.edu.ec",
      "docente"
    );

    const resLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correo: "MARIA.AUTH@UEEC.EDU.EC",
        contrasena: contrasenaTemporal
      })
    });

    expect(resLogin.status).toBe(200);
    const setCookie = resLogin.headers.get("set-cookie");
    expect(setCookie).toBeTruthy();
    expect(setCookie).toContain(`${NOMBRE_COOKIE_SESION}=`);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain("Path=/");
    expect(setCookie).toContain("Max-Age=28800");

    const usuarioLogin = (await resLogin.json()) as Record<string, unknown>;
    expect(usuarioLogin).toEqual({
      id,
      nombre: "María Quishpe",
      rol: "docente",
      debeCambiarClave: true,
      consentimientoAceptadoEn: null,
      debeAceptarConsentimiento: false
    });
    expect(usuarioLogin).not.toHaveProperty("contrasenaHash");

    const cookie = extraerCookieHeader(setCookie);

    const resMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie }
    });
    expect(resMe.status).toBe(200);
    expect(await resMe.json()).toEqual({
      id,
      nombre: "María Quishpe",
      rol: "docente",
      debeCambiarClave: true,
      consentimientoAceptadoEn: null,
      debeAceptarConsentimiento: false
    });

    const resLogout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { Cookie: cookie }
    });
    expect(resLogout.status).toBe(200);
    const clearCookie = resLogout.headers.get("set-cookie");
    expect(clearCookie).toContain(`${NOMBRE_COOKIE_SESION}=;`);
    expect(clearCookie).toContain("HttpOnly");

    // Reutilizar la cookie anterior tras cerrar sesión debe responder 401.
    const resMeDespues = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie }
    });
    expect(resMeDespues.status).toBe(401);
  });

  it("responde 401 con mensaje genérico ante credenciales incorrectas y 400 si faltan datos", async () => {
    await crearCuentaPrueba("Pedro Ruiz", "pedro.auth@ueec.edu.ec", "familiar");

    const resInvalido = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ correo: "", contrasena: "" })
    });
    expect(resInvalido.status).toBe(400);
    expect(await resInvalido.json()).toMatchObject({
      error: "Datos de entrada inválidos"
    });

    const resNoExiste = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correo: "inexistente@ueec.edu.ec",
        contrasena: "Cualquiera12"
      })
    });
    const resClaveMala = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correo: "pedro.auth@ueec.edu.ec",
        contrasena: "ClaveIncorrecta"
      })
    });

    expect(resNoExiste.status).toBe(401);
    expect(resClaveMala.status).toBe(401);
    expect(resNoExiste.headers.get("set-cookie")).toBeNull();
    expect(resClaveMala.headers.get("set-cookie")).toBeNull();

    const bodyNoExiste = (await resNoExiste.json()) as { error: string };
    const bodyClaveMala = (await resClaveMala.json()) as { error: string };
    expect(bodyNoExiste.error).toBe("Correo o contraseña incorrectos");
    expect(bodyClaveMala.error).toBe(bodyNoExiste.error);
  });

  it("bloquea el ingreso y revoca /me cuando la cuenta está desactivada", async () => {
    const { id, contrasenaTemporal } = await crearCuentaPrueba(
      "Sofía Paredes",
      "sofia.auth@ueec.edu.ec",
      "administrador"
    );

    const resLoginActivo = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correo: "sofia.auth@ueec.edu.ec",
        contrasena: contrasenaTemporal
      })
    });
    expect(resLoginActivo.status).toBe(200);
    const cookie = extraerCookieHeader(
      resLoginActivo.headers.get("set-cookie")
    );

    const resDesactivar = await fetch(`${baseUrl}/api/cuentas/${id}/estado`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Cookie: cookieAdmin
      },
      body: JSON.stringify({ activa: false })
    });
    expect(resDesactivar.status).toBe(200);

    // Sesión previamente activa deja de ser válida.
    const resMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie }
    });
    expect(resMe.status).toBe(401);

    // Nuevo intento de inicio de sesión es rechazado sin emitir cookie.
    const resLoginInactivo = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correo: "sofia.auth@ueec.edu.ec",
        contrasena: contrasenaTemporal
      })
    });
    expect(resLoginInactivo.status).toBe(403);
    expect(resLoginInactivo.headers.get("set-cookie")).toBeNull();
  });

  it("responde 401 en /me sin cookie y marca Secure cuando llega por proxy HTTPS", async () => {
    const resSinCookie = await fetch(`${baseUrl}/api/auth/me`);
    expect(resSinCookie.status).toBe(401);

    const { contrasenaTemporal } = await crearCuentaPrueba(
      "Elena Vargas",
      "elena.auth@ueec.edu.ec",
      "familiar"
    );

    const resHttps = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-Proto": "https"
      },
      body: JSON.stringify({
        correo: "elena.auth@ueec.edu.ec",
        contrasena: contrasenaTemporal
      })
    });
    expect(resHttps.status).toBe(200);
    expect(resHttps.headers.get("set-cookie")).toContain("Secure");
  });

  it("revoca las sesiones abiertas cuando se restablece la contraseña de la cuenta", async () => {
    const { id, contrasenaTemporal } = await crearCuentaPrueba(
      "Mateo Silva",
      "mateo.auth@ueec.edu.ec",
      "docente"
    );

    const resLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correo: "mateo.auth@ueec.edu.ec",
        contrasena: contrasenaTemporal
      })
    });
    expect(resLogin.status).toBe(200);
    const cookie = extraerCookieHeader(resLogin.headers.get("set-cookie"));

    const resRestablecer = await fetch(
      `${baseUrl}/api/cuentas/${id}/restablecer`,
      {
        method: "POST",
        headers: { Cookie: cookieAdmin }
      }
    );
    expect(resRestablecer.status).toBe(200);

    const resMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookie }
    });
    expect(resMe.status).toBe(401);
  });

  it("bloquea temporalmente con 429 y Retry-After tras 5 intentos fallidos y se desbloquea al restablecer clave", async () => {
    const { id, contrasenaTemporal } = await crearCuentaPrueba(
      "Camila Ortiz",
      "camila.bloqueo@ueec.edu.ec",
      "familiar"
    );

    for (let i = 0; i < 4; i += 1) {
      const resFallo = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          correo: "camila.bloqueo@ueec.edu.ec",
          contrasena: "ClaveIncorrecta"
        })
      });
      expect(resFallo.status).toBe(401);
    }

    const resQuintoExistente = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correo: "camila.bloqueo@ueec.edu.ec",
        contrasena: "ClaveIncorrecta"
      })
    });
    expect(resQuintoExistente.status).toBe(429);
    expect(
      Number(resQuintoExistente.headers.get("retry-after"))
    ).toBeGreaterThan(0);
    expect(resQuintoExistente.headers.get("set-cookie")).toBeNull();
    const cuerpoBloqueoExistente = (await resQuintoExistente.json()) as {
      error: string;
    };

    // Incluso con la contraseña correcta, permanece bloqueado.
    const resBloqueadoConClaveReal = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correo: "camila.bloqueo@ueec.edu.ec",
        contrasena: contrasenaTemporal
      })
    });
    expect(resBloqueadoConClaveReal.status).toBe(429);
    expect(resBloqueadoConClaveReal.headers.get("set-cookie")).toBeNull();

    // Correo inexistente produce exactamente el mismo 429 y mensaje genérico.
    for (let i = 0; i < 4; i += 1) {
      await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          correo: "fantasma.bloqueo@ueec.edu.ec",
          contrasena: "ClaveIncorrecta"
        })
      });
    }
    const resQuintoInexistente = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correo: "fantasma.bloqueo@ueec.edu.ec",
        contrasena: "ClaveIncorrecta"
      })
    });
    expect(resQuintoInexistente.status).toBe(429);
    const cuerpoBloqueoInexistente = (await resQuintoInexistente.json()) as {
      error: string;
    };
    expect(cuerpoBloqueoInexistente.error).toBe(cuerpoBloqueoExistente.error);

    // Si un administrador restablece la contraseña, el bloqueo se limpia.
    const resRestablecer = await fetch(
      `${baseUrl}/api/cuentas/${id}/restablecer`,
      {
        method: "POST",
        headers: { Cookie: cookieAdmin }
      }
    );
    expect(resRestablecer.status).toBe(200);
    const { contrasenaTemporal: nuevaClave } =
      (await resRestablecer.json()) as {
        contrasenaTemporal: string;
      };

    const resLoginDesbloqueado = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correo: "camila.bloqueo@ueec.edu.ec",
        contrasena: nuevaClave
      })
    });
    expect(resLoginDesbloqueado.status).toBe(200);
  });

  it("permite a una familia aceptar el consentimiento en /api/auth/consentimiento y actualiza /me", async () => {
    const resSinSesion = await fetch(`${baseUrl}/api/auth/consentimiento`, {
      method: "POST"
    });
    expect(resSinSesion.status).toBe(401);

    // Un administrador no debe aceptar consentimiento familiar
    const resAdmin = await fetch(`${baseUrl}/api/auth/consentimiento`, {
      method: "POST",
      headers: { Cookie: cookieAdmin }
    });
    expect(resAdmin.status).toBe(403);

    const { id, contrasenaTemporal } = await crearCuentaPrueba(
      "Familia Consentimiento",
      "familia.consentimiento@ueec.edu.ec",
      "familiar"
    );

    const resLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        correo: "familia.consentimiento@ueec.edu.ec",
        contrasena: contrasenaTemporal
      })
    });
    expect(resLogin.status).toBe(200);
    const cookieFamiliar = extraerCookieHeader(
      resLogin.headers.get("set-cookie")
    );
    expect(await resLogin.json()).toMatchObject({
      id,
      rol: "familiar",
      consentimientoAceptadoEn: null,
      debeAceptarConsentimiento: true
    });

    const resMeAntes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookieFamiliar }
    });
    expect(resMeAntes.status).toBe(200);
    expect(await resMeAntes.json()).toMatchObject({
      consentimientoAceptadoEn: null,
      debeAceptarConsentimiento: true
    });

    const resAceptar = await fetch(`${baseUrl}/api/auth/consentimiento`, {
      method: "POST",
      headers: { Cookie: cookieFamiliar }
    });
    expect(resAceptar.status).toBe(200);
    const usuarioAceptado = (await resAceptar.json()) as {
      consentimientoAceptadoEn: string | null;
      debeAceptarConsentimiento: boolean;
    };
    expect(usuarioAceptado.consentimientoAceptadoEn).toBeTruthy();
    expect(usuarioAceptado.debeAceptarConsentimiento).toBe(false);

    const resMeDespues = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Cookie: cookieFamiliar }
    });
    expect(resMeDespues.status).toBe(200);
    expect(await resMeDespues.json()).toMatchObject({
      consentimientoAceptadoEn: usuarioAceptado.consentimientoAceptadoEn,
      debeAceptarConsentimiento: false
    });

    // Segunda aceptación conserva la fecha original
    const resRepetir = await fetch(`${baseUrl}/api/auth/consentimiento`, {
      method: "POST",
      headers: { Cookie: cookieFamiliar }
    });
    expect(resRepetir.status).toBe(200);
    expect(await resRepetir.json()).toMatchObject({
      consentimientoAceptadoEn: usuarioAceptado.consentimientoAceptadoEn,
      debeAceptarConsentimiento: false
    });
  });
});
