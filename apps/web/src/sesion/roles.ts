export type Rol = 'familiar' | 'docente' | 'administrador'

export const ROLES: Rol[] = ['familiar', 'docente', 'administrador']

export const NOMBRE_ROL: Record<Rol, string> = {
  familiar: 'Familiar',
  docente: 'Docente',
  administrador: 'Administrador',
}

export interface OpcionMenu {
  ruta: string
  etiqueta: string
  icono: string
}

/** Opciones del menú lateral según el rol (requisitos de la ERS). */
export const MENU_POR_ROL: Record<Rol, OpcionMenu[]> = {
  familiar: [
    { ruta: '/app', etiqueta: 'Mi panel', icono: '🏠' },
    { ruta: '/app/cursos', etiqueta: 'Mis cursos', icono: '📚' },
    { ruta: '/app/practica', etiqueta: 'Practicar con cámara', icono: '📷' },
    { ruta: '/app/repaso', etiqueta: 'Repaso del día', icono: '🔁' },
    { ruta: '/app/logros', etiqueta: 'Logros y rachas', icono: '🏅' },
  ],
  docente: [
    { ruta: '/app', etiqueta: 'Mi panel', icono: '🏠' },
    { ruta: '/app/grupos', etiqueta: 'Mis grupos', icono: '👨‍👩‍👧' },
    { ruta: '/app/contenido', etiqueta: 'Cursos y lecciones', icono: '✏️' },
    { ruta: '/app/seguimiento', etiqueta: 'Seguimiento', icono: '📈' },
  ],
  administrador: [
    { ruta: '/app', etiqueta: 'Mi panel', icono: '🏠' },
    { ruta: '/app/admin/cuentas', etiqueta: 'Cuentas', icono: '👤' },
    { ruta: '/app/admin/grupos', etiqueta: 'Grupos', icono: '🗂️' },
    { ruta: '/app/admin/senas', etiqueta: 'Señas', icono: '🎬' },
    { ruta: '/app/admin/reportes', etiqueta: 'Reportes', icono: '📊' },
  ],
}
