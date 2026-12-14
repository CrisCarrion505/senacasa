// Se ejecuta antes de cada archivo de prueba.
// Añade comparadores para el DOM como toBeInTheDocument() y limpia lo renderizado.
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
})
