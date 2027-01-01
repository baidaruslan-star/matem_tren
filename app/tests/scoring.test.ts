import { describe, expect, it } from "vitest";
import raw from "../../content/tests/8/kvadratni-koreni.json";
import { checkTask, checkTest, gradeOf, normalizeNumber, pluralPoints, type Answer } from "../src/lib/scoring";
import { testSchema, type OpenTask } from "../src/lib/testSchema";

const test = testSchema.parse(raw);
const correct: Answer[] = test.tasks.map((t) =>
  t.type === "matching" ? t.rows.map((r) => r.answer) : (t.answer as string | number),
);
const score = (answers: Answer[]) => checkTest(test, answers).flat().reduce((a, b) => a + b, 0);

describe("підрахунок балів", () => {
  it("усі правильні відповіді дають 12", () => expect(score(correct)).toBe(12));
  it("без відповідей 0", () => {
    expect(score([])).toBe(0);
    expect(checkTest(test, []).flat()).toHaveLength(12);
  });
  it("кожна пара відповідності оцінюється окремо", () => {
    const answers = [...correct];
    answers[6] = [3, null, 0];
    expect(checkTest(test, answers)[6]).toEqual([1, 0, 0]);
    expect(score(answers)).toBe(10);
  });
  it("перший варіант (індекс 0) не плутається з порожньою відповіддю", () => {
    expect(checkTest(test, [0])[0]).toEqual([1]);
    expect(checkTest(test, [undefined])[0]).toEqual([0]);
  });
});

it("тест НМТ: відкрите завдання дає 2 бали, 32 бали переводяться в 12-бальну оцінку", () => {
  const open: OpenTask = { type: "open", points: 2, question: "?", answer: "0.25" };
  expect(checkTask(open, "1/4")).toEqual([1, 1]);
  expect(checkTask(open, "4")).toEqual([0, 0]);
  const points = (right: number, total: number) => Array.from({ length: total }, (_, i) => (i < right ? 1 : 0));
  expect([32, 16, 0].map((n) => gradeOf(points(n, 32)))).toEqual([12, 6, 0]);
  expect(Array.from({ length: 13 }, (_, n) => gradeOf(points(n, 12)))).toEqual(Array.from({ length: 13 }, (_, n) => n));
});

describe("запис числа", () => {
  it.each([
    ["37", "37"], [" 3 7 ", "37"], ["1 000", "1000"], ["37,0", "37"], ["0,50", "0.5"], ["+4", "4"],
    ["−5", "-5"], ["–5", "-5"], ["x=3", "3"], ["Х = 3", "3"], ["x1 = 3", "3"],
    ["12 см", "12"], ["12 см²", "12"], ["5%", "5"], ["99/17", "99/17"], ["", ""], ["5x", "5x"], ["5/2", "5/2"],
  ])("%j → %j", (input, expected) => expect(normalizeNumber(input)).toBe(expected));
});

describe("кілька коренів", () => {
  const task = { type: "open" as const, question: "?", answer: ["-4.5", "4.5"] };
  it.each(["-4,5; 4,5", "4,5;−4,5", "4.5 -4.5", "±4,5", "x1 = -4,5; x2 = 4,5", "− 4,5; 4,5"])(
    "%j правильно", (s) => expect(checkTask(task, s)).toEqual([1]));
  it.each(["4,5", "-4,5; 4,5; 1", "", "-4,5; 4", "abc"])(
    "%j неправильно", (s) => expect(checkTask(task, s)).toEqual([0]));
});

describe("рівні числа", () => {
  const score = (answer: string | string[], input: string, form?: OpenTask["form"]) =>
    checkTask({ type: "open", question: "?", answer, form }, input)[0];
  it.each([
    ["0.5", "1/2"], ["0.5", "5 / 10"], ["0.5", "½"], ["-0.5", "−1/2"], ["2.5", "2 1/2"], ["2.5", "x = 2½ см"],
    ["7/3", "7/3"], ["7/3", "14/6"], ["7/3", "2 1/3"], ["7/3", "2  2 / 6"], ["-7/3", "-2 1/3"], ["-7/3", "− 14/6"], ["5/4", "1,25"],
    ["7", "7,0"], ["1000", "1 000"], ["0", "-0"],
  ])("%j: %j правильно", (answer, input) => expect(score(answer, input)).toBe(1));
  it.each([
    ["7/3", "21/3"], ["7/3", "2,33"], ["7/3", "1 4/3"], ["7/3", "-2 1/3"], ["0.5", "1/0"], ["0.5", "1/2/1"], ["0.5", ""], ["0.5", "1/"],
    ["7", "84/12"], ["7", "6 2/2"], ["7/3", "7 3"], ["0", "0/5"], ["0", ""],
  ])("%j: %j неправильно", (answer, input) => expect(score(answer, input)).toBe(0));

  it("корені", () => {
    for (const s of ["-1/2; 3", "3 -0,5", "x1 = -1/2; x2 = 3", "3; -2/4"]) expect(score(["-0.5", "3"], s), s).toBe(1);
    for (const s of ["±2 1/2", "±5/2", "-2 1/2; 2 1/2", "2,5; -5/2"]) expect(score(["-2.5", "2.5"], s), s).toBe(1);
    expect(score(["-1", "0.5"], "-1 1/2")).toBe(1);
    expect(score(["-1.5", "2"], "-1 1/2; 2")).toBe(1);
    for (const s of ["-1/2", "-1/2; 6/2", "-1/2; 3; 1/0", "-0,5; -1/2"]) expect(score(["-0.5", "3"], s), s).toBe(0);
  });

  it.each([
    ["decimal", "0.5", ["0,5", "0,50"], ["1/2", "½"]],
    ["fraction", "3/2", ["3/2", "6/4", "1 1/2"], ["1,5"]],
    ["improper", "3/2", ["3/2", "6/4"], ["1 1/2", "1,5"]],
    ["irreducible", "3/2", ["3/2"], ["6/4", "1 1/2", "1,5"]],
  ] as const)("умова вимагає запис %s", (form, answer, right, wrong) => {
    for (const s of right) expect(score(answer, s, form), s).toBe(1);
    for (const s of wrong) expect(score(answer, s, form), s).toBe(0);
  });
});

it("відмінювання балів", () => {
  expect([0, 1, 2, 4, 5, 12].map(pluralPoints)).toEqual(["балів", "бал", "бали", "бали", "балів", "балів"]);
});
