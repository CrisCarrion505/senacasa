import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// Reutiliza la configuración de Vite (plugins de React y Tailwind) para las pruebas.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/pruebas/configuracion.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      css: false,
      coverage: {
        provider: 'v8',
        reporter: ['text', 'html'],
        include: ['src/**/*.{ts,tsx}'],
        // main.tsx solo monta la app; pruebas/ son ayudantes de las propias pruebas.
        exclude: ['src/**/*.test.{ts,tsx}', 'src/main.tsx', 'src/pruebas/**', 'src/**/*.d.ts'],
        thresholds: {
          statements: 70,
          branches: 70,
          functions: 70,
          lines: 70,
        },
      },
    },
  }),
)
