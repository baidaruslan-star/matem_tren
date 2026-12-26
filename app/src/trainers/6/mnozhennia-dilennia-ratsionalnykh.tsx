import { Formula } from "../../components/Formula";
import { MINUS, type AddSign, type MultiplySign } from "../core/fractionSteps";
import { gcd } from "../core/numbers";
import { chance, pick, randomInt, until } from "../core/random";
import { randomDenominators, type DenominatorKind } from "../core/rational";
import * as Q from "../core/signed";
import { rational, type Rational } from "../core/signed";
import {
  addOrSubtract, calculate, equationTask, expression, expressionTask, productSteps, solutionOf, trapAt, type SignedSteps,
} from "../core/signedSteps";
import { line, note } from "../core/solution";
import type { Level, Task, Trainer } from "../core/types";

const hasNegative = (xs: Rational[]) => xs.some(Q.isNegative);
/** Незручно великі числа не даємо. */
const isTooBig = (x: Rational, maxBottom = 60) => x.bottom > maxBottom || Math.abs(x.top) > 1500;
const calculateAll = (xs: Rational[], signs: MultiplySign[]) => xs.reduce((a, x, i) => calculate(a, signs[i - 1]!, x));

/** Ціле число за модулем від 2 до max. */
function anyInteger(max: number): Rational {
  for (;;) {
    const n = randomInt(-max, max);
    if (Math.abs(n) >= 2) return rational(n);
  }
}
const anyFraction = (maxDenominator: number, maxWhole: number) => Q.randomFraction(randomInt(2, maxDenominator), maxWhole);

/* ---------- множення і ділення ---------- */

const PROMPTS = {
  multiply: { prompt: "Обчисли добуток", lead: "Спершу визнач знак, потім перемнож модулі" },
  divide: { prompt: "Обчисли частку", lead: "Спершу визнач знак, потім поділи модулі" },
};

/** null, якщо всі числа додатні. */
function productTask(xs: Rational[], signs: MultiplySign[], operation: keyof typeof PROMPTS): Task | null {
  if (!hasNegative(xs)) return null;
  const steps = productSteps(xs, signs);
  return expressionTask({
    ...PROMPTS[operation],
    question: expression(xs, signs),
    expected: steps.result,
    traps: steps.traps,
    solution: solutionOf(steps),
    hint: signs.includes(":")
      ? "Знак: однакові знаки — «+», різні — «−». Потім поділи модулі"
      : "Порахуй від’ємні множники: парна кількість — «+», непарна — «−»",
  });
}

function powerTask(base: Rational, exponent: number): Task {
  const question = `(${Q.markup(base)})^${exponent}`;
  const factors = Array<Rational>(exponent).fill(base);
  const signs = Array<MultiplySign>(exponent - 1).fill("·");
  const steps = productSteps(factors, signs, `${question} = ${factors.map(Q.bracketed).join(" · ")}`);
  const sign = exponent % 2 ? "непарний — результат від’ємний" : "парний — результат додатний";
  return expressionTask({
    ...PROMPTS.multiply,
    question,
    expected: steps.result,
    traps: [
      ...steps.traps,
      trapAt(Q.multiply(base, rational(exponent)), "Степінь — це добуток однакових множників, а не множення на показник"),
    ],
    solution: [note(`Степінь — добуток однакових множників. Основа від’ємна: показник ${sign}`), ...solutionOf(steps)],
    hint: "Запиши степінь добутком і порахуй від’ємні множники",
  });
}

const randomMultiplication = (level: Level) =>
  until(() => {
    const r = Math.random();
    const multiply = (xs: Rational[]) => productTask(xs, xs.slice(1).map(() => "·"), "multiply");
    switch (level) {
      case 1:
        return multiply([anyInteger(10), anyInteger(10)]);
      case 2:
        return multiply(r < 0.5 ? [anyInteger(25), anyInteger(12)] : [anyInteger(9), anyInteger(6), anyInteger(5)]);
      case 3: {
        const a = chance(0.25) ? anyInteger(12) : mostlyProper();
        const b = mostlyProper();
        const canCancel = gcd(a.top, b.bottom) * gcd(b.top, a.bottom) > 1;
        if (!hasNegative([a, b]) || isTooBig(Q.multiply(a, b)) || !canCancel) return null;
        return multiply(Q.inAnyOrder(a, b));
      }
      case 4: {
        if (r < 0.4) {
          const xs = [0, 1, 2, 3].map(() => (chance(0.5) ? anyInteger(6) : anyFraction(9, 0)));
          return isTooBig(xs.reduce(Q.multiply), 40) ? null : multiply(xs);
        }
        if (r < 0.7) {
          if (!chance(0.6)) return powerTask(Q.randomFraction(randomInt(2, 5), 0, -1), randomInt(2, 3));
          const base = negativeInteger(5);
          return powerTask(base, randomInt(2, base.top === -2 ? 6 : 4));
        }
        const xs = [anyFraction(9, 4), anyFraction(9, 4)];
        return isTooBig(xs.reduce(Q.multiply)) ? null : multiply(xs);
      }
    }
  });

