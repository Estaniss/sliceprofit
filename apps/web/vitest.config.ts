import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": fromHere("./src"),
      // "server-only" lança erro fora do ambiente de servidor do React; nos testes é neutralizado.
      "server-only": fromHere("./src/test/server-only.ts"),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    globalSetup: ["./src/test/db-global-setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
