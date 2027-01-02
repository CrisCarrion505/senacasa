import { describe, expect, it } from "vitest";
import { verificarContrasena } from "../dominio/seguridadContrasena.js";
import { RepositorioCuentaMemoria } from "../infraestructura/repositorioCuentaMemoria.js";
import {
  crearAdministradorInicial,
  ejecutarSeedAdministrador,
  ErrorConfiguracionAdministrador,
  SalidaSeed,
  VariablesAdministrador
} from "./administradorInicial.js";

const CLAVE = "ClaveSegura-2027";

const VARIABLES: VariablesAdministrador = {
  ADMIN_NOMBRE: "  Administración UEEC ",
  ADMIN_CORREO: " Admin@Ejemplo.com ",
  ADMIN_CLAVE: CLAVE
};

const OPCIONES = {
  generarId: () => "00000000-0000-4000-8000-000000000001",
  ahora: () => new Date("2027-01-01T12:00:00.000Z")
};

function crearSalida(): SalidaSeed & { mensajes: string[] } {
  const mensajes: string[] = [];
  return {
    mensajes,
    info: (mensaje) => mensajes.push(`info: ${mensaje}`),
    error: (mensaje) => mensajes.push(`error: ${mensaje}`)
  };
}

describe("crearAdministradorInicial", () => {
  it("crea el administrador con el rol, el correo normalizado y la clave hasheada", async () => {
    const repositorio = new RepositorioCuentaMemoria();

    const resultado = await crearAdministradorInicial(
      repositorio,
      VARIABLES,
      OPCIONES
    );

    expect(resultado).toEqual({
      estado: "creado",
      cuenta: {
        id: "00000000-0000-4000-8000-000000000001",
        nombre: "Administración UEEC",
        correo: "admin@ejemplo.com",
        rol: "administrador",
        activa: true,
        creadoEn: "2027-01-01T12:00:00.000Z",
        actualizadoEn: "2027-01-01T12:00:00.000Z"
      }
    });

    const guardada = await repositorio.obtenerPorCorreo("admin@ejemplo.com");
    expect(guardada?.debeCambiarClave).toBe(false);
    expect(guardada?.contrasenaHash).not.toContain(CLAVE);
    expect(verificarContrasena(CLAVE, guardada?.contrasenaHash ?? "")).toBe(
      true
    );
  });

  it("no duplica ni modifica la cuenta si el correo ya existe", async () => {
    const repositorio = new RepositorioCuentaMemoria();
    await crearAdministradorInicial(repositorio, VARIABLES, OPCIONES);
    const antes = await repositorio.obtenerPorCorreo("admin@ejemplo.com");

    const resultado = await crearAdministradorInicial(
      repositorio,
      {
        ADMIN_NOMBRE: "Otro nombre",
        ADMIN_CORREO: "ADMIN@ejemplo.com",
        ADMIN_CLAVE: "OtraClaveMuyLarga"
      },
      { generarId: () => "00000000-0000-4000-8000-000000000002" }
    );

    expect(resultado.estado).toBe("ya_existe");
    expect(resultado.cuenta.nombre).toBe("Administración UEEC");
    expect(await repositorio.listar()).toHaveLength(1);
    expect(await repositorio.obtenerPorCorreo("admin@ejemplo.com")).toEqual(
      antes
    );
  });

  it("rechaza un correo con formato inválido", async () => {
    const repositorio = new RepositorioCuentaMemoria();

    await expect(
      crearAdministradorInicial(repositorio, {
        ...VARIABLES,
        ADMIN_CORREO: "admin-sin-arroba"
      })
    ).rejects.toThrow("El correo no tiene un formato válido");
    expect(await repositorio.listar()).toHaveLength(0);
  });

  it("rechaza una clave de menos de 12 caracteres", async () => {
    const repositorio = new RepositorioCuentaMemoria();

    await expect(
      crearAdministradorInicial(repositorio, {
        ...VARIABLES,
        ADMIN_CLAVE: "Corta-2027"
      })
    ).rejects.toThrow(
      new ErrorConfiguracionAdministrador(
        "ADMIN_CLAVE debe tener al menos 12 caracteres"
      )
    );
    expect(await repositorio.listar()).toHaveLength(0);
  });

  it("indica todas las variables que faltan o están vacías", async () => {
    await expect(
      crearAdministradorInicial(new RepositorioCuentaMemoria(), {
        ADMIN_NOMBRE: "   ",
        ADMIN_CLAVE: CLAVE
      })
    ).rejects.toThrow(
      "Faltan variables de entorno: ADMIN_NOMBRE, ADMIN_CORREO"
    );
  });
});

