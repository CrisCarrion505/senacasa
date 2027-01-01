import { beforeEach, describe, expect, it } from 'vitest'
import { ErrorCuentas, type Cuenta, type ServicioCuentas } from './cuenta.ts'
import { crearServicioCuentasSimulado } from './servicioCuentasSimulado.ts'

const FECHA_INICIAL = '2026-12-01T10:00:00.000Z'
const AHORA = new Date('2026-12-13T15:00:00.000Z')

const CUENTAS: Cuenta[] = [
  {
    id: 'cuenta-1',
    nombre: 'Lucía Quishpe',
    correo: 'lucia@ejemplo.com',
    rol: 'docente',
    activa: true,
    creadoEn: FECHA_INICIAL,
    actualizadoEn: FECHA_INICIAL,
  },
  {
    id: 'cuenta-2',
    nombre: 'Ana Guanoluisa',
    correo: 'ana@ejemplo.com',
    rol: 'familiar',
    activa: true,
    creadoEn: FECHA_INICIAL,
    actualizadoEn: FECHA_INICIAL,
  },
]

/** Espera que la promesa falle con ErrorCuentas y lo devuelve para revisarlo. */
async function capturarError(promesa: Promise<unknown>): Promise<ErrorCuentas> {
  try {
    await promesa
  } catch (error) {
    expect(error).toBeInstanceOf(ErrorCuentas)
    return error as ErrorCuentas
  }
  throw new Error('Se esperaba un ErrorCuentas')
}

