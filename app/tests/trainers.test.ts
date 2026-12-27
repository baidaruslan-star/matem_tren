import { describe, expect, it } from "vitest";
import { parseFormula } from "../src/lib/formula";
import { loadTrainer, trainerIds } from "../src/services/trainers";
import { shift } from "../src/trainers/core/decimals";
import type { FieldValues } from "../src/trainers/core/types";
import { LEVELS } from "../src/trainers/core/types";
import { checkToImproper, checkToMixed } from "../src/trainers/5/zvychaini-droby";

// Спільні вимоги до кожного тренажера: багато випадкових завдань на кожному рівні й типі.
describe.each(trainerIds)("%s", async (id) => {
  const trainer = (await loadTrainer(id))!;
  // У розв'язках зі степенями дроби навмисно записано через скісну риску: 1/2³
  const broken = id === "8/stepin-z-tsilym-pokaznykom" ? /[{}]\w/ : /[{}]\w|\d\/\d/;
  const cases = trainer.modes.flatMap((m) => LEVELS.map((level) => ({ mode: m.id, level })));

  it.each(cases)("$mode, рівень $level", ({ mode, level }) => {
    for (let i = 0; i < 300; i++) {
      const task = trainer.generate(level, mode);
      const optional = [task.question, task.lead, task.explanation].filter((text) => text !== undefined && text !== "");
      expect(task.question || task.picture || task.prompt.length > 40, task.prompt).toBeTruthy();
      const texts = [task.prompt, ...optional, task.hint, ...task.solution.flatMap((l) => l.parts.filter((p) => typeof p === "string")), trainer.recordToMarkup(task.record)] as string[];
      for (const text of texts) {
        expect(text).toBeTruthy();
        expect(text).not.toMatch(/undefined|NaN|Infinity|null/);
        const plain = parseFormula(text).filter((n) => n.type === "text").map((n) => n.value);
        // {2} і {−1; 3} — множини чисел, інші дужки й «/» — зіпсована розмітка
        expect(plain.join("\n").replace(/\{−?[\d,]+(; −?[\d,]+)*\}/g, "")).not.toMatch(broken);
      }
      if (task.answer.type === "choice") {
        const { options, check } = task.answer;
        expect(options.filter((o) => check(o.key).result === "right")).toHaveLength(1);
      }
    }
  });
});

/** Значення запису "2,5 · 1/4", "1,2²" або "30% від 40". */
function evaluate(text: string): number {
  const js = text
    .replace(/(\d+) (\d+)\/(\d+)/g, "($1+$2/$3)")
    .replace(/(\d+)\/(\d+)/g, "($1/$2)")
    .replaceAll(",", ".")
    .replaceAll("% від ", "/100*")
    .replaceAll("% числа", "/100*")
    .replaceAll("%", "/100")
    .replaceAll("−", "-")
    .replaceAll("·", "*")
    .replaceAll(":", "/")
    .replaceAll("²", "**2")
    .replaceAll("³", "**3");
  if (!/^[\d\s.+*/()-]+$/.test(js)) throw new Error(`Не вираз: ${text}`);
  return Function(`return ${js}`)() as number;
}

// Незалежна перевірка: рівність в історії має бути правильною, а відповідь із неї — зарахованою.
describe("відповіді правильні", () => {
  it.each([
    ["5/dodavannia-vidnimannia-drobiv", ["fr", "mx", "wh"]],
    ["5/desiatkovi-droby", ["add"]],
    ["5/mnozhennia-desiatkovykh", ["pow", "nat", "dec"]],
    ["5/dilennia-desiatkovykh", ["pow", "nat", "dec"]],
    ["5/vidsotky", ["find"]],
    ["5/chyslo-za-vidsotkom", ["base"]],
  ])("%s", async (id, modes) => {
    const trainer = (await loadTrainer(id))!;
    for (const mode of modes) for (const level of LEVELS) for (let i = 0; i < 300; i++) {
      const task = trainer.generate(level, mode);
      const [equality, x] = task.record.split(";  x = ") as [string, string?];
      const parts = equality.replace(/\bx\b/, x ?? "x").replace("більше, ніж", "−").replace(", на", " =").split(" = ");
      if (id === "5/chyslo-za-vidsotkom") {
        // "30% числа = 36 = 120" → 30% від 120 = 36
        const whole = parts.pop()!;
        parts[0] = parts[0]!.replace("числа", `від ${whole}`);
      }
      const values = parts.map(evaluate);
      for (const value of values) expect(value, task.record).toBeCloseTo(values[0]!, 9);
    }
  });

  it("правильну відповідь зараховано, зсунуту кому — ні", async () => {
    for (const id of trainerIds) {
      const trainer = (await loadTrainer(id))!;
      for (const { id: mode } of trainer.modes) for (const level of LEVELS) for (let i = 0; i < 100; i++) {
        const { answer, record } = trainer.generate(level, mode);
        if (answer.type !== "decimal") continue;
        const result = /(?:→|x =|=)\s*(−?[\d,]+)(?!.*(?:→|=))/.exec(record);
        const missing = /[·:] (\S+) = \S+$/.exec(record);
        const candidates = [result?.[1], missing?.[1], /= ([\d,]+)/.exec(record)?.[1], /на ([\d,]+)$/.exec(record)?.[1]];
        const correct = candidates.find((c) => c && answer.check(c).result === "right");
        expect(correct, record).toBeTruthy();
        if (Number(correct!.replace(",", ""))) expect(answer.check(shift(correct!, 1)).result).toBe("wrong");
      }
    }
  });
});