/** Правильний дріб, а в 40% випадків — з цілою частиною. */
function mostlyProper(maxDenominator = 12, mixedChance = 0.4, maxWhole = 3): Rational {
  const d = randomInt(2, maxDenominator);
  return Q.randomFraction(d, chance(mixedChance) ? maxWhole : 0);
}

function negativeInteger(max: number, min = 2): Rational {
  for (;;) {
    const n = randomInt(-max, max);
    if (n <= -min) return rational(n);
  }
}

const randomDivision = (level: Level) =>
  until(() => {
    const r = Math.random();
    const divide = (xs: Rational[], signs: MultiplySign[] = [":"]) => productTask(xs, signs, "divide");
    /** Ділення цілих без остачі. */
    const whole = (maxDivisor: number, maxQuotient: number) => {
      const [b, quotient] = [anyInteger(maxDivisor), anyInteger(maxQuotient)];
      return divide([Q.multiply(b, quotient), b]);
    };
    switch (level) {
      case 1:
        return whole(9, 9);
      case 2: {
        if (r < 0.6) return whole(15, 12);
        const [a, b] = [anyFraction(12, 0), anyInteger(10)];
        return hasNegative([a, b]) ? divide(Q.inAnyOrder(a, b)) : null;
      }
      case 3: {
        const a = chance(0.25) ? anyInteger(15) : mostlyProper();
        const b = mostlyProper();
        return isTooBig(Q.divide(a, b), 40) ? null : divide([a, b]);
      }
      case 4: {
        if (r < 0.5) {
          const xs = [0, 1, 2].map(() => (chance(0.4) ? anyInteger(12) : mostlyProper(10, 0.3, 2)));
          const signs = pick<MultiplySign[]>([[":", "·"], ["·", ":"], [":", ":"]]);
          return isTooBig(calculateAll(xs, signs), 40) ? null : divide(xs, signs);
        }
        const [a, b] = [anyFraction(9, 5), anyFraction(9, 4)];
        return isTooBig(Q.divide(a, b), 40) ? null : divide([a, b]);
      }
    }
  });

/* ---------- рівняння ---------- */

type EquationKind = "x·B" | "B·x" | "x:B" | "A:x";
const anyKind = () => pick<EquationKind>(["x·B", "B·x", "x:B", "A:x"]);

function unknownTask(kind: EquationKind, x: Rational, b: Rational): Task {
  const make = (question: string, rule: string, steps: SignedSteps, mistake: Rational) =>
    equationTask({
      question,
      expected: steps.result,
      traps: [trapAt(mistake, rule), ...steps.traps],
      solution: [note(rule), ...solutionOf(steps, "$x$ = ")],
      hint: rule,
    });
  switch (kind) {
    case "x·B":
    case "B·x": {
      const c = Q.multiply(x, b);
      return make(
        kind === "x·B" ? `$x$ · ${Q.bracketed(b)} = ${Q.markup(c)}` : `${Q.markup(b)} · $x$ = ${Q.markup(c)}`,
        "Щоб знайти невідомий множник, добуток ділять на відомий множник",
        productSteps([c, b], [":"]),
        Q.multiply(c, b),
      );
    }
    case "x:B": {
      const c = Q.divide(x, b);
      return make(
        `$x$ : ${Q.bracketed(b)} = ${Q.markup(c)}`,
        "Щоб знайти невідоме ділене, частку множать на дільник",
        productSteps([c, b], ["·"]),
        Q.divide(c, b),
      );
    }
    case "A:x": {
      const c = Q.divide(b, x);
      return make(
        `${Q.markup(b)} : $x$ = ${Q.markup(c)}`,
        "Щоб знайти невідомий дільник, ділене ділять на частку",
        productSteps([b, c], [":"]),
        Q.multiply(b, c),
      );
    }
  }
}

/* ---------- вирази ---------- */

