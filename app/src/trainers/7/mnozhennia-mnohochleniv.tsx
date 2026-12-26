import {
  coefficient, collect, constant, countTerms, expressionToMarkup, format, formatMonomial, formatNumber, formatSigned, isEqual,
  isEqualUpToSigns, monomial, multiply, parsePolynomial, polynomialAnswer, signed, superscriptsToMarkup, times, type Polynomial,
} from "../core/polynomial";
import { chance, pick, randomInt, shuffle, until } from "../core/random";
import { line, note } from "../core/solution";
import type { Level, Task, Trainer } from "../core/types";
import { retry, right, wrong, wrongSeeSolution } from "../core/verdict";

/** Добуток многочленів зі знаком перед ним; вираз — сума таких добутків. */
interface Product {
  sign: 1 | -1;
  factors: Polynomial[];
}
const product = (...factors: Polynomial[]): Product => ({ sign: 1, factors });
const minus = (...factors: Polynomial[]): Product => ({ sign: -1, factors });

const formatFactor = (f: Polynomial) => (f.length > 1 ? `(${format(f)})` : formatMonomial(f[0]!));
const formatSum = (parts: { sign: number; text: string }[]) =>
  parts.map(({ sign, text }, i) => (i ? (sign < 0 ? " − " : " + ") : sign < 0 ? "−" : "") + text).join("");
const formatProducts = (products: Product[]) =>
  formatSum(products.map(({ sign, factors }) => ({ sign, text: factors.map(formatFactor).join("") })));

/** Розкриті дужки без урахування знака перед добутком */
const open = ({ factors }: Product) => factors.reduce((result, f) => collect(multiply(result, f)));
const expand = (products: Product[]) => collect(products.flatMap((p) => signed(open(p), p.sign)));

/** x² + 5x + 6 − (x² − 1): дужки лишаються після мінуса */
const formatOpened = (products: Product[]) =>
  formatSum(
    products.map((p, i) => {
      const terms = open(p);
      if (p.sign < 0) return { sign: -1, text: terms.length > 1 ? `(${format(terms)})` : formatMonomial(terms[0]!) };
      const isNegative = i > 0 && terms[0]!.c < 0;
      return { sign: isNegative ? -1 : 1, text: isNegative ? format(terms).slice(1) : format(terms) };
    }),
  );

/* ---------- випадкові вирази ---------- */

const signedInt = (min: number, max: number) => randomInt(min, max) * (chance(0.5) ? -1 : 1);
/** p·u + a */
const linear = (u: string, p: number, a: number): Polynomial => [monomial(p, { [u]: 1 }), constant(a)];
const quadratic = (u: string, b: number, c: number): Polynomial => [monomial(1, { [u]: 2 }), ...linear(u, b, c)];

function randomProduct(level: Level, u: string, w: string): Product[] {
  const twoLetters = () => [monomial(randomInt(1, 4), { [u]: 1 }), monomial(signedInt(1, 6), { [w]: 1 })];
  switch (level) {
    case 1: {
      const factor = [monomial(randomInt(1, 6), { [u]: randomInt(1, 2) })];
      const kind = randomInt(0, 2);
      const [a, b] = [signedInt(1, 9), signedInt(1, 9)];
      const brackets =
        kind === 0 ? linear(u, randomInt(1, 5), a)
        : kind === 1 ? [monomial(randomInt(1, 4), { [u]: 2 }), monomial(a, { [u]: 1 })]
        : quadratic(u, a, b);
      return [chance(0.3) ? minus(factor, brackets) : product(factor, brackets)];
    }
    case 2:
      if (chance(0.5)) return [product(linear(u, 1, signedInt(1, 9)), linear(u, 1, signedInt(1, 9)))];
      return [product(linear(u, randomInt(1, 4), signedInt(1, 9)), linear(u, randomInt(2, 5), signedInt(1, 9)))];
    case 3:
      if (chance(0.5)) return [product(twoLetters(), twoLetters())];
      return [product(linear(u, 1, signedInt(1, 5)), quadratic(u, signedInt(1, 5), signedInt(1, 6)))];
    case 4: {
      const kind = randomInt(0, 2);
      const short = () => linear(u, 1, signedInt(1, 4));
      if (kind === 0) return [product(short(), short(), short())];
      if (kind === 1) {
        const first = [monomial(randomInt(2, 4), { [u]: 2 }), constant(signedInt(1, 5))];
        return [product(first, quadratic(u, signedInt(1, 4), signedInt(1, 5)))];
      }
      const trinomial = () => quadratic(u, signedInt(1, 3), signedInt(1, 3));
      return [product(trinomial(), trinomial())];
    }
  }
}

