import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { buildCatalog } from "./scripts/content.mjs";

/** Модуль virtual:catalog містить назви всіх тестів, щоб головна не завантажувала самі завдання. */
function catalog(): Plugin {
  const id = "virtual:catalog";
  return {
    name: "catalog",
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(source) {
      return source === `\0${id}` ? `export default ${JSON.stringify(buildCatalog())}` : undefined;
    },
  };
}

// Старі сторінки додає до збірки scripts/copy-legacy.mjs.
export default defineConfig({
  base: "./",
  plugins: [react(), catalog()],
  server: { fs: { allow: [".."] } }, // завдання лежать у ../content
  test: { include: ["tests/**/*.test.{ts,tsx}"] },
});