describe("ejecutarSeedAdministrador", () => {
  it("avisa que creó el administrador, devuelve 0 y no muestra la clave", async () => {
    const salida = crearSalida();

    const codigo = await ejecutarSeedAdministrador(
      new RepositorioCuentaMemoria(),
      VARIABLES,
      salida,
      OPCIONES
    );

    expect(codigo).toBe(0);
    expect(salida.mensajes).toEqual([
      "info: Administrador creado: Administración UEEC <admin@ejemplo.com>"
    ]);
    expect(salida.mensajes.join("\n")).not.toContain(CLAVE);
  });

  it("avisa que ya existe y devuelve 0", async () => {
    const repositorio = new RepositorioCuentaMemoria();
    await crearAdministradorInicial(repositorio, VARIABLES, OPCIONES);
    const salida = crearSalida();

    const codigo = await ejecutarSeedAdministrador(
      repositorio,
      VARIABLES,
      salida
    );

    expect(codigo).toBe(0);
    expect(salida.mensajes).toEqual([
      "info: El administrador ya existe: admin@ejemplo.com. No se modificó la cuenta."
    ]);
  });

  it("devuelve 1 con un mensaje claro si la configuración no es válida, sin mostrar la clave", async () => {
    const claveCorta = "Corta-2027";
    const salida = crearSalida();

    const codigo = await ejecutarSeedAdministrador(
      new RepositorioCuentaMemoria(),
      { ...VARIABLES, ADMIN_CLAVE: claveCorta },
      salida
    );

    expect(codigo).toBe(1);
    expect(salida.mensajes).toEqual([
      "error: No se creó el administrador: ADMIN_CLAVE debe tener al menos 12 caracteres"
    ]);
    expect(salida.mensajes.join("\n")).not.toContain(claveCorta);
  });

  it("devuelve 1 con el error del dominio si el correo no es válido", async () => {
    const salida = crearSalida();

    const codigo = await ejecutarSeedAdministrador(
      new RepositorioCuentaMemoria(),
      { ...VARIABLES, ADMIN_CORREO: "admin@" },
      salida
    );

    expect(codigo).toBe(1);
    expect(salida.mensajes).toEqual([
      "error: No se creó el administrador: El correo no tiene un formato válido"
    ]);
  });

  it("devuelve 1 si falla el repositorio, sin mostrar la clave", async () => {
    const repositorio = new RepositorioCuentaMemoria();
    repositorio.obtenerPorCorreo = async () => {
      throw new Error("conexión rechazada");
    };
    const salida = crearSalida();

    const codigo = await ejecutarSeedAdministrador(
      repositorio,
      VARIABLES,
      salida
    );

    expect(codigo).toBe(1);
    expect(salida.mensajes).toEqual([
      "error: Error inesperado al crear el administrador: conexión rechazada"
    ]);
    expect(salida.mensajes.join("\n")).not.toContain(CLAVE);
  });

  it("también informa errores que no son instancias de Error", async () => {
    const repositorio = new RepositorioCuentaMemoria();
    repositorio.obtenerPorCorreo = () => Promise.reject("sin conexión");
    const salida = crearSalida();

    const codigo = await ejecutarSeedAdministrador(
      repositorio,
      VARIABLES,
      salida
    );

    expect(codigo).toBe(1);
    expect(salida.mensajes).toEqual([
      "error: Error inesperado al crear el administrador: sin conexión"
    ]);
  });
});