function randomSum(level: Level, u: string, w: string): Product[] {
  const single = (k: number, power = 1): Polynomial => [monomial(k, { [u]: power })];
  const short = () => linear(u, 1, signedInt(1, 9));
  switch (level) {
    case 1: {
      const k = randomInt(1, 5);
      if (chance(0.5)) return [product(single(k), short()), minus(single(k, 2))];
      const first = product(single(randomInt(1, 5)), short());
      const sign = chance(0.5) ? 1 : -1;
      return [first, { sign, factors: [single(randomInt(1, 5)), short()] }];
    }
    case 2: {
      const first = product(short(), short());
      return [first, chance(0.5) ? minus(single(1), short()) : minus(single(1, 2))];
    }
    case 3: {
      if (chance(0.6)) return [product(short(), short()), minus(short(), short())];
      const p = randomInt(2, 5);
      return [product(linear(u, p, signedInt(1, 9)), short()), minus(single(p), short())];
    }
    case 4: {
      const twoLetters = () => [monomial(1, { [u]: 1 }), monomial(signedInt(1, 5), { [w]: 1 })];
      const long = () => linear(u, randomInt(1, 3), signedInt(1, 5));
      const make = chance(0.5) ? twoLetters : long;
      return [product(make(), make()), minus(make(), make())];
    }
  }
}

/* ---------- завдання ---------- */

const NOT_QUITE = wrongSeeSolution();
const LOST_SIGN = wrong("Мінус перед дужками змінює знак кожного члена, а не лише першого");

function randomLetters(level: Level): [string, string] {
  if (level < 3) return [pick(["x", "a", "y", "b", "m"]), ""];
  const [u, w] = shuffle(["x", "y", "a", "b", "m", "n", "c", "p"]);
  return [u!, w!].sort() as [string, string];
}

