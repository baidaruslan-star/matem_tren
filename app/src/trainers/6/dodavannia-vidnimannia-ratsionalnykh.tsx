import { Formula } from "../../components/Formula";
import { MINUS, type AddSign } from "../core/fractionSteps";
import { chance, pick, randomInt, shuffle } from "../core/random";
import { randomDenominators, randomNumerator, type DenominatorKind } from "../core/rational";
import * as Q from "../core/signed";
import { rational, type Rational } from "../core/signed";
import {
  addOrSubtract, differenceSteps, equationTask, expression, expressionTask, solutionOf, sumSteps, trapAt, type SignedSteps,
} from "../core/signedSteps";
import { line, note } from "../core/solution";
import type { Level, Task, Trainer } from "../core/types";

/* ---------- одна дія ---------- */

function operationTask(a: Rational, sign: AddSign, b: Rational): Task {
  const steps = addOrSubtract(a, sign, b);
  const isSum = sign === "+";
  let hint = "Заміни віднімання додаванням протилежного числа";
  if (isSum) {
    hint =
      Q.isNegative(a) === Q.isNegative(b)
        ? "Знаки однакові: додай модулі і постав спільний знак"
        : "Знаки різні: від більшого модуля відніми менший, знак — як у більшого за модулем";
  }
  return expressionTask({
    prompt: isSum ? "Обчисли суму" : "Обчисли різницю",
    lead: isSum ? "Від’ємне число пиши зі знаком «−»" : "a − b = a + (−b)",
    question: expression([a, b], [sign]),
    expected: steps.result,
    traps: steps.traps,
    solution: solutionOf(steps),
    hint,
  });
}

const anySign = () => pick<AddSign>(["+", MINUS]);
const anyInteger = (max: number) => Q.randomInteger(-max, max);
const anyKind = () => pick<DenominatorKind>(["multiple", "coprime", "common"]);

function randomPair(level: Level): [Rational, Rational] {
  if (level === 1) return [anyInteger(20), anyInteger(20)];
  if (level === 2) {
    if (chance(0.5)) return [anyInteger(100), anyInteger(100)];
    const d = randomInt(3, 15);
    let x: number;
    let y: number;
    do {
      x = randomNumerator(d);
      y = randomNumerator(d);
    } while (x === y && chance(0.7));
    return [rational(pick([-1, 1]) * x, d), rational(pick([-1, 1]) * y, d)];
  }
  const [d1, d2] = randomDenominators(anyKind(), 12, level === 3 ? 36 : 48);
  const maxWhole = level === 3 ? 0 : 4;
  return [Q.randomFraction(d1, maxWhole), Q.randomFraction(d2, maxWhole)];
}

function randomOperation(level: Level, sign: AddSign): Task {
  for (;;) {
    const [a, b] = randomPair(level);
    // звичайні дії з додатними числами — нецікаво
    const isUsual = !Q.isNegative(a) && !Q.isNegative(b) && (sign === "+" || Q.compare(a, b) > 0);
    if (!isUsual) return operationTask(a, sign, b);
  }
}

/* ---------- рівняння ---------- */

type EquationKind = "x+B" | "B+x" | "x-B" | "A-x";

function randomEquation(numbers: () => [x: Rational, b: Rational]): Task {
  const kind = pick<EquationKind>(["x+B", "B+x", "x-B", "A-x"]);
  const [x, b] = numbers();
  const make = (question: string, rule: string, steps: SignedSteps, mistake: Rational) =>
    equationTask({
      question,
      expected: steps.result,
      traps: [trapAt(mistake, rule), ...steps.traps],
      solution: [note(rule), ...solutionOf(steps, "$x$ = ")],
      hint: rule,
    });
  const [sum, difference] = [Q.add(x, b), Q.subtract(x, b)];
  switch (kind) {
    case "x+B":
    case "B+x":
      return make(
        kind === "x+B" ? `$x$ + ${Q.bracketed(b)} = ${Q.markup(sum)}` : `${Q.markup(b)} + $x$ = ${Q.markup(sum)}`,
        "Щоб знайти невідомий доданок, від суми віднімають відомий доданок",
        differenceSteps(sum, b),
        Q.add(sum, b),
      );
    case "x-B":
      return make(
        `$x$ ${MINUS} ${Q.bracketed(b)} = ${Q.markup(difference)}`,
        "Щоб знайти невідоме зменшуване, до різниці додають від’ємник",
        sumSteps(difference, b),
        Q.subtract(difference, b),
      );
    case "A-x":
      return make(
        `${Q.markup(sum)} ${MINUS} $x$ = ${Q.markup(b)}`,
        "Щоб знайти невідомий від’ємник, від зменшуваного віднімають різницю",
        differenceSteps(sum, b),
        Q.add(sum, b),
      );
  }
}

/* ---------- вирази ---------- */

function chainTask(xs: Rational[], signs: AddSign[]): Task {
  let result = xs[0]!;
  const steps = xs.slice(1).flatMap((x, i) => {
    const step = addOrSubtract(result, signs[i]!, x);
    result = step.result;
    return solutionOf(step, `${i + 1}) `);
  });
  return expressionTask({
    prompt: "Знайди значення виразу",
    lead: "Дії виконуй по порядку",
    question: expression(xs, signs),
    expected: result,
    solution: [note("Виконуємо дії по порядку, зліва направо"), ...steps],
    hint: "Виконуй дії по порядку. Віднімання заміни додаванням протилежного числа",
  });
}

