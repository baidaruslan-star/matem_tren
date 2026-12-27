import {
  canReduceEnds, hasInfiniteClosed, intervalText, isAll, isSameEnd, isStrict, readEnd, readInterval, REDUCE_ENDS,
  ROUND_AT_INFINITY, SMALLER_FIRST, type End, type Interval, type Sign,
} from "./interval";
import type { Verdict } from "./types";
import { retry, right, wrong } from "./verdict";

/** Об'єднання проміжків, упорядковане зліва направо; окрема точка — проміжок з однаковими кінцями. */
export type Union = Interval[];

const TOLERANCE = 1e-9;
const isNear = (a: number, b: number) => a === b || Math.abs(a - b) < TOLERANCE;
const lowOf = (i: Interval) => i.low?.value ?? -Infinity;
const highOf = (i: Interval) => i.high?.value ?? Infinity;

export const point = (at: End): Interval => ({ low: at, high: at, hasLow: true, hasHigh: true });
export const isPoint = (i: Interval) => isNear(lowOf(i), highOf(i));

export const includes = (union: Union, x: number) =>
  union.some((i) => {
    const isAfterLow = isNear(x, lowOf(i)) ? i.hasLow : x > lowOf(i);
    return isAfterLow && (isNear(x, highOf(i)) ? i.hasHigh : x < highOf(i));
  });

/** Впорядковує проміжки і зливає ті, що мають спільні точки */
export function unite(intervals: Interval[]): Union {
  const union: Union = [];
  const sorted = [...intervals].sort((a, b) => (lowOf(a) === lowOf(b) ? Number(b.hasLow) - Number(a.hasLow) : lowOf(a) - lowOf(b)));
  for (const next of sorted) {
    const last = union.at(-1);
    const touches = last && isNear(lowOf(next), highOf(last)) && (last.hasHigh || next.hasLow);
    if (!last || !(touches || lowOf(next) < highOf(last) - TOLERANCE)) {
      union.push({ ...next });
    } else if (isNear(highOf(next), highOf(last))) {
      last.hasHigh ||= next.hasHigh;
    } else if (highOf(next) > highOf(last)) {
      last.high = next.high;
      last.hasHigh = next.hasHigh;
    }
  }
  return union;
}

/** Спільна частина двох множин */
export function intersectUnions(first: Union, second: Union): Union {
  const parts: Interval[] = [];
  for (const a of first) {
    for (const b of second) {
      const [low, high] = [Math.max(lowOf(a), lowOf(b)), Math.min(highOf(a), highOf(b))];
      const part: Interval = {
        low: lowOf(a) === low ? a.low : b.low,
        high: highOf(a) === high ? a.high : b.high,
        hasLow: [a, b].every((i) => lowOf(i) < low || i.hasLow),
        hasHigh: [a, b].every((i) => highOf(i) > high || i.hasHigh),
      };
      if (low < high || (low === high && part.hasLow && part.hasHigh)) parts.push(part);
    }
  }
  return unite(parts);
}

/** "(−∞; 2) ∪ {3}" для textMarkup */
export const unionText = (union: Union) =>
  union.length ? union.map((i) => (isPoint(i) ? `{$${i.low!.text}$}` : intervalText(i))).join(" ∪ ") : intervalText(null);

/* ---------- метод інтервалів ---------- */

/** Множник виразу, який перетворюється на нуль у точці root */
export interface Factor {
  root: End;
  /** Степінь множника */
  power: number;
  isInBottom?: boolean;
}
export interface SignScheme {
  /** Множники зліва направо за коренями */
  factors: Factor[];
  /** Знаки на проміжках між коренями зліва направо */
  signs: number[];
  solution: Union;
}

