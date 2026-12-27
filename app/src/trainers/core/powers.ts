/** Одночлени з цілими показниками й дробовими коефіцієнтами. Числа точні, хоч би якими великими були: 3·10¹² */

export interface Fraction {
  top: bigint;
  bottom: bigint;
}
export interface Monomial {
  c: Fraction;
  /** Показники змінних, крім нульових: a⁻²b → { a: −2, b: 1 } */
  v: Record<string, number>;
}

const absolute = (n: bigint) => (n < 0n ? -n : n);
function gcd(a: bigint, b: bigint): bigint {
  [a, b] = [absolute(a), absolute(b)];
  while (b) [a, b] = [b, a % b];
  return a;
}
export function fraction(top: number | bigint, bottom: number | bigint = 1): Fraction {
  let [n, d] = [BigInt(top), BigInt(bottom)];
  if (d < 0n) [n, d] = [-n, -d];
  const g = gcd(n, d) || 1n;
  return { top: n / g, bottom: d / g };
}
export const ONE = fraction(1);

/* ---------- дії з дробами ---------- */

export const negate = (a: Fraction) => fraction(-a.top, a.bottom);
export const add = (a: Fraction, b: Fraction) => fraction(a.top * b.bottom + b.top * a.bottom, a.bottom * b.bottom);
export const multiply = (a: Fraction, b: Fraction) => fraction(a.top * b.top, a.bottom * b.bottom);
export const reciprocal = (a: Fraction) => fraction(a.bottom, a.top);
export const divide = (a: Fraction, b: Fraction) => multiply(a, reciprocal(b));
export const power = (a: Fraction, n: number): Fraction =>
  n < 0 ? power(reciprocal(a), -n) : { top: a.top ** BigInt(n), bottom: a.bottom ** BigInt(n) };
export const isEqual = (a: Fraction, b: Fraction) => a.top === b.top && a.bottom === b.bottom;

/** 1,25 → 5/4 */
export function fromDecimal(text: string): Fraction {
  const [whole, digits = ""] = text.split(",");
  return fraction(BigInt(whole + digits), 10n ** BigInt(digits.length));
}

/** a·10ⁿ, де 1 ≤ |a| < 10; число не нуль */
export function toStandard(value: Fraction): { a: Fraction; n: number } {
  const ten = fraction(10);
  let [a, n] = [value, 0];
  for (; absolute(a.top) >= 10n * a.bottom; n++) a = divide(a, ten);
  for (; a.top && absolute(a.top) < a.bottom; n--) a = multiply(a, ten);
  return { a, n };
}

/* ---------- дії з одночленами ---------- */

export const monomial = (c: Fraction, v: Monomial["v"] = {}): Monomial => ({
  c,
  v: Object.fromEntries(Object.entries(v).filter(([, n]) => n)),
});
const combine = (a: Monomial["v"], b: Monomial["v"], sign: number) => {
  const result = { ...a };
  for (const x in b) result[x] = (result[x] ?? 0) + sign * b[x]!;
  return result;
};
export const multiplyMonomials = (a: Monomial, b: Monomial) => monomial(multiply(a.c, b.c), combine(a.v, b.v, 1));
export const divideMonomials = (a: Monomial, b: Monomial) => monomial(divide(a.c, b.c), combine(a.v, b.v, -1));
export const powerOf = (a: Monomial, n: number) =>
  monomial(power(a.c, n), Object.fromEntries(Object.entries(a.v).map(([x, m]) => [x, m * n])));
export const hasSameLetters = (a: Monomial, b: Monomial) =>
  Object.keys({ ...a.v, ...b.v }).every((x) => a.v[x] === b.v[x]);
export const isEqualMonomial = (a: Monomial, b: Monomial) => isEqual(a.c, b.c) && hasSameLetters(a, b);

/* ---------- запис ---------- */

const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
export const superscript = (n: number) => String(n).replace("-", "⁻").replace(/\d/g, (d) => SUPERSCRIPTS[Number(d)]!);