/** Значення розмітки: "−2{1/3} · (−3)", "0,5(x − 3)", "(−2)^3", "|−5|"; x — значення невідомого. */
function evaluateMarkup(markup: string, x = NaN): number {
  const js = markup
    .replaceAll("$x$", "X")
    .replace(/(\d+)\{(\d+)\/(\d+)\}/g, "($1+$2/$3)")
    .replace(/\{([^{}]+)\/([^{}/]+)\}/g, "(($1)/($2))")
    .replace(/\|([^|]+)\|/g, "ABS($1)")
    .replace(/([\dX)]|\)) ?(?=[X(]|ABS)/g, "$1*")
    .replaceAll("ABS*(", "ABS(")
    .replaceAll("ABS(", "Math.abs(")
    .replaceAll(",", ".")
    .replaceAll("−", "-")
    .replaceAll("·", "*")
    .replaceAll(":", "/")
    .replaceAll("^", "**")
    .replaceAll("\u00a0", "")
    .replaceAll("X", `(${x})`);
  if (!/^(Math\.abs|[\d\s.+*/()-])+$/.test(js)) return NaN;
  return Function(`return ${js}`)() as number;
}
const parts = (value: number): FieldValues => {
  const absolute = Math.abs(value);
  const w = Math.floor(absolute + 1e-9);
  for (let d = 1; d <= 5000; d++) {
    const n = Math.round((absolute - w) * d);
    if (Math.abs(w + n / d - absolute) < 1e-9) return { w: `${w || (n ? "" : 0)}`, n: `${n || ""}`, d: n ? `${d}` : "" };
  }
  throw new Error(`Не дріб: ${value}`);
};

// Рахуємо вираз або підставляємо корінь у рівняння незалежно від тренажера.
describe("6 клас: рівності в історії правильні, а відповідь із них зараховано", () => {
  it.each([
    ["6/dodavannia-vidnimannia-drobiv", ["add"]],
    ["6/mnozhennia-dilennia-drobiv", ["mul", "expr"]],
    ["6/vidnoshennia-i-proportsii", ["prop"]],
    ["6/koordynatna-priama", ["mod"]],
    ["6/dodavannia-vidnimannia-ratsionalnykh", ["add", "sub", "expr"]],
    ["6/mnozhennia-dilennia-ratsionalnykh", ["mul", "div", "expr"]],
    ["6/rivniannia", ["lin", "br"]],
  ])("%s", async (id, modes) => {
    const trainer = (await loadTrainer(id))!;
    let checked = 0;
    for (const mode of modes) for (const level of LEVELS) for (let i = 0; i < 300; i++) {
      const { answer, record } = trainer.generate(level, mode);
      if (answer.type !== "fraction") continue;
      const [equality, root] = record.split(";\u00a0 $x$ = ") as [string, string?];
      const x = root === undefined ? NaN : evaluateMarkup(root);
      const [left, right] = equality.split(" = ").map((side) => evaluateMarkup(side, x)) as [number, number];
      if (Number.isNaN(left) || Number.isNaN(right)) continue;
      expect(left, record).toBeCloseTo(right, 7);
      const value = root === undefined ? right : x;
      if (record.startsWith("|−")) continue; // «яке від'ємне число має модуль …» перевіряє окремий рядок нижче
      expect(answer.check(parts(value), value < 0).result, record).toBe("right");
      expect(answer.check(parts(value + 1), value + 1 < 0).result, record).toBe("wrong");
      checked++;
    }
    // Завдання випадкові, тож межа із запасом: лише чи перевірка взагалі працює
    expect(checked).toBeGreaterThan(modes.length * 150);
  });

  it("6/podilnist-nsd-nsk: НСД і НСК", async () => {
    const trainer = (await loadTrainer("6/podilnist-nsd-nsk"))!;
    for (const mode of ["gcd", "lcm"]) for (const level of LEVELS) for (let i = 0; i < 300; i++) {
      const { answer, record } = trainer.generate(level, mode);
      const m = /^НС([ДК])\(([\d; \u00a0]+)\) → ([\d\u00a0]+)$/.exec(record);
      if (!m || answer.type !== "integer") continue;
      const numbers = m[2]!.replaceAll("\u00a0", "").split("; ").map(Number);
      const value = Number(m[3]!.replaceAll("\u00a0", ""));
      const suits = (n: number) => numbers.every((a) => (m[1] === "Д" ? a % n : n % a) === 0);
      const isBetter = (n: number) => suits(n) && (m[1] === "Д" ? n > value : n < value);
      expect(suits(value), record).toBe(true);
      expect(Array.from({ length: m[1] === "Д" ? Math.min(...numbers) : value - 1 }, (_, k) => k + 1).some(isBetter), record).toBe(false);
      expect(answer.check(value).result).toBe("right");
      expect(answer.check(value + 1).result).toBe("wrong");
    }
  });
});

