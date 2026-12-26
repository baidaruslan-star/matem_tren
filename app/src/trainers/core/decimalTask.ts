import { parseDecimal } from "./decimals";
import { fractionsToMarkup } from "./fractions";
import { mapText, type SolutionLine } from "./solution";
import type { DecimalAnswer, Task } from "./types";
import { retry, right, wrongSeeSolution } from "./verdict";

/** "x" → змінна курсивом. */
const variablesToMarkup = (text: string) => text.replace(/\bx\b/g, "$x$");
export const plainToMarkup = (text: string) => variablesToMarkup(fractionsToMarkup(text));

/** Завдання з числовою відповіддю. Тексти звичайні: дроби «2 3/5» і змінну x оформлюємо тут. */
export interface DecimalDraft {
  prompt: string;
  question: string;
  hint: string;
  explanation: string;
  solution: SolutionLine[];
  expected: string;
  /** Пояснення типової помилки */
  diagnose?: (answer: string) => string | undefined;
  /** Запис для історії, якщо він не «question = expected» */
  record?: string;
  layout?: Task["layout"];
  picture?: Task["picture"];
  prefix?: string;
  suffix?: string;
}

interface Options {
  lead: string;
  placeholder: string;
  /** Що сказати, коли запис не є числом */
  invalid: string;
  /** Клавіша «−» замість «Стерти все» */
  minus?: boolean;
  /** Нагадати про зайві нулі у відповіді «14,70» */
  trimZeros?: boolean;
}

const END_ZEROS = /,\d*0$/;

export function decimalTask(draft: DecimalDraft, { lead, placeholder, invalid, minus = false, trimZeros = true }: Options): Task {
  const { question, expected, diagnose, prefix = "=", suffix = "" } = draft;
  const answer: DecimalAnswer = {
    type: "decimal",
    prefix: plainToMarkup(prefix),
    suffix,
    placeholder,
    minus,
    check(text) {
      const value = parseDecimal(text);
      if (value === null) return retry(invalid);
      if (value !== expected) return wrongSeeSolution(plainToMarkup(diagnose?.(value) || "Не зовсім"));
      return trimZeros && END_ZEROS.test(text)
        ? { result: "right", message: `Правильно! Нулі в кінці дробової частини можна відкинути: ${expected}` }
        : right;
    },
  };
  return {
    prompt: draft.prompt,
    question: plainToMarkup(question),
    layout: draft.layout,
    picture: draft.picture,
    lead,
    hint: plainToMarkup(draft.hint),
    explanation: plainToMarkup(draft.explanation),
    solution: draft.solution.map((l) => mapText(l, plainToMarkup)),
    record: draft.record ?? `${question} = ${expected}`,
    answer,
  };
}
