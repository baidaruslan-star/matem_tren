import type { Mixed } from "./fractions";
import { MINUS } from "./fractionSteps";
import { gcd } from "./numbers";
import { chance, pick, randomInt } from "./random";
import { fromImproper, markup as mixedMarkup, randomNumerator } from "./rational";

/** Раціональне число top/bottom: нескоротний дріб із додатним знаменником. */
export interface Rational {
  top: number;
  bottom: number;
}

export function rational(top: number, bottom = 1): Rational {
  const g = (gcd(top, bottom) || 1) * Math.sign(bottom);
  return { top: top / g, bottom: bottom / g };
}

export const add = (a: Rational, b: Rational) => rational(a.top * b.bottom + b.top * a.bottom, a.bottom * b.bottom);
export const negate = (a: Rational) => rational(-a.top, a.bottom);
export const subtract = (a: Rational, b: Rational) => add(a, negate(b));
export const multiply = (a: Rational, b: Rational) => rational(a.top * b.top, a.bottom * b.bottom);
export const divide = (a: Rational, b: Rational) => rational(a.top * b.bottom, a.bottom * b.top);
export const abs = (a: Rational) => rational(Math.abs(a.top), a.bottom);
export const valueOf = (a: Rational) => a.top / a.bottom;

/** Від'ємне, нуль або додатне, як у функціях порівняння. */
export const compare = (a: Rational, b: Rational) => Math.sign(a.top * b.bottom - b.top * a.bottom);
export const isEqual = (a: Rational, b: Rational) => compare(a, b) === 0;
export const isNegative = (a: Rational) => a.top < 0;
export const isWhole = (a: Rational) => a.bottom === 1;
/** Чи можна записати скінченним десятковим дробом. */
export const isDecimal = ({ bottom }: Rational) => Number.isInteger(1e9 / bottom);

/** Модуль як мішане число. */
export const absMixed = (a: Rational): Mixed => fromImproper(Math.abs(a.top), a.bottom);

/** −2{1/3} */
export const markup = (a: Rational) => (isNegative(a) ? MINUS : "") + mixedMarkup(absMixed(a));
/** Ціле число зі знаком: −5 */
export const integer = (n: number) => markup(rational(n));
const bracket = (a: Rational, text: string) => (isNegative(a) ? `(${text})` : text);
/** Від'ємне число в дужках: (−5), 5 */
export const bracketed = (a: Rational) => bracket(a, markup(a));

/** −2,25 */
export const decimal = (a: Rational) =>
  (isNegative(a) ? MINUS : "") + String(Number(Math.abs(valueOf(a)).toFixed(4))).replace(".", ",");

/** Ціле число від min до max, крім нуля. */
export function randomNonZero(min: number, max: number): number {
  for (;;) {
    const n = randomInt(min, max);
    if (n) return n;
  }
}
export const randomInteger = (min: number, max: number) => rational(randomNonZero(min, max));

/** Дріб або мішане число зі знаменником d; без sign знак випадковий. */
export const randomFraction = (d: number, maxWhole: number, sign?: 1 | -1) =>
  rational((sign ?? pick([-1, 1])) * (randomInt(0, maxWhole) * d + randomNumerator(d)), d);

export const inAnyOrder = <T,>(a: T, b: T): [T, T] => (chance(0.5) ? [a, b] : [b, a]);
