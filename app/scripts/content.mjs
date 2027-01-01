// Читає content/ для збірки: каталог для головної та адреси старих сторінок.
import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const root = fileURLToPath(new URL("../../", import.meta.url));
const readJson = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

export function readTests() {
  return globSync("content/tests/**/*.json", { cwd: root }).map((path) => {
    const file = path.replaceAll("\\", "/");
    return { id: file.slice("content/tests/".length, -".json".length), test: readJson(file) };
  });
}

export const readCatalog = () => readJson("content/catalog.json");

export function buildCatalog() {
  const catalog = readCatalog();
  // Де потренуватися перед повторною спробою: тренажер сам перелічує свої тести.
  const practice = new Map(catalog.flatMap(({ id, tests = [] }) => tests.map((test) => [test, `#/trainer/${id}`])));
  const tests = readTests().map(({ id, test }) => ({
    order: test.order ?? Infinity,
    grade: test.grade,
    exam: test.exam,
    points: test.tasks.reduce((n, t) => n + (t.rows?.length ?? t.points ?? 1), 0),
    subject: test.subject,
    title: test.cardTitle ?? test.title,
    description: test.description,
    trainer: false,
    href: `#/test/${id}`,
    practice: practice.get(id),
  }));
  // id — перенесений тренажер, path — стара сторінка.
  const others = catalog.map(({ id, path, legacyPaths: _, tests: __, ...item }) => ({
    ...item,
    href: id ? `#/trainer/${id}` : path,
  }));
  return [...tests, ...others]
    .sort(
      (a, b) =>
        a.grade - b.grade ||
        Number(a.trainer) - Number(b.trainer) ||
        (a.order === b.order ? a.title.localeCompare(b.title, "uk") : a.order - b.order),
    )
    .map(({ order: _, ...item }) => item);
}
