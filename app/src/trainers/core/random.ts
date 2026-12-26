/** Ціле число від min до max включно. */
export const randomInt = (min: number, max: number) => min + Math.floor(Math.random() * (max - min + 1));
export const pick = <T>(items: readonly T[]): T => items[randomInt(0, items.length - 1)]!;
export const chance = (p: number) => Math.random() < p;
