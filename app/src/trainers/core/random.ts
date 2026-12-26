/** Ціле число від min до max включно. */
export const randomInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
/** Те саме, але не 0. */
export const randomNonZero = (min: number, max: number) => until(() => randomInt(min, max) || null);
export const pick = <T>(items: readonly T[]): T => items[randomInt(0, items.length - 1)]!;
export const chance = (p: number) => Math.random() < p;
/** Повторює спробу, доки не вийде зручне завдання. */
export function until<T>(attempt: () => T | null): T {
  for (;;) {
    const result = attempt();
    if (result !== null) return result;
  }
}
/** Переставляє елементи у випадковому порядку. */
export function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
