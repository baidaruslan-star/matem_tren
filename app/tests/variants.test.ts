import { expect, it } from "vitest";
import type { MathTest } from "../src/lib/testSchema";
import { allVariants, pickVariant, variantCount } from "../src/lib/variants";

const test: MathTest = {
  grade: 7, subject: "Алгебра", title: "Т", minutes: 10,
  tasks: [
    { type: "open", question: "1 + 1", answer: "2", form: "decimal", variants: [{ question: "1 + 2", answer: "3" }, { question: "2 + 2", answer: "4" }] },
    { type: "open", question: "5 + 1", answer: "6", variants: [{ question: "5 + 2", answer: "7" }] },
    { type: "open", question: "9", answer: "9" },
  ],
};
const answers = (n: number) => pickVariant(test, n).tasks.map((t) => t.type !== "matching" && t.answer);

it("варіант замінює лише свої поля", () => {
  expect(variantCount(test)).toBe(3);
  expect(pickVariant(test, 1).tasks[0]).toEqual({ type: "open", question: "1 + 2", answer: "3", form: "decimal" });
  expect([0, 1, 2].map(answers)).toEqual([["2", "6", "9"], ["3", "7", "9"], ["4", "6", "9"]]);
  expect(allVariants(test)).toHaveLength(3);
});
it("тест без варіантів має один", () => {
  expect(variantCount({ ...test, tasks: [test.tasks[2]!] })).toBe(1);
});