function expressionTask(products: Product[], mode: "mul" | "simp"): Task {
  const expected = expand(products);
  const question = formatProducts(products);
  const first = products[0]!;
  const [a, b, third] = first.factors as [Polynomial, Polynomial, Polynomial?];
  /** Добуток двочленів, у якому перемножили лише перші й лише останні члени */
  const skipped = mode === "mul" && !third && a.length === 2 && b.length === 2 && [times(a[0]!, b[0]!), times(a[1]!, b[1]!)];
  /** Мінус поміняв знак лише першого члена */
  const lostSign = products.flatMap((p) => open(p).map((m, i) => (p.sign < 0 && !i ? { ...m, c: -m.c } : m)));

  const task = (draft: Pick<Task, "prompt" | "lead" | "hint">, rule: string, steps: string[]): Task => ({
    ...draft,
    question: expressionToMarkup(question),
    solution: [note(rule), line(superscriptsToMarkup([question, ...steps].join(" = ")))],
    record: question,
    answer: polynomialAnswer({
      placeholder: "многочлен",
      letters: [...new Set(expected.concat(products.flatMap((p) => p.factors.flat())).flatMap((m) => Object.keys(m.v)))].sort(),
      check(text) {
        const answer = parsePolynomial(text);
        if (!answer) return retry("Не можу прочитати запис — перевір дужки і знаки");
        if (text.includes("(")) return retry("Розкрий усі дужки — у відповіді не має бути дужок");
        if (isEqual(answer, expected)) {
          return countTerms(text) > expected.length ? retry("Майже! Зведи подібні доданки") : right;
        }
        if (isEqualUpToSigns(answer, expected)) return wrong("Майже! Перевір знаки: мінус на мінус дає плюс");
        if (skipped && isEqual(answer, skipped)) {
          return wrong("Кожен член першої дужки множ на кожен член другої — має бути 4 добутки");
        }
        if (mode === "simp" && isEqual(answer, lostSign)) return LOST_SIGN;
        return NOT_QUITE;
      },
    }),
  });

  if (mode === "simp") {
    return task(
      {
        prompt: "Спрости вираз",
        lead: "Розкрий дужки і зведи подібні",
        hint: "Розкрий кожен добуток окремо, мінус перед дужками змінює знаки всіх членів. Потім зведи подібні",
      },
      "Розкрий кожен добуток окремо; мінус перед дужками змінює знаки всіх членів",
      [formatOpened(products), format(expected)],
    );
  }
  const sign = first.sign < 0 ? "−" : "";
  const result = format(expected);
  const common = { prompt: "Виконай множення", lead: "Помнож кожен член на кожен" };
  if (third) {
    const firstTwo = collect(multiply(a, b));
    return task(
      { ...common, hint: "Спершу перемнож перші дві дужки, потім результат — на третю" },
      "Спершу перемнож перші дві дужки, потім результат — на третю",
      [`(${format(firstTwo)})${formatFactor(third)}`, format(multiply(firstTwo, third)), result],
    );
  }
  const expandedRow = format(signed(multiply(a, b), first.sign));
  const steps = expandedRow === result ? [result] : [expandedRow, result];
  if (a.length === 1) {
    return task(
      { ...common, hint: superscriptsToMarkup(`a(b + c) = ab + ac: помнож ${sign}${formatFactor(a)} на кожен член у дужках`) },
      "Помнож одночлен на кожен член многочлена",
      steps,
    );
  }
  return task(
    {
      ...common,
      hint: `(a + b)(c + d) = ac + ad + bc + bd: має вийти ${a.length * b.length} добутки, потім зведи подібні`,
    },
    "Помнож кожен член першого многочлена на кожен член другого і зведи подібні",
    steps,
  );
}

function expressionOf(level: Level, mode: "mul" | "simp"): Task {
  const [u, w] = randomLetters(level);
  return until(() => {
    const products = (mode === "mul" ? randomProduct : randomSum)(level, u, w);
    return expand(products).length ? expressionTask(products, mode) : null;
  });
}

/** Коефіцієнти при x в обох добутках: x² скорочуються */
const LEADING = [
  [[2, 3], [6, 1]], [[2, 3], [1, 6]], [[3, 2], [6, 1]], [[2, 2], [4, 1]], [[1, 4], [2, 2]], [[3, 4], [6, 2]],
] as [[number, number], [number, number]][];

function randomLeftSide(level: Level): Product[] {
  const short = () => linear("x", 1, signedInt(1, 9));
  switch (level) {
    case 1: {
      const k = randomInt(1, 5);
      return [product([monomial(k, { x: 1 })], short()), minus([monomial(k, { x: 2 })])];
    }
    case 2:
      return [product(short(), short()), minus([monomial(1, { x: 1 })], short())];
    case 3:
      return [product(short(), short()), minus(short(), short())];
    case 4: {
      const [[a, b], [c, d]] = pick(LEADING);
      const factor = (k: number) => linear("x", k, signedInt(1, 6));
      return [product(factor(a), factor(b)), minus(factor(c), factor(d))];
    }
  }
}

