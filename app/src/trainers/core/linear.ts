import { MINUS, type Trap } from "./fractionSteps";
import { lcm } from "./numbers";
import * as Q from "./signed";
import { rational, type Rational } from "./signed";
import { trapAt } from "./signedSteps";
import { line, note, type SolutionLine } from "./solution";

/** Лінійні рівняння з одним невідомим. */

/** Доданок: число або число · x */
export interface Monomial {
  value: Rational;
  hasX: boolean;
}
/** factor(terms); з denominator — дріб factor(terms)/denominator, де factor уже поділено на нього */
export interface Bracket {
  factor: Rational;
  terms: Monomial[];
  /** Дріб із виразом у чисельнику: top(terms)/bottom */
  fraction?: { top: number; bottom: number };
}
export type Term = Monomial | Bracket;
const isBracket = (t: Term): t is Bracket => "terms" in t;

export interface Equation {
  left: Term[];
  right: Term[];
  /** Писати коефіцієнти десятковими дробами */
  decimal?: boolean;
}

export const xTerm = (top: number, bottom = 1): Monomial => ({ value: rational(top, bottom), hasX: true });
export const constant = (top: number, bottom = 1): Monomial => ({ value: rational(top, bottom), hasX: false });
export const bracket = (factor: number | Rational, terms: Monomial[]): Bracket => ({
  factor: typeof factor === "number" ? rational(factor) : factor,
  terms,
});
/** Дріб top(terms)/bottom */
export const fractionTerm = (top: number, terms: Monomial[], bottom: number): Bracket => ({
  factor: rational(top, bottom),
  terms,
  fraction: { top, bottom },
});

/* ---------- запис ---------- */

interface Notation {
  decimal?: boolean;
  /** Як записати невідоме: x або |x| */
  unknown?: string;
}

export const numberMarkup = (a: Rational, { decimal }: Notation) =>
  decimal && !Q.isWhole(a) && Q.isDecimal(a) ? Q.decimal(a) : Q.markup(a);

export function termsMarkup(terms: Term[], notation: Notation = {}): string {
  const { unknown = "$x$" } = notation;
  const body = (t: Term) => {
    const factor = Q.abs(isBracket(t) ? t.factor : t.value);
    const coefficient = Q.valueOf(factor) === 1 ? "" : numberMarkup(factor, notation);
    if (!isBracket(t)) return t.hasX ? coefficient + unknown : numberMarkup(factor, notation);
    const inner = termsMarkup(t.terms, notation);
    if (!t.fraction) return `${coefficient}(${inner})`;
    const { top, bottom } = t.fraction;
    return `{${top === 1 ? inner : `${top}(${inner})`}/${bottom}}`;
  };
  return terms
    .map((t, i) => {
      const negative = Q.isNegative(isBracket(t) ? t.factor : t.value);
      const sign = i ? (negative ? ` ${MINUS} ` : " + ") : negative ? MINUS : "";
      return sign + body(t);
    })
    .join("");
}
export const equationMarkup = ({ left, right, decimal }: Equation, unknown?: string) =>
  `${termsMarkup(left, { decimal, unknown })} = ${termsMarkup(right, { decimal, unknown })}`;

/* ---------- корінь ---------- */

const scale = (t: Monomial, k: Rational): Monomial => ({ ...t, value: Q.multiply(t.value, k) });
const negated = (t: Monomial) => scale(t, rational(-1));
/** Розкриває дужки. */
const expand = (terms: Term[]): Monomial[] => terms.flatMap((t) => (isBracket(t) ? t.terms.map((u) => scale(u, t.factor)) : [t]));
const sum = (terms: Monomial[]) => terms.reduce((s, t) => Q.add(s, t.value), rational(0));

/** Зводить подібні: a·x + b */
function collect(terms: Term[]): { a: Rational; b: Rational } {
  const all = expand(terms);
  return { a: sum(all.filter((t) => t.hasX)), b: sum(all.filter((t) => !t.hasX)) };
}

/** none — коренів немає, any — корінь будь-яке число. */
export type Root = Rational | "none" | "any";
export const isNumber = (root: Root): root is Rational => typeof root === "object";

export function rootOf({ left, right }: Equation): Root {
  const [l, r] = [collect(left), collect(right)];
  const [a, b] = [Q.subtract(l.a, r.a), Q.subtract(r.b, l.b)];
  if (a.top) return Q.divide(b, a);
  return b.top ? "none" : "any";
}

