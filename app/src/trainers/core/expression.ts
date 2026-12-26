import { gcd } from "./numbers";
import { CARET, POWER } from "./input";

/**
 * Вирази, записані в рядок: "3√2/2", "(x + 1)²", "√(x − 3)", "2_1/4", "a_{n+1}", "q^{n − 1}".
 * √ охоплює наступні цифри й букви: √12, √2a; довший вираз беремо в дужки.
 * Дріб — через «/», модуль — ⟨x⟩. У відповіді учня може бути CARET.
 */
export type Expression =
  | { type: "number"; text: string }
  | { type: "mixed"; whole: number; top: number; bottom: number }
  | { type: "variable"; name: string; index: string }
  | { type: "group"; body: Expression; closed: boolean }
  | { type: "root" | "absolute"; body: Expression }
  | { type: "power"; base: Expression; exponent: Expression }
  | { type: "fraction"; top: Expression; bottom: Expression }
  /** product — зі знаком «·», chain — без нього: 2√3 */
  | { type: "product" | "chain"; factors: Expression[] }
  | { type: "sum"; terms: { sign: "" | "+" | "−"; body: Expression }[] }
  | { type: "hole" | "caret" };

const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const HOLE: Expression = { type: "hole" };

export function parse(source: string): Expression {
  const s = source.replace(/\s+/g, "").replace(/-/g, "−");
  let i = 0;
  const peek = (allowed: RegExp) => i < s.length && allowed.test(s[i]!);
  const takeWhile = (allowed: RegExp) => {
    const start = i;
    while (peek(allowed)) i++;
    return s.slice(start, i);
  };
  const chainOf = (factors: Expression[]): Expression =>
    factors.length > 1 ? { type: "chain", factors } : (factors[0] ?? HOLE);

  function sum(): Expression {
    const terms: Extract<Expression, { type: "sum" }>["terms"] = [];
    let sign: "" | "+" | "−" = takeSign();
    do {
      terms.push({ sign, body: product() });
      sign = takeSign();
    } while (sign);
    return terms.length === 1 && !terms[0]!.sign ? terms[0]!.body : { type: "sum", terms };
  }
  const takeSign = (): "" | "+" | "−" => (peek(/[+−]/) ? (s[i++] as "+" | "−") : "");

  function product(): Expression {
    const factors = [chain()];
    while (peek(/[·/]/)) {
      if (s[i++] === "·") factors.push(chain());
      else factors.push({ type: "fraction", top: factors.pop()!, bottom: chain() });
    }
    return factors.length > 1 ? { type: "product", factors } : factors[0]!;
  }

  function chain(): Expression {
    const factors = [];
    while (peek(/[\d,a-zS(√⟨‸]/)) factors.push(power());
    return chainOf(factors);
  }

  function power(): Expression {
    let base = atom();
    while (peek(/[⁰¹²³⁴-⁹]/)) {
      const digits = takeWhile(/[⁰¹²³⁴-⁹]/);
      base = { type: "power", base, exponent: { type: "number", text: [...digits].map((d) => SUPERSCRIPTS.indexOf(d)).join("") } };
    }
    if (s.startsWith("^{", i)) {
      i += 2;
      const exponent = sum();
      i++;
      base = { type: "power", base, exponent };
    }
    return base;
  }

  function atom(): Expression {
    if (peek(/[\d,]/)) {
      const text = takeWhile(/[\d,]/);
      const mixed = /^_(\d+)\/(\d+)/.exec(s.slice(i));
      if (!mixed) return { type: "number", text };
      i += mixed[0].length;
      return { type: "mixed", whole: Number(text), top: Number(mixed[1]), bottom: Number(mixed[2]) };
    }
    const symbol = s[i++]!;
    switch (symbol) {
      case CARET:
        return { type: "caret" };
      case "(":
      case "⟨": {
        const body = sum();
        const closed = peek(symbol === "(" ? /\)/ : /⟩/);
        if (closed) i++;
        return symbol === "(" ? { type: "group", body, closed } : { type: "absolute", body };
      }
      case "√": {
        if (peek(/\(/)) {
          const group = atom();
          return { type: "root", body: group.type === "group" ? group.body : group };
        }
        if (peek(/√/)) return { type: "root", body: atom() };
        const factors = [];
        while (peek(/[\d,a-z‸]/)) factors.push(power());
        return { type: "root", body: chainOf(factors) };
      }
      default: {
        const index = /^_(?:\{([^}]*)\}|(\d+|.))/.exec(s.slice(i));
        if (index) i += index[0].length;
        return { type: "variable", name: symbol, index: index?.[1] ?? index?.[2] ?? "" };
      }
    }
  }

  const result = sum();
  // Лишилося те, що прочитати не вдалося: вираз не має значення
  return i < s.length ? { type: "sum", terms: [{ sign: "", body: result }, { sign: "", body: HOLE }] } : result;
}

