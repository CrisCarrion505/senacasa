import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import type { UsuarioSesion } from '../autenticacion/autenticacion.ts'
import {
  familiaSinConsentimiento,
  servicioAutenticacionFalso,
  usuarioDePrueba,
} from '../pruebas/sesionDePrueba.ts'
import { ProveedorSesion } from '../sesion/ProveedorSesion.tsx'
import { rutas } from './enrutador.tsx'

// Las pantallas de admin llaman a la API; aquí se usan los datos simulados de cuentas.
vi.mock('../cuentas/servicioCuentas.ts', async () => {
  const { crearServicioCuentasSimulado } = await import('../cuentas/servicioCuentasSimulado.ts')
  const { CUENTAS_SIMULADAS } = await import('../cuentas/datosSimulados.ts')
  return {
    servicioCuentas: crearServicioCuentasSimulado({ cuentasIniciales: CUENTAS_SIMULADAS }),
  }
})

/** Monta la app completa (rutas reales) en memoria con un servicio de sesión simulado. */
function mostrarApp(ruta: string, usuario: UsuarioSesion | null) {
  const servicio = servicioAutenticacionFalso(usuario)
  const enrutador = createMemoryRouter(rutas, { initialEntries: [ruta] })
  render(
    <ProveedorSesion servicio={servicio}>
      <RouterProvider router={enrutador} />
    </ProveedorSesion>,
  )
  return { servicio, enrutador }
}

