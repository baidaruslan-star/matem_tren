import { multiply, places, shift } from "./decimals";
import type { DecimalDraft } from "./decimalTask";
import { randomInt } from "./random";
import { line, note, type SolutionLine } from "./solution";

/** 37 → "0,37". */
export const percentToDecimal = (p: string | number) => shift(String(p), -2);
export const percentOf = (n: string, p: string | number) => multiply(n, percentToDecimal(p));

/** Підбирає ціле число, p% якого має не більш як maxPlaces цифр після коми. */
export function randomBase(p: string | number, min: number, max: number, maxPlaces = 0): string | null {
  for (let i = 0; i < 400; i++) {
    const n = String(randomInt(min, max));
    if (places(percentOf(n, p)) <= maxPlaces) return n;
  }
  return null;
}

/** Типова помилка: неправильна відповідь (null, якщо її немає) і пояснення. */
export type Trap = [answer: string | null, message: string];
export const findTrap = (traps: Trap[], answer: string) => traps.find(([value]) => value === answer)?.[1];

const withUnit = (value: string, unit: string) => (unit ? `${value} ${unit}` : value);

/** Текстова задача: поле без знака «=», в історії лише початок умови. */
export function storyFields(question: string, expected: string, unit = "") {
  const short = question.length > 60 ? `${question.slice(0, 60)}…` : question;
  return {
    question,
    layout: "story",
    prefix: "",
    suffix: unit,
    expected,
    record: `${short} → ${withUnit(expected, unit)}`,
  } satisfies Partial<DecimalDraft>;
}

export interface Story {
  question: string;
  expected: string;
  unit?: string;
  steps: string[];
  hint: string;
  traps?: Trap[];
}

/** Задача на кілька дій. */
export function storyDraft({ question, expected, unit = "", steps, hint, traps = [] }: Story): DecimalDraft {
  const solution: SolutionLine[] = steps.map((step, i) => line(`${i + 1}) ${step}`));
  return {
    ...storyFields(question, expected, unit),
    prompt: "Розв’яжи задачу",
    explanation: "Розв’язання",
    solution: [...solution, note(`Відповідь: ${withUnit(expected, unit)}`)],
    hint,
    diagnose: (answer) => findTrap(traps, answer),
  };
}