/** Корінь, якщо він є і зручний. */
export function convenientRoot(equation: Equation, maxBottom: number, maxTop: number): Rational | null {
  const root = rootOf(equation);
  return isNumber(root) && root.bottom <= maxBottom && Math.abs(root.top) <= maxTop ? root : null;
}

/* ---------- розв'язання ---------- */

/** Покроковий розв'язок; unknown — запис невідомого, якщо це не x. */
export function solutionLines(equation: Equation, unknown = "$x$"): SolutionLine[] {
  const { decimal } = equation;
  const notation = { decimal, unknown };
  const lines: SolutionLine[] = [];
  let left = expand(equation.left);
  let right = expand(equation.right);
  const step = (reason: string) =>
    lines.push(note(reason), line(`${termsMarkup(left, notation)} = ${termsMarkup(right, notation)}`));

  if ([...equation.left, ...equation.right].some(isBracket)) {
    step("Розкриваємо дужки: множимо число перед дужками на кожен доданок у дужках");
  }
  const common = decimal ? 1 : [...left, ...right].reduce((n, t) => lcm(n, t.value.bottom), 1);
  if (common > 1) {
    [left, right] = [left, right].map((terms) => terms.map((t) => scale(t, rational(common)))) as [Monomial[], Monomial[]];
    step(`Множимо обидві частини рівняння на ${common} (спільний знаменник), щоб позбутися дробів`);
  }
  const isX = (t: Monomial) => t.hasX;
  const isConstant = (t: Monomial) => !t.hasX;
  const mustMove = right.some(isX) || left.some(isConstant);
  [left, right] = [
    [...left.filter(isX), ...right.filter(isX).map(negated)],
    [...right.filter(isConstant), ...left.filter(isConstant).map(negated)],
  ];
  if (mustMove) step("Переносимо доданки з $x$ у ліву частину, а числа — у праву, змінюючи їхні знаки на протилежні");

  const [a, b] = [sum(left), sum(right)];
  const B = numberMarkup(b, notation);
  if (left.length > 1 || right.length > 1 || !a.top) {
    lines.push(
      note("Зводимо подібні доданки"),
      line(`${a.top ? termsMarkup([{ value: a, hasX: true }], notation) : `0 · ${unknown}`} = ${B}`),
    );
  }
  if (!a.top) {
    lines.push(
      note(
        b.top
          ? `Жодне число, помножене на 0, не дає ${Q.markup(b)}: рівняння не має коренів`
          : "Рівність 0 · $x$ = 0 правильна при будь-якому $x$: рівняння має безліч коренів",
      ),
    );
  } else if (Q.valueOf(a) !== 1) {
    const divisor = numberMarkup(a, notation);
    lines.push(
      note("Ділимо обидві частини на коефіцієнт при $x$"),
      line(`${unknown} = ${B} : ${Q.isNegative(a) ? `(${divisor})` : divisor} = ${numberMarkup(Q.divide(b, a), notation)}`),
    );
  }
  return lines;
}

/** Типові помилки: знак при перенесенні, ділення навпаки, дужки. */
export function equationTraps({ left, right }: Equation): Trap[] {
  const [l, r] = [collect(left), collect(right)];
  const [a, b] = [Q.subtract(l.a, r.a), Q.subtract(r.b, l.b)];
  const wrongB = Q.add(r.b, l.b);
  const wrongA = Q.add(l.a, r.a);
  const traps: Trap[] = [];
  if (l.b.top) {
    traps.push(trapAt(Q.divide(wrongB, a), "Переносячи доданок в іншу частину рівняння, змінюй його знак на протилежний"));
  }
  if (r.a.top && wrongA.top) {
    traps.push(trapAt(Q.divide(b, wrongA), "Переносячи доданок з $x$ в іншу частину рівняння, змінюй його знак на протилежний"));
  }
  if (b.top) {
    traps.push(trapAt(Q.divide(a, b), "Щоб знайти $x$, праву частину ділять на коефіцієнт при $x$, а не навпаки"));
  }
  if ([...left, ...right].some(isBracket)) {
    // помножили лише перший доданок у дужках
    const expandWrong = (terms: Term[]) =>
      terms.flatMap((t) => (isBracket(t) ? t.terms.map((u, i) => (i ? u : scale(u, t.factor))) : [t]));
    const root = rootOf({ left: expandWrong(left), right: expandWrong(right) });
    if (isNumber(root)) traps.push(trapAt(root, "Розкриваючи дужки, множ число перед дужками на кожен доданок у дужках"));
  }
  return traps;
}
