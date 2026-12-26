import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Застосунок збирається в dist/new, а старі сторінки копіюються поруч у dist
// (scripts/copy-legacy.mjs), тому їхні адреси не змінюються.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { outDir: "dist/new", emptyOutDir: true },
  server: { fs: { allow: [".."] } }, // завдання лежать у ../content
  test: { include: ["tests/**/*.test.{ts,tsx}"] },
});
