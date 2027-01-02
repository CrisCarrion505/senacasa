import { createBrowserRouter, type RouteObject } from 'react-router'
import { LayoutApp } from '../componentes/layout/LayoutApp.tsx'
import { LayoutConsentimiento } from '../componentes/layout/LayoutConsentimiento.tsx'
import { LayoutPublico } from '../componentes/layout/LayoutPublico.tsx'
import { PaginaCuentas } from '../paginas/admin/PaginaCuentas.tsx'
import { PaginaGrupos } from '../paginas/admin/PaginaGrupos.tsx'
import { PaginaSenas } from '../paginas/admin/PaginaSenas.tsx'
import { PaginaConsentimiento } from '../paginas/PaginaConsentimiento.tsx'
import { PaginaEnConstruccion } from '../paginas/PaginaEnConstruccion.tsx'
import { PaginaError } from '../paginas/PaginaError.tsx'
import { PaginaInicio } from '../paginas/PaginaInicio.tsx'
import { PaginaIniciarSesion } from '../paginas/PaginaIniciarSesion.tsx'
import { PaginaPanel } from '../paginas/PaginaPanel.tsx'
import { RutaProtegida } from './RutaProtegida.tsx'

/** Rutas de la aplicación; se exportan para probarlas con un enrutador en memoria. */
export const rutas: RouteObject[] = [
  {
    element: <LayoutPublico />,
    errorElement: <PaginaError />,
    children: [
      { path: '/', element: <PaginaInicio /> },
      { path: '/iniciar-sesion', element: <PaginaIniciarSesion /> },
    ],
  },
  {
    // Consentimiento informado (T-34): fuera de LayoutApp para no mostrar el menú lateral.
    // El guardia solo deja entrar a una familia que todavía no lo aceptó.
    path: '/app/consentimiento',
    element: (
      <RutaProtegida>
        <LayoutConsentimiento />
      </RutaProtegida>
    ),
    errorElement: <PaginaError />,
    children: [{ index: true, element: <PaginaConsentimiento /> }],
  },
  {
    path: '/app',
    // Cualquier rol con sesión iniciada
    element: (
      <RutaProtegida>
        <LayoutApp />
      </RutaProtegida>
    ),
    errorElement: <PaginaError />,
    children: [
      { index: true, element: <PaginaPanel /> },
      {
        path: 'admin',
        // Solo el administrador
        element: <RutaProtegida roles={['administrador']} />,
        children: [
          { path: 'cuentas', element: <PaginaCuentas /> },
          { path: 'grupos', element: <PaginaGrupos /> },
          { path: 'senas', element: <PaginaSenas /> },
          { path: '*', element: <PaginaEnConstruccion /> },
        ],
      },
      // Pantallas que se construyen en los siguientes sprints
      { path: '*', element: <PaginaEnConstruccion /> },
    ],
  },
]

export const enrutador = createBrowserRouter(rutas)
