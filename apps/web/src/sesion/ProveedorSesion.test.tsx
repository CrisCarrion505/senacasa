import { act, render, screen } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { UsuarioSesion } from '../autenticacion/autenticacion.ts'
import { servicioAutenticacionFalso, usuarioDePrueba } from '../pruebas/sesionDePrueba.ts'
import { useEstadoSesion, useSesion, type EstadoSesion } from './contextoSesion.ts'
import { ProveedorSesion } from './ProveedorSesion.tsx'

// La sonda deja el estado de la sesión a mano para llamar a sus funciones desde la prueba.
const capturado: { estado: EstadoSesion | null } = { estado: null }
const sesion = () => capturado.estado!

function Sonda() {
  const estado = useEstadoSesion()
  // useLayoutEffect: queda guardado antes de que la prueba vea la pantalla actualizada.
  useLayoutEffect(() => {
    capturado.estado = estado
  })
  return <p>Usuario: {estado.usuario?.nombre ?? 'ninguno'}</p>
}

describe('ProveedorSesion', () => {
  // Sin esto, una prueba podría usar el estado que dejó la anterior.
  beforeEach(() => {
    capturado.estado = null
  })

  it('muestra un estado de carga accesible mientras pregunta a /me', async () => {
    const servicio = servicioAutenticacionFalso()
    let responder: (usuario: UsuarioSesion | null) => void = () => {}
    servicio.obtenerUsuarioActual.mockReturnValue(
      new Promise((resolver) => {
        responder = resolver
      }),
    )

    render(
      <ProveedorSesion servicio={servicio}>
        <Sonda />
      </ProveedorSesion>,
    )

    expect(screen.getByRole('status')).toHaveTextContent('Cargando SeñaCasa…')
    await act(async () => responder(usuarioDePrueba('docente', 'Lucía')))
    expect(screen.getByText('Usuario: Lucía')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('si /me falla por la red, sigue sin sesión', async () => {
    const servicio = servicioAutenticacionFalso()
    servicio.obtenerUsuarioActual.mockRejectedValue(new Error('Failed to fetch'))

    render(
      <ProveedorSesion servicio={servicio}>
        <Sonda />
      </ProveedorSesion>,
    )

    expect(await screen.findByText('Usuario: ninguno')).toBeInTheDocument()
  })

  it('iniciarSesion guarda el usuario y cerrarSesion lo limpia', async () => {
    const servicio = servicioAutenticacionFalso()
    servicio.iniciarSesion.mockResolvedValue(usuarioDePrueba('familiar', 'María'))
    render(
      <ProveedorSesion servicio={servicio}>
        <Sonda />
      </ProveedorSesion>,
    )
    await screen.findByText('Usuario: ninguno')

    await act(() => sesion().iniciarSesion({ correo: 'm@ejemplo.com', contrasena: 'x' }))
    expect(screen.getByText('Usuario: María')).toBeInTheDocument()

    await act(() => sesion().cerrarSesion())
    expect(screen.getByText('Usuario: ninguno')).toBeInTheDocument()
    expect(servicio.cerrarSesion).toHaveBeenCalledTimes(1)
  })

  it('refrescar vuelve a leer /me y trata un error de red como sin sesión', async () => {
    const servicio = servicioAutenticacionFalso(usuarioDePrueba('familiar', 'María'))
    render(
      <ProveedorSesion servicio={servicio}>
        <Sonda />
      </ProveedorSesion>,
    )
    await screen.findByText('Usuario: María')

    servicio.obtenerUsuarioActual.mockResolvedValue({
      ...usuarioDePrueba('familiar', 'María Toapanta'),
    })
    await act(() => sesion().refrescar())
    expect(screen.getByText('Usuario: María Toapanta')).toBeInTheDocument()

    servicio.obtenerUsuarioActual.mockRejectedValue(new Error('Failed to fetch'))
    await act(() => sesion().refrescar())
    expect(screen.getByText('Usuario: ninguno')).toBeInTheDocument()
  })

  it('useSesion falla fuera de una sesión iniciada', async () => {
    function SinSesion() {
      useSesion()
      return null
    }
    const servicio = servicioAutenticacionFalso()
    const consola = console.error
    console.error = () => {}
    try {
      await expect(async () => {
        render(
          <ProveedorSesion servicio={servicio}>
            <SinSesion />
          </ProveedorSesion>,
        )
        await act(async () => {})
      }).rejects.toThrow('useSesion necesita una sesión iniciada')
    } finally {
      console.error = consola
    }
  })
})
