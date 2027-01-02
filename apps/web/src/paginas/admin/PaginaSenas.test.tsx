import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorApi } from '../../api/clienteApi.ts'
import type { EstadoSena, Sena } from '../../senas/sena.ts'
import { estadoSesionDePrueba } from '../../pruebas/sesionDePrueba.ts'
import { ContextoSesion } from '../../sesion/contextoSesion.ts'
import type { Rol } from '../../sesion/roles.ts'
import type { Unidad } from '../../unidades/unidad.ts'
import { PaginaSenas } from './PaginaSenas.tsx'

const servicios = vi.hoisted(() => ({
  listarSenas: vi.fn(),
  registrar: vi.fn(),
  listarUnidades: vi.fn(),
}))

vi.mock('../../senas/servicioSenas.ts', () => ({
  servicioSenas: { listar: servicios.listarSenas, registrar: servicios.registrar },
}))
vi.mock('../../unidades/servicioUnidades.ts', () => ({
  servicioUnidades: { listar: servicios.listarUnidades },
}))

const FECHA = '2026-12-30T12:00:00.000Z'

const unidad = (id: string, nombre: string, orden: number): Unidad => ({
  id,
  nombre,
  orden,
  creadoEn: FECHA,
  actualizadoEn: FECHA,
})

const sena = (palabra: string, unidadId: string, estado: EstadoSena): Sena => ({
  id: palabra,
  unidadId,
  palabra,
  descripcion: `Seña de ${palabra}`,
  estado,
  video: { archivo: `${palabra}.mp4`, tamanoBytes: 1000, duracionMs: 2500 },
  validacion: null,
  creadoEn: FECHA,
  actualizadoEn: FECHA,
})

const UNIDADES = [unidad('u1', 'Saludos', 1), unidad('u2', 'Familia', 2)]
const SENAS = [sena('Adiós', 'u1', 'PUBLICADA'), sena('Mamá', 'u2', 'BORRADOR')]

const crearUrl = vi.fn(() => 'blob:vista-previa')
const liberarUrl = vi.fn()

function mostrar(rol: Rol = 'administrador') {
  return render(
    <MemoryRouter>
      <ContextoSesion value={estadoSesionDePrueba(rol)}>
        <PaginaSenas />
      </ContextoSesion>
    </MemoryRouter>,
  )
}

async function abrirFormulario() {
  await screen.findByText('Mamá')
  fireEvent.click(screen.getByRole('button', { name: '+ Nueva seña' }))
}

function elegirVideo(segundos: number | null = 3, nombre = 'hola.mp4') {
  const video = new File(['x'], nombre, { type: 'video/mp4' })
  fireEvent.change(screen.getByLabelText('Video'), { target: { files: [video] } })
  const vista = screen.queryByLabelText('Vista previa del video')
  if (vista && segundos !== null) {
    Object.defineProperty(vista, 'duration', { value: segundos, configurable: true })
    fireEvent.loadedMetadata(vista)
  }
  return video
}

function llenarTextos() {
  fireEvent.change(screen.getByLabelText('Palabra en español'), { target: { value: ' Hola ' } })
  fireEvent.change(screen.getByLabelText('Cómo se ejecuta'), { target: { value: 'Mano abierta' } })
  const formulario = screen.getByRole('dialog', { name: 'Nueva seña' })
  fireEvent.change(within(formulario).getByLabelText('Unidad'), { target: { value: 'u1' } })
}

const pulsar = (nombre: string) => fireEvent.click(screen.getByRole('button', { name: nombre }))

beforeEach(() => {
  vi.clearAllMocks()
  // jsdom no implementa las URL de objetos.
  URL.createObjectURL = crearUrl
  URL.revokeObjectURL = liberarUrl
  servicios.listarUnidades.mockResolvedValue({ total: 2, unidades: UNIDADES })
  servicios.listarSenas.mockResolvedValue({ total: 2, senas: SENAS })
})

describe('lista de señas del administrador', () => {
  it('muestra cada seña con su unidad, estado y duración', async () => {
    mostrar()
    const fila = (await screen.findByText('Mamá')).closest('tr')!
    expect(within(fila).getByText('Familia')).toBeInTheDocument()
    expect(within(fila).getByText('Borrador')).toBeInTheDocument()
    expect(within(fila).getByText('2,5 s')).toBeInTheDocument()
    expect(screen.getByText('2 señas')).toBeInTheDocument()
  })

  it('filtra por unidad en la API y por palabra sin importar las tildes', async () => {
    mostrar()
    await screen.findByText('Mamá')

    fireEvent.change(screen.getByLabelText('Buscar señas'), { target: { value: 'ADIOS' } })
    expect(screen.getByText('Adiós')).toBeInTheDocument()
    expect(screen.queryByText('Mamá')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Buscar señas'), { target: { value: 'zzz' } })
    expect(screen.getByText('No hay señas que coincidan con «zzz».')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Buscar señas'), { target: { value: '' } })

    servicios.listarSenas.mockResolvedValue({ total: 0, senas: [] })
    fireEvent.change(screen.getByLabelText('Unidad'), { target: { value: 'u2' } })
    expect(await screen.findByText('Esta unidad todavía no tiene señas.')).toBeInTheDocument()
    expect(servicios.listarSenas).toHaveBeenLastCalledWith('u2')
  })

  it('pide iniciar sesión si la API responde 401', async () => {
    servicios.listarSenas.mockRejectedValue(new ErrorApi('No autenticado', 401))
    mostrar()
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Inicia sesión como administrador para ver las señas.',
    )
    expect(screen.getByRole('button', { name: '+ Nueva seña' })).toBeDisabled()
  })

  it('no deja registrar si todavía no hay unidades', async () => {
    servicios.listarUnidades.mockResolvedValue({ total: 0, unidades: [] })
    servicios.listarSenas.mockResolvedValue({ total: 0, senas: [] })
    mostrar()
    expect(await screen.findByText(/Todavía no hay unidades/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '+ Nueva seña' })).toBeDisabled()
  })

  it('solo deja entrar al administrador', () => {
    mostrar('docente')
    expect(screen.getByText('Solo el administrador gestiona señas')).toBeInTheDocument()
    expect(servicios.listarSenas).not.toHaveBeenCalled()
  })
})

