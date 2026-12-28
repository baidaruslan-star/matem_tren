import type { Answer } from "./scoring";
import type { MathTest, Task } from "./testSchema";
import { pickVariant, variantCount } from "./variants";

/** Розпочатий, але не зданий тест. */
export interface Draft {
  /** Майбутній id спроби: та сама чернетка у двох вкладках дасть один результат */
  id: string;
  startedAt: number;
  /** Номер варіанта чисел, від 0 */
  variant: number;
  answers: Answer[];
}

/** Відкидає відповідь, яка не підходить до завдання: тест могли змінити після збереження. */
function parseAnswer(task: Task, value: unknown): Answer {
  const isOption = (v: unknown, options: string[]) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < options.length;
  switch (task.type) {
    case "choice":
      return isOption(value, task.options) ? (value as number) : undefined;
    case "matching":
      return Array.isArray(value) && value.length === task.rows.length
        ? value.map((v) => (isOption(v, task.options) ? (v as number) : null))
        : undefined;
    case "open":
      return typeof value === "string" ? value : undefined;
  }
}

export function parseDraft(stored: unknown, test: MathTest): Draft | null {
  const draft = stored as Partial<Record<keyof Draft, unknown>> | null;
  if (typeof draft?.id !== "string" || typeof draft.startedAt !== "number" || !Array.isArray(draft.answers)) return null;
  const answers = draft.answers as unknown[];
  // Чернетки, збережені до появи варіантів, належать до основного.
  const saved = draft.variant ?? 0;
  if (!Number.isInteger(saved) || (saved as number) < 0 || (saved as number) >= variantCount(test)) return null;
  const variant = saved as number;
  const { tasks } = pickVariant(test, variant);
  return { id: draft.id, startedAt: draft.startedAt, variant, answers: tasks.map((task, i) => parseAnswer(task, answers[i])) };
}

/** Чи дано відповідь повністю: у відповідностях треба обрати кожну пару. */
export function isAnswered(answer: Answer): boolean {
  if (Array.isArray(answer)) return answer.every((a) => a !== null);
  return typeof answer === "string" ? answer.trim() !== "" : answer !== undefined;
}

/** Номери завдань без повної відповіді. */
export const unanswered = (test: MathTest, answers: Answer[]): number[] =>
  test.tasks.flatMap((_, i) => (isAnswered(answers[i]) ? [] : [i + 1]));

/** Правильна відповідь у розмітці формул: "-7/3" → "−{7/3}". */
export function openAnswerMarkup(answer: string | string[]): string {
  if (Array.isArray(answer)) return answer.map(openAnswerMarkup).join("; ");
  return answer.replace(/^-/, "−").replace(".", ",").replace(/\d+\/\d+/, "{$&}");
}
