import { evaluate, isClose, parse, ratio, typedMarkup } from "./expression";
import { isReducible } from "./expressionTask";
import { CARET } from "./input";
import { pick } from "./random";
import type { Verdict } from "./types";
import { retry, right, wrong } from "./verdict";

/** Числові проміжки. */

export interface End {
  value: number;
  /** Запис числа: "−3/4" */
  text: string;
}
export interface Interval {
  /** null — нескінченність */
  low: End | null;
  high: End | null;
  /** Чи входять кінці */
  hasLow: boolean;
  hasHigh: boolean;
}

export type Sign = "<" | ">" | "≤" | "≥";
export const randomSign = () => pick<Sign>(["<", ">", "≤", "≥"]);
export const FLIPPED: Record<Sign, Sign> = { "<": ">", ">": "<", "≤": "≥", "≥": "≤" };
export const isStrict = (sign: Sign) => sign === "<" || sign === ">";

export const end = (top: number, bottom = 1): End =>
  bottom < 0 ? end(-top, -bottom) : { value: top / bottom, text: ratio(top, bottom) };
/** Розв'язок нерівності x sign at */
export const ray = (sign: Sign, at: End): Interval =>
  sign === "<" || sign === "≤"
    ? { low: null, high: at, hasLow: false, hasHigh: sign === "≤" }
    : { low: at, high: null, hasLow: sign === "≥", hasHigh: false };
/** Проміжок між цілими числами; null — нескінченність */
export const interval = (low: number | null, high: number | null, hasLow = false, hasHigh = false): Interval => ({
  low: low === null ? null : end(low),
  high: high === null ? null : end(high),
  hasLow,
  hasHigh,
});
export const ALL: Interval = interval(null, null);
export const isAll = ({ low, high }: Interval) => !low && !high;

/** Спільна частина двох проміжків; null, якщо її немає */
export function intersect(a: Interval | null, b: Interval | null): Interval | null {
  if (!a || !b) return null;
  let { low, hasLow, high, hasHigh } = a;
  if (b.low) {
    if (!low || b.low.value > low.value) [low, hasLow] = [b.low, b.hasLow];
    else if (b.low.value === low.value) hasLow &&= b.hasLow;
  }
  if (b.high) {
    if (!high || b.high.value < high.value) [high, hasHigh] = [b.high, b.hasHigh];
    else if (b.high.value === high.value) hasHigh &&= b.hasHigh;
  }
  return low && high && low.value >= high.value ? null : { low, high, hasLow, hasHigh };
}

/** Цілі числа з обмеженого проміжку */
export function integersIn({ low, high, hasLow, hasHigh }: Interval): number[] {
  const result = [];
  for (let n = Math.ceil(low!.value); n <= high!.value; n++) {
    if ((n > low!.value || hasLow) && (n < high!.value || hasHigh)) result.push(n);
  }
  return result;
}

/* ---------- запис (тексти для textMarkup) ---------- */

export const intervalText = (i: Interval | null) =>
  i
    ? `${i.hasLow ? "[" : "("}${i.low ? `$${i.low.text}$` : "−∞"}; ${i.high ? `$${i.high.text}$` : "+∞"}${i.hasHigh ? "]" : ")"}`
    : "розв'язків немає";
/** "1 < x ≤ 5" без знаків долара */
export function inequalityText({ low, high, hasLow, hasHigh }: Interval, variable = "x"): string {
  if (low && high) return `${low.text} ${hasLow ? "≤" : "<"} ${variable} ${hasHigh ? "≤" : "<"} ${high.text}`;
  return low ? `${variable} ${hasLow ? "≥" : ">"} ${low.text}` : `${variable} ${hasHigh ? "≤" : "<"} ${high!.text}`;
}

/* ---------- відповідь учня ---------- */

/** Ціле число, десятковий або звичайний дріб */
export function readEnd(text: string): End | null {
  if (!/^−?(\d+(,\d+)?|\d+\/\d+)$/.test(text) || /\/0+$/.test(text)) return null;
  return { value: evaluate(parse(text))!, text };
}

/** Проміжок "(−∞; 3]" або нерівність "x ≤ 3", "1 < x ≤ 3" */
export function readInterval(text: string): Interval | null {
  const build = (low: string | null, high: string | null, hasLow: boolean, hasHigh: boolean): Interval | null => {
    const ends = [low, high].map((e) => (e === null ? undefined : readEnd(e)));
    return ends.includes(null) ? null : { low: ends[0] ?? null, high: ends[1] ?? null, hasLow, hasHigh };
  };
  const brackets = /^([[(])(.+);(.+)([\])])$/.exec(text);
  if (brackets) {
    const [, open, low, high, close] = brackets;
    return build(low === "−∞" ? null : low!, /^\+?∞$/.test(high!) ? null : high!, open === "[", close === "]");
  }
  const NUMBER = "([^<>≤≥xm]+)";
  const match = (pattern: string) => new RegExp(`^${pattern}$`).exec(text);
  const fromSign = (sign: string, at: string) => {
    const e = readEnd(at);
    return e && ray(sign as Sign, e);
  };
  let m = match(`[xm]([<>≤≥])${NUMBER}`);
  if (m) return fromSign(m[1]!, m[2]!);
  m = match(`${NUMBER}([<>≤≥])[xm]`);
  if (m) return fromSign(FLIPPED[m[2] as Sign], m[1]!);
  m = match(`${NUMBER}([<≤])[xm]([<≤])${NUMBER}`);
  if (m) return build(m[1]!, m[4]!, m[2] === "≤", m[3] === "≤");
  m = match(`${NUMBER}([>≥])[xm]([>≥])${NUMBER}`);
  if (m) return build(m[4]!, m[1]!, m[3] === "≥", m[2] === "≥");
  return null;
}