const equationTask = (level: Level) =>
  until((): Task | null => {
    const products = randomLeftSide(level);
    const left = expand(products);
    const [k, m] = [coefficient(left, "x", 1), coefficient(left, "x", 0)];
    if (coefficient(left, "x", 2) || !k || (level === 1 && Math.abs(k) > 40)) return null;

    const root = level === 1 ? randomInt(1, 9) : signedInt(1, 9);
    const rightSide = k * root + m;
    const question = `${formatProducts(products)} = ${formatNumber(rightSide)}`;
    const kx = formatSigned(monomial(k, { x: 1 }));
    const move = m ? `${kx} = ${formatNumber(rightSide)} ${m > 0 ? "−" : "+"} ${Math.abs(m)}, ` : "";
    const divisor = k < 0 ? `(${formatNumber(k)})` : k;
    return {
      prompt: "Розв’яжи рівняння",
      lead: "Спрости ліву частину",
      question: expressionToMarkup(question),
      hint: "Розкрий дужки в лівій частині: x^2 скоротяться. Потім перенеси число вправо і поділи на коефіцієнт при x",
      solution: [
        note("Спрости ліву частину: x^2 скоротяться, лишиться лінійне рівняння"),
        line(superscriptsToMarkup(`${formatOpened(products)} = ${formatNumber(rightSide)}`)),
        line(`${format(left)} = ${formatNumber(rightSide)}`),
        line(`${move}${kx} = ${formatNumber(rightSide - m)}, x = ${formatNumber(rightSide - m)} : ${divisor}`),
        line(`x = ${formatNumber(root)}`),
      ],
      record: question,
      answer: {
        type: "integer",
        signed: true,
        prefix: "x =",
        suffix: "",
        placeholder: "?",
        maxDigits: 6,
        check: (value) =>
          value === root ? right : value === -root ? wrong(`Перевір знак: ділиш на ${formatNumber(k)}`) : NOT_QUITE,
      },
    };
  });

const trainer: Trainer = {
  storageKey: "mnohochleny-v1",
  grade: 7,
  subject: "алгебра",
  title: "Множення многочленів",
  intro: "Пиши відповідь кнопками або з клавіатури: x^2 → x², Enter — перевірити.",
  modes: [
    { id: "mul", label: "Помножити" },
    { id: "simp", label: "Спростити вираз" },
    { id: "eq", label: "Розв’язати рівняння" },
    { id: "mix", label: "Змішано" },
  ],
  defaultMode: "mul",
  examples: {
    1: "3x(2x − 5), −2a(a^2 + 4), x(x + 3) − x^2 = 12",
    2: "(x + 3)(x − 5), (2a − 1)(a + 4), (x + 2)(x + 3) − x^2",
    3: "(2x − 3y)(x + 4y), (x − 2)(x^2 + 3x − 1), (x + 3)(x − 2) − (x + 1)(x − 4)",
    4: "(x + 1)(x − 2)(x + 3), (x^2 + 2x − 1)(x^2 − x + 3), (2x + 1)(3x − 2) − (6x + 1)(x − 1) = 7",
  },
  rules: (
    <>
      <div className="f">a(b + c) = <b>ab</b> + <b>ac</b></div>
      <div className="f">(a + b)(c + d) = <b>ac</b> + <b>ad</b> + <b>bc</b> + <b>bd</b></div>
      <p className="note">
        Щоб помножити многочлен на многочлен, треба <b>кожен член</b> першого помножити на <b>кожен член</b> другого
        і додати добутки. Потім звести подібні доданки. Знаки: «+» на «−» дає «−», «−» на «−» дає «+».
      </p>
    </>
  ),
  generate(level, mode) {
    const type = mode === "mix" ? pick(["mul", "simp", "eq"]) : mode;
    if (type === "eq") {
      return equationTask(level);
    }
    return expressionOf(level, type === "simp" ? "simp" : "mul");
  },
  recordToMarkup: superscriptsToMarkup,
};

export default trainer;
