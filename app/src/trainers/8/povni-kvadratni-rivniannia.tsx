import { Formula } from "../../components/Formula";
import { gcd, lcm } from "../core/numbers";
import {
  areReduced, discriminant, expandAll, formatNumber, formatProducts, formatQuadratic, inBrackets, minus, plainToMarkup, plus,
  randomSigned, type Linear, type Product, type Quadratic,
} from "../core/quadratic";
import { chance, pick, randomInt, until } from "../core/random";
import { enter, erase, keys, NO_ROOTS, noRootsKey, ROOT_KEYBOARD, rootsAnswer } from "../core/rootsAnswer";
import * as Q from "../core/signed";
import { rational, type Rational } from "../core/signed";
import { line, note } from "../core/solution";
import * as Surd from "../core/surd";
import { formatRational, formatRoot, splitRoot } from "../core/surd";
import type { Level, Task, TextKeypad, Trainer } from "../core/types";
import { retry, right, wrongSeeSolution } from "../core/verdict";

/* ---------- розв'язання ---------- */

interface Solved {
  roots: Surd.Surd[];
  steps: string[];
}

function solve(equation: Quadratic): Solved {
  const [a, b, c] = equation;
  const D = discriminant(equation);
  const steps = [
    `a = ${formatNumber(a)}, b = ${formatNumber(b)}, c = ${formatNumber(c)}`,
    `D = b² − 4ac = ${inBrackets(b)}² − 4·${inBrackets(a)}·${inBrackets(c)} = ${formatNumber(D)}`,
  ];
  if (D < 0) return { roots: [], steps: [...steps, "D < 0 — рівняння не має коренів"] };
  const minusB = formatNumber(-b);
  const bottom = `2·${inBrackets(a)}`;
  if (D === 0) {
    const root = Surd.surd(rational(-b, 2 * a));
    return { roots: [root], steps: [...steps, `D = 0 — один корінь: x = ⟦${minusB}¦${bottom}⟧ = ${Surd.format(root)}`] };
  }
  const [outer, inner] = splitRoot(D);
  if (inner === 1) {
    const roots = [outer, -outer].map((r) => Surd.surd(rational(-b + r, 2 * a))) as [Surd.Surd, Surd.Surd];
    const [x1, x2] = roots.map(Surd.format);
    steps.push(`√D = ${outer}, \u00a0x₁ = ⟦${minusB} + ${outer}¦${bottom}⟧ = ${x1}, \u00a0x₂ = ⟦${minusB} − ${outer}¦${bottom}⟧ = ${x2}`);
    return { roots, steps };
  }
  const root = Surd.surd(rational(-b, 2 * a), rational(outer, 2 * a), inner);
  if (outer > 1) steps.push(`√D = √${D} = ${formatRoot(outer, inner)}`);
  const raw = `⟦${formatNumber(-b * Math.sign(a))} ± ${formatRoot(outer, inner)}¦${2 * Math.abs(a)}⟧`;
  const simplified = Surd.formatPair(root);
  steps.push(`x₁,₂ = ${raw}${raw === simplified ? "" : ` = ${simplified}`}`);
  return { roots: [root, Surd.conjugate(root)], steps };
}

/* ---------- відповідь ---------- */

const keypad = (hasNoRootsKey: boolean): TextKeypad => ({
  columns: 6,
  keys: [...keys("789√±"), erase, ...keys("456+−/1230();"), noRootsKey(2, { disabled: !hasNoRootsKey }), ...enter(3)],
  keyboard: ROOT_KEYBOARD,
});
const [ROOTS_KEYPAD, VALUES_KEYPAD] = [keypad(true), keypad(false)];

