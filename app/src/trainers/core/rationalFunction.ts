import * as Q from "./signed";
import { rational, type Rational } from "./signed";

/** Дроби, у чисельнику й знаменнику яких многочлени від x. */

/** Коефіцієнти від вільного члена до старшого, старший не нуль */
type Polynomial = Rational[];
export interface RationalFunction {
  top: Polynomial;
  bottom: Polynomial;
}

function trimmed(p: Polynomial): Polynomial {
  let length = p.length;
  while (length && !p[length - 1]!.top) length--;
  return p.slice(0, length);
}
const ZERO = rational(0);
const degree = (p: Polynomial) => p.length - 1;
const addPolynomials = (a: Polynomial, b: Polynomial) =>
  trimmed(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => Q.add(a[i] ?? ZERO, b[i] ?? ZERO)));
function multiplyPolynomials(a: Polynomial, b: Polynomial): Polynomial {
  const result: Polynomial = Array.from({ length: Math.max(a.length + b.length - 1, 0) }, () => ZERO);
  a.forEach((x, i) => b.forEach((y, j) => (result[i + j] = Q.add(result[i + j]!, Q.multiply(x, y)))));
  return trimmed(result);
}

/** Многочлен із цілими коефіцієнтами, старший перший: [2, −5, 2] — це 2x² − 5x + 2 */
export const fromCoefficients = (...coefficients: number[]): RationalFunction => ({
  top: trimmed(coefficients.map((c) => rational(c)).reverse()),
  bottom: [rational(1)],
});

export const multiply = (a: RationalFunction, b: RationalFunction): RationalFunction => ({
  top: multiplyPolynomials(a.top, b.top),
  bottom: multiplyPolynomials(a.bottom, b.bottom),
});
/** null, якщо дільник дорівнює нулю */
export const divide = (a: RationalFunction, b: RationalFunction) =>
  b.top.length ? multiply(a, { top: b.bottom, bottom: b.top }) : null;
const add = (a: RationalFunction, b: RationalFunction): RationalFunction => ({
  top: addPolynomials(multiplyPolynomials(a.top, b.bottom), multiplyPolynomials(b.top, a.bottom)),
  bottom: multiplyPolynomials(a.bottom, b.bottom),
});
export function isEqual(a: RationalFunction, b: RationalFunction): boolean {
  const [left, right] = [multiplyPolynomials(a.top, b.bottom), multiplyPolynomials(b.top, a.bottom)];
  return left.length === right.length && left.every((c, i) => Q.isEqual(c, right[i]!));
}
export const bottomDegree = (a: RationalFunction) => degree(a.bottom);

/** Число, якщо у виразі немає x */
export function toNumber({ top, bottom }: RationalFunction): Rational | null {
  return degree(top) > 0 || degree(bottom) > 0 ? null : Q.divide(top[0] ?? ZERO, bottom[0]!);
}

const POWERS: Record<string, number> = { "²": 2, "³": 3 };

/** Читає вираз; null, якщо запис незрозумілий. */
export function parse(source: string): RationalFunction | null {
  const s = source.replace(/[\s·]/g, "").replaceAll("-", "−");
  let i = 0;
  const peek = () => s[i] ?? "";
  const need = <T,>(value: T | null | undefined | false): T => {
    if (!value) throw new SyntaxError(source);
    return value;
  };
  const isSign = () => peek() === "+" || peek() === "−";

  function expression(): RationalFunction {
    let sum = fromCoefficients(0);
    do {
      const sign = isSign() && s[i++] === "−" ? -1 : 1;
      sum = add(sum, multiply(fromCoefficients(sign), term()));
    } while (isSign());
    return sum;
  }
  function term(): RationalFunction {
    let result = factor();
    for (;;) {
      if (peek() === "/") {
        i++;
        result = need(divide(result, factor()));
      } else if (/[\dx(]/.test(peek())) result = multiply(result, factor());
      else return result;
    }
  }
  function factor(): RationalFunction {
    let base: RationalFunction;
    const digits = /^\d+/.exec(s.slice(i))?.[0];
    if (digits) {
      i += digits.length;
      base = fromCoefficients(Number(digits));
    } else if (peek() === "x") {
      i++;
      base = fromCoefficients(1, 0);
    } else {
      need(s[i++] === "(");
      base = expression();
      need(s[i++] === ")");
    }
    for (let power = POWERS[peek()]; power; power = POWERS[peek()]) {
      i++;
      const once = base;
      for (let n = 1; n < power; n++) base = multiply(base, once);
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

/** Чи записано вираз як добуток множників не вище першого степеня. */
export function isLinearProduct(source: string): boolean {
  const s = source.replace(/\s/g, "");
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i]!;
    if (c === "(" && depth++ === 0) start = i;
    if (c === ")" && --depth === 0) {
      const inside = parse(s.slice(start + 1, i));
      if (!inside || degree(inside.bottom) > 0 || degree(inside.top) > 1) return false;
    }
    if ((c === "+" || c === "−") && !depth && i) return false;
  }
  return true;
}
