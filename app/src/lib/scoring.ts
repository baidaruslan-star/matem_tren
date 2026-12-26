import type { MathTest, Task } from "./testSchema";

/** Відповідь на завдання: індекс варіанта, індекси для кожного рядка або введений текст. */
export type Answer = number | (number | null)[] | string | undefined;

export function normalizeNumber(input: string): string {
  const s = input
    .replace(/\s/g, "")
    .replace(/[−–—]/g, "-")
    .replace(",", ".")
    .replace(/^[xXхХ]=/, "");
  return /^-?\d+(\.\d+)?$/.test(s) ? String(parseFloat(s)) : s;
}

export const taskPoints = (task: Task): number => (task.type === "matching" ? task.rows.length : 1);

/** Бали за завдання: по одному елементу 0/1 на кожен можливий бал. */
export function checkTask(task: Task, answer: Answer): number[] {
  switch (task.type) {
    case "choice":
      return [answer === task.answer ? 1 : 0];
    case "matching":
      return task.rows.map((row, i) => (Array.isArray(answer) && answer[i] === row.answer ? 1 : 0));
    case "open":
      return [typeof answer === "string" && normalizeNumber(answer) === task.answer ? 1 : 0];
  }
}

export function checkTest(test: MathTest, answers: Answer[]): number[][] {
  return test.tasks.map((task, i) => checkTask(task, answers[i]));
}

export function pluralPoints(n: number): string {
  if (n === 1) return "бал";
  return n > 1 && n < 5 ? "бали" : "балів";
}