describe('servicio de cuentas simulado', () => {
  let servicio: ServicioCuentas
  let contador: number

  beforeEach(() => {
    contador = 0
    servicio = crearServicioCuentasSimulado({
      cuentasIniciales: CUENTAS,
      generarId: () => `nueva-${++contador}`,
      generarContrasena: () => `Temporal${contador}`,
      ahora: () => AHORA,
    })
  })

  describe('listar', () => {
    it('devuelve todas las cuentas ordenadas por nombre, con el total', async () => {
      const { total, cuentas } = await servicio.listar()
      expect(total).toBe(2)
      expect(cuentas.map((cuenta) => cuenta.nombre)).toEqual(['Ana Guanoluisa', 'Lucía Quishpe'])
    })

    it('busca por nombre sin importar tildes ni mayúsculas', async () => {
      const { cuentas } = await servicio.listar('  LUCIA ')
      expect(cuentas.map((cuenta) => cuenta.id)).toEqual(['cuenta-1'])
    })

    it('busca por correo', async () => {
      const { cuentas } = await servicio.listar('ana@')
      expect(cuentas.map((cuenta) => cuenta.id)).toEqual(['cuenta-2'])
    })

    it('devuelve una lista vacía si nada coincide', async () => {
      expect(await servicio.listar('zzz')).toEqual({ total: 0, cuentas: [] })
    })

    it('nunca incluye contraseñas en el listado', async () => {
      await servicio.crear({ nombre: 'Nueva', correo: 'nueva@ejemplo.com', rol: 'familiar' })
      const { cuentas } = await servicio.listar()
      expect(JSON.stringify(cuentas)).not.toMatch(/contrasena/i)
    })

    it('devuelve copias: cambiar el resultado no altera los datos guardados', async () => {
      const { cuentas } = await servicio.listar()
      cuentas[0].nombre = 'Cambiado'
      const { cuentas: otraVez } = await servicio.listar()
      expect(otraVez[0].nombre).toBe('Ana Guanoluisa')
    })

    it('no modifica las cuentas iniciales que recibe', async () => {
      await servicio.cambiarEstado('cuenta-1', false)
      expect(CUENTAS[0].activa).toBe(true)
    })
  })

  describe('crear', () => {
    it('crea una cuenta activa y devuelve la contraseña temporal', async () => {
      const resultado = await servicio.crear({
        nombre: '  Diego Pazmiño ',
        correo: ' Diego@Ejemplo.com ',
        rol: 'docente',
      })

      expect(resultado.contrasenaTemporal).toBe('Temporal1')
      expect(resultado.cuenta).toEqual({
        id: 'nueva-1',
        nombre: 'Diego Pazmiño',
        correo: 'diego@ejemplo.com',
        rol: 'docente',
        activa: true,
        creadoEn: AHORA.toISOString(),
        actualizadoEn: AHORA.toISOString(),
      })
      expect((await servicio.listar()).total).toBe(3)
    })

    it('rechaza un correo repetido aunque cambien las mayúsculas', async () => {
      const error = await capturarError(
        servicio.crear({ nombre: 'Otra Ana', correo: 'ANA@ejemplo.com', rol: 'familiar' }),
      )
      expect(error.estado).toBe(409)
      expect(error.detalles).toEqual([
        { campo: 'correo', mensaje: 'Ya existe una cuenta con ese correo' },
      ])
      expect((await servicio.listar()).total).toBe(2)
    })

    it('rechaza datos inválidos indicando cada campo', async () => {
      const error = await capturarError(
        servicio.crear({ nombre: '  ', correo: 'no-es-correo', rol: 'invitado' as never }),
      )
      expect(error.estado).toBe(400)
      expect(error.detalles.map((detalle) => detalle.campo)).toEqual(['nombre', 'correo', 'rol'])
    })

    it('rechaza nombres de más de 100 caracteres', async () => {
      const error = await capturarError(
        servicio.crear({ nombre: 'a'.repeat(101), correo: 'largo@ejemplo.com', rol: 'familiar' }),
      )
      expect(error.detalles[0].campo).toBe('nombre')
    })
  })

  describe('editar', () => {
    it('cambia solo los campos enviados y actualiza la fecha', async () => {
      const cuenta = await servicio.editar('cuenta-2', { nombre: 'Ana Belén Guanoluisa' })
      expect(cuenta).toMatchObject({
        nombre: 'Ana Belén Guanoluisa',
        correo: 'ana@ejemplo.com',
        rol: 'familiar',
        creadoEn: FECHA_INICIAL,
        actualizadoEn: AHORA.toISOString(),
      })
    })

    it('permite guardar la cuenta con su mismo correo', async () => {
      const cuenta = await servicio.editar('cuenta-2', {
        correo: 'ana@ejemplo.com',
        rol: 'docente',
      })
      expect(cuenta.rol).toBe('docente')
    })

    it('rechaza usar el correo de otra cuenta', async () => {
      const error = await capturarError(
        servicio.editar('cuenta-2', { correo: 'lucia@ejemplo.com' }),
      )
      expect(error.estado).toBe(409)
    })

    it('rechaza un correo vacío', async () => {
      const error = await capturarError(servicio.editar('cuenta-2', { correo: '' }))
      expect(error.detalles[0]).toEqual({ campo: 'correo', mensaje: 'El correo es obligatorio' })
    })

    it('responde 404 si la cuenta no existe', async () => {
      const error = await capturarError(servicio.editar('no-existe', { nombre: 'X' }))
      expect(error.estado).toBe(404)
    })
  })

  describe('cambiar estado', () => {
    it('desactiva y vuelve a activar una cuenta', async () => {
      expect((await servicio.cambiarEstado('cuenta-1', false)).activa).toBe(false)
      const { cuentas } = await servicio.listar('lucia')
      expect(cuentas[0].activa).toBe(false)

      expect((await servicio.cambiarEstado('cuenta-1', true)).activa).toBe(true)
    })

    it('responde 404 si la cuenta no existe', async () => {
      const error = await capturarError(servicio.cambiarEstado('no-existe', false))
      expect(error.estado).toBe(404)
    })
  })

  describe('restablecer contraseña', () => {
    it('devuelve una contraseña temporal nueva cada vez', async () => {
      const contrasenas = ['Primera', 'Segunda']
      const servicioConContrasenas = crearServicioCuentasSimulado({
        cuentasIniciales: CUENTAS,
        generarContrasena: () => contrasenas.shift() ?? '',
      })

      expect(await servicioConContrasenas.restablecerContrasena('cuenta-1')).toEqual({
        contrasenaTemporal: 'Primera',
      })
      expect(await servicioConContrasenas.restablecerContrasena('cuenta-1')).toEqual({
        contrasenaTemporal: 'Segunda',
      })
    })

    it('responde 404 si la cuenta no existe', async () => {
      const error = await capturarError(servicio.restablecerContrasena('no-existe'))
      expect(error.estado).toBe(404)
    })
  })

  it('genera contraseñas temporales reales cuando no se le pasa un generador', async () => {
    const servicioReal = crearServicioCuentasSimulado({ cuentasIniciales: CUENTAS })
    const { contrasenaTemporal } = await servicioReal.restablecerContrasena('cuenta-1')
    expect(contrasenaTemporal).toMatch(/^[A-HJ-NP-Za-km-z2-9]{10}$/)
  })
})
