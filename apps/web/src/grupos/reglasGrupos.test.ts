import { describe, expect, it } from 'vitest'
import type { Grupo } from './grupo.ts'
import { cambiosDeFamilias, familiasEnOtrosGrupos, validarDatosGrupo } from './reglasGrupos.ts'

function grupo(id: string, nombre: string, familiasIds: string[]): Grupo {
  return {
    id,
    nombre,
    descripcion: '',
    docenteId: 'doc-1',
    familiasIds,
    creadoEn: '2026-12-13T00:00:00.000Z',
    actualizadoEn: '2026-12-13T00:00:00.000Z',
  }
}

describe('validarDatosGrupo', () => {
  it('acepta un grupo con nombre y docente', () => {
    expect(validarDatosGrupo({ nombre: 'Primero A', docenteId: 'doc-1' })).toEqual([])
  })

  it('exige el nombre y el docente responsable', () => {
    expect(validarDatosGrupo({ nombre: '   ', docenteId: null })).toEqual([
      { campo: 'nombre', mensaje: 'El nombre del grupo es obligatorio' },
      { campo: 'docenteId', mensaje: 'Elige el docente responsable del grupo' },
    ])
  })

  it('respeta los largos máximos de la API', () => {
    const errores = validarDatosGrupo({
      nombre: 'a'.repeat(101),
      descripcion: 'b'.repeat(501),
      docenteId: 'doc-1',
    })
    expect(errores.map((error) => error.campo)).toEqual(['nombre', 'descripcion'])
  })
})

describe('familiasEnOtrosGrupos', () => {
  const grupos = [grupo('g1', 'Primero A', ['f1', 'f2']), grupo('g2', 'Primero B', ['f3'])]

  it('dice en qué grupo está cada familia', () => {
    expect(familiasEnOtrosGrupos(grupos)).toEqual(
      new Map([
        ['f1', 'Primero A'],
        ['f2', 'Primero A'],
        ['f3', 'Primero B'],
      ]),
    )
  })

  it('no cuenta las familias del grupo que se está editando', () => {
    expect(familiasEnOtrosGrupos(grupos, 'g1')).toEqual(new Map([['f3', 'Primero B']]))
  })
})

describe('cambiosDeFamilias', () => {
  it('separa las familias que se agregan de las que se quitan', () => {
    expect(cambiosDeFamilias(['f1', 'f2'], ['f2', 'f3'])).toEqual({
      agregar: ['f3'],
      quitar: ['f1'],
    })
  })

  it('no cambia nada si la selección es la misma', () => {
    expect(cambiosDeFamilias(['f1'], ['f1'])).toEqual({ agregar: [], quitar: [] })
  })
})
