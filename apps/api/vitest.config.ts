
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],

      include: [
        "src/dominio/**/*.ts",
        "src/aplicacion/**/*.ts"
      ],

      exclude: [
        "**/*.test.ts",
        "**/*.spec.ts"
      ],

      thresholds: {
        statements: 70,
        branches: 70,
        functions: 70,
        lines: 70
      }
    }
  }
});
