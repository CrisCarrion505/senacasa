import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Cuenta } from '../../cuentas/cuenta.ts'
import type { Grupo } from '../../grupos/grupo.ts'
import { estadoSesionDePrueba } from '../../pruebas/sesionDePrueba.ts'
import { ContextoSesion } from '../../sesion/contextoSesion.ts'
import type { Rol } from '../../sesion/roles.ts'
import { PaginaGrupos } from './PaginaGrupos.tsx'

const servicios = vi.hoisted(() => ({
  listarGrupos: vi.fn(),
  crear: vi.fn(),
  asignarDocente: vi.fn(),
  asignarFamilias: vi.fn(),
  quitarFamilia: vi.fn(),
  listarCuentas: vi.fn(),
}))

vi.mock('../../grupos/servicioGrupos.ts', () => ({
  servicioGrupos: {
    listar: servicios.listarGrupos,
    crear: servicios.crear,
    asignarDocente: servicios.asignarDocente,
    asignarFamilias: servicios.asignarFamilias,
    quitarFamilia: servicios.quitarFamilia,
  },
}))

vi.mock('../../cuentas/servicioCuentas.ts', () => ({
  servicioCuentas: { listar: servicios.listarCuentas },
}))

const FECHA = '2026-12-13T00:00:00.000Z'

function cuenta(id: string, nombre: string, rol: Rol): Cuenta {
  return {
    id,
    nombre,
    correo: `${id}@ejemplo.com`,
    rol,
    activa: true,
    creadoEn: FECHA,
    actualizadoEn: FECHA,
  }
}

const CUENTAS: Cuenta[] = [
  cuenta('d1', 'Lucía Quishpe', 'docente'),
  cuenta('f1', 'María Toapanta', 'familiar'),
  cuenta('f2', 'Ana Guanoluisa', 'familiar'),
]

const PRIMERO_A: Grupo = {
  id: 'g1',
  nombre: 'Primero A',
  descripcion: 'Aula azul',
  docenteId: 'd1',
  familiasIds: ['f1'],
  creadoEn: FECHA,
  actualizadoEn: FECHA,
}

function mostrar(rol: Rol = 'administrador') {
  return render(
    <MemoryRouter>
      <ContextoSesion value={estadoSesionDePrueba(rol)}>
        <PaginaGrupos />
      </ContextoSesion>
    </MemoryRouter>,
  )
}

async function abrirNuevoGrupo() {
  fireEvent.click(await screen.findByRole('button', { name: '+ Nuevo grupo' }))
}

beforeEach(() => {
  vi.clearAllMocks()
  servicios.listarGrupos.mockResolvedValue({ total: 1, grupos: [PRIMERO_A] })
  servicios.listarCuentas.mockResolvedValue({ total: CUENTAS.length, cuentas: CUENTAS })
})

describe('pantalla de grupos del administrador', () => {
  it('muestra cada grupo con su docente y sus familias', async () => {
    mostrar()

    const tarjeta = (await screen.findByRole('heading', { name: 'Primero A' })).closest('li')!
    expect(within(tarjeta).getByText(/Lucía Quishpe/)).toBeInTheDocument()
    expect(within(tarjeta).getByText('María Toapanta')).toBeInTheDocument()
    expect(screen.getByText('1 grupo · 1 familia sin grupo')).toBeInTheDocument()
  })

  it('no crea el grupo sin un docente responsable', async () => {
    mostrar()
    await abrirNuevoGrupo()

    fireEvent.change(screen.getByLabelText('Nombre del grupo'), { target: { value: 'Primero B' } })
    fireEvent.click(screen.getByRole('button', { name: 'Crear grupo' }))

    expect(await screen.findByText('Elige el docente responsable del grupo')).toBeInTheDocument()
    expect(servicios.crear).not.toHaveBeenCalled()
  })

  it('bloquea las familias que ya están en otro grupo', async () => {
    mostrar()
    await abrirNuevoGrupo()

    expect(screen.getByRole('checkbox', { name: /María Toapanta/ })).toBeDisabled()
    expect(screen.getByText('Ya está en «Primero A»')).toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: /Ana Guanoluisa/ })).toBeEnabled()
  })

  it('crea el grupo con el docente y las familias elegidas', async () => {
    servicios.crear.mockResolvedValue({ ...PRIMERO_A, id: 'g2', nombre: 'Primero B' })
    mostrar()
    await abrirNuevoGrupo()

    fireEvent.change(screen.getByLabelText('Nombre del grupo'), { target: { value: 'Primero B' } })
    fireEvent.change(screen.getByLabelText('Docente responsable'), { target: { value: 'd1' } })
    fireEvent.click(screen.getByRole('checkbox', { name: /Ana Guanoluisa/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Crear grupo' }))

    expect(await screen.findByText('✓ Se creó el grupo Primero B.')).toBeInTheDocument()
    expect(servicios.crear).toHaveBeenCalledWith({
      nombre: 'Primero B',
      descripcion: '',
      docenteId: 'd1',
      familiasIds: ['f2'],
    })
  })

  it('solo deja entrar al administrador', () => {
    mostrar('docente')

    expect(screen.getByText('Solo el administrador gestiona grupos')).toBeInTheDocument()
    expect(servicios.listarGrupos).not.toHaveBeenCalled()
  })
})
