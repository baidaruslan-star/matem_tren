import { fractionTask, type FractionDraft } from "./fractionTask";
import { addSteps, MINUS, multiplySteps, noteLines, trap, type AddSign, type MultiplySign, type Trap } from "./fractionSteps";
import * as Q from "./signed";
import type { Rational } from "./signed";
import { line, type SolutionLine } from "./solution";
import type { Task } from "./types";

/** Покрокові дії з додатними й від'ємними числами. */

export interface SignedSteps {
  notes: string[];
  lines: string[];
  result: Rational;
  traps: Trap[];
}

export const trapAt = (x: Rational, message: string) => trap(x.top, x.bottom, message);

/** a + b */
export function sumSteps(a: Rational, b: Rational): SignedSteps {
  const question = `${Q.markup(a)} + ${Q.bracketed(b)}`;
  const result = Q.add(a, b);
  const [ma, mb] = [Q.abs(a), Q.abs(b)];
  const answer = `${question} = ${Q.markup(result)}`;
  if (!a.top || !b.top) return { notes: ["Додавання нуля не змінює числа"], lines: [answer], result, traps: [] };

  const wrongSign = Q.negate(result);
  const both = (x: Rational, message: string) => [trapAt(x, message), trapAt(Q.negate(x), message)];
  /** Дія з модулями: sign(p ± q) */
  const withAbsolutes = (note: string, sign: string, p: Rational, operation: AddSign, q: Rational, traps: Trap[]): SignedSteps => {
    const absolutes = `${sign}(${Q.markup(p)} ${operation} ${Q.markup(q)})`;
    if (Q.isWhole(a) && Q.isWhole(b)) return { notes: [note], lines: [`${question} = ${absolutes} = ${Q.markup(result)}`], result, traps };
    const steps = addSteps(Q.absMixed(p), operation, Q.absMixed(q));
    return { notes: [note, ...steps.notes], lines: [`${question} = ${absolutes}`, steps.chain, answer], result, traps };
  };

  if (Q.isNegative(a) === Q.isNegative(b)) {
    const negative = Q.isNegative(a);
    return withAbsolutes(
      negative ? "Доданки від’ємні: додаємо їхні модулі і ставимо знак «−»" : "Доданки додатні: додаємо як звичайно",
      negative ? MINUS : "",
      ma,
      "+",
      mb,
      [
        trapAt(wrongSign, negative ? "Обидва доданки від’ємні — сума теж від’ємна" : "Сума додатних чисел додатна"),
        ...both(Q.subtract(ma, mb), "Доданки мають однакові знаки: їхні модулі треба додати"),
      ],
    );
  }
  if (Q.isEqual(ma, mb)) {
    return {
      notes: ["Сума протилежних чисел дорівнює нулю"],
      lines: [`${question} = 0`],
      result,
      traps: [trapAt(Q.add(ma, mb), "Числа протилежні: їхня сума дорівнює 0")],
    };
  }
  const firstIsLarger = Q.compare(ma, mb) > 0;
  const [large, small] = firstIsLarger ? [ma, mb] : [mb, ma];
  const negative = Q.isNegative(firstIsLarger ? a : b);
  return withAbsolutes(
    `Доданки мають різні знаки: від більшого модуля віднімаємо менший і ставимо знак доданка з більшим модулем (${negative ? "«−»" : "«+»"})`,
    negative ? MINUS : "",
    large,
    MINUS,
    small,
    [
      trapAt(wrongSign, "Знак суми — такий самий, як у доданка з більшим модулем"),
      ...both(Q.add(ma, mb), "Доданки мають різні знаки: від більшого модуля віднімаємо менший"),
    ],
  );
}

export function differenceSteps(a: Rational, b: Rational): SignedSteps {
  const question = `${Q.markup(a)} ${MINUS} ${Q.bracketed(b)}`;
  if (!Q.isNegative(a) && !Q.isNegative(b) && Q.compare(a, b) >= 0) {
    const result = Q.subtract(a, b);
    if (Q.isWhole(a) && Q.isWhole(b)) {
      return {
        notes: ["Віднімаємо як звичайно"],
        lines: [`${question} = ${Q.markup(result)}`],
        result,
        traps: [trapAt(Q.add(a, b), "Це сума, а треба різниця")],
      };
    }
    const { notes, chain } = addSteps(Q.absMixed(a), MINUS, Q.absMixed(b));
    return { notes, lines: [chain], result, traps: [] };
  }
  const opposite = Q.negate(b);
  const sum = sumSteps(a, opposite);
  return {
    notes: ["Віднімання замінюємо додаванням протилежного числа: a − b = a + (−b)", ...sum.notes],
    lines: [`${question} = ${Q.markup(a)} + ${Q.bracketed(opposite)}`, ...sum.lines],
    result: sum.result,
    traps: [trapAt(Q.add(a, b), "Віднімання замінюємо додаванням протилежного числа: від’ємник змінює знак"), ...sum.traps],
  };
}
export const addOrSubtract = (a: Rational, sign: AddSign, b: Rational) => (sign === "+" ? sumSteps(a, b) : differenceSteps(a, b));