const withSpaces = (text: string) =>
  text
    .replaceAll(";", "; ")
    .replace(/([^(;\s])([+−±])/g, "$1 $2 ")
    .replace(/\s+/g, " ")
    .replace(/^ /, "")
    .replace(/\(([^()]*)\)\/(\d+)/g, "⟦$1¦$2⟧");

/** «+−» → «±» */
const edit = (text: string, key: string) => (key === "−" && text.endsWith("+") ? `${text.slice(0, -1)}±` : null);

const UNREADABLE = retry(plainToMarkup("Не можу прочитати запис. Приклади: 3; −1/2 або 2 ± √3, або (3 ± √6)/3"));

function checkRoots(text: string, equation: Quadratic, roots: Surd.Surd[]) {
  if (text === NO_ROOTS) {
    return roots.length ? wrongSeeSolution(`D = ${formatNumber(discriminant(equation))} ≥ 0, тож корені є`) : right;
  }
  const parsed = Surd.parseSurds(text);
  if (!parsed?.length) return UNREADABLE;
  const answer = Surd.unique(parsed);
  if (!roots.length) return wrongSeeSolution("D < 0 — рівняння не має коренів");
  if (answer.length < roots.length && answer.every((x) => Surd.includes(roots, x))) {
    return retry("Один корінь правильний. Рівняння має два корені — запиши обидва");
  }
  /** Чи записав учень корені, помножені на factor */
  const isScaled = (factor: number) =>
    answer.length === roots.length && roots.every((x) => Surd.includes(answer, Surd.scale(x, rational(factor))));
  if (isScaled(1)) return right;
  if (isScaled(-1)) return wrongSeeSolution("Перевір знаки: x = (−b ± √D) / 2a — перед b стоїть мінус");
  return wrongSeeSolution(isScaled(2) ? "У знаменнику формули — 2a, а не a" : undefined);
}

const SUM_AND_PRODUCT = "x₁ + x₂; x₁·x₂";

/** Одне або два числа у визначеному порядку */
function checkValues(text: string, values: Surd.Surd[], order: string) {
  const answer = Surd.parseSurds(text);
  if (!answer?.length) return UNREADABLE;
  const isRight = (i: number) => Surd.isEqual(answer[i]!, values[i]!);
  if (answer.length !== values.length) {
    return retry(values.length === 1 ? "Тут відповідь — одне число" : plainToMarkup(`Потрібно ${values.length} числа: ${order}`));
  }
  if (values.every((_, i) => isRight(i))) return right;
  if (values.length === 1) return wrongSeeSolution();
  if (Surd.isEqual(answer[0]!, values[1]!) && Surd.isEqual(answer[1]!, values[0]!)) {
    return retry(plainToMarkup(`Значення правильні, але порядок такий: ${order}`));
  }
  if (isRight(1)) return wrongSeeSolution("Друге число правильне, перевір перше");
  if (isRight(0)) return wrongSeeSolution("Перше число правильне, перевір друге");
  const isWrongSign = order === SUM_AND_PRODUCT && Surd.isEqual(answer[0]!, Surd.negate(values[0]!));
  return wrongSeeSolution(isWrongSign ? "Сума коренів дорівнює −b/a — зі знаком мінус" : undefined);
}

/* ---------- завдання ---------- */

interface Draft {
  prompt: string;
  question: string;
  explanation: string;
  hint: string;
  steps: string[];
}
const task = ({ prompt, question, explanation, hint, steps }: Draft, lead: string, answer: Task["answer"]): Task => ({
  prompt: plainToMarkup(prompt),
  question: plainToMarkup(question),
  lead: plainToMarkup(lead),
  hint: plainToMarkup(hint),
  solution: [note(plainToMarkup(explanation)), ...steps.map((s) => line(plainToMarkup(s)))],
  record: question,
  answer,
});

const rootsTask = (draft: Omit<Draft, "prompt"> & { prompt?: string }, equation: Quadratic, roots: Surd.Surd[]): Task =>
  task(
    { prompt: "Розв’яжи рівняння", ...draft },
    "Корені розділяй «;» або пиши зі знаком ±",
    rootsAnswer(
      { placeholder: "x₁; x₂", keypad: ROOTS_KEYPAD, edit, check: (text) => checkRoots(text, equation, roots) },
      (text) => `x = ${withSpaces(text)}`,
    ),
  );

/** order — у якому порядку записати числа; число одне, якщо його немає */
const valuesTask = (draft: Draft, values: Rational[], order?: string): Task => {
  const expected = values.map((v) => Surd.surd(v));
  return task(
    draft,
    order ? `Запиши відповідь у порядку: ${order}` : "Запиши відповідь числом",
    rootsAnswer(
      { placeholder: order ?? "число", keypad: VALUES_KEYPAD, edit, check: (text) => checkValues(text, expected, order ?? "") },
      withSpaces,
    ),
  );
};

const equationOf = (equation: Quadratic) => `${formatQuadratic(equation)} = 0`;

/** a(x − r1)(x − r2) */
const withRoots = (a: number, r1: number, r2: number): Quadratic => [a, -a * (r1 + r2), a * r1 * r2];
/** Дужка px − q без спільного множника */
function reduced(p: number, q: number): Linear {
  const g = gcd(p, q) || 1;
  return [p / g, q / g];
}
/** k(p₁x − q₁)(p₂x − q₂) */
const withFactors = (k: number, [p1, q1]: Linear, [p2, q2]: Linear): Quadratic => [k * p1 * p2, -k * (p1 * q2 + p2 * q1), k * q1 * q2];

/** Рівняння без коренів: c трохи більше за b²/4a */
function withoutRoots(a: number, b: number, maxExtra: number): Quadratic {
  const c = Math.floor((b * b) / (4 * a)) + randomInt(1, maxExtra);
  return [a, b, a < 0 ? -Math.abs(c) : c];
}

function randomEquation(level: Level, r: number): Quadratic {
  switch (level) {
    case 1: {
      const root = randomSigned(1, r < 0.15 ? 7 : 9);
      return withRoots(1, root, r < 0.15 ? root : randomSigned(1, 9));
    }
    case 2:
      if (r < 0.15) return withoutRoots(pick([1, 2, 3]), randomSigned(1, 8), 5);
      if (r < 0.45) return withRoots(pick([2, 3, -1, -2]), randomSigned(1, 6), randomSigned(1, 6));
      return withFactors(pick([1, 1, -1]), reduced(pick([2, 3]), randomSigned(1, 5)), [1, randomSigned(1, 6)]);
    case 3:
      if (r < 0.1) return withoutRoots(pick([2, 3, -1]), randomSigned(1, 8), 5);
      if (r < 0.55) return [1, 2 * randomSigned(1, 6), randomSigned(1, 15)];
      if (r < 0.8) return [1, randomSigned(1, 9), randomSigned(1, 12)];
      return withFactors(1, reduced(randomInt(2, 5), randomSigned(1, 7)), reduced(randomInt(1, 3), randomSigned(1, 7)));
    case 4:
      if (r < 0.1) return withoutRoots(randomInt(2, 6), randomSigned(1, 9), 6);
      if (r < 0.6) return [pick([2, 3, 4, 5, -2, -3]), randomSigned(1, 12), randomSigned(1, 12)];
      return withFactors(pick([1, 1, -1, 2]), reduced(randomInt(2, 6), randomSigned(1, 7)), reduced(randomInt(2, 5), randomSigned(1, 7)));
  }
}
const isComplete = ([, b, c]: Quadratic) => b !== 0 && c !== 0;
const commonFactor = ([a, b, c]: Quadratic) => gcd(gcd(a, b), c);

function formulaTask(level: Level): Task {
  const equation = until(() => {
    const r = Math.random();
    const candidate = randomEquation(level, r);
    if (!isComplete(candidate)) return null;
    const D = discriminant(candidate);
    const isRational = splitRoot(Math.max(D, 1))[1] === 1;
    if (level <= 2 && D > 0 && !isRational) return null;
    if (level === 3 && D > 0 && isRational && r < 0.8) return null;
    if (candidate.some((x) => Math.abs(x) > 99) || (level >= 3 && commonFactor(candidate) > 1)) return null;
    return candidate;
  });
  const { roots, steps } = solve(equation);
  return rootsTask(
    {
      question: equationOf(equation),
      explanation: "Обчислимо дискримінант і скористаємося формулою коренів",
      hint: "D = b² − 4ac, потім x = (−b ± √D) / 2a",
      steps,
    },
    equation,
    roots,
  );
}

/* ---------- теорема Вієта ---------- */

const VIETA = "x₁ + x₂ = −b/a, x₁·x₂ = c/a";
const REDUCED_VIETA = "x² + px + q = 0: x₁ + x₂ = −p, x₁·x₂ = q";

/** Два різні за модулем цілі корені: їхня сума не нуль */
const randomRoots = () =>
  until<[number, number]>(() => {
    const [r1, r2] = [randomSigned(1, 9), randomSigned(1, 9)];
    return r1 + r2 ? [r1, r2] : null;
  });

function guessRootsTask(): Task {
  const [r1, r2] = randomRoots();
  const equation = withRoots(1, r1, r2);
  const [x1, x2, sum, product] = [r1, r2, r1 + r2, r1 * r2].map(formatNumber);
  return rootsTask(
    {
      prompt: "Знайди корені за теоремою, оберненою до теореми Вієта",
      question: equationOf(equation),
      explanation: `Для зведеного рівняння ${REDUCED_VIETA}`,
      hint: `Шукай два числа: сума ${sum}, добуток ${product}`,
      steps: [
        `x₁ + x₂ = ${sum}, \u00a0x₁·x₂ = ${product}`,
        `Підбираємо: x₁ = ${x1}, x₂ = ${x2} (${x1} + ${inBrackets(r2)} = ${sum}, ${x1}·${inBrackets(r2)} = ${product})`,
      ],
    },
    equation,
    Surd.unique([r1, r2].map(Surd.fromInteger)),
  );
}

/** Рівняння з додатним дискримінантом */
const randomWithTwoRoots = (random: () => Quadratic) =>
  until(() => {
    const equation = random();
    return discriminant(equation) > 0 ? equation : null;
  });
const sumAndProduct = ([a, b, c]: Quadratic): [Rational, Rational] => [rational(-b, a), rational(c, a)];

function sumAndProductTask(level: Level): Task {
  const equation = randomWithTwoRoots(() =>
    level === 1
      ? [1, randomSigned(1, 12), randomSigned(1, 20)]
      : [pick([2, 3, 4, 5, -2, -3]), randomSigned(1, 15), randomSigned(1, 15)],
  );
  const [a, b, c] = equation;
  const values = sumAndProduct(equation);
  const [sum, product] = values.map(formatRational);
  return valuesTask(
    {
      prompt: "Не розв’язуючи рівняння, знайди суму і добуток його коренів",
      question: equationOf(equation),
      explanation: `Теорема Вієта: ${VIETA}`,
      hint: `${VIETA}. Відповідь: спершу сума, потім добуток`,
      steps: [
        `D = ${inBrackets(b)}² − 4·${inBrackets(a)}·${inBrackets(c)} = ${discriminant(equation)} > 0 — корені існують`,
        a === 1
          ? `x₁ + x₂ = −b = ${sum}, \u00a0x₁·x₂ = c = ${product}`
          : `x₁ + x₂ = −⟦b¦a⟧ = −⟦${formatNumber(b)}¦${a}⟧ = ${sum}, \u00a0x₁·x₂ = ⟦c¦a⟧ = ⟦${formatNumber(c)}¦${a}⟧ = ${product}`,
      ],
    },
    values,
    SUM_AND_PRODUCT,
  );
}

/** Відомий один корінь; знайти другий і невідомий коефіцієнт */
function secondRootTask(): Task {
  const [r1, r2] = randomRoots();
  const [, p, q] = withRoots(1, r1, r2);
  const [x1, x2, P, product] = [r1, r2, p, q].map(formatNumber);
  const explanation = `Теорема Вієта для ${REDUCED_VIETA}`;
  if (chance(0.5)) {
    return valuesTask(
      {
        prompt: `Один із коренів рівняння x₁ = ${x1}. Знайди x₂ і p`,
        question: `x² + px ${q < 0 ? "−" : "+"} ${Math.abs(q)} = 0`,
        explanation,
        hint: "Добуток коренів відомий — знайди x₂, потім p = −(x₁ + x₂)",
        steps: [
          `x₁·x₂ = ${product}, тому x₂ = ${product} : ${inBrackets(r1)} = ${x2}`,
          `x₁ + x₂ = −p, тому p = −(${x1} + ${inBrackets(r2)}) = ${P}`,
        ],
      },
      [rational(r2), rational(p)],
      "x₂; p",
    );
  }
  const sum = formatNumber(-p);
  return valuesTask(
    {
      prompt: `Один із коренів рівняння x₁ = ${x1}. Знайди x₂ і q`,
      question: `${formatQuadratic([1, p, 0])} + q = 0`,
      explanation,
      hint: "Сума коренів відома — знайди x₂, потім q = x₁·x₂",
      steps: [
        `x₁ + x₂ = ${sum}, тому x₂ = ${sum} − ${inBrackets(r1)} = ${x2}`,
        `q = x₁·x₂ = ${x1}·${inBrackets(r2)} = ${product}`,
      ],
    },
    [rational(r2), rational(q)],
    "x₂; q",
  );
}

function secondRootWithLeadingTask(): Task {
  const [equation, r1, second] = until<[Quadratic, number, Rational]>(() => {
    const [p, q] = reduced(randomInt(2, 5), randomSigned(1, 7));
    const root = randomSigned(1, 5);
    const candidate = withFactors(1, [p, q], [1, root]);
    return p > 1 && isComplete(candidate) ? [candidate, root, rational(q, p)] : null;
  });
  const [a, b, c] = equation;
  const [x1, x2, sum] = [rational(r1), second, rational(-b, a)].map(formatRational);
  return valuesTask(
    {
      prompt: `Один із коренів рівняння x₁ = ${x1}. Знайди x₂ і c`,
      question: `${formatQuadratic([a, b, 0])} + c = 0`,
      explanation: `Теорема Вієта: ${VIETA}`,
      hint: "x₂ = −b/a − x₁, потім c = a·x₁·x₂",
      steps: [
        `x₁ + x₂ = −⟦b¦a⟧ = ${sum}, тому x₂ = ${sum} − ${inBrackets(r1)} = ${x2}`,
        `x₁·x₂ = ⟦c¦a⟧, тому c = a·x₁·x₂ = ${a}·${inBrackets(r1)}·${Q.isNegative(second) ? `(${x2})` : x2} = ${formatNumber(c)}`,
      ],
    },
    [second, rational(c)],
    "x₂; c",
  );
}

/** Вирази, які записують через суму s і добуток p коренів */
interface Symmetric {
  expression: string;
  hint: string;
  value: (s: Rational, p: Rational) => Rational;
  /** Перетворення; S і P — сума й добуток, готові до підстановки */
  steps: (S: string, P: string) => string;
}
const sumOfSquares = (s: Rational, p: Rational) => Q.add(Q.multiply(s, s), Q.multiply(p, rational(-2)));
const SYMMETRIC: Symmetric[] = [
  {
    expression: "x₁² + x₂²",
    hint: "x₁² + x₂² = (x₁ + x₂)² − 2x₁x₂",
    value: sumOfSquares,
    steps: (S, P) => `x₁² + x₂² = (x₁ + x₂)² − 2x₁x₂ = ${S}² − 2·${P}`,
  },
  {
    expression: "1/x₁ + 1/x₂",
    hint: "1/x₁ + 1/x₂ = (x₁ + x₂) / x₁x₂",
    value: (s, p) => Q.divide(s, p),
    steps: () => "1/x₁ + 1/x₂ = ⟦x₁ + x₂¦x₁x₂⟧",
  },
  {
    expression: "x₁²x₂ + x₁x₂²",
    hint: "Винеси x₁x₂ за дужки",
    value: (s, p) => Q.multiply(s, p),
    steps: (S, P) => `x₁²x₂ + x₁x₂² = x₁x₂(x₁ + x₂) = ${P}·${S}`,
  },
  {
    expression: "(x₁ − x₂)²",
    hint: "(x₁ − x₂)² = (x₁ + x₂)² − 4x₁x₂",
    value: (s, p) => Q.add(Q.multiply(s, s), Q.multiply(p, rational(-4))),
    steps: (S, P) => `(x₁ − x₂)² = (x₁ + x₂)² − 4x₁x₂ = ${S}² − 4·${P}`,
  },
  {
    expression: "x₁/x₂ + x₂/x₁",
    hint: "Зведи до спільного знаменника x₁x₂",
    value: (s, p) => Q.divide(sumOfSquares(s, p), p),
    steps: () => "x₁/x₂ + x₂/x₁ = ⟦x₁² + x₂²¦x₁x₂⟧ = ⟦(x₁ + x₂)² − 2x₁x₂¦x₁x₂⟧",
  },
];

function symmetricTask(): Task {
  const equation = randomWithTwoRoots(() =>
    chance(0.6)
      ? [1, randomSigned(1, 9), randomSigned(1, 12)]
      : [pick([2, 3, 4]), randomSigned(1, 9), randomSigned(1, 9)],
  );
  const [s, p] = sumAndProduct(equation);
  const { expression, hint, value, steps } = pick(SYMMETRIC);
  const substituted = (a: Rational) => (Q.isNegative(a) || !Q.isWhole(a) ? `(${formatRational(a)})` : formatRational(a));
  const result = value(s, p);
  return valuesTask(
    {
      prompt: `Не розв’язуючи рівняння, знайди ${expression}`,
      question: equationOf(equation),
      explanation: "Вирази шуканий вираз через x₁ + x₂ і x₁·x₂",
      hint,
      steps: [
        `D = ${discriminant(equation)} > 0, за теоремою Вієта x₁ + x₂ = ${formatRational(s)}, x₁·x₂ = ${formatRational(p)}`,
        `${steps(substituted(s), substituted(p))} = ${formatRational(result)}`,
      ],
    },
    [result],
  );
}

function vietaTask(level: Level): Task {
  const sums = () => sumAndProductTask(level);
  const generators: Record<Level, (() => Task)[]> = {
    1: [sums, guessRootsTask],
    2: [sums, sums, secondRootTask],
    3: [secondRootTask, secondRootTask, sums, secondRootWithLeadingTask],
    4: [symmetricTask, symmetricTask, secondRootWithLeadingTask],
  };
  return pick(generators[level])();
}

/* ---------- спершу спростити ---------- */

const product = (f: Linear, g: Linear, sign = 1): Product => ({ sign, factors: [f, g] });
const linear = (p: number[], max: number): Linear => [pick(p), randomSigned(1, max)];
const twice = (f: Linear) => product(f, f);

function randomProducts(level: Level): Product[] {
  switch (level) {
    case 1:
      return [chance(0.5) ? product([1, 0], [1, randomSigned(1, 9)]) : product([1, randomSigned(1, 6)], [1, randomSigned(1, 6)])];
    case 2:
      return [chance(0.5) ? twice([1, randomSigned(1, 7)]) : product(linear([1, 2], 6), [1, randomSigned(1, 6)])];
    case 3:
      return pick([
        () => [product(linear([2, 3], 5), linear([1, 2], 6))],
        () => [twice(linear([2, 3], 5))],
        () => [product(linear([1], 6), linear([1], 6)), product([1, 0], linear([1, 2], 5))],
      ])();
    case 4:
      return chance(0.5)
        ? [twice(linear([1, 2], 6)), product(linear([1], 6), linear([1], 6), -1)]
        : [product(linear([2, 3], 6), linear([1, 2], 6)), product([1, 0], linear([1, 2], 6), -1)];
  }
}

/** Повне рівняння з заданим коефіцієнтом при x² */
const randomWithLeading = (level: Level, a: number): Quadratic =>
  until(() => {
    let equation: Quadratic;
    if (level <= 2) {
      equation = withRoots(a, randomSigned(1, 7), randomSigned(1, 7));
    } else if (chance(0.5)) {
      const factor = reduced(pick([2, 3]), randomSigned(1, 5));
      const root = randomSigned(1, 5);
      if (a % factor[0]) return null;
      equation = withFactors(a / factor[0], factor, [1, root]);
    } else {
      equation = [a, randomSigned(1, 10), randomSigned(1, 10)];
      if (discriminant(equation) <= 0) return null;
    }
    return isComplete(equation) ? equation : null;
  });

const bracketTask = (level: Level): Task =>
  until(() => {
    const products = randomProducts(level);
    if (!areReduced(products)) return null;
    const expanded = expandAll(products);
    const [a] = expanded;
    if (!a || Math.abs(a) > 9) return null;
    const equation = randomWithLeading(level, a);
    const rightSide = minus(expanded, equation);
    if (rightSide.some((x) => Math.abs(x) > 60) || (!rightSide[1] && !rightSide[2] && chance(0.7))) return null;
    const question = `${formatProducts(products)} = ${formatQuadratic(rightSide)}`;
    const { roots, steps } = solve(equation);
    return rootsTask(
      {
        question,
        explanation: "Розкриємо дужки, перенесемо всі члени в ліву частину і зведемо подібні",
        hint: "Розкрий дужки, перенеси все вліво і зведи подібні — вийде ax² + bx + c = 0",
        steps: [question, `${formatQuadratic(expanded)} = ${formatQuadratic(rightSide)}`, equationOf(equation), ...steps],
      },
      equation,
      roots,
    );
  });

/** ⟦x² + bx + c¦d1⟧ ± ⟦kx + m¦d2⟧ = C */
const fractionTask = (): Task =>
  until(() => {
    const [d1, d2] = pick([[2, 3], [3, 2], [2, 4], [4, 2], [3, 6], [6, 3], [2, 6], [4, 3], [3, 4]] as const);
    const common = lcm(d1, d2);
    const sign = pick([1, -1]);
    const [k1, k2] = [common / d1, common / d2];
    const first: Quadratic = [1, randomInt(-5, 5), randomInt(-6, 6)];
    const second: Quadratic = [0, randomInt(1, 4), randomInt(-6, 6)];
    const constant = randomInt(-3, 3);
    const times = (q: Quadratic, k: number) => q.map((x) => x * k) as Quadratic;
    const whole = minus(plus(times(first, k1), times(second, k2), sign), [0, 0, common * constant]);
    const g = commonFactor(whole);
    if (!g) return null;
    const equation = whole.map((x) => x / g) as Quadratic;
    if (!isComplete(equation) || (discriminant(equation) < 0 && chance(0.8))) return null;
    if (equation.some((x) => Math.abs(x) > 60)) return null;

    const signText = sign < 0 ? "−" : "+";
    const [top1, top2] = [formatQuadratic(first), formatQuadratic(second)];
    const grouped = (top: string) => (top.includes(" ") ? `(${top})` : top);
    const multiplied = [
      k1 === 1 ? top1 : k1 + grouped(top1),
      k2 === 1 ? (sign < 0 ? grouped(top2) : top2) : k2 + grouped(top2),
    ].join(` ${signText} `);
    const { roots, steps } = solve(equation);
    return rootsTask(
      {
        question: `⟦${top1}¦${d1}⟧ ${signText} ⟦${top2}¦${d2}⟧ = ${formatNumber(constant)}`,
        explanation: "Позбудемося дробів: помножимо обидві частини рівняння на спільний знаменник",
        hint: `Помнож обидві частини на ${common}`,
        steps: [
          `Помножимо обидві частини на ${common}:`,
          `${multiplied} = ${formatNumber(common * constant)}`,
          equationOf(whole) + (g > 1 ? `, \u00a0поділимо на ${g}: ${equationOf(equation)}` : ""),
          ...steps,
        ],
      },
      equation,
      roots,
    );
  });

const trainer: Trainer = {
  storageKey: "povni-v1",
  grade: 8,
  subject: "алгебра",
  title: "Повні квадратні рівняння",
  intro:
    "Формула коренів і теорема Вієта. Корені записуй через «;» (наприклад 3; −1/2) або зі знаком ±: 2 ± √3, (3 ± √6)/3. Корінь — кнопкою √ або клавішею v, знак ± — кнопкою або набери «+−». Enter — перевірити.",
  modes: [
    { id: "solve", label: "Формула коренів" },
    { id: "viet", label: "Теорема Вієта" },
    { id: "red", label: "Спершу спростити" },
    { id: "mix", label: "Змішано" },
  ],
  defaultMode: "solve",
  examples: {
    1: plainToMarkup("x² − 5x + 6 = 0, x² + 6x + 9 = 0, x(x + 3) = 10"),
    2: plainToMarkup("2x² − 5x + 2 = 0, 3x² + x + 4 = 0, (x + 2)² = 3x + 10"),
    3: plainToMarkup("x² − 4x + 1 = 0 → 2 ± √3, x² + px + 12 = 0, x₁ = −3"),
    4: plainToMarkup("3x² − 6x + 1 = 0, x₁² + x₂², ⟦x² − 1¦2⟧ − ⟦x + 1¦3⟧ = 1"),
  },
  rules: (
    <>
      <div className="f"><Formula>{"Дискримінант: **D = b^2 − 4ac**."}</Formula></div>
      <div className="f"><Formula>{"D > 0: два корені **x_{1,2} = {−b ± √{D}/2a}**; \u00a0D = 0: один корінь **x = {−b/2a}**; \u00a0D < 0: **коренів немає**."}</Formula></div>
      <div className="f"><Formula>{"Теорема Вієта: **x_1 + x_2 = −{b/a}**, \u00a0**x_1·x_2 = {c/a}**. Для x^2 + px + q = 0: x_1 + x_2 = −p, x_1·x_2 = q."}</Formula></div>
      <p className="note">
        <Formula>{"Ірраціональні корені спрощуй: √{12} = 2√{3}, а спільний множник чисельника і знаменника скорочуй: {4 ± 2√{3}/2} = 2 ± √{3}. Рівняння з дробовими коефіцієнтами спершу помнож на спільний знаменник."}</Formula>
      </p>
    </>
  ),
  generate(level, chosenMode) {
    const mode = chosenMode === "mix" ? pick(["solve", "viet", "red"]) : chosenMode;
    if (mode === "solve") return formulaTask(level);
    if (mode === "viet") return vietaTask(level);
    return level === 4 && chance(0.5) ? fractionTask() : bracketTask(level);
  },
  recordToMarkup: plainToMarkup,
};

export default trainer;
