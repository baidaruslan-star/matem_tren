import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readCatalog, readTests, root } from "../scripts/content.mjs";
import { figureIds, parseFormula, type FormulaNode } from "../src/lib/formula";
import { EXAM_POINTS, testSchema } from "../src/lib/testSchema";
import { checkTest } from "../src/lib/scoring";
import { trainerIds } from "../src/services/trainers";
import { taskTexts } from "../src/services/tests";
import { allVariants } from "../src/lib/variants";

const tests = readTests();

/** Увесь звичайний текст: розмітка, що лишилася в ньому, не розпізналась. */
function plainText(nodes: FormulaNode[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case "text": return n.value;
        case "bracket": case "figure": case "blank": case "star": case "caret": case "hole": return "";
        case "fraction": return plainText(n.top) + plainText(n.bottom);
        case "system": return n.rows.map(plainText).join("");
        case "integral": return plainText(n.from) + plainText(n.to);
        default: return plainText(n.body);
      }
    })
    .join("");
}

it("знайдено файли завдань", () => expect(tests.length).toBeGreaterThan(0));

describe.each(tests)("$id", ({ id, test }) => {
  const variants = allVariants(test);
  const texts = [test.description ?? "", ...variants.flatMap((v) => v.tasks).flatMap(taskTexts)];

  it("відповідає схемі, а папка класу збігається", () => {
    expect(testSchema.safeParse(test).error?.issues ?? []).toEqual([]);
    expect(id.split("/")[0]).toBe(String(test.grade));
  });

  it("кожен варіант є повним тестом і відрізняється від основного", () => {
    for (const variant of variants) expect(testSchema.safeParse(variant).error?.issues ?? []).toEqual([]);
    for (const { type, variants: own = [], ...base } of test.tasks) {
      const seen = [base, ...own.map((v) => ({ ...base, ...v }))].map((t) => JSON.stringify(t));
      expect(new Set(seen).size, `${type}: ${base.question}`).toBe(seen.length);
      for (const v of own) if ("rows" in base && "rows" in v) expect(v.rows).toHaveLength(base.rows.length);
    }
  });

  it("вимогу до запису в умові підкріплено полем form", () => {
    for (const task of variants.flatMap((v) => v.tasks)) {
      if (task.type === "open") expect(Boolean(task.form), task.question).toBe(/запишіть [а-яіїє ]*дробом|у вигляді [а-яіїє ]*дробу/.test(task.question));
    }
  });

  it("уся розмітка розпізнається", () => {
    for (const text of texts) expect(plainText(parseFormula(text)), text).not.toMatch(/[{}^_~`⟦⟧]|\*\*|\[\[|\]\]|!\[|<\/?\w|&\w+;/);
  });

  it("малюнки існують і не містять скриптів", () => {
    for (const figure of texts.flatMap(figureIds)) {
      const svg = readFileSync(`${root}content/figures/${figure}.svg`, "utf8");
      expect(svg).toMatch(/^<svg /);
      expect(svg).not.toMatch(/<script|<foreignObject|\son\w+=|javascript:/i);
    }
  });

  it.each(variants.map((v, n) => [n + 1, v] as const))("варіант %i: правильні відповіді дають найбільший бал", (_, variant) => {
    const answers = variant.tasks.map((t) => {
      if (t.type === "matching") return t.rows.map((r) => r.answer);
      return Array.isArray(t.answer) ? t.answer.join("; ").replaceAll(".", ",") : t.answer;
    });
    expect(checkTest(variant, answers).flat()).toEqual(Array(variant.exam ? EXAM_POINTS[variant.exam] : 12).fill(1));
  });
});

it("старі адреси не повторюються", () => {
  const paths = [...tests.map((t) => t.test), ...readCatalog()].flatMap((t) => t.legacyPaths ?? []);
  expect(new Set(paths).size).toBe(paths.length);
});

it("тренажери з каталогу існують", () => {
  const catalog = readCatalog();
  expect(catalog.filter((t) => !t.id && !t.path).map((t) => t.title), "картки без сторінки").toEqual([]);
  expect(catalog.flatMap((t) => t.path ?? []).filter((path) => !existsSync(root + path))).toEqual([]);
  expect(catalog.flatMap((t) => t.id ?? []).sort()).toEqual([...trainerIds].sort());
});

it("тренажери посилаються на наявні тести, кожен тест має один тренажер", () => {
  const linked = readCatalog().flatMap((t) => t.tests ?? []);
  expect(linked.filter((id) => !tests.some((t) => t.id === id))).toEqual([]);
  expect(new Set(linked).size).toBe(linked.length);
});
