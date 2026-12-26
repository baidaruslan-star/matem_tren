// Доповнює збірку старими сторінками, зберігаючи їхні адреси:
// тренажери копіюються без змін, а перенесені тести перенаправляють на нові сторінки.
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readTests, root } from "./content.mjs";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));

for (const name of readdirSync(root).filter((n) => /^(test|trenazer)_/.test(n))) {
  cpSync(join(root, name), join(dist, name), { recursive: true });
}

let redirects = 0;
for (const { id, test } of readTests()) {
  for (const path of test.legacyPaths ?? []) {
    const url = `../index.html#/test/${id}`;
    const target = join(dist, path);
    if (!existsSync(dirname(target))) mkdirSync(dirname(target), { recursive: true });
    writeFileSync(
      target,
      `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="utf-8">
<title>Тест переїхав</title>
<meta name="robots" content="noindex">
<script>location.replace("${url}")</script>
<meta http-equiv="refresh" content="0; url=${url}">
</head>
<body><a href="${url}">Перейти до тесту</a></body>
</html>
`,
    );
    redirects++;
  }
}
console.log(`Старі сторінки скопійовано, перенаправлень: ${redirects}`);