describe('formulario para registrar una seña', () => {
  it('registra la seña después de confirmar', async () => {
    servicios.registrar.mockResolvedValue(sena('Hola', 'u1', 'BORRADOR'))
    mostrar()
    await abrirFormulario()
    llenarTextos()
    const video = elegirVideo()
    pulsar('Registrar seña')

    expect(screen.getByRole('dialog', { name: '¿Registrar la seña?' })).toHaveTextContent(
      'Después no podrás editarla ni eliminarla.',
    )
    expect(servicios.registrar).not.toHaveBeenCalled()
    pulsar('Sí, registrar')

    expect(await screen.findByText('✓ Se registró la seña Hola en borrador.')).toBeInTheDocument()
    expect(servicios.registrar).toHaveBeenCalledWith({
      palabra: 'Hola',
      descripcion: 'Mano abierta',
      unidadId: 'u1',
      video,
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(servicios.listarSenas).toHaveBeenCalledTimes(2))
  })

  it('muestra la vista previa y libera su URL al cambiar de video y al cerrar', async () => {
    mostrar()
    await abrirFormulario()
    elegirVideo()
    expect(screen.getByLabelText('Vista previa del video')).toHaveAttribute(
      'src',
      'blob:vista-previa',
    )
    expect(screen.getByText(/^3 s ·/)).toBeInTheDocument()

    elegirVideo()
    expect(crearUrl).toHaveBeenCalledTimes(2)
    expect(liberarUrl).toHaveBeenCalledTimes(1)
    pulsar('Cancelar')
    expect(liberarUrl).toHaveBeenCalledTimes(2)
    expect(servicios.registrar).not.toHaveBeenCalled()
  })

  it('marca los campos que faltan y quita cada error al corregirlo', async () => {
    mostrar()
    await abrirFormulario()
    pulsar('Registrar seña')
    expect(screen.getByLabelText('Palabra en español')).toBeInvalid()
    expect(screen.getByText('Elige el video de la seña')).toBeInTheDocument()

    llenarTextos()
    elegirVideo()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Palabra en español')).toBeValid()
  })

  it('no sube un video de más de 15 s, ilegible o que no es MP4', async () => {
    mostrar()
    await abrirFormulario()
    llenarTextos()

    elegirVideo(15.5)
    pulsar('Registrar seña')
    expect(screen.getByText('El video no puede durar más de 15 segundos')).toBeInTheDocument()

    elegirVideo(null)
    fireEvent.error(screen.getByLabelText('Vista previa del video'))
    pulsar('Registrar seña')
    expect(screen.getByText(/no puede leer este video/)).toBeInTheDocument()

    elegirVideo(null, 'hola.mov')
    pulsar('Registrar seña')
    expect(screen.getByText('El video debe ser un archivo MP4')).toBeInTheDocument()
    expect(screen.queryByLabelText('Vista previa del video')).not.toBeInTheDocument()
    expect(screen.queryByText('¿Registrar la seña?')).not.toBeInTheDocument()
  })

  it('vuelve al formulario con el error de la palabra repetida', async () => {
    const mensaje = 'Ya existe una seña con esa palabra en la unidad'
    servicios.registrar.mockRejectedValue(
      new ErrorApi(mensaje, 409, [{ campo: 'palabra', mensaje }]),
    )
    mostrar()
    await abrirFormulario()
    llenarTextos()
    elegirVideo()
    pulsar('Registrar seña')
    pulsar('Sí, registrar')

    expect(await screen.findByText(mensaje)).toBeInTheDocument()
    expect(screen.queryByText('¿Registrar la seña?')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Palabra en español')).toHaveValue(' Hola ')
    expect(screen.getByLabelText('Vista previa del video')).toBeInTheDocument()
  })

  it('muestra en la confirmación un error sin campo y Escape solo cierra esa ventana', async () => {
    servicios.registrar.mockRejectedValue(new ErrorApi('No se pudo conectar con el servidor', 0))
    mostrar()
    await abrirFormulario()
    llenarTextos()
    elegirVideo()
    pulsar('Registrar seña')
    pulsar('Sí, registrar')
    expect(await screen.findByText('No se pudo conectar con el servidor')).toBeInTheDocument()

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByText('¿Registrar la seña?')).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Nueva seña' })).toBeInTheDocument()
  })
})