/** Розв'язує нерівність «вираз sign 0»; leading — знак виразу на крайньому правому проміжку */
export function solveBySigns(unordered: Factor[], leading: number, sign: Sign): SignScheme {
  const factors = [...unordered].sort((a, b) => a.root.value - b.root.value);
  const signs = Array.from({ length: factors.length + 1 }, (_, i) =>
    factors.slice(i).reduce((s, f) => (f.power % 2 ? -s : s), Math.sign(leading)),
  );
  const wanted = sign === ">" || sign === "≥" ? 1 : -1;
  const isRootIncluded = (f?: Factor) => !!f && !isStrict(sign) && !f.isInBottom;
  const between = signs.flatMap((s, i): Interval[] => {
    const [before, after] = [factors[i - 1], factors[i]];
    if (s !== wanted) return [];
    return [{ low: before?.root ?? null, high: after?.root ?? null, hasLow: isRootIncluded(before), hasHigh: isRootIncluded(after) }];
  });
  const roots = factors.filter(isRootIncluded).map((f) => point(f.root));
  return { factors, signs, solution: unite([...between, ...roots]) };
}

/* ---------- відповідь учня ---------- */

/** Проміжки або нерівності через ∪, окремі точки — {a} або {a; b} */
export function readUnion(text: string): Interval[] | null {
  const parts = text.split("∪").flatMap((part): (Interval | null)[] => {
    const points = /^\{([^{}]+)\}$/.exec(part);
    if (!points) return [readInterval(part)];
    return points[1]!.split(";").map((value) => {
      const at = readEnd(value);
      return at && point(at);
    });
  });
  return parts.every((i) => i !== null) ? parts : null;
}

/** По одному числу з кожного проміжку, на які кінці ділять пряму */
function pointsBetweenEnds(intervals: Interval[]): number[] {
  const ends = intervals.flatMap((i) => [i.low, i.high]).filter((e) => !!e).map((e) => e.value).sort((a, b) => a - b);
  if (!ends.length) return [0];
  const middles = ends.slice(1).flatMap((x, i) => (isNear(x, ends[i]!) ? [] : [(x + ends[i]!) / 2]));
  return [ends[0]! - 1, ...middles, ends.at(-1)! + 1];
}
const endsOf = (union: Union) =>
  [...new Set(union.flatMap((i) => [i.low, i.high]).filter((e) => !!e).map((e) => Number(e.value.toFixed(7))))].sort((a, b) => a - b).join();

/** anyBrackets — дужки біля кінців можуть бути будь-якими */
export function checkUnion(text: string, answer: Union, anyBrackets = false): Verdict {
  const parts = readUnion(text);
  if (!parts) return retry("Запиши так: (−∞; 2) ∪ [5; +∞). Окрема точка: {3}");
  if (parts.some(hasInfiniteClosed)) return ROUND_AT_INFINITY;
  const isReversed = (i: Interval) => lowOf(i) > highOf(i) || (lowOf(i) === highOf(i) && !(i.hasLow && i.hasHigh));
  if (parts.some(isReversed)) return SMALLER_FIRST;

  const typed = unite(parts);
  const isSame = typed.length === answer.length && typed.every((a, i) => {
    const b = answer[i]!;
    const haveSameBrackets = anyBrackets || (a.hasLow === b.hasLow && a.hasHigh === b.hasHigh);
    return isSameEnd(a.low, b.low) && isSameEnd(a.high, b.high) && haveSameBrackets;
  });
  if (isSame) return parts.some(canReduceEnds) ? REDUCE_ENDS : right;
  if (!answer.length) return wrong("Підстав у нерівність число зі своєї відповіді");
  if (isAll(answer[0]!)) return wrong("Підстав якесь число поза своєю відповіддю");

  // порівнюємо всередині проміжків, без кінців
  const tested = pointsBetweenEnds([...typed, ...answer]).map((x) => ({ isTyped: includes(typed, x), isRight: includes(answer, x) }));
  if (tested.every((t) => t.isTyped === t.isRight)) {
    return wrong(
      answer.some(isPoint) && !typed.some(isPoint)
        ? "Майже: перевір, чи не є розв'язком ще й окрема точка"
        : "Проміжки правильні, перевір дужки: які кінці входять у відповідь?",
    );
  }
  if (tested.every((t) => t.isTyped !== t.isRight)) {
    return wrong("Числа правильні, але вибрано протилежні проміжки. Перевір знак");
  }
  if (tested.every((t) => !t.isTyped || t.isRight)) return wrong("Це лише частина відповіді");
  return wrong(endsOf(typed) === endsOf(answer) ? "Числа правильні, перевір, які проміжки підходять" : "Не зовсім");
}