/** a · b ± c; null, якщо числа незручні. */
function productFirstTask([a, b, c]: Rational[], sign: MultiplySign, last: AddSign): Task | null {
  const first = productSteps([a!, b!], [sign]);
  return twoStepTask(
    `${expression([a!, b!, c!], [sign, last])}`,
    [first, addOrSubtract(first.result, last, c!)],
    "Спершу множення (ділення), потім додавання (віднімання)",
  );
}
/** (a ± b) · c */
function bracketsFirstTask([a, b, c]: Rational[], sign: AddSign, last: MultiplySign): Task | null {
  const first = addOrSubtract(a!, sign, b!);
  return twoStepTask(
    `(${expression([a!, b!], [sign])}) ${last} ${Q.bracketed(c!)}`,
    [first, productSteps([first.result, c!], [last])],
    "Спершу виконуємо дію в дужках",
  );
}

function twoStepTask(question: string, steps: [SignedSteps, SignedSteps], order: string): Task | null {
  const answer = steps[1].result;
  if (steps.some((s) => isTooBig(s.result))) return null;
  return expressionTask({
    prompt: "Знайди значення виразу",
    lead: "Визнач порядок дій",
    question,
    expected: answer,
    traps: [trapAt(Q.negate(answer), "Перевір знак результату")],
    solution: [note(order), ...steps.flatMap((s, i) => solutionOf(s, `${i + 1}) `))],
    hint: order,
  });
}

const CONVENIENT = { prompt: "Обчисли зручним способом", lead: "Згрупуй множники зручно" };

/** −25 · 17 · (−4) */
function regroupingTask(): Task {
  const [p, q] = pick<[number, number]>([[25, 4], [125, 8], [5, 2], [50, 2], [20, 5], [4, 25], [2, 50]]);
  const k = randomInt(3, 49);
  const sign = () => pick([1, -1]);
  const xs = [rational(sign() * p), rational(sign() * k), rational(sign() * q)] as const;
  const [a, b, c] = xs;
  const round = Q.multiply(a, c);
  const answer = Q.multiply(round, b);
  const question = expression([...xs], ["·", "·"]);
  const count = xs.filter(Q.isNegative).length;
  const B = Q.bracketed(b);
  return expressionTask({
    ...CONVENIENT,
    question,
    expected: answer,
    traps: [trapAt(Q.negate(answer), `Перевір знак: від’ємних множників ${count}`)],
    solution: [
      note(`Переставляємо множники так, щоб зручно було множити: ${p} · ${q} = ${p * q}`),
      note(`Від’ємних множників ${count} — результат ${count % 2 ? "від’ємний" : "додатний"}`),
      line(`${question} = (${Q.markup(a)} · ${Q.bracketed(c)}) · ${B} = ${Q.markup(round)} · ${B} = ${Q.markup(answer)}`),
    ],
    hint: `Спершу перемнож ${p} і ${q}`,
  });
}

/** −13 · 47 + (−13) · 53 */
function commonFactorTask(): Task {
  for (;;) {
    const a = negativeInteger(49, 11);
    const b = randomInt(11, 89);
    const c = (chance(0.5) ? 100 : 10 * randomInt(2, 9)) - b;
    if (c <= 0) continue;
    const answer = Q.multiply(a, rational(b + c));
    const A = Q.markup(a);
    const question = `${A} · ${b} + (${A}) · ${c}`;
    return expressionTask({
      ...CONVENIENT,
      question,
      expected: answer,
      traps: [trapAt(Q.negate(answer), "Перевір знак: від’ємне число множимо на додатне")],
      solution: [
        note("Виносимо спільний множник за дужки: a · b + a · c = a · (b + c)"),
        line(`${question} = ${A} · (${b} + ${c}) = ${A} · ${b + c} = ${Q.markup(answer)}`),
      ],
      hint: "Винеси спільний множник за дужки",
    });
  }
}

