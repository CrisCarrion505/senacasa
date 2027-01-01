import { describe, expect, it, vi } from 'vitest'
import { ErrorGrupos } from './grupo.ts'
import { crearServicioGruposApi } from './servicioGruposApi.ts'

function respuestaJson(cuerpo: unknown, estado = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('servicio de grupos de la API', () => {
  it('usa el método y la ruta de la API de grupos para cada acción', async () => {
    const fetchFalso = vi.fn(async () => respuestaJson({}))
    const servicio = crearServicioGruposApi('/api/grupos', fetchFalso)

    await servicio.listar()
    await servicio.crear({ nombre: 'Primero A', docenteId: 'doc-1', familiasIds: ['f1'] })
    await servicio.asignarDocente('g 1', 'doc-2')
    await servicio.asignarFamilias('g 1', ['f2', 'f3'])
    await servicio.quitarFamilia('g 1', 'f2')

    const llamadas = fetchFalso.mock.calls.map(([url, init]: unknown[]) => [
      url,
      (init as RequestInit).method,
      (init as RequestInit).body,
    ])
    expect(llamadas).toEqual([
      ['/api/grupos', undefined, undefined],
      ['/api/grupos', 'POST', '{"nombre":"Primero A","docenteId":"doc-1","familiasIds":["f1"]}'],
      ['/api/grupos/g%201/docente', 'PATCH', '{"docenteId":"doc-2"}'],
      ['/api/grupos/g%201/familias', 'POST', '{"familiasIds":["f2","f3"]}'],
      ['/api/grupos/g%201/familias/f2', 'DELETE', undefined],
    ])
  })

  it('convierte la respuesta de error de la API en ErrorGrupos', async () => {
    const servicio = crearServicioGruposApi(
      '/api/grupos',
      vi.fn(async () => respuestaJson({ error: "Ya existe un grupo con el nombre 'A'" }, 400)),
    )

    const promesa = servicio.crear({ nombre: 'A', docenteId: 'doc-1' })
    await expect(promesa).rejects.toBeInstanceOf(ErrorGrupos)
    await expect(promesa).rejects.toMatchObject({
      message: "Ya existe un grupo con el nombre 'A'",
      estado: 400,
      detalles: [],
    })
  })

  it('avisa cuando no hay conexión con el servidor', async () => {
    const servicio = crearServicioGruposApi(
      '/api/grupos',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )

    await expect(servicio.listar()).rejects.toMatchObject({
      message: 'No se pudo conectar con el servidor',
      estado: 0,
    })
  })
})