export type Values = Record<string, number>;

/** null, якщо вираз записано не до кінця або з іншими буквами. */
export function evaluate(e: Expression, values: Values = {}): number | null {
  const apply = (parts: Expression[], f: (...numbers: number[]) => number) => {
    const numbers = parts.map((p) => evaluate(p, values));
    return numbers.every((n) => n !== null) ? f(...numbers) : null;
  };
  switch (e.type) {
    case "number":
      return /^\d+(,\d+)?$/.test(e.text) ? Number(e.text.replace(",", ".")) : null;
    case "mixed":
      return e.whole + e.top / e.bottom;
    case "variable":
      return values[e.name] ?? null;
    case "group":
      return evaluate(e.body, values);
    case "root":
      return apply([e.body], Math.sqrt);
    case "absolute":
      return apply([e.body], Math.abs);
    case "power":
      return apply([e.base, e.exponent], (a, b) => a ** b);
    case "fraction":
      return apply([e.top, e.bottom], (a, b) => a / b);
    case "product":
    case "chain":
      return apply(e.factors, (...factors) => factors.reduce((a, b) => a * b, 1));
    case "sum":
      return apply(e.terms.map((t) => t.body), (...terms) => terms.reduce((a, b, i) => (e.terms[i]!.sign === "−" ? a - b : a + b), 0));
    default:
      return null;
  }
}

function children(e: Expression): Expression[] {
  switch (e.type) {
    case "group":
    case "root":
    case "absolute":
      return [e.body];
    case "power":
      return [e.base, e.exponent];
    case "fraction":
      return [e.top, e.bottom];
    case "product":
    case "chain":
      return e.factors;
    case "sum":
      return e.terms.map((t) => t.body);
    default:
      return [];
  }
}
/** Сам вираз і всі його частини */
export const partsOf = (e: Expression): Expression[] => [e, ...children(e).flatMap(partsOf)];
export const contains = (e: Expression, ...types: Expression["type"][]) => partsOf(e).some((p) => types.includes(p.type));

/* ---------- розмітка ---------- */

const NBSP = "\u00a0";

function markupOf(e: Expression, space: string): string {
  const inside = (body: Expression) => markupOf(body, NBSP);
  /** Чисельник і знаменник пишемо без зайвих дужок */
  const bare = (body: Expression) => inside(body.type === "group" && body.closed ? body.body : body);
  switch (e.type) {
    case "number":
      return e.text;
    case "mixed":
      return `${e.whole}{${e.top}/${e.bottom}}`;
    case "variable":
      return `$${e.name}$${e.index && `_{${e.index.replace(/[a-z]/g, "$$$&$$")}}`}`;
    case "group": {
      const isTall = contains(e.body, "fraction", "mixed");
      return `${isTall ? "[[" : "("}${inside(e.body)}${!e.closed ? "" : isTall ? "]]" : ")"}`;
    }
    case "root":
      return `√{${inside(e.body)}}`;
    case "absolute":
      return `|${inside(e.body)}|`;
    case "power":
      return `${inside(e.base)}^{${inside(e.exponent)}}`;
    case "fraction":
      return `{${bare(e.top)}/${bare(e.bottom)}}`;
    case "product":
      return e.factors.map(inside).join(`${NBSP}·${NBSP}`);
    case "chain":
      return e.factors.map(inside).join("");
    case "sum":
      return e.terms.map(({ sign, body }, i) => (i ? `${NBSP}${sign}${space}` : sign) + inside(body)).join("");
    case "caret":
      return CARET;
    case "hole":
      return "□";
  }
}
export const expressionMarkup = (source: string) => markupOf(parse(source), " ");

