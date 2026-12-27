import { CARET, ERASE, OK } from "./input";
import type { TextAnswer, TextKeypad } from "./types";

/** Многочлени з цілими коефіцієнтами. Записуємо звичайним текстом із показниками ², ³. */

export interface Monomial {
  c: number;
  /** Показники змінних: 3a²b → { a: 2, b: 1 } */
  v: Record<string, number>;
}
export type Polynomial = Monomial[];

export const monomial = (c: number, v: Monomial["v"] = {}): Monomial => ({ c, v });
export const constant = (c: number) => monomial(c);

const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const degree = ({ v }: Monomial) => Object.values(v).reduce((s, e) => s + e, 0);
/** Буквена частина: a²b */
const letters = ({ v }: Monomial) =>
  Object.keys(v)
    .filter((x) => v[x])
    .sort()
    .map((x) => x + (v[x]! > 1 ? [...String(v[x])].map((d) => SUPERSCRIPTS[Number(d)]).join("") : ""))
    .join("");
export const sameLetters = (a: Monomial, b: Monomial) => letters(a) === letters(b);

/* ---------- дії ---------- */

export const negate = (m: Monomial): Monomial => ({ ...m, c: -m.c });
export const signed = (p: Polynomial, sign: number): Polynomial => p.map((m) => ({ ...m, c: sign * m.c }));
export function times(a: Monomial, b: Monomial, factor = 1): Monomial {
  const v = { ...a.v };
  for (const x in b.v) v[x] = (v[x] ?? 0) + b.v[x]!;
  return { c: factor * a.c * b.c, v };
}
export const square = (m: Monomial) => times(m, m);
/** Добуток без зведення подібних */
export const multiply = (a: Polynomial, b: Polynomial): Polynomial => a.flatMap((x) => b.map((y) => times(x, y)));

/** Вищий степінь спершу, далі за алфавітом: a² + ab + b² */
function standardOrder(a: Monomial, b: Monomial): number {
  if (degree(a) !== degree(b)) return degree(b) - degree(a);
  for (const x of [...new Set([...Object.keys(a.v), ...Object.keys(b.v)])].sort()) {
    const difference = (b.v[x] ?? 0) - (a.v[x] ?? 0);
    if (difference) return difference;
  }
  return 0;
}

/** Зводить подібні доданки й записує в стандартному вигляді. */
export function collect(p: Polynomial): Polynomial {
  const sums = new Map<string, Monomial>();
  for (const m of p) {
    const key = letters(m);
    sums.set(key, { v: m.v, c: (sums.get(key)?.c ?? 0) + m.c });
  }
  return [...sums.values()].filter((m) => m.c !== 0).sort(standardOrder);
}
export const isEqual = (a: Polynomial, b: Polynomial) => format(collect(a)) === format(collect(b));
/** Чи відрізняються лише знаками */
export const isEqualUpToSigns = (a: Polynomial, b: Polynomial) => {
  const absolute = (p: Polynomial) => format(collect(p).map((m) => ({ ...m, c: Math.abs(m.c) })));
  return absolute(a) === absolute(b);
};
export const coefficient = (p: Polynomial, x: string, power: number) =>
  collect(p).find((m) => degree(m) === power && (m.v[x] ?? 0) === power)?.c ?? 0;

/* ---------- запис ---------- */

/** Одночлен без знака: 3a²b */
export function formatMonomial(m: Monomial): string {
  const variables = letters(m);
  const size = Math.abs(m.c);
  return (size === 1 && variables ? "" : String(size)) + variables;
}
export const formatSigned = (m: Monomial) => (m.c < 0 ? "−" : "") + formatMonomial(m);
export function format(p: Polynomial): string {
  const terms = p.filter((m) => m.c !== 0);
  if (!terms.length) return "0";
  return terms.map((m, i) => (i ? (m.c < 0 ? " − " : " + ") + formatMonomial(m) : formatSigned(m))).join("");
}
export const formatNumber = (n: number) => String(n).replace("-", "−");

