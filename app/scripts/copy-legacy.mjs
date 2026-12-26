// Доповнює збірку старими сторінками, зберігаючи їхні адреси:
// неперенесені тренажери копіюються без змін, а решта перенаправляє на нові сторінки.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readCatalog, readTests, root } from "./content.mjs";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));

for (const name of readdirSync(root).filter((n) => /^(test|trenazer)_/.test(n))) {
  cpSync(join(root, name), join(dist, name), { recursive: true });
}

let redirects = 0;
const pages = [
  ...readTests().map(({ id, test }) => ({ route: `test/${id}`, legacyPaths: test.legacyPaths })),
  ...readCatalog().map(({ id, legacyPaths }) => ({ route: `trainer/${id}`, legacyPaths })),
];
for (const { route, legacyPaths = [] } of pages) {
  for (const path of legacyPaths) {
    const url = `../index.html#/${route}`;
    const target = join(dist, path);
    if (!existsSync(dirname(target))) mkdirSync(dirname(target), { recursive: true });
    writeFileSync(
      target,
      `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
<title>Сторінка переїхала</title>
<meta name="robots" content="noindex">
<script>location.replace("${url}")</script>
<meta http-equiv="refresh" content="0; url=${url}">
</head>
<body><a href="${url}">Перейти</a></body>
</html>
`,
    );
    redirects++;
  }
}
console.log(`Старі сторінки скопійовано, перенаправлень: ${redirects}`);
