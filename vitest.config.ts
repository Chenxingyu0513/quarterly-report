import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/__tests__/setup.ts"],
    include: ["**/*.test.{ts,tsx,mjs}", "**/__tests__/**/*.{ts,tsx,mjs}"],
    exclude: ["**/setup.ts", "**/global.d.ts", "**/mocks/**", "**/node_modules/**"],
    globals: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "server-only": path.resolve(__dirname, "src", "__tests__", "mocks", "server-only.ts"),
    },
  },
});
