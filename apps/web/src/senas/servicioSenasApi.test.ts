import { describe, expect, it, vi } from 'vitest'
import { crearServicioUnidadesApi } from '../unidades/servicioUnidadesApi.ts'
import { crearServicioSenasApi } from './servicioSenasApi.ts'

const respuestaJson = (cuerpo: unknown, estado = 200) =>
  new Response(JSON.stringify(cuerpo), { status: estado })

const DATOS = {
  palabra: 'Hola',
  descripcion: 'Mano abierta',
  unidadId: 'u1',
  video: new File(['x'], 'hola.mp4', { type: 'video/mp4' }),
}

describe('servicios de señas y unidades de la API', () => {
  it('lista las unidades y las señas, todas o las de una unidad', async () => {
    const fetchFalso = vi.fn<typeof fetch>(async () => respuestaJson({ total: 0 }))
    const senas = crearServicioSenasApi(undefined, fetchFalso)

    await crearServicioUnidadesApi(undefined, fetchFalso).listar()
    await senas.listar()
    await senas.listar('u 1')

    expect(fetchFalso.mock.calls.map(([url]) => url)).toEqual([
      '/api/unidades',
      '/api/senas',
      '/api/senas?unidadId=u%201',
    ])
  })

  it('registra con un formulario y deja que el navegador ponga el Content-Type', async () => {
    const fetchFalso = vi.fn<typeof fetch>(async () => respuestaJson({ id: 's1' }, 201))
    await crearServicioSenasApi(undefined, fetchFalso).registrar(DATOS)

    const [url, init] = fetchFalso.mock.calls[0]
    expect(url).toBe('/api/senas')
    expect(init?.method).toBe('POST')
    expect(init?.headers).toBeUndefined()
    const cuerpo = init?.body as FormData
    expect(cuerpo.get('palabra')).toBe('Hola')
    expect(cuerpo.get('descripcion')).toBe('Mano abierta')
    expect(cuerpo.get('unidadId')).toBe('u1')
    expect((cuerpo.get('video') as File).name).toBe('hola.mp4')
  })

  it('conserva el estado y los detalles del error de la API', async () => {
    const mensaje = 'Ya existe una seña con esa palabra en la unidad'
    const detalles = [{ campo: 'palabra', mensaje }]
    const servicio = crearServicioSenasApi(undefined, async () =>
      respuestaJson({ error: mensaje, detalles }, 409),
    )
    await expect(servicio.registrar(DATOS)).rejects.toMatchObject({
      message: mensaje,
      estado: 409,
      detalles,
    })
  })

  it('avisa si la respuesta no es JSON o no hay conexión', async () => {
    const conHtml = crearServicioSenasApi(
      undefined,
      async () => new Response('<html>', { status: 502 }),
    )
    await expect(conHtml.listar()).rejects.toMatchObject({
      message: 'Error del servidor',
      estado: 502,
    })

    const sinRed = crearServicioSenasApi(undefined, async () => {
      throw new TypeError('Failed to fetch')
    })
    await expect(sinRed.listar()).rejects.toMatchObject({
      message: 'No se pudo conectar con el servidor',
      estado: 0,
    })
  })
})
