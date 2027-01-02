import { fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, useLocation, type InitialEntry } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ErrorApi } from '../api/clienteApi.ts'
import { servicioAutenticacionFalso, usuarioDePrueba } from '../pruebas/sesionDePrueba.ts'
import { ProveedorSesion } from '../sesion/ProveedorSesion.tsx'
import { PaginaIniciarSesion } from './PaginaIniciarSesion.tsx'

function Destino() {
  const { pathname } = useLocation()
  return <p>Destino: {pathname}</p>
}

function mostrar(
  servicio = servicioAutenticacionFalso(),
  entrada: InitialEntry = '/iniciar-sesion',
) {
  const enrutador = createMemoryRouter(
    [
      { path: '/iniciar-sesion', element: <PaginaIniciarSesion /> },
      { path: '/app/*', element: <Destino /> },
    ],
    { initialEntries: [entrada] },
  )
  render(
    <ProveedorSesion servicio={servicio}>
      <RouterProvider router={enrutador} />
    </ProveedorSesion>,
  )
  return servicio
}

async function llenarYEnviar(correo = 'ana@ejemplo.com', contrasena = 'ClaveSegura-2027') {
  fireEvent.change(await screen.findByLabelText('Correo electrónico'), {
    target: { value: correo },
  })
  fireEvent.change(screen.getByLabelText('Contraseña'), { target: { value: contrasena } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('página de inicio de sesión', () => {
  it('tiene campos con etiqueta y autocompletado para el gestor de contraseñas', async () => {
    mostrar()

    const correo = await screen.findByLabelText('Correo electrónico')
    const contrasena = screen.getByLabelText('Contraseña')
    expect(correo).toHaveAttribute('autocomplete', 'username')
    expect(contrasena).toHaveAttribute('autocomplete', 'current-password')
    expect(contrasena).toHaveAttribute('type', 'password')
  })

  it('el botón "Mostrar contraseña" alterna la visibilidad', async () => {
    mostrar()
    const boton = await screen.findByRole('button', { name: 'Mostrar contraseña' })

    fireEvent.click(boton)
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Ocultar contraseña' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Ocultar contraseña' }))
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password')
  })

  it('pide los dos campos antes de llamar a la API', async () => {
    const servicio = mostrar()

    fireEvent.click(await screen.findByRole('button', { name: 'Entrar' }))

    expect(screen.getByText('Escribe tu correo')).toBeInTheDocument()
    expect(screen.getByText('Escribe tu contraseña')).toBeInTheDocument()
    expect(screen.getByLabelText('Correo electrónico')).toHaveAttribute('aria-invalid', 'true')
    expect(servicio.iniciarSesion).not.toHaveBeenCalled()
  })

  it('al entrar bien va a /app', async () => {
    const servicio = servicioAutenticacionFalso()
    servicio.iniciarSesion.mockResolvedValue(usuarioDePrueba('familiar'))
    mostrar(servicio)

    await llenarYEnviar(' ana@ejemplo.com ')

    expect(await screen.findByText('Destino: /app')).toBeInTheDocument()
    expect(servicio.iniciarSesion).toHaveBeenCalledWith({
      correo: 'ana@ejemplo.com',
      contrasena: 'ClaveSegura-2027',
    })
  })

  it('al entrar bien vuelve a la ruta que la persona quería abrir', async () => {
    const servicio = servicioAutenticacionFalso()
    servicio.iniciarSesion.mockResolvedValue(usuarioDePrueba())
    mostrar(servicio, { pathname: '/iniciar-sesion', state: { desde: '/app/admin/cuentas' } })

    await llenarYEnviar()

    expect(await screen.findByText('Destino: /app/admin/cuentas')).toBeInTheDocument()
  })

  it('no redirige fuera de la app aunque el estado lo pida', async () => {
    const servicio = servicioAutenticacionFalso()
    servicio.iniciarSesion.mockResolvedValue(usuarioDePrueba())
    mostrar(servicio, { pathname: '/iniciar-sesion', state: { desde: '//otro-sitio.com' } })

    await llenarYEnviar()

    expect(await screen.findByText('Destino: /app')).toBeInTheDocument()
  })

  it('con 401 muestra un mensaje genérico en una alerta', async () => {
    const servicio = servicioAutenticacionFalso()
    servicio.iniciarSesion.mockRejectedValue(new ErrorApi('Credenciales inválidas', 401))
    mostrar(servicio)

    await llenarYEnviar()

    expect(await screen.findByRole('alert')).toHaveTextContent('Correo o contraseña incorrectos')
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled()
  })

  it('con 403 muestra el mensaje de cuenta desactivada de la API', async () => {
    const servicio = servicioAutenticacionFalso()
    servicio.iniciarSesion.mockRejectedValue(
      new ErrorApi('La cuenta está desactivada. Contacta al administrador', 403),
    )
    mostrar(servicio)

    await llenarYEnviar()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La cuenta está desactivada. Contacta al administrador',
    )
  })

  it('con 429 dice cuántos minutos esperar según Retry-After', async () => {
    const servicio = servicioAutenticacionFalso()
    servicio.iniciarSesion.mockRejectedValue(new ErrorApi('Demasiados intentos', 429, [], 840))
    mostrar(servicio)

    await llenarYEnviar()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Demasiados intentos. Intenta de nuevo en 14 minutos',
    )
  })

  it('sin conexión muestra el mensaje de conexión', async () => {
    const servicio = servicioAutenticacionFalso()
    servicio.iniciarSesion.mockRejectedValue(new ErrorApi('No se pudo conectar', 0))
    mostrar(servicio)

    await llenarYEnviar()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.',
    )
  })

  it('no envía dos veces y deshabilita el botón mientras espera', async () => {
    const servicio = servicioAutenticacionFalso()
    servicio.iniciarSesion.mockReturnValue(new Promise(() => {}))
    mostrar(servicio)

    await llenarYEnviar()
    const formulario = screen.getByRole('button', { name: 'Entrando…' }).closest('form')!
    fireEvent.submit(formulario)
    fireEvent.submit(formulario)

    expect(servicio.iniciarSesion).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Entrando…' })).toBeDisabled()
  })

  it('si ya hay sesión, redirige a /app', async () => {
    mostrar(servicioAutenticacionFalso(usuarioDePrueba('docente')))

    expect(await screen.findByText('Destino: /app')).toBeInTheDocument()
  })
})
