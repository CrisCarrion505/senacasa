import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { DemasiadosIntentosError } from "../dominio/bloqueoLogin.js";
import {
  CredencialesInvalidasError,
  CuentaDesactivadaError,
  DURACION_SESION_MS,
  SesionNoValidaError
} from "../dominio/sesion.js";
import { hashearTokenSesion } from "../dominio/seguridadSesion.js";
import { RepositorioBloqueoLoginMemoria } from "../infraestructura/repositorioBloqueoLoginMemoria.js";
import { RepositorioCuentaMemoria } from "../infraestructura/repositorioCuentaMemoria.js";
import { RepositorioSesionMemoria } from "../infraestructura/repositorioSesionMemoria.js";
import { AutenticacionServicio } from "./autenticacionServicio.js";
import { ControladorBloqueoLogin } from "./controladorBloqueoLogin.js";
import { CuentaServicio } from "./cuentaServicio.js";

describe("AutenticacionServicio", () => {
  it("inicia sesión con credenciales válidas, guarda solo el hash del token y consulta /me", async () => {
    const repoCuentas = new RepositorioCuentaMemoria();
    const repoSesiones = new RepositorioSesionMemoria();
    const cuentaServicio = new CuentaServicio(repoCuentas, {
      generarContrasena: () => "ClaveSegura26"
    });
    const ahora = new Date("2026-12-27T08:00:00.000Z");
    const authServicio = new AutenticacionServicio(repoCuentas, repoSesiones, {
      ahora: () => ahora
    });

    const { cuenta } = await cuentaServicio.crearCuenta({
      nombre: "Carlos Mendoza",
      correo: "carlos@ueec.edu.ec",
      rol: "familiar"
    });

    const resultado = await authServicio.iniciarSesion({
      correo: "  CARLOS@UEEC.EDU.EC ",
      contrasena: "ClaveSegura26"
    });

    expect(resultado.duracionMs).toBe(DURACION_SESION_MS);
    expect(resultado.expiraEn).toBe("2026-12-27T16:00:00.000Z");
    expect(resultado.usuario).toEqual({
      id: cuenta.id,
      nombre: "Carlos Mendoza",
      rol: "familiar",
      debeCambiarClave: true,
      consentimientoAceptadoEn: null,
      debeAceptarConsentimiento: true
    });

    // Verifica que en persistencia se almacena el hash y no el token en claro.
    expect(await repoSesiones.obtenerPorTokenHash(resultado.token)).toBeNull();
    const sesionGuardada = await repoSesiones.obtenerPorTokenHash(
      hashearTokenSesion(resultado.token)
    );
    expect(sesionGuardada?.usuarioId).toBe(cuenta.id);

    const autenticado = await authServicio.obtenerUsuarioAutenticado(
      resultado.token
    );
    expect(autenticado).toEqual(resultado.usuario);
  });

  it("devuelve el mismo mensaje genérico si el correo no existe o la contraseña no coincide", async () => {
    const repoCuentas = new RepositorioCuentaMemoria();
    const repoSesiones = new RepositorioSesionMemoria();
    const cuentaServicio = new CuentaServicio(repoCuentas, {
      generarContrasena: () => "ClaveCorrecta9"
    });
    const authServicio = new AutenticacionServicio(repoCuentas, repoSesiones);

    await cuentaServicio.crearCuenta({
      nombre: "Lucía",
      correo: "lucia@ueec.edu.ec",
      rol: "docente"
    });

    let errorCorreoInexistente: unknown;
    try {
      await authServicio.iniciarSesion({
        correo: "nadie@ueec.edu.ec",
        contrasena: "ClaveCorrecta9"
      });
    } catch (error) {
      errorCorreoInexistente = error;
    }

    let errorClaveIncorrecta: unknown;
    try {
      await authServicio.iniciarSesion({
        correo: "lucia@ueec.edu.ec",
        contrasena: "OtraClave99"
      });
    } catch (error) {
      errorClaveIncorrecta = error;
    }

    expect(errorCorreoInexistente).toBeInstanceOf(CredencialesInvalidasError);
    expect(errorClaveIncorrecta).toBeInstanceOf(CredencialesInvalidasError);
    expect((errorCorreoInexistente as Error).message).toBe(
      (errorClaveIncorrecta as Error).message
    );
  });

  it("impide el acceso a cuentas desactivadas sin revelar estado si la clave falla", async () => {
    const repoCuentas = new RepositorioCuentaMemoria();
    const repoSesiones = new RepositorioSesionMemoria();
    const cuentaServicio = new CuentaServicio(repoCuentas, {
      generarContrasena: () => "ClaveAdmin26"
    });
    const authServicio = new AutenticacionServicio(repoCuentas, repoSesiones);

    const { cuenta } = await cuentaServicio.crearCuenta({
      nombre: "Admin",
      correo: "admin@ueec.edu.ec",
      rol: "administrador"
    });
    await cuentaServicio.cambiarEstado(cuenta.id, { activa: false });

    await expect(
      authServicio.iniciarSesion({
        correo: "admin@ueec.edu.ec",
        contrasena: "ClaveIncorrecta"
      })
    ).rejects.toThrow(CredencialesInvalidasError);

    await expect(
      authServicio.iniciarSesion({
        correo: "admin@ueec.edu.ec",
        contrasena: "ClaveAdmin26"
      })
    ).rejects.toThrow(CuentaDesactivadaError);
  });

  it("invalida sesiones expiradas, cerradas o pertenecientes a cuentas desactivadas", async () => {
    const repoCuentas = new RepositorioCuentaMemoria();
    const repoSesiones = new RepositorioSesionMemoria();
    const cuentaServicio = new CuentaServicio(repoCuentas, {
      generarContrasena: () => "ClaveValida26"
    });

    let reloj = new Date("2026-12-27T08:00:00.000Z");
    const authServicio = new AutenticacionServicio(repoCuentas, repoSesiones, {
      ahora: () => reloj
    });

    const { cuenta } = await cuentaServicio.crearCuenta({
      nombre: "Docente",
      correo: "docente@ueec.edu.ec",
      rol: "docente"
    });

    // 1. Expiración después de 8 horas
    const sesion1 = await authServicio.iniciarSesion({
      correo: "docente@ueec.edu.ec",
      contrasena: "ClaveValida26"
    });
    reloj = new Date("2026-12-27T16:00:00.000Z");
    await expect(
      authServicio.obtenerUsuarioAutenticado(sesion1.token)
    ).rejects.toThrow(SesionNoValidaError);
    expect(
      await repoSesiones.obtenerPorTokenHash(hashearTokenSesion(sesion1.token))
    ).toBeNull();

    // 2. Cierre de sesión
    const sesion2 = await authServicio.iniciarSesion({
      correo: "docente@ueec.edu.ec",
      contrasena: "ClaveValida26"
    });
    await authServicio.cerrarSesion(sesion2.token);
    await expect(
      authServicio.obtenerUsuarioAutenticado(sesion2.token)
    ).rejects.toThrow(SesionNoValidaError);

    // Cerrar sesión sin token es idempotente
    await expect(authServicio.cerrarSesion(undefined)).resolves.toBeUndefined();
    await expect(authServicio.cerrarSesion("   ")).resolves.toBeUndefined();

    // 3. Cuenta desactivada después de haber iniciado sesión
    const sesion3 = await authServicio.iniciarSesion({
      correo: "docente@ueec.edu.ec",
      contrasena: "ClaveValida26"
    });
    await cuentaServicio.cambiarEstado(cuenta.id, { activa: false });
    await expect(
      authServicio.obtenerUsuarioAutenticado(sesion3.token)
    ).rejects.toThrow(SesionNoValidaError);
    expect(
      await repoSesiones.obtenerPorTokenHash(hashearTokenSesion(sesion3.token))
    ).toBeNull();
  });

  it("valida entrada con Zod y rechaza tokens vacíos o desconocidos", async () => {
    const authServicio = new AutenticacionServicio(
      new RepositorioCuentaMemoria(),
      new RepositorioSesionMemoria()
    );

    await expect(
      authServicio.iniciarSesion({ correo: "", contrasena: "" })
    ).rejects.toThrow(ZodError);

    await expect(
      authServicio.obtenerUsuarioAutenticado(undefined)
    ).rejects.toThrow(SesionNoValidaError);

    await expect(
      authServicio.obtenerUsuarioAutenticado("token-inexistente")
    ).rejects.toThrow(SesionNoValidaError);
  });

  it("bloquea temporalmente tras 5 intentos fallidos en 15 min sin revelar si el correo existe", async () => {
    const repoCuentas = new RepositorioCuentaMemoria();
    const repoSesiones = new RepositorioSesionMemoria();
    const repoBloqueos = new RepositorioBloqueoLoginMemoria();
    const cuentaServicio = new CuentaServicio(repoCuentas, {
      generarContrasena: () => "ClaveValida26"
    });

    let reloj = new Date("2026-12-27T09:00:00.000Z");
    const politicaBloqueo = new ControladorBloqueoLogin(repoBloqueos);
    const authServicio = new AutenticacionServicio(repoCuentas, repoSesiones, {
      ahora: () => reloj,
      politicaBloqueo
    });

    await cuentaServicio.crearCuenta({
      nombre: "Rosa",
      correo: "rosa@ueec.edu.ec",
      rol: "familiar"
    });

    // 4 fallos + 1.º al 5.º en correo existente
    for (let i = 0; i < 4; i += 1) {
      await expect(
        authServicio.iniciarSesion({
          correo: "rosa@ueec.edu.ec",
          contrasena: "Mala"
        })
      ).rejects.toThrow(CredencialesInvalidasError);
    }

    let errorExistente: unknown;
    try {
      await authServicio.iniciarSesion({
        correo: "rosa@ueec.edu.ec",
        contrasena: "Mala"
      });
    } catch (error) {
      errorExistente = error;
    }

    // Mismo flujo para correo inexistente: mismo error y mensaje genérico
    for (let i = 0; i < 4; i += 1) {
      await expect(
        authServicio.iniciarSesion({
          correo: "noexiste@ueec.edu.ec",
          contrasena: "Mala"
        })
      ).rejects.toThrow(CredencialesInvalidasError);
    }

    let errorInexistente: unknown;
    try {
      await authServicio.iniciarSesion({
        correo: "noexiste@ueec.edu.ec",
        contrasena: "Mala"
      });
    } catch (error) {
      errorInexistente = error;
    }

    expect(errorExistente).toBeInstanceOf(DemasiadosIntentosError);
    expect(errorInexistente).toBeInstanceOf(DemasiadosIntentosError);
    expect((errorExistente as Error).message).toBe(
      (errorInexistente as Error).message
    );

    // Durante el bloqueo, incluso con la contraseña correcta se rechaza
    reloj = new Date("2026-12-27T09:10:00.000Z");
    await expect(
      authServicio.iniciarSesion({
        correo: "rosa@ueec.edu.ec",
        contrasena: "ClaveValida26"
      })
    ).rejects.toThrow(DemasiadosIntentosError);

    // Tras 15 min el bloqueo expira y el ingreso exitoso reinicia el contador
    reloj = new Date("2026-12-27T09:15:00.000Z");
    const loginExitoso = await authServicio.iniciarSesion({
      correo: "rosa@ueec.edu.ec",
      contrasena: "ClaveValida26"
    });
    expect(loginExitoso.usuario.nombre).toBe("Rosa");

    // 3 fallos seguidos de 1 acierto reinician la cuenta de fallos
    for (let i = 0; i < 3; i += 1) {
      await expect(
        authServicio.iniciarSesion({
          correo: "rosa@ueec.edu.ec",
          contrasena: "Mala"
        })
      ).rejects.toThrow(CredencialesInvalidasError);
    }
    await expect(
      authServicio.iniciarSesion({
        correo: "rosa@ueec.edu.ec",
        contrasena: "ClaveValida26"
      })
    ).resolves.toMatchObject({ usuario: { nombre: "Rosa" } });
    expect(await repoBloqueos.obtenerPorCorreo("rosa@ueec.edu.ec")).toBeNull();
  });
});
