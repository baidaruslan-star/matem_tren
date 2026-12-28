// Знімки тесту з правильними відповідями або тренажера, без входу в акаунт і без запису в базу.
// Запуск із кореня репозиторію: node .claude/skills/novyi-material/scripts/preview.mjs test|trainer <клас>/<назва> <папка для знімків>
import { createRequire } from "node:module";
import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join, resolve } from "node:path";

const [kind, id, out] = process.argv.slice(2);
if (!["test", "trainer"].includes(kind) || !/^\d+\/[\w-]+$/.test(id ?? "") || !out) {
  console.error("Використання: preview.mjs test|trainer <клас>/<назва> <папка для знімків>");
  process.exit(2);
}
const app = fileURLToPath(new URL("../../../../app/", import.meta.url));
const source = kind === "test" ? join(app, "../content/tests", `${id}.json`) : join(app, "src/trainers", `${id}.tsx`);
if (!existsSync(source)) {
  console.error(`Немає файлу ${source}`);
  process.exit(2);
}
const { createServer } = await import(pathToFileURL(join(app, "node_modules/vite/dist/node/index.js")).href);
const { chromium } = createRequire(import.meta.url)("playwright");

const ENTRY = `
import { createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { FiguresContext, Formula } from "/src/components/Formula.tsx";
import { TaskCard } from "/src/components/TaskCard.tsx";
import { taskPoints } from "/src/lib/scoring.ts";
import { allVariants } from "/src/lib/variants.ts";
import { loadTest } from "/src/services/tests.ts";
import "/src/styles/test.css";
import "/src/styles/account.css";
const loaded = await loadTest(${JSON.stringify(id)});
if (!loaded) throw new Error("Такого тесту немає");
const { test, figures } = loaded;
const answerOf = (t) => t.type === "matching" ? t.rows.map((r) => r.answer)
  : Array.isArray(t.answer) ? t.answer.join("; ").replaceAll(".", ",")
  : t.type === "open" ? t.answer.replace(".", ",") : t.answer;
createRoot(document.getElementById("root")).render(h(FiguresContext, { value: figures }, h("main", null,
  h("h1", null, test.title),
  h("p", { className: "sub" }, test.grade + " клас. ", h(Formula, null, test.description ?? ""), " Час: " + test.minutes + " хв."),
  allVariants(test).map((variant, n) => h("section", { key: n }, h("h2", { className: "part" }, "Варіант " + (n + 1)), variant.tasks.map((task, i) => h(TaskCard, { key: i, task, number: i + 1, textKeyboard: true, answer: answerOf(task),
    result: Array(taskPoints(task)).fill(1), onAnswer() {} })))))));
`;
const preview = {
  name: "preview",
  resolveId: (source) => (source === "/@preview-entry.js" ? source : undefined),
  load: (source) => (source === "/@preview-entry.js" ? ENTRY : undefined),
  configureServer(server) {
    server.middlewares.use("/preview.html", async (_req, res) => {
      const html = '<!DOCTYPE html><html lang="uk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>' +
        '<body><div id="root"></div><script type="module" src="/@preview-entry.js"></script></body></html>';
      res.setHeader("Content-Type", "text/html");
      res.end(await server.transformIndexHtml("/preview.html", html));
    });
  },
};

const server = await createServer({ root: app, configFile: join(app, "vite.config.ts"), plugins: [preview], logLevel: "error",
  server: { port: 0, host: "127.0.0.1" } });
let browser;
try {
  await server.listen();
  const base = `http://127.0.0.1:${server.httpServer.address().port}/`;
  if (kind === "trainer") {
    const { loadTrainer } = await server.ssrLoadModule("/src/services/trainers.ts");
    const trainer = await loadTrainer(id);
    if (!trainer) throw new Error("Такого тренажера немає");
    for (const mode of trainer.modes) for (const level of [1, 2, 3, 4]) {
      const task = trainer.generate(level, mode.id);
      const solution = task.solution.flatMap((l) => l.parts.filter((p) => typeof p === "string")).join(" ⏎ ");
      console.log(`[${mode.label}, рівень ${level}] ${task.prompt}: ${task.question}\n  ${solution}`);
    }
  }
  mkdirSync(out, { recursive: true });
  browser = await chromium.launch();
  let failed = false;
  for (const [name, width, height] of [["phone", 390, 844], ["desktop", 1100, 800]]) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    page.on("pageerror", (e) => { failed = true; console.error("Помилка на сторінці:", e.message); });
    await page.goto(base + (kind === "test" ? "preview.html" : `#/trainer/${id}`), { waitUntil: "load" });
    await page.waitForSelector(kind === "test" ? ".q" : "main h1, h1", { timeout: 20_000 });
    await page.evaluate(() => document.fonts.ready);
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (extra > 0) { failed = true; console.error(`${name}: вміст ширший за екран на ${extra}px`); }
    const file = resolve(out, `${id.replace("/", "-")}-${name}.png`);
    await page.screenshot({ path: file, fullPage: true });
    console.log(file);
  }
  if (failed) process.exitCode = 1;
} finally {
  await browser?.close();
  await server.close();
}
