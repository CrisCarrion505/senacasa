import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // dist/ tiene las pruebas compiladas por `npm run build`; sin esto se ejecutan dos veces.
    exclude: [...configDefaults.exclude, "dist/**"],

    coverage: {
      provider: "v8",
      reporter: ["text", "html"],

      include: ["src/dominio/**/*.ts", "src/aplicacion/**/*.ts"],

      exclude: ["**/*.test.ts", "**/*.spec.ts"],

      thresholds: {
        statements: 70,
        branches: 70,
        functions: 70,
        lines: 70
      }
    }
  }
});