export const isSameEnd = (a: End | null, b: End | null) => (a && b ? isClose(a.value, b.value) : a === b);
export const ROUND_AT_INFINITY = retry("Біля ∞ дужка завжди кругла");
export const SMALLER_FIRST = retry("Менше число пиши ліворуч");
export const REDUCE_ENDS = retry("Відповідь правильна, але скороти дріб");
export const hasInfiniteClosed = (i: Interval) => (!i.low && i.hasLow) || (!i.high && i.hasHigh);
export const canReduceEnds = (i: Interval) =>
  [i.low, i.high].some((e) => {
    const m = e && /(\d+)\/(\d+)/.exec(e.text);
    return m && isReducible(m[1], m[2]);
  });

interface IntervalMessages {
  brackets: string;
  /** Коли підходять усі числа, а учень записав не всі */
  outside: string;
  opposite: string;
}
export interface ExpectedInterval {
  /** null — розв'язків немає */
  answer: Interval | null;
  messages: IntervalMessages;
  /** Дужки біля кінців можуть бути будь-якими */
  anyBrackets?: boolean;
  /** Розв'язки окремих нерівностей системи */
  parts?: (Interval | null)[];
}

export function checkInterval(text: string, { answer, messages, anyBrackets, parts = [] }: ExpectedInterval): Verdict {
  const typed = readInterval(text);
  if (!typed) return retry("Запиши проміжок, наприклад (−∞; 3], або нерівність x ≤ 3");
  if (hasInfiniteClosed(typed)) return ROUND_AT_INFINITY;
  if (typed.low && typed.high && typed.low.value >= typed.high.value) return SMALLER_FIRST;
  if (!answer) return wrong("Підстав число зі свого проміжку: чи всі нерівності правильні?");
  const [isLowRight, isHighRight] = [isSameEnd(typed.low, answer.low), isSameEnd(typed.high, answer.high)];
  if (isLowRight && isHighRight) {
    if (!anyBrackets && (typed.hasLow !== answer.hasLow || typed.hasHigh !== answer.hasHigh)) return wrong(messages.brackets);
    return canReduceEnds(typed) ? REDUCE_ENDS : right;
  }
  if (isAll(answer)) return wrong(messages.outside);
  const onlyEnd = ({ low, high }: Interval) => (low && high ? null : (low ?? high));
  const [typedEnd, answerEnd] = [onlyEnd(typed), onlyEnd(answer)];
  if (typedEnd && answerEnd) {
    if (isClose(typedEnd.value, answerEnd.value)) return wrong(messages.opposite);
    if (isClose(typedEnd.value, -answerEnd.value)) return wrong("Перевір знак межі");
  }
  if (parts.some((p) => p && isSameEnd(p.low, typed.low) && isSameEnd(p.high, typed.high))) {
    return wrong("Це розв'язок лише однієї нерівності. Знайди спільну частину");
  }
  const isOneRight = (isLowRight && answer.low) || (isHighRight && answer.high);
  return wrong(isOneRight ? "Одна межа правильна, перевір іншу" : "Не зовсім");
}

/** Проміжок, нерівність або пара чисел під час набору */
export const intervalMarkup = (text: string) =>
  (text.match(new RegExp(`[\\d,/${CARET}]+|.`, "g")) ?? [])
    .map((part) => {
      if (/^[\d,/‸]/.test(part)) return part.includes("/") ? typedMarkup(part) : part;
      if (part === ";") return ";\u00a0";
      return /[<>≤≥∪]/.test(part) ? `\u00a0${part}\u00a0` : /[a-z]/.test(part) ? `$${part}$` : part;
    })
    .join("");

/** Набір проміжків: «<» і «=» дають «≤», перед ∞ сам ставиться знак */
export function editInterval(text: string, key: string): string | null {
  const last = text.slice(-1);
  if (key === "=") return last === "<" ? `${text.slice(0, -1)}≤` : last === ">" ? `${text.slice(0, -1)}≥` : text;
  if (key === "∞" && (last === "(" || last === ";")) return `${text}${last === ";" ? "+" : "−"}∞`;
  return null;
}
/** Клавіші клавіатури для дужок і ∞ за будь-якої розкладки */
export const INTERVAL_KEYBOARD: Record<string, string> = {
  "=": "=", Х: "[", ї: "]", Ї: "]", ъ: "]", i: "∞", ш: "∞",
};
