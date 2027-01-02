import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useEstadoSesion } from './contextoSesion.ts'

/** Cierra la sesión y vuelve al login; lo usan el menú de la app y el consentimiento. */
export function useCerrarSesion() {
  const { cerrarSesion } = useEstadoSesion()
  const navegar = useNavigate()
  const [cerrando, setCerrando] = useState(false)

  async function salir() {
    setCerrando(true)
    try {
      await cerrarSesion()
    } catch {
      // Si falla la red, cerrarSesion ya limpió la sesión en este navegador.
    }
    navegar('/iniciar-sesion', { replace: true })
  }

  return { salir, cerrando }
}
