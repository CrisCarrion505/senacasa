import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import {
  ApodoDuplicadoError,
  LimitePerfilesAlcanzadoError,
  MAX_PERFILES_POR_CUENTA,
  PerfilNoEncontradoError
} from "../dominio/perfil.js";
import { RepositorioPerfilMemoria } from "../infraestructura/repositorioPerfilMemoria.js";
import { PerfilServicio } from "./perfilServicio.js";

describe("PerfilServicio", () => {
  it("crea, lista, edita y elimina perfiles de una cuenta familiar", async () => {
    const repo = new RepositorioPerfilMemoria();
    const servicio = new PerfilServicio(repo);

    const creado = await servicio.crearPerfil("cuenta-1", {
      apodo: "  Sofía  ",
      avatar: "buho"
    });
    expect(creado).toMatchObject({
      cuentaId: "cuenta-1",
      apodo: "Sofía",
      avatar: "buho"
    });

    const listado = await servicio.listarPerfiles("cuenta-1");
    expect(listado.total).toBe(1);
    expect(listado.limite).toBe(MAX_PERFILES_POR_CUENTA);
    expect(listado.perfiles[0].id).toBe(creado.id);

    const editado = await servicio.editarPerfil("cuenta-1", creado.id, {
      apodo: "Sofía",
      avatar: "zorro"
    });
    expect(editado.avatar).toBe("zorro");

    const editadoSoloAvatar = await servicio.editarPerfil(
      "cuenta-1",
      creado.id,
      { avatar: "oso" }
    );
    expect(editadoSoloAvatar.avatar).toBe("oso");

    await servicio.eliminarPerfil("cuenta-1", creado.id);
    const trasEliminar = await servicio.listarPerfiles("cuenta-1");
    expect(trasEliminar.total).toBe(0);
  });

  it("impide superar 6 perfiles por cuenta y rechaza apodos duplicados en la misma cuenta", async () => {
    const repo = new RepositorioPerfilMemoria();
    const servicio = new PerfilServicio(repo);

    const primero = await servicio.crearPerfil("cuenta-1", {
      apodo: "Sofía",
      avatar: "buho"
    });

    // Duplicado en la misma cuenta sin distinguir mayúsculas ni tildes
    await expect(
      servicio.crearPerfil("cuenta-1", { apodo: "SOFIA", avatar: "oso" })
    ).rejects.toThrow(ApodoDuplicadoError);

    // Otra cuenta sí puede usar el mismo apodo
    const enOtraCuenta = await servicio.crearPerfil("cuenta-2", {
      apodo: "Sofía",
      avatar: "gato"
    });
    expect(enOtraCuenta.cuentaId).toBe("cuenta-2");

    // Crear 5 más hasta completar el máximo de 6 en cuenta-1
    for (let i = 2; i <= MAX_PERFILES_POR_CUENTA; i += 1) {
      await servicio.crearPerfil("cuenta-1", {
        apodo: `Perfil ${i}`,
        avatar: "oso"
      });
    }

    // El 7.º perfil falla con LimitePerfilesAlcanzadoError
    await expect(
      servicio.crearPerfil("cuenta-1", { apodo: "Perfil 7", avatar: "zorro" })
    ).rejects.toThrow(LimitePerfilesAlcanzadoError);

    // Editar hacia el apodo de otro perfil de la misma cuenta falla
    await expect(
      servicio.editarPerfil("cuenta-1", primero.id, { apodo: "perfil 2" })
    ).rejects.toThrow(ApodoDuplicadoError);
  });

  it("aísla perfiles entre cuentas y rechaza datos inválidos o campos sensibles extra", async () => {
    const repo = new RepositorioPerfilMemoria();
    const servicio = new PerfilServicio(repo);

    const perfilAjeno = await servicio.crearPerfil("cuenta-A", {
      apodo: "Estrella",
      avatar: "sol"
    });

    await expect(
      servicio.editarPerfil("cuenta-B", perfilAjeno.id, { avatar: "luna" })
    ).rejects.toThrow(PerfilNoEncontradoError);

    await expect(
      servicio.eliminarPerfil("cuenta-B", perfilAjeno.id)
    ).rejects.toThrow(PerfilNoEncontradoError);

    await expect(
      servicio.eliminarPerfil("cuenta-A", "inexistente")
    ).rejects.toThrow(PerfilNoEncontradoError);

    // Rechaza campos sensibles no permitidos (nombreReal, edad, salud)
    await expect(
      servicio.crearPerfil("cuenta-A", {
        apodo: "Luna",
        avatar: "gato",
        edad: 8,
        salud: "sordera"
      })
    ).rejects.toThrow(ZodError);

    await expect(
      servicio.editarPerfil("cuenta-A", perfilAjeno.id, {})
    ).rejects.toThrow(ZodError);
  });
});
