// Переносить завдання зі старих HTML-сторінок у content/.
//   npm run migrate              створити або оновити файли
//   npm run migrate -- --check   лише показати, що розійшлося зі старими сторінками
//
// Старі сторінки мають кілька різних розміток формул. Тому беремо не вихідний
// рядок, а результат функції fx() самої сторінки, і записуємо його єдиною розміткою.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { parseHTML } from "linkedom";

const root = fileURLToPath(new URL("../../", import.meta.url));
const check = process.argv.includes("--check");
const read = (path) => readFileSync(join(root, path), "utf8");
const between = (s, from, to) => s.slice(s.indexOf(from), s.indexOf(to));
const { document } = parseHTML("<html><body></body></html>");
const output = new Map();

function domOf(html) {
  const el = document.createElement("div");
  el.innerHTML = html;
  return el;
}

const isLimits = (el) => el?.nodeName === "SPAN" && /flex-direction:\s*column/.test(el.getAttribute("style") ?? "");
const script = (mark, body, next) => {
  const short = mark === "^" ? /^(n|[−-]?\d+)$/ : /^(n|\d+)$/;
  return short.test(body) && !/^\d/.test(next) ? mark + body : `${mark}{${body}}`;
};

function toMarkup(node, addFigure) {
  const inner = (el) => toMarkup(el, addFigure);
  const kids = [...node.childNodes];
  let out = "";
  kids.forEach((n, i) => {
    if (n.nodeType === 3) {
      out += n.textContent;
      return;
    }
    const spans = [...n.childNodes].filter((c) => c.nodeName === "SPAN");
    const next = kids[i + 1]?.textContent ?? "";
    const cls = n.getAttribute("class");
    if (n.nodeName.toLowerCase() === "svg") out += `![${addFigure(n.outerHTML)}]`;
    else if (n.nodeName === "SUP") out += script("^", inner(n), next);
    else if (n.nodeName === "SUB") out += script("_", inner(n), next);
    else if (n.nodeName === "I") out += `**${inner(n)}**`;
    else if (cls === "fr") out += `{${inner(spans[0])}/${inner(spans[1])}}`;
    else if (cls === "rt") out += `~${inner(spans[0])}~`;
    else if (cls === "sys") out += `⟦${inner(spans[0])}|${inner(spans[1])}⟧`;
    else if (cls === "bp") out += n.textContent === "(" ? "[[" : "]]";
    else if (isLimits(n)) out += `_{${inner(spans[1])}}^{${inner(spans[0])}}`;
    else if (n.nodeName === "SPAN" && n.textContent === "∫") out += "∫";
    else if (n.nodeName === "SPAN" && /nowrap/.test(n.getAttribute("style") ?? "")) out += "`" + inner(n) + "`";
    else throw new Error(`невідомий елемент: ${n.outerHTML.slice(0, 200)}`);
  });
  return out;
}

const clean = (s) => s.replace(/\s+/g, " ").replace(/\.(?=\p{Lu})/gu, ". ").replace(/\.? *$/, "").trim();

const index = read("index.html");
const cards = runInNewContext(
  between(index, "const BASE", "const $ =") + ";TESTS.map(x => ({...x, path: x.f && (x.p || BASE) + x.f}))",
);

function migrate(path) {
  const html = read(path);
  const page = runInNewContext(
    between(html, "const TOPIC", "const $ =") +
      ";({TOPIC, MAX_SEC, TESTS, MATCH, OPEN, fx: typeof fx === 'function' ? fx : (t => t)})",
  );
  const h1 = clean(/<h1>([\s\S]*?)<\/h1>/.exec(html)[1]);
  const grade = Number(/class="sub">(\d+) клас/.exec(html)[1]);
  const position = cards.findIndex((c) => c.path === path);
  const card = cards[position];
  const name = basename(path, ".html").replace(new RegExp(`-${grade}$`), "");
  const id = `${grade}/${name}`;

  let figures = 0;
  const convert = (text) =>
    toMarkup(domOf(page.fx(text)), (svg) => {
      const figure = `${id}-${++figures}`;
      output.set(`content/figures/${figure}.svg`, `${svg}\n`);
      return figure;
    }).trim();

  const title = h1.includes("<") ? page.TOPIC : h1;
  const cardTitle = clean(card.t);
  const description = domOf(/class="sub">\d+ клас, [^.]*\.([\s\S]*?)\s*10 завдань, 12 балів/.exec(html)[1]);
  const openAnswer = (a) => (Array.isArray(a) ? (a.length > 1 ? a.map(String) : String(a[0])) : String(a));

  const test = {
    legacyPaths: [path],
    grade,
    subject: card.s,
    order: position,
    title,
    ...(cardTitle !== title && { cardTitle }),
    ...(page.TOPIC !== title && { topic: page.TOPIC }),
    ...(description.textContent.trim() && { description: toMarkup(description).trim() }),
    minutes: page.MAX_SEC / 60,
    tasks: [
      ...page.TESTS.map((t) => ({
        type: "choice", question: convert(t.q), options: t.o.map(convert), answer: t.a,
      })),
      {
        type: "matching",
        question: convert(page.MATCH.q),
        rows: page.MATCH.rows.map((r) => ({ expression: convert(r.e), answer: r.a })),
        options: page.MATCH.opts.map(convert),
      },
      ...page.OPEN.map((t) => ({
        type: "open", question: convert(t.q), answer: openAnswer(t.a), ...(t.ph && { placeholder: t.ph }),
      })),
    ],
  };
  return { id, test };
}

const pages = readdirSync(root)
  .filter((d) => /^(test|trenazer)_/.test(d))
  .sort()
  .flatMap((d) => readdirSync(join(root, d)).filter((f) => f.endsWith(".html")).sort().map((f) => `${d}/${f}`))
  .filter((path) => read(path).includes("const TOPIC"));

const seen = new Map();
for (const path of pages) {
  const twin = seen.get(read(path));
  if (twin) {
    twin.legacyPaths.push(path); // точна копія вже перенесеного тесту
    continue;
  }
  const { id, test } = migrate(path);
  seen.set(read(path), test);
  output.set(`content/tests/${id}.json`, test);
}

// Старі адреси, за якими файлу немає через помилку в назві.
const FIXED = { "trenazer_5/ ch_vids.html": "trenazer_5/ch_vids.html" };
output.set(
  "content/catalog.json",
  cards.flatMap((c, order) => {
    const path = FIXED[c.path] ?? c.path;
    const exists = !!path && existsSync(join(root, path));
    if (!c.tr && exists) return [];
    return [{ grade: c.g, subject: c.s, title: clean(c.t), order, trainer: !!c.tr, ...(exists && { path }) }];
  }),
);

let changed = 0;
for (const [file, content] of output) {
  const text = typeof content === "string"
    ? content
    : JSON.stringify(content, null, 2).replaceAll("\u00a0", "\\u00a0") + "\n";
  const target = join(root, file);
  if (existsSync(target) && readFileSync(target, "utf8") === text) continue;
  changed++;
  console.log(check ? "відрізняється:" : "записано:", file);
  if (!check) {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, text);
  }
}
console.log(`Тестів: ${seen.size}, файлів: ${output.size}, ${check ? "відмінностей" : "змінено"}: ${changed}`);
if (check && changed) process.exitCode = 1;
