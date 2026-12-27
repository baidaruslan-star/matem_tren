import { describe, expect, it } from "vitest";
import { loadTrainer } from "../src/services/trainers";
import { evaluate, isClose, parse, textMarkup, typedMarkup } from "../src/trainers/core/expression";
import { checkExpression, isUnfinishedExpression, isUnfinishedNumber, letterSamples } from "../src/trainers/core/expressionTask";
import { emptyInput, ERASE, OK, press, type Input } from "../src/trainers/core/input";
import { checkInterval, end, interval } from "../src/trainers/core/interval";
import { checkUnion, solveBySigns, unionText } from "../src/trainers/core/intervalUnion";
import { readEquation, readLinear } from "../src/trainers/core/linearSystem";
import { format as formatPolynomial, isEqual, multiply, parsePolynomial } from "../src/trainers/core/polynomial";
import { parse as parsePower, formatMonomial } from "../src/trainers/core/powers";
import { parseProgress } from "../src/trainers/core/progress";
import { walk } from "../src/trainers/core/steps";
import { format as formatSurd, parseSurds } from "../src/trainers/core/surd";
import { LEVELS, type Level, type Task, type TextAnswer } from "../src/trainers/core/types";

const valueOf = (text: string, values = {}) => evaluate(parse(text), values);
const COUNT = 300;
async function forEachTask(id: string, action: (task: Task, mode: string, level: Level) => void) {
  const trainer = (await loadTrainer(id))!;
  for (const { id: mode } of trainer.modes) for (const level of LEVELS) for (let i = 0; i < COUNT; i++) {
    action(trainer.generate(level, mode), mode, level);
  }
}

describe("вирази", () => {
  it("значення", () => {
    expect(["2 + 3·4", "−2²", "(−2)²", "3√4/2", "2(1 + 3)", "2_1/4", "1,5·2", "|3|", "2^{3 − 1}"].map((e) => valueOf(e)))
      .toEqual([14, -4, 4, 3, 8, 2.25, 3, null, 4]);
    expect(["2+", "(3", "1,", "x + 1", ""].map((e) => valueOf(e))).toEqual([null, 3, null, null, null]);
    expect(valueOf("2x² − xy", { x: 3, y: 2 })).toBe(12);
  });
  it("розмітка", () => {
    expect(textMarkup("Підстав $x = −3$ у (x + 1)")).toBe("Підстав $x$\u00a0= −3 у ($x$ + 1)");
    expect(typedMarkup("(x+1)/2;3")).toBe("{$x$\u00a0+\u00a01/2};\u00a03");
  });
  it("перевірка чисел", () => {
    const check = (text: string, answers: string[]) =>
      checkExpression(text, { answers, several: answers.length > 1, isUnfinished: isUnfinishedNumber, traps: [["7", "типова"]] });
    expect(check("−3/4", ["−0,75"]).result).toBe("right");
    expect(check("6/8", ["3/4"])).toMatchObject({ result: "retry", message: expect.stringContaining("скороти дріб") });
    expect(check("1+1", ["2"])).toMatchObject({ result: "retry", message: expect.stringContaining("обчисли") });
    expect(check("7", ["2"])).toMatchObject({ result: "wrong", message: "типова" });
    expect(check("3;2", ["2", "3"]).result).toBe("right");
    expect(check("2", ["2", "3"])).toMatchObject({ result: "wrong", message: expect.stringContaining("ще одне") });
    expect([check("2;3", ["2"]).result, check("2+", ["2"]).result]).toEqual(["retry", "retry"]);
  });
  it("перевірка виразів із буквами", () => {
    const check = (text: string, answer: string) =>
      checkExpression(text, { answers: [answer], isUnfinished: isUnfinishedExpression, samples: letterSamples(["x"]) }).result;
    expect([check("2x+x", "3x"), check("3x", "3x"), check("√8x", "2√2x"), check("x+3", "3x")]).toEqual(["retry", "right", "retry", "wrong"]);
  });
});