/** Текст із показниками ² → розмітка */
export const superscriptsToMarkup = (text: string) =>
  text.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (run) => `^{${[...run].map((c) => (c === "⁻" ? "−" : SUPERSCRIPTS.indexOf(c))).join("")}}`);

/** Розмітка довгого виразу: рядок переноситься лише після знака поза дужками або між дужками. */
export function expressionToMarkup(text: string): string {
  let depth = 0;
  let result = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === "(") depth++;
    if (c === ")") depth--;
    result += c === " " && (depth || /[=+−:·…]/.test(text[i + 1] ?? "")) ? "\u00a0" : c;
  }
  return superscriptsToMarkup(result.replaceAll(")(", ")\u200b("));
}

/* ---------- відповідь учня ---------- */

const MAX_POWER = 30;

/** Читає вираз із дужками й розкриває їх; null, якщо запис незрозумілий. */
export function parsePolynomial(source: string): Polynomial | null {
  const s = source.replace(/\s|·/g, "").replaceAll("-", "−");
  let i = 0;
  const peek = () => s[i] ?? "";
  const isSign = () => peek() === "+" || peek() === "−";
  const fail = (): never => {
    throw new SyntaxError(source);
  };

  function expression(): Polynomial {
    const result: Polynomial = [];
    do {
      const sign = isSign() && s[i++] === "−" ? -1 : 1;
      result.push(...signed(term(), sign));
    } while (isSign());
    return result;
  }
  function term(): Polynomial {
    let result = factor();
    while (/[\da-z(]/.test(peek())) result = multiply(result, factor());
    return result;
  }
  function factor(): Polynomial {
    let base: Polynomial;
    const digits = /^\d+/.exec(s.slice(i))?.[0];
    if (digits) {
      i += digits.length;
      base = [constant(Number(digits))];
    } else if (/[a-z]/.test(peek())) {
      base = [monomial(1, { [s[i++]!]: 1 })];
    } else if (peek() === "(") {
      i++;
      base = expression();
      if (s[i++] !== ")") fail();
    } else {
      return fail();
    }
    const exponent = /^[⁰¹²³⁴⁵⁶⁷⁸⁹]+/.exec(s.slice(i))?.[0];
    if (exponent) {
      i += exponent.length;
      const power = Number([...exponent].map((d) => SUPERSCRIPTS.indexOf(d)).join(""));
      if (power < 1 || power > MAX_POWER) fail();
      let result = base;
      for (let n = 1; n < power; n++) result = collect(multiply(result, base));
      base = result;
    }
    return base;
  }

  try {
    const result = expression();
    return i < s.length ? null : result;
  } catch (e) {
    if (e instanceof SyntaxError) return null;
    throw e;
  }
}

/** Скільки доданків записав учень (поза дужками). */
export function countTerms(source: string): number {
  let depth = 0;
  let count = 1;
  [...source.replace(/\s/g, "").replaceAll("-", "−")].forEach((c, i) => {
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if ((c === "+" || c === "−") && !depth && i) count++;
  });
  return count;
}

/** x(2x+3)−1 → x(2x + 3) − 1 */
export const withSpaces = (text: string) =>
  text.replaceAll("+", " + ").replaceAll("−", " − ").replace(/^ − /, "−").replaceAll("( − ", "(−");

const power = (key: string, n: number) => ({ key, label: `x^${n}`, name: `степінь ${n}` });
const KEYPAD: TextKeypad = {
  columns: 5,
  keys: [
    ..."789+−456()123".split("").map((key) => ({ key })), power("²", 2), power("³", 3),
    { key: "0" }, power("⁴", 4), power("⁶", 6), { key: ERASE }, { key: OK },
  ],
  keyboard: { "⁵": "⁵" },
};

export function polynomialAnswer(draft: Pick<TextAnswer, "placeholder" | "letters" | "check"> & { maxLength?: number }): TextAnswer {
  return {
    type: "text",
    keypad: KEYPAD,
    maxLength: 60,
    toMarkup: (text) => {
      const pending = text.replace(`^${CARET}`, "^{□}");
      return expressionToMarkup(withSpaces(pending));
    },
    ...draft,
  };
}
