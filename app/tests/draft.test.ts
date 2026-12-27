import { expect, it } from "vitest";
import { isAnswered, openAnswerMarkup, parseDraft, unanswered } from "../src/lib/draft";
import type { MathTest } from "../src/lib/testSchema";

const test: MathTest = {
  grade: 7, subject: "Алгебра", title: "Т", minutes: 10,
  tasks: [
    { type: "choice", question: "?", options: ["1", "2"], answer: 0 },
    { type: "matching", question: "?", options: ["1", "2"], rows: [{ expression: "a", answer: 0 }, { expression: "b", answer: 1 }] },
    { type: "open", question: "?", answer: "5" },
  ],
};
const draft = (answers: unknown) => ({ id: "x", startedAt: 1, answers });

it("чернетка переживає збереження", () => {
  // JSON перетворює undefined на null
  const saved = JSON.parse(JSON.stringify(draft([undefined, [1, null], "5"])));
  expect(parseDraft(saved, test)).toEqual(draft([undefined, [1, null], "5"]));
  expect(parseDraft(draft([]), test)?.answers).toEqual([undefined, undefined, undefined]);
});
it("пошкоджене й застаріле відкидається", () => {
  for (const bad of [null, 5, "x", {}, { id: "x", startedAt: "1", answers: [] }, draft("5")]) expect(parseDraft(bad, test)).toBeNull();
  expect(parseDraft(draft([2, [0], 5]), test)?.answers).toEqual([undefined, undefined, undefined]);
  expect(parseDraft(draft([-1, [0, 9], ""]), test)?.answers).toEqual([undefined, [0, null], ""]);
});
it("завдання без відповіді", () => {
  expect(unanswered(test, [])).toEqual([1, 2, 3]);
  expect(unanswered(test, [0, [1, null], " "])).toEqual([2, 3]);
  expect(isAnswered(0)).toBe(true);
});
it("правильна відповідь у розмітці", () => {
  expect(openAnswerMarkup("-0.5")).toBe("−0,5");
  expect(openAnswerMarkup("-7/3")).toBe("−{7/3}");
  expect(openAnswerMarkup(["-2", "5"])).toBe("−2; 5");
});
