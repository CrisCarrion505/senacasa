import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  asignarDocenteAGrupo,
  asignarFamiliasAGrupo,
  crearEntidadGrupo,
  ErrorDominioGrupo,
  Grupo,
  GrupoNoEncontradoError,
  quitarFamiliaDeGrupo,
  RepositorioGrupo
} from "../dominio/grupo.js";

export const esquemaCrearGrupo = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, "El nombre del grupo es obligatorio")
    .max(100, "El nombre del grupo no puede superar los 100 caracteres"),
  descripcion: z
    .string()
    .trim()
    .max(500, "La descripción no puede superar los 500 caracteres")
    .optional(),
  docenteId: z
    .string()
    .trim()
    .min(1, "El identificador del docente no puede estar vacío")
    .nullable()
    .optional(),
  familiasIds: z
    .array(
      z.string().trim().min(1, "Cada familiaId debe ser un texto no vacío")
    )
    .optional()
});

export const esquemaAsignarDocente = z.object({
  docenteId: z
    .string()
    .trim()
    .min(1, "El identificador del docente es obligatorio")
});

export const esquemaAsignarFamilias = z.object({
  familiasIds: z
    .array(
      z.string().trim().min(1, "Cada familiaId debe ser un texto no vacío")
    )
    .min(1, "Debe enviar al menos una familia")
});

export class GrupoServicio {
  constructor(private readonly repositorio: RepositorioGrupo) {}

  async crearGrupo(entrada: unknown): Promise<Grupo> {
    const datos = esquemaCrearGrupo.parse(entrada);

    const yaExiste = await this.repositorio.existePorNombre(datos.nombre);
    if (yaExiste) {
      throw new ErrorDominioGrupo(
        `Ya existe un grupo con el nombre '${datos.nombre}'`
      );
    }

    const grupo = crearEntidadGrupo(randomUUID(), datos);
    return this.repositorio.guardar(grupo);
  }

  async listarGrupos(): Promise<Grupo[]> {
    return this.repositorio.listar();
  }

  async obtenerGrupoPorId(grupoId: string): Promise<Grupo> {
    const grupo = await this.repositorio.obtenerPorId(grupoId);
    if (!grupo) {
      throw new GrupoNoEncontradoError(grupoId);
    }
    return grupo;
  }

  async asignarDocente(grupoId: string, entrada: unknown): Promise<Grupo> {
    const { docenteId } = esquemaAsignarDocente.parse(entrada);
    const grupo = await this.obtenerGrupoPorId(grupoId);
    const actualizado = asignarDocenteAGrupo(grupo, docenteId);
    return this.repositorio.guardar(actualizado);
  }

  async asignarFamilias(grupoId: string, entrada: unknown): Promise<Grupo> {
    const { familiasIds } = esquemaAsignarFamilias.parse(entrada);
    const grupo = await this.obtenerGrupoPorId(grupoId);
    const actualizado = asignarFamiliasAGrupo(grupo, familiasIds);
    return this.repositorio.guardar(actualizado);
  }

  async quitarFamilia(grupoId: string, familiaId: string): Promise<Grupo> {
    const grupo = await this.obtenerGrupoPorId(grupoId);
    const actualizado = quitarFamiliaDeGrupo(grupo, familiaId);
    return this.repositorio.guardar(actualizado);
  }
}
