import type { Cuenta } from './cuenta.ts'

/** Cuentas ficticias para revisar la pantalla mientras no exista la API. */
export const CUENTAS_SIMULADAS: Cuenta[] = [
  {
    id: '6f1c2a10-0000-4000-8000-000000000001',
    nombre: 'Administración UEEC',
    correo: 'admin@ejemplo.com',
    rol: 'administrador',
    activa: true,
    creadoEn: '2026-12-01T14:00:00.000Z',
    actualizadoEn: '2026-12-01T14:00:00.000Z',
  },
  {
    id: '6f1c2a10-0000-4000-8000-000000000002',
    nombre: 'Lucía Quishpe',
    correo: 'lucia.quishpe@ejemplo.com',
    rol: 'docente',
    activa: true,
    creadoEn: '2026-12-02T15:30:00.000Z',
    actualizadoEn: '2026-12-02T15:30:00.000Z',
  },
  {
    id: '6f1c2a10-0000-4000-8000-000000000003',
    nombre: 'Diego Pazmiño',
    correo: 'diego.pazmino@ejemplo.com',
    rol: 'docente',
    activa: true,
    creadoEn: '2026-12-02T16:10:00.000Z',
    actualizadoEn: '2026-12-02T16:10:00.000Z',
  },
  {
    id: '6f1c2a10-0000-4000-8000-000000000004',
    nombre: 'María Fernanda Toapanta',
    correo: 'mf.toapanta@ejemplo.com',
    rol: 'familiar',
    activa: true,
    creadoEn: '2026-12-03T13:45:00.000Z',
    actualizadoEn: '2026-12-03T13:45:00.000Z',
  },
  {
    id: '6f1c2a10-0000-4000-8000-000000000005',
    nombre: 'José Andrés Chicaiza',
    correo: 'ja.chicaiza@ejemplo.com',
    rol: 'familiar',
    activa: false,
    creadoEn: '2026-12-03T14:20:00.000Z',
    actualizadoEn: '2026-12-08T17:05:00.000Z',
  },
  {
    id: '6f1c2a10-0000-4000-8000-000000000006',
    nombre: 'Ana Belén Guanoluisa',
    correo: 'ab.guanoluisa@ejemplo.com',
    rol: 'familiar',
    activa: true,
    creadoEn: '2026-12-04T19:00:00.000Z',
    actualizadoEn: '2026-12-04T19:00:00.000Z',
  },
]
