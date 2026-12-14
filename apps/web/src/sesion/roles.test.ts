import { describe, expect, it } from 'vitest'
import { MENU_POR_ROL, NOMBRE_ROL, ROLES, type Rol } from './roles.ts'

describe('roles y menú lateral', () => {
  it('define los tres roles del sistema', () => {
    expect(ROLES).toEqual(['familiar', 'docente', 'administrador'])
  })

  it.each(ROLES)('el rol %s tiene nombre visible y menú', (rol) => {
    expect(NOMBRE_ROL[rol]).toBeTruthy()
    expect(MENU_POR_ROL[rol].length).toBeGreaterThan(0)
  })

  it.each(ROLES)('el menú de %s empieza en "Mi panel" (/app)', (rol) => {
    const [primera] = MENU_POR_ROL[rol]
    expect(primera.ruta).toBe('/app')
    expect(primera.etiqueta).toBe('Mi panel')
  })

  it.each(ROLES)('las rutas del menú de %s son únicas y están dentro de /app', (rol) => {
    const rutas = MENU_POR_ROL[rol].map((opcion) => opcion.ruta)
    expect(new Set(rutas).size).toBe(rutas.length)
    rutas.forEach((ruta) => expect(ruta.startsWith('/app')).toBe(true))
  })

  it('solo el administrador ve la gestión de cuentas', () => {
    const tieneCuentas = (rol: Rol) =>
      MENU_POR_ROL[rol].some((opcion) => opcion.ruta === '/app/admin/cuentas')
    expect(tieneCuentas('administrador')).toBe(true)
    expect(tieneCuentas('familiar')).toBe(false)
    expect(tieneCuentas('docente')).toBe(false)
  })
})