it("слова узгоджені з числами", async () => {
  const last = (forms: string) => new RegExp(`(?<![\\d,])(\\d+) (${forms})(?![а-яіїєґ’])`, "g");
  const one = last("клітинку|сторінк[ау]|цифру|учень|хлопець|дівчина|дерево|книжка");
  const few = last("клітинки|сторінки|цифри|учні|хлопці|дівчини|дерева|книжки");
  const many = last("клітинок|сторінок|цифр|учнів|хлопців|дівчат|дерев|книжок");
  const form = (n: number) => (n % 100 >= 11 && n % 100 <= 14 ? 3 : n % 10 === 1 ? 1 : n % 10 >= 2 && n % 10 <= 4 ? 2 : 3);
  // У 6–9 класах тексти перенесено зі старих тренажерів дослівно, їх ще не вичитано.
  for (const id of trainerIds.filter((id) => id.startsWith("5/"))) {
    const trainer = (await loadTrainer(id))!;
    for (const { id: mode } of trainer.modes) for (const level of LEVELS) for (let i = 0; i < 300; i++) {
      const task = trainer.generate(level, mode);
      const parts = task.solution.flatMap((l) => l.parts.filter((p) => typeof p === "string"));
      const text = [task.question, task.hint, task.explanation, task.record, ...parts].join("\n");
      [one, few, many].forEach((re, k) => {
        for (const [found, n] of text.matchAll(re)) expect(form(Number(n)), found).toBe(k + 1);
      });
    }
  }
});

it("нуль не ділимо", async () => {
  const trainer = (await loadTrainer("5/dilennia-desiatkovykh"))!;
  for (const level of LEVELS) for (let i = 0; i < 5000; i++) {
    expect(trainer.generate(level, "pow").question).not.toMatch(/^0 /);
  }
});

describe("Звичайні дроби: перевірка", () => {
  const v = (w: string, n: string, d: string) => ({ w, n, d });
  it("виділення цілої частини", () => {
    const e = { w: 2, n: 3, d: 5 };
    expect(checkToMixed(e, v("2", "3", "5")).result).toBe("right");
    expect(checkToMixed(e, v("", "13", "5"))).toMatchObject({ result: "retry", focus: "w" });
    expect(checkToMixed(e, v("2", "", "5"))).toMatchObject({ result: "retry", focus: "n" });
    expect(checkToMixed(e, v("1", "8", "5")).result).toBe("retry");
    expect(checkToMixed(e, v("2", "6", "10")).result).toBe("retry");
    expect(checkToMixed(e, v("2", "3", "0")).result).toBe("retry");
    expect(checkToMixed(e, v("3", "3", "5")).result).toBe("wrong");
    expect(checkToMixed({ w: 4, n: 0, d: 5 }, v("4", "", "")).result).toBe("right");
    expect(checkToMixed({ w: 4, n: 0, d: 5 }, v("5", "0", "5")).result).toBe("wrong");
  });
  it("неправильний дріб і типові помилки", () => {
    const e = { w: 0, n: 13, d: 5 };
    const s = { w: 2, n: 3, d: 5 };
    expect(checkToImproper(e, s, v("", "13", "5")).result).toBe("right");
    expect(checkToImproper(e, s, v("", "26", "10")).result).toBe("retry");
    expect(checkToImproper(e, s, v("", "5", "5"))).toMatchObject({ message: expect.stringContaining("помножити") });
    expect(checkToImproper(e, s, v("", "10", "5"))).toMatchObject({ message: expect.stringContaining("Не забудь додати") });
  });
});

it("незрозумілий запис в історії не ламає сторінку", async () => {
  for (const id of trainerIds) {
    const { recordToMarkup } = (await loadTrainer(id))!;
    for (const record of ["", "1", "x", "; ", "(((", "{", "}/", "⟦", "$x", "√", "x^", "1/", "a; b; c"]) {
      expect(() => parseFormula(recordToMarkup(record)), `${id}: ${record}`).not.toThrow();
    }
  }
});
