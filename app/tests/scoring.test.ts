import { describe, expect, it } from "vitest";
import raw from "../../content/tests/8/kvadratni-koreni.json";
import { checkTest, normalizeNumber, pluralPoints, type Answer } from "../src/lib/scoring";
import { testSchema } from "../src/lib/testSchema";

const test = testSchema.parse(raw);
const correct: Answer[] = test.tasks.map((t) =>
  t.type === "matching" ? t.rows.map((r) => r.answer) : t.answer,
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

describe("запис числа", () => {
  it.each([
    ["37", "37"], [" 3 7 ", "37"], ["37,0", "37"], ["0,50", "0.5"],
    ["−5", "-5"], ["–5", "-5"], ["x=3", "3"], ["Х = 3", "3"], ["", ""], ["abc", "abc"],
  ])("%j → %j", (input, expected) => expect(normalizeNumber(input)).toBe(expected));
});

it("відмінювання балів", () => {
  expect([0, 1, 2, 4, 5, 12].map(pluralPoints)).toEqual(["балів", "бал", "бали", "бали", "балів", "балів"]);
});
