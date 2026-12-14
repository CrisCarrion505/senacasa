import { describe, it, expect, beforeEach } from "vitest";
import { ZodError } from "zod";
import { GrupoServicio } from "./grupoServicio.js";
import { ErrorDominioGrupo, GrupoNoEncontradoError } from "../dominio/grupo.js";
import { RepositorioGrupoMemoria } from "../infraestructura/repositorioGrupoMemoria.js";

describe("Servicio de aplicación GrupoServicio", () => {
  let servicio: GrupoServicio;

  beforeEach(() => {
    servicio = new GrupoServicio(new RepositorioGrupoMemoria());
  });

  it("Debe crear y listar grupos correctamente", async () => {
    const creado = await servicio.crearGrupo({
      nombre: "Grupo Nivel 1",
      descripcion: "Familias principiantes",
      docenteId: "doc-1",
      familiasIds: ["fam-1", "fam-2"]
    });

    expect(creado.id).toBeTruthy();
    expect(creado.nombre).toBe("Grupo Nivel 1");
    expect(creado.docenteId).toBe("doc-1");
    expect(creado.familiasIds).toEqual(["fam-1", "fam-2"]);

    const listado = await servicio.listarGrupos();
    expect(listado).toHaveLength(1);
    expect(listado[0]?.id).toBe(creado.id);
  });

  it("Debe rechazar nombres duplicados sin importar mayúsculas", async () => {
    await servicio.crearGrupo({ nombre: "Grupo Mañana" });

    await expect(
      servicio.crearGrupo({ nombre: "grupo mañana" })
    ).rejects.toThrow(ErrorDominioGrupo);
  });

  it("Debe validar los datos de entrada con Zod", async () => {
    await expect(servicio.crearGrupo({ nombre: "" })).rejects.toThrow(ZodError);
    await expect(
      servicio.asignarDocente("id", { docenteId: "" })
    ).rejects.toThrow(ZodError);
    await expect(
      servicio.asignarFamilias("id", { familiasIds: [] })
    ).rejects.toThrow(ZodError);
  });

  it("Debe asignar docente y familias a un grupo existente", async () => {
    const grupo = await servicio.crearGrupo({ nombre: "Grupo Tarde" });

    const conDocente = await servicio.asignarDocente(grupo.id, {
      docenteId: "doc-42"
    });
    expect(conDocente.docenteId).toBe("doc-42");

    const conFamilias = await servicio.asignarFamilias(grupo.id, {
      familiasIds: ["fam-10", "fam-20"]
    });
    expect(conFamilias.familiasIds).toEqual(["fam-10", "fam-20"]);

    const conMasFamilias = await servicio.asignarFamilias(grupo.id, {
      familiasIds: ["fam-20", "fam-30"]
    });
    expect(conMasFamilias.familiasIds).toEqual(["fam-10", "fam-20", "fam-30"]);
  });

  it("Debe quitar una familia asignada de un grupo", async () => {
    const grupo = await servicio.crearGrupo({
      nombre: "Grupo Noche",
      familiasIds: ["fam-1", "fam-2"]
    });

    const actualizado = await servicio.quitarFamilia(grupo.id, "fam-1");
    expect(actualizado.familiasIds).toEqual(["fam-2"]);
  });

  it("Debe lanzar GrupoNoEncontradoError si el grupo no existe", async () => {
    await expect(servicio.obtenerGrupoPorId("inexistente")).rejects.toThrow(
      GrupoNoEncontradoError
    );
    await expect(
      servicio.asignarDocente("inexistente", { docenteId: "doc-1" })
    ).rejects.toThrow(GrupoNoEncontradoError);
    await expect(
      servicio.asignarFamilias("inexistente", { familiasIds: ["fam-1"] })
    ).rejects.toThrow(GrupoNoEncontradoError);
    await expect(
      servicio.quitarFamilia("inexistente", "fam-1")
    ).rejects.toThrow(GrupoNoEncontradoError);
  });
});