describe('rutas protegidas', () => {
  it('sin sesión manda a /iniciar-sesion y, al entrar, vuelve a la ruta pedida', async () => {
    const { servicio, enrutador } = mostrarApp('/app/admin/cuentas?buscar=ana', null)

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(enrutador.state.location.pathname).toBe('/iniciar-sesion')

    servicio.iniciarSesion.mockResolvedValue(usuarioDePrueba('administrador'))
    fireEvent.change(screen.getByLabelText('Correo electrónico'), {
      target: { value: 'admin@ejemplo.com' },
    })
    fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: 'ClaveSegura-2027' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { name: 'Cuentas' })).toBeInTheDocument()
    expect(enrutador.state.location.pathname).toBe('/app/admin/cuentas')
    expect(enrutador.state.location.search).toBe('?buscar=ana')
  })

  it('con sesión pero sin el rol muestra "No tienes permiso" con enlace a Mi panel', async () => {
    mostrarApp('/app/admin/cuentas', usuarioDePrueba('familiar'))

    expect(await screen.findByRole('heading', { name: 'No tienes permiso' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir a Mi panel' })).toHaveAttribute('href', '/app')
    expect(screen.queryByRole('heading', { name: 'Cuentas' })).not.toBeInTheDocument()
  })

  it('también protege las pantallas de admin que aún no existen', async () => {
    mostrarApp('/app/admin/reportes', usuarioDePrueba('docente'))

    expect(await screen.findByRole('heading', { name: 'No tienes permiso' })).toBeInTheDocument()
  })

  it('con el rol correcto muestra la pantalla de administración', async () => {
    mostrarApp('/app/admin/cuentas', usuarioDePrueba('administrador'))

    expect(await screen.findByRole('heading', { name: 'Cuentas' })).toBeInTheDocument()
  })

  it('/app deja entrar a cualquier rol con sesión y muestra su nombre y rol reales', async () => {
    mostrarApp('/app', usuarioDePrueba('familiar', 'María Toapanta'))

    expect(
      await screen.findByRole('heading', { name: '¡Hola, María Toapanta!' }),
    ).toBeInTheDocument()
    const barra = screen.getByRole('banner')
    expect(within(barra).getByText('María Toapanta')).toBeInTheDocument()
    expect(within(barra).getByText('Familiar')).toBeInTheDocument()
    expect(screen.queryByLabelText(/ver como/i)).not.toBeInTheDocument()
  })
})

describe('consentimiento informado en el primer ingreso', () => {
  const tituloConsentimiento = { level: 1, name: 'Antes de empezar, cuidemos tus datos' }

  it('una familia sin aceptar va al consentimiento desde cualquier ruta de /app', async () => {
    const { enrutador } = mostrarApp('/app/logros?vista=semana', familiaSinConsentimiento())

    expect(await screen.findByRole('heading', tituloConsentimiento)).toBeInTheDocument()
    expect(enrutador.state.location.pathname).toBe('/app/consentimiento')
    expect(enrutador.state.location.state).toEqual({ desde: '/app/logros?vista=semana' })
    expect(screen.queryByRole('navigation', { name: 'Menú principal' })).not.toBeInTheDocument()
  })

  it('tampoco puede abrir las pantallas de administración antes de aceptar', async () => {
    mostrarApp('/app/admin/cuentas', familiaSinConsentimiento())

    expect(await screen.findByRole('heading', tituloConsentimiento)).toBeInTheDocument()
  })

  it('después de aceptar entra a la ruta que quería abrir', async () => {
    const { servicio, enrutador } = mostrarApp('/app/logros', familiaSinConsentimiento())
    await screen.findByRole('heading', tituloConsentimiento)
    const acepto = { ...usuarioDePrueba('familiar'), consentimientoAceptadoEn: '2027-01-02' }
    servicio.aceptarConsentimiento.mockResolvedValue(acepto)
    servicio.obtenerUsuarioActual.mockResolvedValue(acepto)

    fireEvent.click(screen.getByRole('button', { name: 'Acepto y quiero continuar' }))

    expect(
      await screen.findByRole('heading', { name: 'Pantalla en construcción' }),
    ).toBeInTheDocument()
    expect(enrutador.state.location.pathname).toBe('/app/logros')
  })

  it('una familia que ya aceptó no vuelve a verlo: /app/consentimiento la lleva a /app', async () => {
    const { enrutador } = mostrarApp(
      '/app/consentimiento',
      usuarioDePrueba('familiar', 'María Toapanta'),
    )

    expect(
      await screen.findByRole('heading', { name: '¡Hola, María Toapanta!' }),
    ).toBeInTheDocument()
    expect(enrutador.state.location.pathname).toBe('/app')
  })

  it.each(['administrador', 'docente'] as const)(
    '%s nunca ve el consentimiento, aunque la API marcara que falta',
    async (rol) => {
      const usuario = { ...usuarioDePrueba(rol, 'Lucía'), debeAceptarConsentimiento: true }
      const { enrutador } = mostrarApp('/app/consentimiento/', usuario)

      expect(await screen.findByRole('heading', { name: '¡Hola, Lucía!' })).toBeInTheDocument()
      expect(enrutador.state.location.pathname).toBe('/app')
      expect(screen.queryByRole('heading', tituloConsentimiento)).not.toBeInTheDocument()
    },
  )
})

describe('cerrar sesión', () => {
  it('llama a logout, limpia la sesión y va a /iniciar-sesion', async () => {
    const { servicio, enrutador } = mostrarApp('/app', usuarioDePrueba('administrador'))

    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(servicio.cerrarSesion).toHaveBeenCalledTimes(1)
    expect(enrutador.state.location.pathname).toBe('/iniciar-sesion')

    // La sesión quedó limpia: volver a /app manda otra vez al login.
    await act(() => enrutador.navigate('/app'))
    await waitFor(() => expect(enrutador.state.location.pathname).toBe('/iniciar-sesion'))
    expect(screen.getByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
  })

  it('aunque falle la red, sale de la app', async () => {
    const { servicio } = mostrarApp('/app', usuarioDePrueba('docente'))
    servicio.cerrarSesion.mockRejectedValue(new Error('Failed to fetch'))

    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(servicio.cerrarSesion).toHaveBeenCalledTimes(1)
  })
})