export const calculate = (a: Rational, sign: AddSign | MultiplySign, b: Rational): Rational =>
  ({ "+": Q.add, [MINUS]: Q.subtract, "·": Q.multiply, ":": Q.divide })[sign](a, b);

/** Вираз без дужок навколо першого числа: −2 · (−3) */
export const expression = (xs: Rational[], signs: string[]) =>
  xs.map((x, i) => (i ? ` ${signs[i - 1]} ${Q.bracketed(x)}` : Q.markup(x))).join("");

function signRule(xs: Rational[], signs: MultiplySign[], count: number): string {
  const hasDivision = signs.includes(":");
  if (xs.length > 2) {
    const [parity, sign] = count % 2 ? ["непарна", "від’ємний"] : ["парна", "додатний"];
    return (
      `Від’ємних ${hasDivision ? "чисел" : "множників"} ${count} — ${parity} кількість, тому результат ${sign}. ` +
      `Далі ${hasDivision ? "виконуємо дії з модулями" : "перемножуємо модулі"}`
    );
  }
  if (!count) return "Обидва числа додатні";
  if (count === 1) {
    return hasDivision ? "Ділене і дільник мають різні знаки — частка від’ємна" : "Множники мають різні знаки — добуток від’ємний";
  }
  return hasDivision ? "Ділене і дільник від’ємні — частка додатна" : "Обидва множники від’ємні — добуток додатний";
}

/** Добуток і частка кількох чисел. */
export function productSteps(xs: Rational[], signs: MultiplySign[], question = expression(xs, signs)): SignedSteps {
  const result = xs.reduce((a, x, i) => calculate(a, signs[i - 1]!, x));
  const absolutes = xs.map(Q.abs);
  const start = `${question} = ${Q.isNegative(result) ? MINUS : ""}(${expression(absolutes, signs)})`;
  const answer = Q.markup(result);
  const notes = [signRule(xs, signs, xs.filter(Q.isNegative).length)];
  let lines: string[];
  if (xs.every(Q.isWhole) && Q.isWhole(result)) {
    lines = [`${start} = ${answer}`];
  } else {
    const steps = multiplySteps(absolutes.map(Q.absMixed), signs);
    notes.push(...steps.notes);
    lines = [start, steps.chain, `${question} = ${answer}`];
  }
  const traps = [
    trapAt(
      Q.negate(result),
      xs.length === 2
        ? "Перевір знак: однакові знаки — результат додатний, різні — від’ємний"
        : "Перевір знак: парна кількість від’ємних чисел — результат додатний, непарна — від’ємний",
    ),
  ];
  if (xs.length === 2 && signs[0] === ":") {
    const productOfBoth = Q.multiply(xs[0]!, xs[1]!);
    const rule = "Ділення замінюємо множенням на число, обернене до дільника";
    traps.push(
      trapAt(productOfBoth, xs.every(Q.isWhole) ? "Це добуток, а треба знайти частку" : rule),
      trapAt(Q.negate(productOfBoth), rule),
    );
  }
  return { notes, lines, result, traps };
}

/** Рядки розв'язку; prefix — напис перед першою рівністю: "$x$ = ", "1) ". */
export const solutionOf = ({ notes, lines }: SignedSteps, prefix = ""): SolutionLine[] => [
  ...noteLines(notes),
  ...lines.map((l, i) => line((i ? "" : prefix) + l)),
];

/** Завдання з відповіддю, яка може бути від'ємною. */
export const signedTask = (draft: Omit<FractionDraft, "expected"> & { expected: Rational }): Task =>
  fractionTask({ signed: true, start: "w", ...draft });

/** Завдання «обчисли вираз». */
export const expressionTask = (draft: Omit<FractionDraft, "expected" | "record"> & { expected: Rational }): Task =>
  signedTask({ ...draft, record: `${draft.question} = ${Q.markup(draft.expected)}` });

/** Рівняння з одним невідомим x. */
export const equationTask = (draft: Omit<FractionDraft, "expected" | "record" | "prompt" | "prefix" | "lead"> & { expected: Rational }): Task =>
  signedTask({
    ...draft,
    prompt: "Розв’яжи рівняння",
    lead: "Знайди $x$. Відповідь скороти",
    prefix: "$x$ =",
    record: `${draft.question};\u00a0 $x$ = ${Q.markup(draft.expected)}`,
  });

