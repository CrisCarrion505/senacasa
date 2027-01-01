import { describe, expect, it, vi } from 'vitest'
import { ErrorCuentas } from './cuenta.ts'
import { crearServicioCuentasApi } from './servicioCuentasApi.ts'

function respuestaJson(cuerpo: unknown, estado = 200): Response {
  return new Response(JSON.stringify(cuerpo), {
    status: estado,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('servicio de cuentas de la API', () => {
  it('lista con el texto de búsqueda en la URL', async () => {
    const fetchFalso = vi.fn(async () => respuestaJson({ total: 0, cuentas: [] }))
    const servicio = crearServicioCuentasApi('/api/cuentas', fetchFalso)

    await servicio.listar('  maría josé ')

    expect(fetchFalso).toHaveBeenCalledWith(
      '/api/cuentas?buscar=mar%C3%ADa%20jos%C3%A9',
      expect.objectContaining({ headers: { 'Content-Type': 'application/json' } }),
    )
  })

  it('usa el método y la ruta acordados para cada acción', async () => {
    const fetchFalso = vi.fn(async () => respuestaJson({}))
    const servicio = crearServicioCuentasApi('/api/cuentas', fetchFalso)

    await servicio.crear({ nombre: 'Ana', correo: 'ana@ejemplo.com', rol: 'familiar' })
    await servicio.editar('id-1', { nombre: 'Ana B.' })
    await servicio.cambiarEstado('id-1', false)
    await servicio.restablecerContrasena('id-1')

    const llamadas = fetchFalso.mock.calls.map(([url, init]: unknown[]) => [
      url,
      (init as RequestInit).method,
      (init as RequestInit).body,
    ])
    expect(llamadas).toEqual([
      ['/api/cuentas', 'POST', '{"nombre":"Ana","correo":"ana@ejemplo.com","rol":"familiar"}'],
      ['/api/cuentas/id-1', 'PATCH', '{"nombre":"Ana B."}'],
      ['/api/cuentas/id-1/estado', 'PATCH', '{"activa":false}'],
      ['/api/cuentas/id-1/restablecer', 'POST', undefined],
    ])
  })

  it('convierte la respuesta de error de la API en ErrorCuentas con sus detalles', async () => {
    const detalles = [{ campo: 'correo', mensaje: 'Ya existe una cuenta con ese correo' }]
    const servicio = crearServicioCuentasApi(
      '/api/cuentas',
      vi.fn(async () => respuestaJson({ error: 'Datos de entrada inválidos', detalles }, 400)),
    )

    const promesa = servicio.crear({ nombre: 'Ana', correo: 'ana@ejemplo.com', rol: 'familiar' })
    await expect(promesa).rejects.toBeInstanceOf(ErrorCuentas)
    await expect(promesa).rejects.toMatchObject({
      message: 'Datos de entrada inválidos',
      estado: 400,
      detalles,
    })
  })

  it('avisa cuando no puede conectar con el servidor', async () => {
    const servicio = crearServicioCuentasApi(
      '/api/cuentas',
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
