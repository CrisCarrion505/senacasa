import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  esReordenamientoCompleto,
  OrdenInvalidoError
} from "../dominio/orden.js";
import {
  crearEntidadUnidad,
  LARGO_MAXIMO_NOMBRE_UNIDAD,
  RepositorioUnidad,
  Unidad
} from "../dominio/unidad.js";
import { esquemaIds, esquemaTexto } from "./esquemas.js";

const MENSAJE_ORDEN = "Envía todas las unidades, una sola vez cada una";

export const esquemaCrearUnidad = z.object({
  nombre: esquemaTexto("El nombre de la unidad", LARGO_MAXIMO_NOMBRE_UNIDAD)
});

export const esquemaReordenarUnidades = z.object({
  unidadesIds: esquemaIds(MENSAJE_ORDEN)
});

export interface ResultadoListarUnidades {
  total: number;
  unidades: Unidad[];
}

export class UnidadServicio {
  constructor(private readonly repositorioUnidad: RepositorioUnidad) {}

  async crearUnidad(entrada: unknown): Promise<Unidad> {
    const { nombre } = esquemaCrearUnidad.parse(entrada);
    return this.repositorioUnidad.crear(
      crearEntidadUnidad(randomUUID(), nombre)
    );
  }

  async listarUnidades(): Promise<ResultadoListarUnidades> {
    const unidades = await this.repositorioUnidad.listar();
    return { total: unidades.length, unidades };
  }

  async reordenarUnidades(entrada: unknown): Promise<ResultadoListarUnidades> {
    const { unidadesIds } = esquemaReordenarUnidades.parse(entrada);
    const { unidades } = await this.listarUnidades();
    const actuales = unidades.map((unidad) => unidad.id);
    if (!esReordenamientoCompleto(unidadesIds, actuales)) {
      throw new OrdenInvalidoError("unidadesIds", MENSAJE_ORDEN);
    }
    await this.repositorioUnidad.reordenar(unidadesIds);
    return this.listarUnidades();
  }
}
