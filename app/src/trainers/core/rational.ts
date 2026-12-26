import { compareMixed, numerator, type Mixed } from "./fractions";
import { gcd, lcm } from "./numbers";
import { chance, randomInt } from "./random";

/** Дії з невід'ємними мішаними числами. Результат завжди скорочений. */

export const mixed = (w: number, n: number, d: number): Mixed => ({ w, n, d });
export const proper = (n: number, d: number) => mixed(0, n, d);
export const natural = (n: number) => mixed(n, 0, 1);
/** Неправильний дріб → мішане число без скорочення. */
export const fromImproper = (top: number, d: number) => mixed(Math.floor(top / d), top % d, d);
export function fromQuotient(top: number, bottom: number): Mixed {
  const g = gcd(top, bottom);
  return fromImproper(top / g, bottom / g);
}

export const plus = (a: Mixed, b: Mixed) => fromQuotient(numerator(a) * b.d + numerator(b) * a.d, a.d * b.d);
export const minus = (a: Mixed, b: Mixed) => fromQuotient(numerator(a) * b.d - numerator(b) * a.d, a.d * b.d);
export const times = (a: Mixed, b: Mixed) => fromQuotient(numerator(a) * numerator(b), a.d * b.d);
export const over = (a: Mixed, b: Mixed) => fromQuotient(numerator(a) * b.d, a.d * numerator(b));

export const isLess = (a: Mixed, b: Mixed) => compareMixed(a, b) < 0;
export const isEqual = (a: Mixed, b: Mixed) => compareMixed(a, b) === 0;
export const isNatural = (x: Mixed) => x.d === 1 && !x.n;
/** Є і ціла, і дробова частина. */
export const isMixed = (x: Mixed) => x.w > 0 && x.n > 0;
export const valueOf = (x: Mixed) => numerator(x) / x.d;

/* ---------- розмітка ---------- */

export const frac = (top: number | string, bottom: number | string) => `{${top}/${bottom}}`;
export const markup = (x: Mixed) => (x.n ? `${x.w || ""}${frac(x.n, x.d)}` : `${x.w}`);
/** Неправильним дробом, ціле число — як є. */
export const improperMarkup = (x: Mixed) => (x.d === 1 ? `${numerator(x)}` : frac(numerator(x), x.d));
export function reciprocalMarkup(x: Mixed): string {
  const top = numerator(x);
  if (x.d === 1) return frac(1, top);
  return top === 1 ? `${x.d}` : frac(x.d, top);
}

/* ---------- випадкові числа ---------- */

/** Чисельник нескоротного правильного дробу зі знаменником d. */
export function randomNumerator(d: number): number {
  for (;;) {
    const n = randomInt(1, d - 1);
    if (gcd(n, d) === 1) return n;
  }
}
export const randomProper = (d: number) => proper(randomNumerator(d), d);
export const randomMixed = (d: number, min: number, max: number) => mixed(randomInt(min, max), randomNumerator(d), d);

/** multiple — один знаменник ділиться на інший, coprime — взаємно прості, common — мають спільний дільник. */
export type DenominatorKind = "multiple" | "coprime" | "common";

export function randomDenominators(kind: DenominatorKind, max: number, maxCommon = Infinity): [number, number] {
  for (;;) {
    let a = randomInt(2, kind === "multiple" ? 6 : max);
    let b = kind === "multiple" ? a * randomInt(2, 3) : randomInt(2, max);
    if (kind !== "multiple") {
      if (a === b) continue;
      const isCoprime = gcd(a, b) === 1;
      if (kind === "coprime" && !isCoprime) continue;
      if (kind === "common" && (isCoprime || a % b === 0 || b % a === 0)) continue;
    }
    if (b > max || lcm(a, b) > maxCommon) continue;
    if (!chance(0.5)) [a, b] = [b, a];
    return [a, b];
  }
}