/** Сума, у якій дві пари протилежних доданків: −17 + 25 + 17 − 13 − 25 */
function groupingTask(): Task {
  for (;;) {
    const [p, q, rest] = [randomInt(11, 49), randomInt(11, 49), randomInt(-40, 40)];
    if (p === q || !rest || Math.abs(rest) === p || Math.abs(rest) === q) continue;
    const terms = shuffle([p, -p, q, -q, rest]);
    if (Math.abs(terms.indexOf(p) - terms.indexOf(-p)) < 2) continue;

    const question = terms
      .map((x, i) => {
        const asDifference = chance(0.5);
        if (!i) return Q.integer(x);
        return asDifference ? ` ${MINUS} ${Q.bracketed(rational(-x))}` : ` + ${Q.bracketed(rational(x))}`;
      })
      .join("");
    const answer = rational(rest);
    const zero = (n: number) => `(${n} + (${MINUS}${n}))`;
    return expressionTask({
      prompt: "Обчисли зручним способом",
      lead: "Шукай протилежні доданки",
      question,
      expected: answer,
      traps: [trapAt(Q.negate(answer), "Перевір знак числа, що залишилося після скорочення протилежних")],
      solution: [
        note("Віднімання замінюємо додаванням протилежного числа і групуємо протилежні доданки: їхня сума дорівнює нулю"),
        line(
          `${zero(p)} + ${zero(q)} + ${Q.bracketed(answer)} = 0 + 0 ${rest < 0 ? MINUS : "+"} ${Math.abs(rest)} = ${Q.markup(answer)}`,
        ),
      ],
      hint: "Знайди протилежні доданки: їхня сума дорівнює 0",
    });
  }
}

function randomExpression(level: Level): Task {
  const r = Math.random();
  const chain = (count: number, make: () => Rational) => {
    const xs = Array.from({ length: count }, make);
    return chainTask(xs, xs.slice(1).map(anySign));
  };
  if (level <= 2) {
    const max = level === 1 ? 20 : 60;
    if (level === 1 && r < 0.5) return chain(3, () => anyInteger(15));
    if (level === 2 && r < 0.4) return chain(4, () => anyInteger(60));
    return randomEquation(() => [anyInteger(max), anyInteger(max)]);
  }
  if (level === 3 && r < 0.5) {
    const common = pick([4, 6, 8, 10, 12]);
    const denominators = [...[2, 3, 4, 6, 12].filter((d) => common % d === 0), common];
    return chain(3, () => Q.randomFraction(pick(denominators), 0));
  }
  if (level === 4 && r < 0.35) return groupingTask();
  const [d1, d2] = level === 3 ? randomDenominators(anyKind(), 12, 36) : randomDenominators(anyKind(), 10, 40);
  const maxWhole = level === 3 ? 0 : 3;
  return randomEquation(() => [Q.randomFraction(d1, maxWhole), Q.randomFraction(d2, maxWhole)]);
}

/* ---------- тренажер ---------- */

const GENERATORS: Record<string, (level: Level) => Task> = {
  add: (level) => randomOperation(level, "+"),
  sub: (level) => randomOperation(level, MINUS),
  expr: randomExpression,
};

const trainer: Trainer = {
  storageKey: "dodav-rats-v1",
  grade: 6,
  subject: "математика",
  title: "Додавання і віднімання раціональних чисел",
  intro:
    "Додавання чисел з однаковими і різними знаками, віднімання як додавання протилежного числа, цілі числа, дроби і мішані " +
    "числа, вирази і рівняння. Знак «−» перед числом ставить кнопка «−» (або клавіша «-»). Дріб скорочуй до кінця, мішане число " +
    "пиши так: ціла частина ліворуч, дріб праворуч. Між клітинками переходь стрілками, пробілом або «/», Enter — перевірити.",
  modes: [
    { id: "add", label: "Додавання" },
    { id: "sub", label: "Віднімання" },
    { id: "expr", label: "Вирази і рівняння" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "add",
  examples: {
    1: "−7 + (−5); −12 + 8; 5 − 12; −3 − (−8); −5 + 8 − 12",
    2: "−46 + 29; −{3/7} + {5/7}; $x$ + 9 = −4; $x$ − (−6) = 2",
    3: "−{2/3} + {3/4}; −{1/2} − {5/6}; $x$ + {1/4} = −{2/3}",
    4: "−3{1/4} + 1{5/6}; 2{1/3} − 4{1/2}; −17 + 25 + 17 − 13 − 25",
  },
  rules: (
    <>
      <div className="f"><b>Додавання чисел з однаковими знаками:</b> додають їхні модулі і ставлять спільний знак.</div>
      <div className="f"><b>Додавання чисел з різними знаками:</b> від більшого модуля віднімають менший і ставлять знак доданка з більшим модулем.</div>
      <div className="f"><b>Сума протилежних чисел</b> дорівнює нулю: a + (−a) = 0.</div>
      <div className="f"><b>Віднімання:</b> до зменшуваного додають число, протилежне від’ємнику: a − b = a + (−b).</div>
      <div className="f"><b>Дроби і мішані числа</b> з різними знаменниками спершу зводять до спільного знаменника.</div>
      <p className="note">
        <Formula>{"Наприклад, −7 + (−5) = −(7 + 5) = −12;\u00a0 −12 + 8 = −(12 − 8) = −4;\u00a0 5 − 12 = 5 + (−12) = −7;\u00a0 −3 − (−8) = −3 + 8 = 5."}</Formula>
      </p>
    </>
  ),
  generate: (level, mode) => GENERATORS[mode === "all" ? pick(["add", "sub", "expr"]) : mode]!(level),
  recordToMarkup: (record) => record,
};

export default trainer;
