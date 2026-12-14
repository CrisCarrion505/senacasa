export interface Grupo {
  id: string;
  nombre: string;
  descripcion: string;
  docenteId: string | null;
  familiasIds: string[];
  creadoEn: string;
  actualizadoEn: string;
}

export interface DatosCrearGrupo {
  nombre: string;
  descripcion?: string;
  docenteId?: string | null;
  familiasIds?: string[];
}

export interface RepositorioGrupo {
  guardar(grupo: Grupo): Promise<Grupo>;
  obtenerPorId(id: string): Promise<Grupo | null>;
  listar(): Promise<Grupo[]>;
  existePorNombre(nombre: string): Promise<boolean>;
}

export class ErrorDominioGrupo extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorDominioGrupo";
  }
}

export class GrupoNoEncontradoError extends Error {
  constructor(id: string) {
    super(`Grupo con id '${id}' no encontrado`);
    this.name = "GrupoNoEncontradoError";
  }
}

function normalizarListaIds(ids: string[], etiqueta: string): string[] {
  const resultado: string[] = [];
  const vistos = new Set<string>();

  for (const rawId of ids) {
    const idLimpio = rawId.trim();
    if (!idLimpio) {
      throw new ErrorDominioGrupo(
        `Cada ${etiqueta} debe ser un identificador válido`
      );
    }
    if (!vistos.has(idLimpio)) {
      vistos.add(idLimpio);
      resultado.push(idLimpio);
    }
  }

  return resultado;
}

export function crearEntidadGrupo(
  id: string,
  datos: DatosCrearGrupo,
  ahora: Date = new Date()
): Grupo {
  const idLimpio = id.trim();
  if (!idLimpio) {
    throw new ErrorDominioGrupo("El id del grupo es obligatorio");
  }

  const nombre = datos.nombre.trim();
  if (!nombre) {
    throw new ErrorDominioGrupo("El nombre del grupo es obligatorio");
  }
  if (nombre.length > 100) {
    throw new ErrorDominioGrupo(
      "El nombre del grupo no puede superar los 100 caracteres"
    );
  }

  const descripcion = (datos.descripcion ?? "").trim();
  if (descripcion.length > 500) {
    throw new ErrorDominioGrupo(
      "La descripción del grupo no puede superar los 500 caracteres"
    );
  }

  let docenteId: string | null = null;
  if (datos.docenteId !== undefined && datos.docenteId !== null) {
    const docenteLimpio = datos.docenteId.trim();
    if (!docenteLimpio) {
      throw new ErrorDominioGrupo(
        "El identificador del docente no puede estar vacío"
      );
    }
    docenteId = docenteLimpio;
  }

  const familiasIds = datos.familiasIds
    ? normalizarListaIds(datos.familiasIds, "familiaId")
    : [];

  const marcaTiempo = ahora.toISOString();

  return {
    id: idLimpio,
    nombre,
    descripcion,
    docenteId,
    familiasIds,
    creadoEn: marcaTiempo,
    actualizadoEn: marcaTiempo
  };
}

export function asignarDocenteAGrupo(
  grupo: Grupo,
  docenteId: string,
  ahora: Date = new Date()
): Grupo {
  const docenteLimpio = docenteId.trim();
  if (!docenteLimpio) {
    throw new ErrorDominioGrupo("El identificador del docente es obligatorio");
  }

  return {
    ...grupo,
    docenteId: docenteLimpio,
    familiasIds: [...grupo.familiasIds],
    actualizadoEn: ahora.toISOString()
  };
}

export function asignarFamiliasAGrupo(
  grupo: Grupo,
  familiasIds: string[],
  ahora: Date = new Date()
): Grupo {
  if (familiasIds.length === 0) {
    throw new ErrorDominioGrupo(
      "Debe proporcionar al menos una familia para asignar"
    );
  }

  const nuevasFamilias = normalizarListaIds(familiasIds, "familiaId");
  const combinadas = normalizarListaIds(
    [...grupo.familiasIds, ...nuevasFamilias],
    "familiaId"
  );

  return {
    ...grupo,
    familiasIds: combinadas,
    actualizadoEn: ahora.toISOString()
  };
}

export function quitarFamiliaDeGrupo(
  grupo: Grupo,
  familiaId: string,
  ahora: Date = new Date()
): Grupo {
  const familiaLimpia = familiaId.trim();
  if (!familiaLimpia) {
    throw new ErrorDominioGrupo(
      "El identificador de la familia es obligatorio"
    );
  }

  if (!grupo.familiasIds.includes(familiaLimpia)) {
    throw new ErrorDominioGrupo(
      `La familia '${familiaLimpia}' no está asignada al grupo '${grupo.id}'`
    );
  }

  return {
    ...grupo,
    familiasIds: grupo.familiasIds.filter((id) => id !== familiaLimpia),
    actualizadoEn: ahora.toISOString()
  };
}
