import { createBrowserRouter } from 'react-router'
import { LayoutApp } from '../componentes/layout/LayoutApp.tsx'
import { LayoutPublico } from '../componentes/layout/LayoutPublico.tsx'
import { PaginaCuentas } from '../paginas/admin/PaginaCuentas.tsx'
import { PaginaGrupos } from '../paginas/admin/PaginaGrupos.tsx'
import { PaginaSenas } from '../paginas/admin/PaginaSenas.tsx'
import { PaginaEnConstruccion } from '../paginas/PaginaEnConstruccion.tsx'
import { PaginaError } from '../paginas/PaginaError.tsx'
import { PaginaInicio } from '../paginas/PaginaInicio.tsx'
import { PaginaIniciarSesion } from '../paginas/PaginaIniciarSesion.tsx'
import { PaginaPanel } from '../paginas/PaginaPanel.tsx'

export const enrutador = createBrowserRouter([
  {
    element: <LayoutPublico />,
    errorElement: <PaginaError />,
    children: [
      { path: '/', element: <PaginaInicio /> },
      { path: '/iniciar-sesion', element: <PaginaIniciarSesion /> },
    ],
  },
  {
    path: '/app',
    element: <LayoutApp />,
    errorElement: <PaginaError />,
    children: [
      { index: true, element: <PaginaPanel /> },
      { path: 'admin/cuentas', element: <PaginaCuentas /> },
      { path: 'admin/grupos', element: <PaginaGrupos /> },
      { path: 'admin/senas', element: <PaginaSenas /> },
      // Pantallas que se construyen en los siguientes sprints
      { path: '*', element: <PaginaEnConstruccion /> },
    ],
  },
])
