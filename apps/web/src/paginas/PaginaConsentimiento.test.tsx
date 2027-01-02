import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, useLocation, type InitialEntry } from 'react-router'
import { describe, expect, it } from 'vitest'
import { ErrorApi } from '../api/clienteApi.ts'
import { LayoutConsentimiento } from '../componentes/layout/LayoutConsentimiento.tsx'
import {
  familiaSinConsentimiento,
  servicioAutenticacionFalso,
  usuarioDePrueba,
} from '../pruebas/sesionDePrueba.ts'
import { RutaProtegida } from '../rutas/RutaProtegida.tsx'
import { ProveedorSesion } from '../sesion/ProveedorSesion.tsx'
import { PaginaConsentimiento } from './PaginaConsentimiento.tsx'

function Destino() {
  const { pathname } = useLocation()
  return <p>Destino: {pathname}</p>
}

const FAMILIA_QUE_ACEPTO = {
  ...usuarioDePrueba('familiar', 'María Toapanta'),
  consentimientoAceptadoEn: '2027-01-02T10:00:00.000Z',
}

/** Monta la pantalla con su guardia real, como en el enrutador de la app. */
function mostrar(entrada: InitialEntry = '/app/consentimiento') {
  const servicio = servicioAutenticacionFalso(familiaSinConsentimiento())
  const enrutador = createMemoryRouter(
    [
      {
        path: '/app/consentimiento',
        element: (
          <RutaProtegida>
            <LayoutConsentimiento />
          </RutaProtegida>
        ),
        children: [{ index: true, element: <PaginaConsentimiento /> }],
      },
      { path: '/app/*', element: <Destino /> },
      { path: '/iniciar-sesion', element: <Destino /> },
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

const botonAceptar = () => screen.getByRole('button', { name: 'Acepto y quiero continuar' })

describe('pantalla de consentimiento informado', () => {
  it('explica los datos y la cámara, pone el foco en el título y no muestra el menú', async () => {
    mostrar()

    const titulo = await screen.findByRole('heading', {
      level: 1,
      name: 'Antes de empezar, cuidemos tus datos',
    })
    // El foco se mueve en un efecto, justo después de mostrar la pantalla.
    await waitFor(() => expect(titulo).toHaveFocus())
    for (const apartado of [
      'Qué datos guardamos',
      'Para qué los usamos',
      'La cámara es opcional',
      'Tus derechos',
    ]) {
      expect(screen.getByRole('heading', { level: 2, name: apartado })).toBeInTheDocument()
    }
    expect(screen.getByText(/se procesan en tu propio dispositivo/)).toBeInTheDocument()
    expect(screen.getByText(/Unidad Educativa Especializada Cotopaxi/)).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Menú principal' })).not.toBeInTheDocument()
  })

  it('al aceptar guarda en la API, refresca la sesión y entra a /app', async () => {
    const servicio = mostrar()
    await screen.findByRole('heading', { level: 1 })
    servicio.aceptarConsentimiento.mockResolvedValue(FAMILIA_QUE_ACEPTO)
    servicio.obtenerUsuarioActual.mockResolvedValue(FAMILIA_QUE_ACEPTO)

    fireEvent.click(botonAceptar())

    expect(await screen.findByText('Destino: /app')).toBeInTheDocument()
    expect(servicio.aceptarConsentimiento).toHaveBeenCalledTimes(1)
    // Una vez al cargar la app y otra al refrescar después de aceptar.
    expect(servicio.obtenerUsuarioActual).toHaveBeenCalledTimes(2)
  })

  it('al aceptar vuelve a la ruta que la familia quería abrir', async () => {
    const servicio = mostrar({
      pathname: '/app/consentimiento',
      state: { desde: '/app/cursos' },
    })
    await screen.findByRole('heading', { level: 1 })
    servicio.aceptarConsentimiento.mockResolvedValue(FAMILIA_QUE_ACEPTO)
    servicio.obtenerUsuarioActual.mockResolvedValue(FAMILIA_QUE_ACEPTO)

    fireEvent.click(botonAceptar())

    expect(await screen.findByText('Destino: /app/cursos')).toBeInTheDocument()
  })

  it('si falla, muestra el error en una alerta y deja intentar de nuevo', async () => {
    const servicio = mostrar()
    await screen.findByRole('heading', { level: 1 })
    servicio.aceptarConsentimiento.mockRejectedValue(new ErrorApi('Error interno', 500))

    fireEvent.click(botonAceptar())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No pudimos guardar tu respuesta. Intenta de nuevo en unos segundos.',
    )
    expect(botonAceptar()).toBeEnabled()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('sin conexión muestra el mensaje de conexión', async () => {
    const servicio = mostrar()
    await screen.findByRole('heading', { level: 1 })
    servicio.aceptarConsentimiento.mockRejectedValue(new ErrorApi('No se pudo conectar', 0))

    fireEvent.click(botonAceptar())

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.',
    )
  })

  it('no envía dos veces y deshabilita los botones mientras guarda', async () => {
    const servicio = mostrar()
    await screen.findByRole('heading', { level: 1 })
    servicio.aceptarConsentimiento.mockReturnValue(new Promise(() => {}))

    const boton = botonAceptar()
    fireEvent.click(boton)
    fireEvent.click(boton)

    expect(servicio.aceptarConsentimiento).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Guardando…' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeDisabled()
  })

  it('"Cerrar sesión" sale sin aceptar y va a /iniciar-sesion', async () => {
    const servicio = mostrar()

    fireEvent.click(await screen.findByRole('button', { name: 'Cerrar sesión' }))

    expect(await screen.findByText('Destino: /iniciar-sesion')).toBeInTheDocument()
    expect(servicio.cerrarSesion).toHaveBeenCalledTimes(1)
    expect(servicio.aceptarConsentimiento).not.toHaveBeenCalled()
  })
})
