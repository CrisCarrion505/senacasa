import { EstadoSena, RepositorioSena } from "../dominio/sena.js";

/** Guarda señas de prueba en la unidad. El id es la palabra en minúsculas. */
export async function crearSenas(
  repositorio: RepositorioSena,
  unidadId: string,
  palabras: string[],
  estado: EstadoSena = "PUBLICADA"
): Promise<string[]> {
  const marcaTiempo = "2026-12-30T12:00:00.000Z";
  const ids: string[] = [];
  for (const palabra of palabras) {
    const id = palabra.toLowerCase();
    await repositorio.crear({
      id,
      unidadId,
      palabra,
      descripcion: `Seña de ${palabra}`,
      estado,
      video: { archivo: `${id}.mp4`, tamanoBytes: 1000, duracionMs: 3000 },
      validacion:
        estado === "BORRADOR"
          ? null
          : { validador: "Rosa Vega", fecha: "2026-12-30" },
      creadoEn: marcaTiempo,
      actualizadoEn: marcaTiempo
    });
    ids.push(id);
  }
  return ids;
}