it("многочлени", () => {
  const p = (text: string) => parsePolynomial(text)!;
  expect(formatPolynomial(multiply(p("a+b"), p("a-b")))).toBeTruthy();
  expect(isEqual(multiply(p("a+b"), p("a-b")), p("a²-b²"))).toBe(true);
  expect(isEqual(p("a²+b²"), p("a²-b²"))).toBe(false);
  expect(parsePolynomial("a+")).toBeNull();
});
it("числа з коренями", () => {
  expect(parseSurds("√12; (1±√5)/2")!.map(formatSurd)).toEqual(["2√3", "⟦1 + √5¦2⟧", "⟦1 − √5¦2⟧"]);
  expect([parseSurds("√"), parseSurds("2+")]).toEqual([null, null]);
});
it("степені з цілим показником", () => {
  expect(formatMonomial(parsePower("2a⁻²·3a⁵")!)).toBe("6a³");
  expect(parsePower("2a⁻")).toBeNull();
});

describe("проміжки", () => {
  it("один проміжок", () => {
    const check = (text: string) => checkInterval(text, { answer: interval(-2, 5, true, false), messages: { brackets: "дужки", outside: "", opposite: "" } }).result;
    expect(["[−2;5)", "−2≤x<5", "(−2;5)", "[5;−2)", "[−2"].map(check)).toEqual(["right", "right", "wrong", "retry", "retry"]);
  });
  it("метод інтервалів", () => {
    // (x − 1)²(x + 2)/(x − 3) ≤ 0
    const factors = [{ root: end(1), power: 2 }, { root: end(-2), power: 1 }, { root: end(3), power: 1, isInBottom: true }];
    const { signs, solution } = solveBySigns(factors, 1, "≤");
    expect(signs).toEqual([1, -1, -1, 1]);
    expect(unionText(solution)).toContain("−2");
    expect(["[−2;3)", "[−2;3]", "[−2;1)∪(1;3)"].map((text) => checkUnion(text, solution).result)).toEqual(["right", "wrong", "wrong"]);
    expect(checkUnion("[−2;1]∪[1;3)", solution).result).not.toBe("wrong");
    const isolated = solveBySigns(factors, 1, "≥").solution;
    expect(checkUnion("(−∞;−2]∪{1}∪(3;∞)", isolated).result).toBe("right");
    expect(checkUnion("(−∞;−2]∪(3;∞)", isolated).result).toBe("wrong");
  });
});

/** Права й ліва частини рівняння після підстановки пари */
const isSatisfied = (equation: string, values: Record<string, number>) => {
  const [left, right] = equation.split(" = ").map((side) => valueOf(side, values));
  if (left === null || right === null || left === undefined || right === undefined) throw new Error(`Не рівняння: ${equation}`);
  return isClose(left, right);
};
const toNumber = (text: string) => Number(text.replace("−", "-").replace(",", "."));
const textAnswer = (task: Task) => task.answer as TextAnswer;

describe("9/systemy-rivnian", () => {
  it("усі розв'язки задовольняють систему, а відповідь зараховано", async () => {
    let checked = 0;
    await forEachTask("9/systemy-rivnian", ({ answer, record, solution }) => {
      const equations = record.split(" і ").map((e) => e.replaceAll("$", ""));
      const last = solution.at(-1)!.parts[0];
      if (equations.length !== 2 || answer.type !== "text" || typeof last !== "string" || !last.startsWith("Відповідь: (")) return;
      const plain = last.replace("Відповідь: ", "").replace(/[\s$]/g, "").replace(/\{(\d+)\/(\d+)\}/g, "$1/$2");
      for (const [, x, y] of plain.matchAll(/\(([^;]+);([^)]+)\)/g)) {
        if (x!.includes("/") || y!.includes("/")) continue;
        const values = { x: toNumber(x!), y: toNumber(y!) };
        for (const equation of equations) expect(isSatisfied(equation, values), `${record}: ${plain}`).toBe(true);
      }
      expect(answer.check(plain).result, record).toBe("right");
      expect(answer.check("(98;99)").result).toBe("wrong");
      checked++;
    });
    expect(checked).toBeGreaterThan(1000);
  });
});