function randomExpression(level: Level): Task {
  const r = Math.random();
  const addSign = () => pick<AddSign>(["+", MINUS]);
  const multiplySign = () => pick<MultiplySign>(["·", ":"]);
  if (level === 4 && r < 0.25) return regroupingTask();
  if (level === 4 && r < 0.45) return commonFactorTask();
  return until(() => {
    switch (level) {
      case 1: {
        const [b, k, c] = [anyInteger(9), anyInteger(9), Q.randomInteger(-20, 20)];
        const sign = multiplySign();
        return productFirstTask([sign === "·" ? k : Q.multiply(b, k), b, c], sign, addSign());
      }
      case 2: {
        if (r < 0.7) {
          const [x, b] = [anyInteger(12), anyInteger(9)];
          return unknownTask(anyKind(), x, b);
        }
        const xs = [Q.randomInteger(-12, 12), Q.randomInteger(-12, 12), anyInteger(6)];
        // сума не має дорівнювати нулю, навіть якщо в дужках віднімання
        return Q.add(xs[0]!, xs[1]!).top ? bracketsFirstTask(xs, addSign(), "·") : null;
      }
      case 3: {
        if (r < 0.5) {
          const [d1, d2] = randomDenominators(pick<DenominatorKind>(["multiple", "coprime", "common"]), 10, 30);
          const xs = [Q.randomFraction(d1, 0), Q.randomFraction(d2, 0), chance(0.5) ? anyInteger(12) : anyFraction(9, 0)];
          return chance(0.5) ? bracketsFirstTask(xs, addSign(), multiplySign()) : productFirstTask(xs, multiplySign(), addSign());
        }
        const [x, b] = [anyFraction(10, 0), chance(0.4) ? anyInteger(9) : anyFraction(10, 0)];
        return isTooBig(Q.multiply(x, b)) ? null : unknownTask(anyKind(), x, b);
      }
      case 4: {
        const [x, b] = [anyFraction(8, 3), anyFraction(8, 3)];
        const isInconvenient = [Q.multiply(x, b), Q.divide(b, x), Q.divide(x, b)].some((v) => isTooBig(v));
        return isInconvenient ? null : unknownTask(anyKind(), x, b);
      }
    }
  });
}

/* ---------- тренажер ---------- */

const GENERATORS: Record<string, (level: Level) => Task> = {
  mul: randomMultiplication,
  div: randomDivision,
  expr: randomExpression,
};

const trainer: Trainer = {
  storageKey: "mnozh-dil-rats-v1",
  grade: 6,
  subject: "математика",
  title: "Множення і ділення раціональних чисел",
  intro:
    "Правило знаків при множенні й діленні, добуток кількох множників, степінь з від’ємною основою, цілі числа, дроби і мішані " +
    "числа, вирази, зручні способи обчислень і рівняння. Знак «−» перед числом ставить кнопка «−» (або клавіша «-»). Дріб " +
    "скорочуй до кінця, мішане число пиши так: ціла частина ліворуч, дріб праворуч. Між клітинками переходь стрілками, " +
    "пробілом або «/», Enter — перевірити.",
  modes: [
    { id: "mul", label: "Множення" },
    { id: "div", label: "Ділення" },
    { id: "expr", label: "Вирази і рівняння" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "mul",
  examples: {
    1: "−7 · 8; −6 · (−9); −56 : 8; −72 : (−9); −4 · 5 + (−7)",
    2: "−2 · 3 · (−5); −{3/4} : 6; $x$ · (−4) = 28; −45 : $x$ = 9",
    3: "−{5/6} · {9/10}; −2{1/3} : (−1{3/4}); (−{1/2} + {1/3}) · (−6)",
    4: "(−2)^5; −25 · 17 · (−4); −13 · 47 + (−13) · 53; $x$ : (−1{1/2}) = 2{2/3}",
  },
  rules: (
    <>
      <div className="f"><b>Правило знаків:</b> при множенні й діленні чисел з однаковими знаками результат додатний, з різними — від’ємний. Потім множать (ділять) модулі.</div>
      <div className="f"><b>Кілька множників:</b> парна кількість від’ємних множників — добуток додатний, непарна — від’ємний.</div>
      <div className="f"><b>Степінь з від’ємною основою:</b> парний показник — результат додатний, непарний — від’ємний.</div>
      <div className="f"><b>Ділення на дріб</b> замінюють множенням на обернене число; мішані числа записують неправильними дробами.</div>
      <div className="f"><b>Зручні способи:</b> множники можна переставляти й групувати; a · b + a · c = a · (b + c).</div>
      <p className="note">
        <Formula>
          {"Наприклад, −7 · 8 = −(7 · 8) = −56;\u00a0 −6 · (−9) = 54;\u00a0 −72 : (−9) = 8;\u00a0 " +
            "−{3/4} : {9/8} = −({3/4} · {8/9}) = −{2/3};\u00a0 (−2)^3 = −8."}
        </Formula>
      </p>
    </>
  ),
  generate: (level, mode) => GENERATORS[mode === "all" ? pick(["mul", "div", "expr"]) : mode]!(level),
  recordToMarkup: (record) => record,
};

export default trainer;
