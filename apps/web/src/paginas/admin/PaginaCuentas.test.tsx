import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServicioCuentas } from '../../cuentas/cuenta.ts'
import { CUENTAS_SIMULADAS } from '../../cuentas/datosSimulados.ts'
import { crearServicioCuentasSimulado } from '../../cuentas/servicioCuentasSimulado.ts'
import { estadoSesionDePrueba } from '../../pruebas/sesionDePrueba.ts'
import { ContextoSesion } from '../../sesion/contextoSesion.ts'
import type { Rol } from '../../sesion/roles.ts'
import { PaginaCuentas } from './PaginaCuentas.tsx'

// La pantalla usa el servicio real de la API; aquí se cambia por el simulado, nuevo en cada prueba.
const simulado = vi.hoisted(() => ({ servicio: null as ServicioCuentas | null }))

vi.mock('../../cuentas/servicioCuentas.ts', () => {
  const actual = () => simulado.servicio!
  return {
    servicioCuentas: {
      listar: (buscar?: string) => actual().listar(buscar),
      crear: (...args: Parameters<ServicioCuentas['crear']>) => actual().crear(...args),
      editar: (...args: Parameters<ServicioCuentas['editar']>) => actual().editar(...args),
      cambiarEstado: (...args: Parameters<ServicioCuentas['cambiarEstado']>) =>
        actual().cambiarEstado(...args),
      restablecerContrasena: (id: string) => actual().restablecerContrasena(id),
    } satisfies ServicioCuentas,
  }
})

function mostrar(rol: Rol = 'administrador') {
  return render(
    <MemoryRouter>
      <ContextoSesion value={estadoSesionDePrueba(rol)}>
        <PaginaCuentas />
      </ContextoSesion>
    </MemoryRouter>,
  )
}

const dialogo = () => screen.getByRole('dialog')

beforeEach(() => {
  simulado.servicio = crearServicioCuentasSimulado({
    cuentasIniciales: CUENTAS_SIMULADAS,
    generarContrasena: () => 'Temporal2027',
  })
})

describe('pantalla de cuentas del administrador', () => {
  it('otros roles ven que no tienen acceso', () => {
    mostrar('docente')

    expect(
      screen.getByRole('heading', { name: 'Solo el administrador gestiona cuentas' }),
    ).toBeInTheDocument()
  })

  it('lista las cuentas y busca sin importar tildes ni mayúsculas', async () => {
    mostrar()

    expect(await screen.findByText('6 cuentas')).toBeInTheDocument()
    expect(screen.getByText('Lucía Quishpe')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Buscar cuentas'), { target: { value: 'PAZMINO' } })
    expect(await screen.findByText('1 cuenta')).toBeInTheDocument()
    expect(screen.getByText('Diego Pazmiño')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Buscar cuentas'), { target: { value: 'zzz' } })
    expect(await screen.findByText('No hay cuentas que coincidan con «zzz».')).toBeInTheDocument()
  })

  it('crea una cuenta, avisa del correo repetido y muestra la contraseña una sola vez', async () => {
    mostrar()
    await screen.findByText('6 cuentas')

    fireEvent.click(screen.getByRole('button', { name: '+ Nueva cuenta' }))
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Crear cuenta' }))
    expect(within(dialogo()).getByText('El nombre es obligatorio')).toBeInTheDocument()

    fireEvent.change(within(dialogo()).getByLabelText('Nombre completo'), {
      target: { value: 'Rosa Chango' },
    })
    fireEvent.change(within(dialogo()).getByLabelText('Correo electrónico'), {
      target: { value: 'LUCIA.QUISHPE@ejemplo.com' },
    })
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Crear cuenta' }))
    expect(
      await within(dialogo()).findByText('Ya existe una cuenta con ese correo'),
    ).toBeInTheDocument()

    fireEvent.change(within(dialogo()).getByLabelText('Correo electrónico'), {
      target: { value: 'rosa.chango@ejemplo.com' },
    })
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Crear cuenta' }))

    expect(await screen.findByRole('heading', { name: 'Cuenta creada' })).toBeInTheDocument()
    expect(screen.getByText('Temporal2027')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ya la guardé, cerrar' }))
    expect(screen.queryByText('Temporal2027')).not.toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Se creó la cuenta de Rosa Chango.')
    expect(await screen.findByText('7 cuentas')).toBeInTheDocument()
  })

  it('edita el nombre de una cuenta', async () => {
    mostrar()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Editar la cuenta de Diego Pazmiño' }),
    )

    fireEvent.change(within(dialogo()).getByLabelText('Nombre completo'), {
      target: { value: 'Diego Pazmiño Vega' },
    })
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Guardar cambios' }))

    expect(
      await screen.findByText('Se guardaron los cambios de Diego Pazmiño Vega.', { exact: false }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Diego Pazmiño Vega')).toBeInTheDocument()
  })

  it('desactiva una cuenta activa y activa una desactivada', async () => {
    mostrar()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Desactivar la cuenta de Lucía Quishpe' }),
    )
    expect(within(dialogo()).getByText(/ya no podrá iniciar sesión/)).toBeInTheDocument()
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Desactivar' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Se desactivó la cuenta de Lucía Quishpe.',
    )

    fireEvent.click(
      await screen.findByRole('button', { name: 'Activar la cuenta de José Andrés Chicaiza' }),
    )
    expect(within(dialogo()).getByText(/podrá volver a iniciar sesión/)).toBeInTheDocument()
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Activar' }))
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Se activó la cuenta de José Andrés Chicaiza.',
    )
  })

  it('restablece la contraseña y avisa que se cerraron las sesiones', async () => {
    mostrar()
    fireEvent.click(
      await screen.findByRole('button', { name: 'Restablecer la contraseña de Diego Pazmiño' }),
    )
    fireEvent.click(within(dialogo()).getByRole('button', { name: 'Restablecer' }))

    expect(
      await screen.findByRole('heading', { name: 'Contraseña restablecida' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Temporal2027')).toBeInTheDocument()
    expect(
      screen.getByText('Las sesiones abiertas de esta cuenta se cerraron.'),
    ).toBeInTheDocument()
  })

  it('muestra un aviso si no se pueden cargar las cuentas', async () => {
    simulado.servicio = {
      ...crearServicioCuentasSimulado(),
      listar: () => Promise.reject(new Error('No se pudo conectar con el servidor')),
    }
    mostrar()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo conectar con el servidor',
    )
  })
})