/** Рівність, нерівність або кілька виразів через «; » */
const relationMarkup = (source: string) =>
  source
    .split(/ ([=<>≤≥≈…]) /)
    .map((part, i) => (i % 2 ? `${NBSP}${part} ` : part.split("; ").map(expressionMarkup).join("; ")))
    .join("");

/** Текст, у якому вирази стоять між знаками долара: "Підстав $x = −3$ у формулу". */
export const textMarkup = (text: string) =>
  text
    .split("$")
    .map((part, i) => (i % 2 ? relationMarkup(part) : part.replace(/(?<![A-Za-z])[a-z](?![A-Za-z])/g, "$$$&$$")))
    .join("");

/** Відповідь під час набору: вирази через «;» */
export function typedMarkup(text: string): string {
  const [typed, caret] = text.endsWith(CARET) ? [text.slice(0, -1), CARET] : [text, ""];
  if (typed.endsWith(POWER)) return `${typedMarkup(typed.slice(0, -1))}^{${caret}}`;
  return text.split(";").map((part) => part && expressionMarkup(part)).join(`;${NBSP}`);
}

/* ---------- запис чисел ---------- */

/** −2,5: з комою, мінусом і не довше шести знаків після коми */
export function num(value: number): string {
  const rounded = Number(value.toFixed(6));
  return (rounded < 0 ? "−" : "") + String(Math.abs(rounded)).replace(".", ",");
}
/** Від'ємне число беремо в дужки */
export const inBrackets = (value: number) => (value < 0 ? `(${num(value)})` : num(value));
/** Скорочений дріб "−3/4" або ціле число; знаменник додатний */
export function ratio(top: number, bottom: number): string {
  const divisor = gcd(top, bottom);
  return divisor === bottom ? num(top / divisor) : `${num(top / divisor)}/${bottom / divisor}`;
}
/** "+" або "−" */
export const signOf = (value: number) => (value < 0 ? "−" : "+");
/** Сума доданків [коефіцієнт, решта]: [[2, "x²"], [−1, "x"], [3, ""]] → "2x² − x + 3" */
export function sumOf(...terms: [coefficient: number, rest: string][]): string {
  const visible = terms.filter(([k]) => k);
  return visible
    .map(([k, rest], i) => {
      const sign = i ? ` ${signOf(k)} ` : k < 0 ? "−" : "";
      return sign + (rest && Math.abs(k) === 1 ? "" : num(Math.abs(k))) + rest;
    })
    .join("") || "0";
}
/** Додає число до виразу: "x − 3"; нуль не пишемо */
export const plus = (expression: string, value: number) =>
  value ? `${expression} ${signOf(value)} ${num(Math.abs(value))}` : expression;
/** 3x, x, −x */
export const times = (k: number, variable = "x") => (k === 1 ? "" : k === -1 ? "−" : num(k)) + variable;

export const isClose = (a: number, b: number) => Math.abs(a - b) <= 1e-7 * (1 + Math.abs(b));

/** Добуток коефіцієнта і числа "−3·(−2)"; множник 1 не пишемо */
export const productWith = (k: number, x: number) => times(k, `${Math.abs(k) === 1 ? "" : "·"}${inBrackets(x)}`);
/** "x − 3", "x + 3" або "x" */
export const xPlus = (a: number) => plus("x", a);
