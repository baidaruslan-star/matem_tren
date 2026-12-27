import { gcd } from "./numbers";
import { chance, randomInt } from "./random";

/**
 * Квадратні рівняння й тричлени. Тексти записуємо звичайними символами (x², x₁, √5, 2/3, ⟦чисельник¦знаменник⟧),
 * а plainToMarkup перетворює їх на розмітку.
 */

/** ax² + bx + c */
export type Quadratic = [a: number, b: number, c: number];
/** px + q */
export type Linear = [p: number, q: number];
/** Добуток двох дужок зі знаком перед ним */
export interface Product {
  sign: number;
  factors: [Linear, Linear];
}

const INDEXES = "₀₁₂";
export const plainToMarkup = (text: string) =>
  text
    .replace(/⟦([^⟦⟧¦]*)¦([^⟦⟧]*)⟧|(\d*√\d+|\d+|x[₁₂])\/(\d+|x[₁₂])/g, (_, t1, b1, t2, b2) => `{${t1 ?? t2}/${b1 ?? b2}}`)
    .replace(/√(\d+)/g, "√{$1}")
    .replace(/√\((\{[^{}]*\})\)/g, "√{$1}")
    .replaceAll("₁,₂", "_{1,2}")
    .replace(/[₀₁₂]/g, (c) => `_${INDEXES.indexOf(c)}`)
    .replaceAll("²", "^2")
    .replaceAll("³", "^3");

/* ---------- запис ---------- */

export const formatNumber = (n: number) => String(n).replace("-", "−");
/** Від'ємне число в дужках */
export const inBrackets = (n: number) => (n < 0 ? `(${formatNumber(n)})` : `${n}`);

export function formatQuadratic(coefficients: readonly number[]): string {
  let text = "";
  coefficients.forEach((c, i) => {
    if (!c) return;
    const letters = ["", "x", "x²"][coefficients.length - 1 - i]!;
    const size = Math.abs(c);
    text += c < 0 ? (text ? " − " : "−") : text ? " + " : "";
    text += (letters && size === 1 ? "" : size) + letters;
  });
  return text || "0";
}
/** (2x − 3); без вільного члена — 2x */
export const formatLinear = (f: Linear) => (f[1] ? `(${formatQuadratic(f)})` : formatQuadratic(f));

export const isSame = (f: Linear, g: Linear) => f[0] === g[0] && f[1] === g[1];
/** (2x − 3)(x + 1), (x + 1)², x(x + 1) */
export function formatFactors([f, g]: [Linear, Linear]): string {
  if (isSame(f, g)) return `${f[1] ? formatLinear(f) : `(${formatLinear(f)})`}²`;
  return f[1] && !g[1] ? formatLinear(g) + formatLinear(f) : formatLinear(f) + formatLinear(g);
}
export const formatProducts = (products: Product[]) =>
  products.map(({ sign, factors }, i) => (sign < 0 ? (i ? " − " : "−") : i ? " + " : "") + formatFactors(factors)).join("");

/* ---------- дії ---------- */

export const expand = ([f, g]: [Linear, Linear]): Quadratic => [f[0] * g[0], f[0] * g[1] + f[1] * g[0], f[1] * g[1]];
export const plus = (a: Quadratic, b: Quadratic, factor = 1) => a.map((x, i) => x + factor * b[i]!) as Quadratic;
export const minus = (a: Quadratic, b: Quadratic) => plus(a, b, -1);
export const expandAll = (products: Product[]) =>
  products.reduce<Quadratic>((sum, { sign, factors }) => plus(sum, expand(factors), sign), [0, 0, 0]);
export const discriminant = ([a, b, c]: Quadratic) => b * b - 4 * a * c;
/** Чи всі дужки нескоротні: (2x + 4) — ні */
export const areReduced = (products: Product[]) => products.every(({ factors }) => factors.every(([p, q]) => !q || gcd(p, q) === 1));

/* ---------- випадкові числа ---------- */

/** Ціле число з модулем від min до max */
export const randomSigned = (min: number, max: number) => randomInt(min, max) * (chance(0.5) ? -1 : 1);
