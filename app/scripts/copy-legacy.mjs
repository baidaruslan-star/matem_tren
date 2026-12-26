// Копіює наявні HTML-сторінки в dist без змін, зберігаючи шляхи.
import { cpSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const dist = fileURLToPath(new URL("../dist/", import.meta.url));

const entries = readdirSync(root).filter(
  (name) => name === "index.html" || /^(test|trenazer)_/.test(name),
);
for (const name of entries) {
  cpSync(join(root, name), join(dist, name), { recursive: true });
}
console.log(`Скопійовано старі сторінки: ${entries.join(", ")}`);
