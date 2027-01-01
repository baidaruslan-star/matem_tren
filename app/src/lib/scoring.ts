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

/** Точний дріб у скороченому вигляді разом із тим, як його записано. */
interface Value {
  num: bigint;
  den: bigint;
  written: "decimal" | "fraction" | "mixed";
  reduced: boolean;
}

function toValue(num: bigint, den: bigint, written: Value["written"]): Value | null {
  if (den === 0n) return null;
  let [a, b] = [num < 0n ? -num : num, den];
  while (b) [a, b] = [b, a % b];
  return { num: num / a, den: den / a, written, reduced: a === 1n };
}

/** Читає "0,5", "14/6", "-2 1/3" або "2½". Одиниці виміру після числа й "x =" перед ним не заважають. */
function parseValue(input: string): Value | null {
  const s = input
    .replace(/[¼-¾⅐-⅞]/g, (c) => ` ${c.normalize("NFKC")}`)
    .replace(/⁄/g, "/")
    .replace(/[−–—]/g, "-")
    .trim()
    .replace(/^[xXхХ]\d?\s*=\s*/, "")
    .replace(/^\+\s*/, "")
    .replace(/(\d)\s*(?:[а-яіїєґ]+[²³]?\.?|%|°)$/i, "$1");
  // Мішане число шукаємо до того, як прибрати пробіли: інакше "2 1/3" стане "21/3".
  const mixed = /^(-?)\s*(\d+)\s+([1-9]\d*)\s*\/\s*(\d+)$/.exec(s);
  if (mixed) {
    const [whole, top, den] = [BigInt(mixed[2]!), BigInt(mixed[3]!), BigInt(mixed[4]!)];
    if (top >= den) return null;
    const num = whole * den + top;
    return toValue(mixed[1] ? -num : num, den, "mixed");
  }
  const fraction = /^(-?)\s*(\d+)\s*\/\s*(\d+)$/.exec(s);
  if (fraction) return toValue(BigInt(fraction[1]! + fraction[2]!), BigInt(fraction[3]!), "fraction");
  const decimal = /^(-?\d+)(?:\.(\d+))?$/.exec(normalizeNumber(s));
  if (!decimal) return null;
  const digits = decimal[2] ?? "";
  return toValue(BigInt(decimal[1]! + digits), 10n ** BigInt(digits.length), "decimal");
}

/** Однаковий для рівних чисел. Дріб, що дорівнює цілому, не приймаємо: "84/12" замість 7 є невиконаним діленням. */
function valueKey(input: string): string | null {
  const value = parseValue(input);
  if (!value || (value.written !== "decimal" && value.den === 1n)) return null;
  return `${value.num}/${value.den}`;
}

const isWrittenAs = (input: string, form: NonNullable<OpenTask["form"]>): boolean => {
  const value = parseValue(input);
  if (!value) return false;
  switch (form) {
    case "decimal": return value.written === "decimal";
    case "fraction": return value.written !== "decimal";
    case "improper": return value.written === "fraction";
    case "irreducible": return value.written === "fraction" && value.reduced;
  }
};

/** "x1 = -2; x2 = 5", "-2 5" або "±5" → частини з окремими коренями. */
function splitRoots(input: string): string[] {
  return input
    .replace(/[−–—]/g, "-")
    .replace(/[xXхХ]\d?\s*=/g, ";")
    .replace(/\s*\/\s*/g, "/")
    .replace(/±\s*(\d+\s+\d+\/\d+|\d+(?:[.,]\d+|\/\d+)?)/g, ";$1;-$1;")
    .replace(/-\s+(?=\d)/g, "-")
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean);
}

function sameRoots(expected: string[], parts: string[]): boolean {
  const roots = new Set(parts.map(valueKey));
  return roots.size === expected.length && expected.every((r) => roots.has(valueKey(r)));
}

function checkOpen({ answer, form }: OpenTask, input: string): boolean {
  if (Array.isArray(answer)) {
    const parts = splitRoots(input);
    // Пробіл може розділяти корені ("-1 1/2") або бути частиною мішаного числа.
    return sameRoots(answer, parts.flatMap((part) => part.split(/\s+/))) || sameRoots(answer, parts);
  }
  return valueKey(input) === valueKey(answer) && (!form || isWrittenAs(input, form));
}

export const taskPoints = (task: Task): number =>
  task.type === "matching" ? task.rows.length : task.type === "open" ? task.points ?? 1 : 1;

export const sumPoints = (points: number[]): number => points.reduce((a, b) => a + b, 0);

/** Оцінка за 12-бальною шкалою. У звичайному тесті дорівнює сумі балів, у тесті НМТ (32 бали) перераховується. */
export const gradeOf = (points: number[]): number =>
  points.length ? Math.round((sumPoints(points) * 12) / points.length) : 0;

/** Бали за завдання: по одному елементу 0/1 на кожен можливий бал. */
export function checkTask(task: Task, answer: Answer): number[] {
  switch (task.type) {
    case "choice":
      return [answer === task.answer ? 1 : 0];
    case "matching":
      return task.rows.map((row, i) => (Array.isArray(answer) && answer[i] === row.answer ? 1 : 0));
    case "open":
      return Array<number>(taskPoints(task)).fill(typeof answer === "string" && checkOpen(task, answer) ? 1 : 0);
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
