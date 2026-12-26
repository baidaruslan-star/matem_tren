import { num, ratio } from "./expression";

const MAX_DENOMINATOR = 2200;
/** Раціональне число: ціле або нескоротний дріб "−3/4" */
export function exact(value: number): string {
  for (let q = 1; q <= MAX_DENOMINATOR; q++) {
    if (Math.abs(value * q - Math.round(value * q)) < 1e-8 * q) return ratio(Math.round(value * q), q);
  }
  return num(value);
}
/** Те саме, але від'ємні числа і дроби в дужках */
export const exactInBrackets = (value: number) =>
  value < 0 || !Number.isInteger(Number(value.toFixed(9))) ? `(${exact(value)})` : exact(value);

/** Перші count членів прогресії */
export const arithmetic = (first: number, d: number, count: number) => Array.from({ length: count }, (_, i) => first + d * i);
export const geometric = (first: number, q: number, count: number) => Array.from({ length: count }, (_, i) => first * q ** i);
export const sum = (terms: number[]) => terms.reduce((a, b) => a + b, 0);

/** "$2$; $5$; $8$; …" для textMarkup */
export const seriesText = (terms: number[], end = "; …") => terms.map((term) => `$${exact(term)}$`).join("; ") + end;