/** −9/4 */
export const format = ({ top, bottom }: Fraction) => String(top).replace("-", "−") + (bottom === 1n ? "" : `/${bottom}`);

/** Скінченний десятковий дріб: 0,0052; null, якщо дріб нескінченний. */
export function decimal({ top, bottom }: Fraction): string | null {
  let digits = 0;
  while (10n ** BigInt(digits) % bottom) if (++digits > 60) return null;
  const all = String((absolute(top) * 10n ** BigInt(digits)) / bottom).padStart(digits + 1, "0");
  const whole = all.slice(0, all.length - digits);
  return (top < 0n ? "−" : "") + whole + (digits ? `,${all.slice(-digits)}` : "");
}

/** a³b⁻² */
export const formatLetters = (v: Monomial["v"]) =>
  Object.keys(v).sort().filter((x) => v[x]).map((x) => x + (v[x] === 1 ? "" : superscript(v[x]!))).join("");

const topWithLetters = (top: bigint, letters: string) =>
  (letters && absolute(top) === 1n ? (top < 0n ? "−" : "") : String(top).replace("-", "−")) + letters;
/** 12a³b⁻², a⁶/4 */
export const formatMonomial = ({ c, v }: Monomial) =>
  topWithLetters(c.top, formatLetters(v)) + (c.bottom === 1n ? "" : `/${c.bottom}`);
/** Без від'ємних показників: 12a³/b²; null, якщо їх і не було. */
export function formatWithoutNegativePowers({ c, v }: Monomial): string | null {
  const powers = Object.entries(v);
  const below = powers.filter(([, n]) => n < 0).map(([x, n]) => [x, -n] as const);
  if (!below.length) return null;
  const above = Object.fromEntries(powers.filter(([, n]) => n > 0));
  return `${topWithLetters(c.top, formatLetters(above))}/${topWithLetters(c.bottom, formatLetters(Object.fromEntries(below)))}`;
}

/* ---------- відповідь учня ---------- */

const MAX_POWER = 200;

/** Читає число або одночлен зі степенями; null, якщо запис незрозумілий. */
export function parse(source: string): Monomial | null {
  const s = source.replace(/\s/g, "");
  let i = 0;
  const peek = () => s[i] ?? "";
  const fail = (): never => {
    throw new SyntaxError(source);
  };

  function expression(): Monomial {
    const negative = peek() === "−";
    if (negative) i++;
    let result = term();
    if (negative) result = { ...result, c: negate(result.c) };
    while (peek() === "·" || peek() === "/") {
      const combineWith = s[i++] === "·" ? multiplyMonomials : divideMonomials;
      const next = term();
      if (combineWith === divideMonomials && !next.c.top) fail();
      result = combineWith(result, next);
    }
    return result;
  }
  function term(): Monomial {
    let result = factor();
    while (/[\da-z(]/.test(peek())) result = multiplyMonomials(result, factor());
    return result;
  }
  function factor(): Monomial {
    let base: Monomial;
    const digits = /^\d[\d,]*/.exec(s.slice(i))?.[0];
    if (digits) {
      if (!/^\d+(,\d+)?$/.test(digits)) fail();
      i += digits.length;
      base = monomial(fromDecimal(digits));
    } else if (/[a-z]/.test(peek())) {
      base = monomial(ONE, { [s[i++]!]: 1 });
    } else {
      if (s[i++] !== "(") fail();
      base = expression();
      if (s[i++] !== ")") fail();
    }
    const exponent = /^[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+/.exec(s.slice(i))?.[0];
    if (!exponent) return base;
    i += exponent.length;
    const n = Number([...exponent].map((c) => (c === "⁻" ? "-" : SUPERSCRIPTS.indexOf(c))).join(""));
    if (exponent === "⁻" || !(Math.abs(n) <= MAX_POWER) || (!base.c.top && n <= 0)) fail();
    return powerOf(base, n);
  }

  try {
    const result = expression();
    return i < s.length ? null : result;
  } catch (e) {
    if (e instanceof SyntaxError) return null;
    throw e;
  }
}
