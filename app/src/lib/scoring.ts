import type { MathTest, OpenTask, Task } from "./testSchema";

/** Відповідь на завдання: індекс варіанта, індекси для кожного рядка або введений текст. */
export type Answer = number | (number | null)[] | string | undefined;

/** Зводить введене число до вигляду "-0.5". Інший текст повертає без пробілів. */
export function normalizeNumber(input: string): string {
  const s = input
    .replace(/\s/g, "")
    .replace(/[−–—]/g, "-")
    .replace(/^[xXхХ]\d?=/, "")
    .replace(",", ".")
    .replace(/^\+/, "");
  // Одиниці виміру після числа не є помилкою: "12 см", "5%".
  const number = /^(-?\d+(?:\.\d+)?)(?:[а-яіїєґ]+[²³]?\.?|%|°)?$/i.exec(s);
  return number ? String(parseFloat(number[1]!)) : s;
}

/** "x1 = -2; x2 = 5", "-2 5" або "±5" → впорядкований список чисел без повторів. */
function parseRoots(input: string): string[] {
  const parts = input
    .replace(/[−–—]/g, "-")
    .replace(/[xXхХ]\d?\s*=/g, " ")
    .replace(/±\s*(\d+(?:[.,]\d+)?)/g, " $1;-$1 ")
    .replace(/-\s+(?=\d)/g, "-")
    .split(/[;\s]+/)
    .filter(Boolean);
  return [...new Set(parts.map(normalizeNumber))].sort();
}

function checkOpen(expected: OpenTask["answer"], input: string): boolean {
  if (!Array.isArray(expected)) return normalizeNumber(input) === expected;
  const roots = parseRoots(input);
  return roots.length === expected.length && [...expected].sort().every((r, i) => r === roots[i]);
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
      return [typeof answer === "string" && checkOpen(task.answer, answer) ? 1 : 0];
  }
}

export function checkTest(test: MathTest, answers: Answer[]): number[][] {
  return test.tasks.map((task, i) => checkTask(task, answers[i]));
}

/** plural(2, ["бал", "бали", "балів"]) → "бали" */
export function plural(n: number, [one, few, many]: [string, string, string]): string {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return one;
  return a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
}

export const pluralPoints = (n: number) => plural(n, ["бал", "бали", "балів"]);
