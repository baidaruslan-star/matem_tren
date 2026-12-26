import { gcd } from "./numbers";
import type { Trap } from "./fractionSteps";
import type { SolutionLine } from "./solution";
import type { Field, FieldValues, FractionAnswer, Task, Verdict } from "./types";
import { retry, right, wrongSeeSolution } from "./verdict";

/**
 * Якою має бути відповідь:
 *   simplest — нескоротний дріб або мішане число,
 *   reduced  — нескоротний дріб, можна неправильний,
 *   any      — будь-який запис.
 */
export type Form = "simplest" | "reduced" | "any";

export interface FractionDraft {
  prompt: string;
  lead: string;
  question: string;
  hint: string;
  solution: SolutionLine[];
  /** Правильна відповідь top/bottom; top може бути від'ємним */
  expected: { top: number; bottom: number };
  traps?: Trap[];
  /** Що сказати, коли помилка не типова */
  fallback?: string;
  /** Запис для історії в розмітці */
  record: string;
  form?: Form;
  layout?: Task["layout"];
  picture?: Task["picture"];
  prefix?: string;
  suffix?: string;
  fields?: Field[];
  start?: Field;
  preset?: FractionAnswer["preset"];
  /** Відповідь може бути від'ємною */
  signed?: boolean;
  maxDigits?: number;
}

const NOT_REDUCED = "Значення правильне, але дріб ще можна скоротити. Скороти його до кінця";

function checkFraction(draft: FractionDraft, fields: Field[], values: FieldValues, negative: boolean): Verdict {
  const { expected, traps = [], form = "simplest", signed } = draft;
  if (!fields.some((f) => values[f] !== "")) return retry("Впиши відповідь");
  const hasFraction = fields.some((f) => f !== "w" && values[f] !== "");
  if (hasFraction && (!values.n || !values.d)) {
    const advice = fields.includes("w") ? ". Ціле число пиши в ліву клітинку" : "";
    return retry(`Заповни і чисельник, і знаменник${advice}`, values.n ? "d" : "n");
  }
  const w = Number(values.w);
  const n = hasFraction ? Number(values.n) : 0;
  const d = hasFraction ? Number(values.d) : 1;
  if (!d) return retry("Знаменник не може дорівнювати нулю");

  const top = (negative ? -1 : 1) * (w * d + n);
  if (top * expected.bottom === expected.top * d) {
    if (form === "simplest" && n >= d) {
      return retry(
        w
          ? "Значення правильне, але дробова частина має бути правильним дробом. Виділи з неї цілу частину"
          : "Значення правильне, але це неправильний дріб. Виділи цілу частину",
        "w",
      );
    }
    return form !== "any" && n && gcd(n, d) > 1 ? retry(NOT_REDUCED, "n") : right;
  }
  const known = traps.find((t) => top * t.bottom === t.top * d)?.message;
  const wrongSign = signed && expected.top && top * expected.bottom === -expected.top * d ? "Перевір знак числа" : undefined;
  return wrongSeeSolution(known ?? wrongSign ?? draft.fallback ?? "Не зовсім");
}

/** Завдання, відповідь на яке — дріб, мішане або ціле число. */
export function fractionTask(draft: FractionDraft): Task {
  const fields = draft.fields ?? ["w", "n", "d"];
  return {
    prompt: draft.prompt,
    question: draft.question,
    layout: draft.layout,
    picture: draft.picture,
    lead: draft.lead,
    hint: draft.hint,
    solution: draft.solution,
    record: draft.record,
    answer: {
      type: "fraction",
      prefix: draft.prefix,
      suffix: draft.suffix,
      fields,
      start: draft.start,
      preset: draft.preset,
      signed: draft.signed,
      maxDigits: draft.maxDigits ?? 4,
      check: (values, negative) => checkFraction(draft, fields, values, negative),
    },
  };
}