describe("7/systemy-liniinykh-rivnian", () => {
  it("пара задовольняє умову", async () => {
    let checked = 0;
    await forEachTask("7/systemy-liniinykh-rivnian", (task) => {
      if (!task.steps) return;
      const [, a, b] = /^\((.+);(.+)\)$/.exec(task.steps.answer)!;
      const [first, second] = [toNumber(a!), toNumber(b!)];
      const answer = textAnswer(task);
      const [x, y] = answer.letters as [string, string];
      const equations = task.record.startsWith("y = kx + b")
        ? [...task.record.matchAll(/[AB]\((−?\d+); (−?\d+)\)/g)].map(([, px, py]) => `${toNumber(py!)} = ${px!.startsWith("−") ? `−${px!.slice(1)}` : px}k + b`.replace(/^-/, "−"))
        : task.record.split("; ");
      expect(equations).toHaveLength(2);
      for (const equation of equations) expect(isSatisfied(equation, { [x]: first, [y]: second }), task.record).toBe(true);
      expect(answer.check(task.steps.answer).result).toBe("right");
      expect(answer.check(`${x}=${a};${y}=${b}`).result).toBe("right");
      if (first !== second) expect(answer.check(`(${b};${a})`)).toMatchObject({ result: "wrong", message: expect.stringContaining("Переплутано") });
      checked++;
    });
    expect(checked).toBeGreaterThan(2000);
  });
  it("готові записи кроків проходять перевірку, кроків стільки, скільки обіцяно", async () => {
    await forEachTask("7/systemy-liniinykh-rivnian", ({ steps, record, topic }) => {
      if (!steps) return;
      const { total, lines } = walk(steps.first);
      expect(total, record).toBe(steps.total);
      expect(lines.join()).not.toMatch(/undefined|NaN|Infinity|□/);
      const plan = topic!.includes("-") ? 5 : 4;
      for (let step = steps.first, next = steps.first as typeof step | null; next; next = step.complete(step.model.text).next) {
        step = next;
        expect(step.rule).toBeLessThan(plan);
        expect(step.answer.check(step.model.text).result, `${record}: ${step.model.text}`).toBe("right");
      }
    });
  });
  it("за один раз можна виконати два кроки: одразу записати x = 3", async () => {
    let checked = 0;
    await forEachTask("7/systemy-liniinykh-rivnian", (task, mode, level) => {
      if (mode !== "sub" || level !== 1 || !task.steps) return;
      const letters = textAnswer(task).letters!;
      const values = task.steps.answer.slice(1, -1).split(";");
      const { first } = task.steps;
      const i = letters.findIndex((letter, j) => first.answer.check(`${letter}=${values[j]}`).result === "right");
      expect(i, task.record).toBeGreaterThanOrEqual(0);
      expect(first.complete(`${letters[i]}=${values[i]}`)).toMatchObject({ count: 2, next: { rule: 3 } });
      checked++;
    });
    expect(checked).toBe(COUNT);
  });
});

it("читання лінійних рівнянь", () => {
  const xy = ["x", "y"] as const;
  expect(readLinear("3(x − 2) + y/2", xy)).toEqual({ coefficients: [3, 0.5], constant: -6 });
  expect([readLinear("xy", xy), readLinear("x²", xy), readLinear("z", xy), readLinear("1/0", xy)]).toEqual([null, null, null, null]);
  expect(readEquation("2x + 1 = y − 3", xy)).toEqual({ coefficients: [2, -1], constant: -4 });
  expect([readEquation("x = 1 = y", xy), readEquation("x + y", xy), readEquation("x =", xy)]).toEqual([null, null, null]);
});

it("введення тексту: букви, символи з клавіатури, обмеження довжини", () => {
  const answer: TextAnswer = {
    type: "text", placeholder: "", letters: ["x"], maxLength: 4, toMarkup: String, check: () => ({ result: "right" }),
    keypad: { columns: 5, keys: [{ key: "1" }, { key: "+" }], keyboard: { "*": "·" } },
  };
  const type = (keys: string[]) => keys.reduce<Input>((input, key) => press(answer, input, key)?.input ?? input, emptyInput(answer));
  expect(type(["1", "·", "x", "y", "2"])).toEqual({ type: "text", text: "1·x" });
  expect(type(["1", "1", "1", "1", "1", ERASE])).toEqual({ type: "text", text: "111" });
  expect(press(answer, { type: "text", text: "1" }, OK)?.submit).toBe(true);
});

it("прогрес: вибір «за кроками» зберігається", () => {
  const read = (way?: string) => parseProgress(JSON.stringify({ way }), ["a"], "a").way;
  expect([read("ans"), read("steps"), read("?"), read()]).toEqual(["ans", "steps", undefined, undefined]);
});
