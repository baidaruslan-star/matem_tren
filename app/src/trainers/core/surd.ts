import { lcm } from "./numbers";
import * as Q from "./signed";
import { rational, type Rational } from "./signed";

/** Число p + q√r, де r не має квадратних множників. */
export interface Surd {
  p: Rational;
  q: Rational;
  r: number;
}

const ZERO = rational(0);
/** √n = outer · √inner */
export function splitRoot(n: number): [outer: number, inner: number] {
  let outer = 1;
  for (let d = 2; d * d <= n; d++) {
    while (n % (d * d) === 0) {
      n /= d * d;
      outer *= d;
    }
  }
  return [outer, n];
}

export function surd(p: Rational, q = ZERO, r = 1): Surd {
  const [outer, inner] = q.top ? splitRoot(r) : [1, 1];
  const root = Q.multiply(q, rational(outer));
  return inner === 1 ? { p: Q.add(p, root), q: ZERO, r: 1 } : { p, q: root, r: inner };
}
export const fromInteger = (n: number) => surd(rational(n));
export const squareRoot = (a: Rational) => surd(ZERO, rational(1, a.bottom), a.top * a.bottom);

export const isEqual = (a: Surd, b: Surd) => Q.isEqual(a.p, b.p) && Q.isEqual(a.q, b.q) && a.r === b.r;
/** Чи є число в списку */
export const includes = (list: Surd[], x: Surd) => list.some((y) => isEqual(x, y));
export const unique = (list: Surd[]) => list.filter((x, i) => list.findIndex((y) => isEqual(x, y)) === i);
export const isRational = (a: Surd) => !a.q.top;
export const conjugate = (a: Surd): Surd => ({ ...a, q: Q.negate(a.q) });

/** Дії, результат яких не має вигляду p + q√r, повертають null. */
export function add(a: Surd, b: Surd): Surd | null {
  if (!isRational(a) && !isRational(b) && a.r !== b.r) return null;
  return surd(Q.add(a.p, b.p), Q.add(a.q, b.q), isRational(a) ? b.r : a.r);
}
export const scale = (a: Surd, k: Rational) => surd(Q.multiply(a.p, k), Q.multiply(a.q, k), a.r);
export const negate = (a: Surd) => scale(a, rational(-1));
export function multiply(a: Surd, b: Surd): Surd | null {
  if (isRational(a)) return scale(b, a.p);
  if (isRational(b)) return scale(a, b.p);
  if (a.r === b.r) {
    return surd(
      Q.add(Q.multiply(a.p, b.p), Q.multiply(Q.multiply(a.q, b.q), rational(a.r))),
      Q.add(Q.multiply(a.p, b.q), Q.multiply(a.q, b.p)),
      a.r,
    );
  }
  return a.p.top || b.p.top ? null : surd(ZERO, Q.multiply(a.q, b.q), a.r * b.r);
}
export function divide(a: Surd, b: Surd): Surd | null {
  if (isRational(b)) return b.p.top ? scale(a, Q.divide(rational(1), b.p)) : null;
  const top = multiply(a, conjugate(b));
  return top && scale(top, Q.divide(rational(1), multiply(b, conjugate(b))!.p));
}

/* ---------- запис ---------- */

/** −2/3 */
export const formatRational = ({ top, bottom }: Rational) => (top < 0 ? "−" : "") + Math.abs(top) + (bottom > 1 ? `/${bottom}` : "");
export const formatRoot = (outer: number, inner: number) => `${outer === 1 ? "" : outer}√${inner}`;

function formatWithSign(a: Surd, sign: string): string {
  const bottom = lcm(a.p.bottom, a.q.bottom);
  const whole = (a.p.top * bottom) / a.p.bottom;
  const root = formatRoot(Math.abs((a.q.top * bottom) / a.q.bottom), a.r);
  if (whole) {
    const top = `${whole < 0 ? "−" : ""}${Math.abs(whole)} ${sign} ${root}`;
    return bottom === 1 ? top : `⟦${top}¦${bottom}⟧`;
  }
  return (sign === "+" ? "" : sign) + (bottom === 1 ? root : `⟦${root}¦${bottom}⟧`);
}
/** ⟦3 − √5¦2⟧, 2√3 */
export const format = (a: Surd) => (isRational(a) ? formatRational(a.p) : formatWithSign(a, Q.isNegative(a.q) ? "−" : "+"));
/** Пара спряжених чисел: 2 ± √3 */
export const formatPair = (a: Surd) => formatWithSign(a, "±");

/* ---------- відповідь учня ---------- */

/** Більші числа не розкладаємо на множники: це надто довго. */
const MAX_NUMBER = 1e6;

function parseOne(source: string): Surd | null {
  const s = source.replace(/\s/g, "").replaceAll("-", "−");
  let i = 0;
  const peek = () => s[i] ?? "";
  const need = (a: Surd | null): Surd => {
    if (!a) throw new SyntaxError(source);
    return a;
  };
  const isSign = () => peek() === "+" || peek() === "−";

  function expression(): Surd {
    let result: Surd | null = null;
    do {
      const negative = isSign() && s[i++] === "−";
      const next = term();
      const signed = negative ? negate(next) : next;
      result = result ? need(add(result, signed)) : signed;
    } while (isSign());
    return result;
  }
  function term(): Surd {
    let result = factor();
    for (;;) {
      if (peek() === "/") {
        i++;
        result = need(divide(result, factor()));
      } else if (/[·\d√(]/.test(peek())) {
        if (peek() === "·") i++;
        result = need(multiply(result, factor()));
      } else return result;
    }
  }
  function factor(): Surd {
    const digits = /^\d+/.exec(s.slice(i))?.[0];
    if (digits) {
      i += digits.length;
      return need(Number(digits) <= MAX_NUMBER ? fromInteger(Number(digits)) : null);
    }
    const c = s[i++];
    if (c === "√") {
      const inside = factor();
      return need(isRational(inside) && inside.p.top >= 0 ? squareRoot(inside.p) : null);
    }
    if (c !== "(") return need(null);
    const inside = expression();
    if (s[i++] !== ")") need(null);
    return inside;
  }

  try {
    const result = expression();
    return i < s.length ? null : result;
  } catch (e) {
    if (e instanceof SyntaxError) return null;
    throw e;
  }
}

/** Числа через «;», «±» дає два числа. null, якщо запис незрозумілий. */
export function parseSurds(source: string): Surd[] | null {
  const result: Surd[] = [];
  for (const part of source.split(";").filter((s) => s.trim())) {
    if (part.split("±").length > 2) return null;
    for (const variant of part.includes("±") ? [part.replace("±", "+"), part.replace("±", "−")] : [part]) {
      const value = parseOne(variant);
      if (!value) return null;
      result.push(value);
    }
  }
  return result;
}
