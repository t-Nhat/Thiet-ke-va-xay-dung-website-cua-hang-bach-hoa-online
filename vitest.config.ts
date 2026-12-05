import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { transformWithOxc, type Plugin } from "vite";
import { defineConfig } from "vitest/config";

function jsxInJsFilesPlugin(): Plugin {
  return {
    name: "jsx-in-js-files",
    enforce: "pre",
    async transform(code, id) {
      const cleanId = id.split("?")[0];
      if (!cleanId.includes("/src/") || !cleanId.endsWith(".js")) {
        return null;
      }
      return transformWithOxc(code, cleanId, {
        lang: "jsx",
        jsx: { runtime: "automatic" },
      });
    },
  };
}

export default defineConfig({
  plugins: [jsxInJsFilesPlugin(), react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.{test,spec}.{ts,tsx}"],
    exclude: ["node_modules", ".next", "out", "build"],
  },
});
