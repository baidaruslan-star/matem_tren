import type { TextAnswer, Verdict } from "./types";
import { right } from "./verdict";

/** Покрокове розв'язування: учень записує розв'язання рядок за рядком. */

/** Що стало після правильно виконаного кроку */
export interface StepDone {
  /** Рядки для дошки */
  lines: string[];
  /** null — завдання розв'язано */
  next: Step | null;
  /** Скільки кроків плану виконано за раз; типово 1 */
  count?: number;
}
export interface Step {
  /** Номер пункту плану (правил теми), який виконуємо */
  rule: number;
  prompt: string;
  hint: string;
  answer: TextAnswer;
  /** Правильний запис кроку, який показуємо учневі */
  model: { text: string; lines: string[] };
  /** Виконує крок; запис має бути правильним */
  complete: (text: string) => StepDone;
}
export interface StepByStep {
  first: Step;
  /** Кількість кроків */
  total: number;
  /** Останній рядок на дошці */
  conclusion: string;
  /** Що показати в полі відповіді, коли все розв'язано */
  answer: string;
}

type StepInfo = Omit<Step, "answer" | "complete"> & { answer: Omit<TextAnswer, "check"> };

/** read отримує запис без пропусків і повертає або зауваження, або виконаний крок */
export function makeStep({ answer, ...info }: StepInfo, read: (text: string) => Verdict | StepDone): Step {
  const submit = (text: string) => read(text.replace(/\s+/g, ""));
  return {
    ...info,
    answer: {
      ...answer,
      check(text) {
        const result = submit(text);
        return "result" in result ? result : right;
      },
    },
    complete(text) {
      const result = submit(text);
      if ("result" in result) throw new Error(`Неправильний запис кроку: ${text}`);
      return result;
    },
  };
}

/** Проходить усі кроки з готовими записами */
export function walk(first: Step): { lines: string[]; total: number } {
  const lines: string[] = [];
  let total = 0;
  for (let step: Step | null = first; step; ) {
    const { text, lines: shown } = step.model;
    lines.push(...shown);
    const { next, count = 1 } = step.complete(text);
    total += count;
    step = next;
  }
  return { lines, total };
}
