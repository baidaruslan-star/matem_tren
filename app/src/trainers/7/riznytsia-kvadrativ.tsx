import {
  collect, constant, countTerms, expressionToMarkup, format, formatMonomial, isEqual, monomial, multiply, negate, parsePolynomial,
  polynomialAnswer, sameLetters, signed, square, superscriptsToMarkup, type Monomial, type Polynomial,
} from "../core/polynomial";
import { chance, pick, randomInt, shuffle } from "../core/random";
import { line, note } from "../core/solution";
import type { Level, Task, Trainer } from "../core/types";
import { retry, right, wrong, wrongSeeSolution } from "../core/verdict";

const NOT_QUITE = wrongSeeSolution();

interface Draft {
  question: string;
  hint: string;
  rule: string;
  /** Ланцюжок рівностей */
  steps: string[];
}
const task = ({ question, hint, rule, steps }: Draft, prompt: string, lead: string, answer: Task["answer"]): Task => ({
  prompt,
  question: expressionToMarkup(question),
  lead,
  hint: superscriptsToMarkup(hint),
  solution: [note(superscriptsToMarkup(rule)), line(superscriptsToMarkup([question, ...steps].join(" = ")))],
  record: question,
  answer,
});

const lettersOf = (p: Polynomial) => [...new Set(p.flatMap((m) => Object.keys(m.v)))].sort();
const asBase = (m: Monomial) => (formatMonomial(m).length > 1 ? `(${formatMonomial(m)})` : formatMonomial(m));
type Diagnose = (answer: Polynomial) => string | null;

function readAnswer(text: string, expected: Polynomial, diagnose: Diagnose, checkForm: (isRight: boolean) => string | null) {
  const answer = parsePolynomial(text);
  if (!answer) return retry("Не можу прочитати запис — перевір дужки і знаки");
  const isRight = isEqual(answer, expected);
  const advice = checkForm(isRight);
  if (advice) return retry(advice);
  if (isRight) return right;
  const reason = diagnose(answer);
  return reason ? wrong(reason) : NOT_QUITE;
}

/** Перемножити: відповідь — многочлен без дужок. */
const multiplyTask = (draft: Draft, expected: Polynomial, letters: string[], diagnose: Diagnose = () => null): Task =>
  task(draft, "Виконай множення", "Застосуй формулу", polynomialAnswer({
    placeholder: "відповідь",
    letters,
    maxLength: 40,
    check: (text) =>
      readAnswer(text, expected, diagnose, (isRight) => {
        if (text.includes("(")) return "Виконай множення — у відповіді не має бути дужок";
        return isRight && countTerms(text) > collect(expected).length ? "Майже! Зведи подібні доданки" : null;
      }),
  }));

/** Розкласти: відповідь — добуток двочленів. */
const factorTask = (draft: Draft, expected: Polynomial, factorCount: number, diagnose: Diagnose = () => null): Task =>
  task(draft, "Розклади на множники", "Знайди a і b", polynomialAnswer({
    placeholder: "( … )( … )",
    letters: lettersOf(expected),
    maxLength: 40,
    check: (text) =>
      readAnswer(text, expected, diagnose, (isRight) => {
        const factors = text.match(/\([^()]+\)/g) ?? [];
        if (factors.length < 2 || factors.join("") !== text) return "Запиши відповідь як добуток дужок: ( … )( … )";
        if (factors.some((f) => countTerms(f.slice(1, -1)) !== 2)) return "У кожних дужках має бути двочлен — два доданки";
        return isRight && factors.length < factorCount
          ? "Правильно, але не до кінця: один із множників теж різниця квадратів"
          : null;
      }),
  }));

/* ---------- обчислення ---------- */

const numberTask = (draft: Draft, result: number): Task =>
  task(draft, "Обчисли зручним способом", "Без калькулятора!", {
    type: "integer",
    prefix: "",
    suffix: "",
    placeholder: "число",
    maxDigits: 9,
    check: (value) => (value === result ? right : NOT_QUITE),
  });

/** 98 · 102, де 98 = round − d, 102 = round + d */
function productOfNumbers(round: number, d: number): Task {
  const [x, y] = chance(0.5) ? [round + d, round - d] : [round - d, round + d];
  const result = round * round - d * d;
  return numberTask(
    {
      question: `${x} · ${y}`,
      hint: `Подай як (${round} + ${d})(${round} − ${d})`,
      rule: `Подай множники як (a + b)(a − b), де a = ${round}, b = ${d}`,
      steps: [`(${round} + ${d})(${round} − ${d})`, `${round}² − ${d}²`, `${round * round} − ${d * d}`, `${result}`],
    },
    result,
  );
}

function differenceOfNumbers(p: number, q: number): Task {
  const result = p * p - q * q;
  return numberTask(
    {
      question: `${p}² − ${q}²`,
      hint: "Скористайся a² − b² = (a − b)(a + b)",
      rule: `a² − b² = (a − b)(a + b), де a = ${p}, b = ${q}`,
      steps: [`(${p} − ${q})(${p} + ${q})`, `${p - q} · ${p + q}`, `${result}`],
    },
    result,
  );
}

function dividedDifference(p: number, q: number): Task {
  return numberTask(
    {
      question: `(${p}² − ${q}²) : ${p + q}`,
      hint: "Розклади p² − q² на (p − q)(p + q) і скороти",
      rule: "Розклади ділене за формулою a² − b² = (a − b)(a + b)",
      steps: [`(${p} − ${q})(${p} + ${q}) : ${p + q}`, `${p} − ${q}`, `${p - q}`],
    },
    p - q,
  );
}

function randomNumberTask(level: Level): Task {
  if (level === 4) {
    switch (randomInt(0, 2)) {
      case 0: return productOfNumbers(1000, randomInt(1, 9));
      case 1: {
        const p = randomInt(1001, 2099);
        return differenceOfNumbers(p, p - 1);
      }
      default: {
        const p = randomInt(31, 99);
        return dividedDifference(p, randomInt(11, p - 6));
      }
    }
  }
  if (level === 1) return productOfNumbers(randomInt(2, 9) * 10, randomInt(1, 2));
  if (level === 2) {
    return chance(0.5) ? productOfNumbers(100, randomInt(1, 9)) : productOfNumbers(randomInt(4, 10) * 10, randomInt(2, 5));
  }
  if (chance(0.4)) {
    return chance(0.5)
      ? productOfNumbers(randomInt(2, 9) * 10 + 5, randomInt(1, 4))
      : productOfNumbers(randomInt(11, 19) * 10, randomInt(2, 6));
  }
  const sum = chance(0.5) ? 100 : randomInt(3, 6) * 50;
  const q = randomInt(11, Math.floor(sum / 2) - 2);
  return differenceOfNumbers(sum - q, q);
}

/* ---------- (a − b)(a + b) ---------- */

function randomTerms(level: Level, u: string, w: string): [Monomial, Monomial] {
  const m = (min: number, max: number, v: Monomial["v"] = {}) => monomial(randomInt(min, max), v);
  /** Два доданки з різними коефіцієнтами */
  const different = (a: Monomial, b: Monomial): [Monomial, Monomial] => [a, a.c === b.c ? { ...b, c: b.c + 1 } : b];
  const swap = (p: number, [a, b]: [Monomial, Monomial]): [Monomial, Monomial] => (chance(p) ? [b, a] : [a, b]);
  switch (level) {
    case 1:
      return swap(0.3, [monomial(1, { [u]: 1 }), m(1, 12)]);
    case 2: {
      const kind = randomInt(0, 2);
      return swap(
        0.3,
        kind === 0 ? [m(2, 9, { [u]: 1 }), m(1, 9)]
        : kind === 1 ? [monomial(1, { [u]: 1 }), m(2, 9, { [w]: 1 })]
        : different(m(2, 7, { [u]: 1 }), m(2, 7, { [w]: 1 })),
      );
    }
    case 3: {
      const kind = randomInt(0, 3);
      return swap(
        0.5,
        kind === 0 ? [m(2, 6, { [u]: 2 }), m(2, 9, { [w]: 1 })]
        : kind === 1 ? [m(2, 6, { [u]: 1, [w]: 1 }), m(1, 9)]
        : kind === 2 ? [m(1, 5, { [u]: 2 }), m(2, 7, { [w]: 2 })]
        : different(m(2, 9, { [u]: 1 }), m(2, 11, { [w]: 1 })),
      );
    }
    case 4:
      return chance(0.5)
        ? [m(2, 6, { [u]: 3 }), m(2, 9, { [w]: 2 })]
        : [m(2, 5, { [u]: 2, [w]: 1 }), m(1, 9)];
  }
}

function formulaTask(level: Level, mode: string, u: string, w: string): Task {
  const [a, b] = randomTerms(level, u, w);
  const [A, B] = [formatMonomial(a), formatMonomial(b)];
  const [difference, sum] = [`(${format([a, negate(b)])})`, `(${format([a, b])})`];
  // На вищих рівнях суму часто записано навпаки: (b + a)
  const shownSum = level >= 3 && chance(0.6) ? `(${format([b, a])})` : sum;
  const product = chance(0.5) ? difference + shownSum : shownSum + difference;
  const [a2, b2] = [square(a), square(b)];
  const expected = [a2, negate(b2)];
  const squares = `${asBase(a)}² − ${asBase(b)}²`;
  const isSwapped: Diagnose = (answer) => (isEqual(answer, [b2, negate(a2)]) ? "swapped" : null);

  if (mode === "fac") {
    const draft: Draft = {
      question: format(expected),
      hint: `${formatMonomial(a2)} = ${asBase(a)}², ${formatMonomial(b2)} = ${asBase(b)}²`,
      rule: `Двочлен має вигляд a² − b², де a = ${A}, b = ${B}`,
      steps: [squares, difference + sum],
    };
    return factorTask(draft, expected, 2, (answer) => {
      if (collect(answer).length === 3) return "Множники мають відрізнятися лише знаком: (a − b)(a + b)";
      return isSwapped(answer) && "Переплутано a і b: a — той вираз, що зі знаком «+» у двочлені";
    });
  }
  const draft: Draft = {
    question: product,
    hint: `Тут a = ${A}, b = ${B}. a² = ${formatMonomial(a2)}, b² = ${formatMonomial(b2)}`,
    rule: `За формулою (a − b)(a + b) = a² − b², де a = ${A}, b = ${B}`,
    steps: [squares, format(expected)],
  };
  return multiplyTask(draft, expected, lettersOf(expected), (answer) => {
    if (isEqual(answer, [a2, b2])) return "Між квадратами має бути мінус: a^2 − b^2";
    if (isSwapped(answer)) return "Від квадрата a (однаковий знак в обох дужках) віднімай квадрат b";
    const terms = collect(answer);
    if (terms.length === 3) return "Середні доданки взаємно знищуються — лишається лише a^2 − b^2";
    return terms.length === 2 && terms.every((t) => sameLetters(t, a2) || sameLetters(t, b2))
      ? "Підноси до квадрата і коефіцієнт, і змінні"
      : null;
  });
}

/* ---------- складніші завдання ---------- */

/** Одночлен або число; коефіцієнти a і b різні, якщо обидва з буквами. */
function hardMultiplication(u: string, w: string): Task {
  const kind = randomInt(0, 2);
  const a = monomial(randomInt(1, 3), { [u]: 1 });
  const b = chance(0.5) ? constant(randomInt(1, 3)) : monomial(randomInt(1, 3), { [w]: 1 });
  if (a.c === b.c && w in b.v) b.c = (a.c % 3) + 1;

  if (kind === 0) {
    const [p, q] = [monomial(randomInt(2, 9), { [u]: 1 }), constant(randomInt(1, 9))];
    const [P, Q] = [formatMonomial(p), formatMonomial(q)];
    const expected = [square(q), negate(square(p))];
    return multiplyTask(
      {
        question: `(−${P} − ${Q})(${P} − ${Q})`,
        hint: "Винеси −1 з першої дужки — побачиш (a + b)(a − b)",
        rule: "Винеси мінус з першої дужки: (−a − b)(a − b) = −(a + b)(a − b) = −(a² − b²) = b² − a²",
        steps: [`−(${P} + ${Q})(${P} − ${Q})`, `−(${format([square(p), negate(square(q))])})`, format(collect(expected))],
      },
      expected,
      [u],
    );
  }
  if (kind === 1) {
    const [A, B, A2, B2] = [a, b, square(a), square(b)].map(formatMonomial);
    const expected = [square(square(a)), negate(square(square(b)))];
    return multiplyTask(
      {
        question: `(${A} − ${B})(${A} + ${B})(${A2} + ${B2})`,
        hint: "Перемнож перші дві дужки — вийде різниця квадратів, яка знову множиться на суму",
        rule: "Застосуй формулу двічі: спершу до перших двох дужок",
        steps: [`(${A2} − ${B2})(${A2} + ${B2})`, format(collect(expected))],
      },
      expected,
      lettersOf([a, b]),
    );
  }
  const [n, m] = [randomInt(1, 9), randomInt(1, 9)];
  const x = monomial(1, { [u]: 1 });
  const difference = [square(x), constant(-n * n)];
  const squared = [square(x), { ...x, c: -2 * m }, constant(m * m)];
  const expected = [...difference, ...signed(squared, -1)];
  return multiplyTask(
    {
      question: `(${u} − ${n})(${u} + ${n}) − (${u} − ${m})²`,
      hint: "(a − b)(a + b) = a² − b², а (a − b)² = a² − 2ab + b². Мінус перед дужками змінює знаки",
      rule: "Перший добуток — різниця квадратів, другий вираз — квадрат різниці",
      steps: [`${format(difference)} − (${format(squared)})`, format(collect(expected))],
    },
    expected,
    [u],
  );
}

function hardFactoring(u: string, w: string): Task {
  if (randomInt(0, 1) === 0) {
    const a = monomial(randomInt(1, 3), { [u]: 1 });
    const n = randomInt(1, 3);
    const b = chance(0.5) ? constant(n) : monomial(n, { [w]: 1 });
    if (b.c === a.c) b.c = (a.c % 3) + 1;
    const [a2, b2] = [square(a), square(b)];
    const [a4, b4] = [square(a2), square(b2)];
    const [A2, B2, A4, B4] = [a2, b2, a4, b4].map(formatMonomial);
    return factorTask(
      {
        question: `${A4} − ${B4}`,
        hint: `${A4} = (${A2})², ${B4} = (${B2})². Розкладай до кінця!`,
        rule: "Розклади двічі: a⁴ − b⁴ = (a² − b²)(a² + b²), а потім a² − b² ще раз",
        steps: [`(${A2} − ${B2})(${A2} + ${B2})`, `(${format([a, negate(b)])})(${format([a, b])})(${A2} + ${B2})`],
      },
      [a4, negate(b4)],
      3,
    );
  }
  const p = randomInt(1, 9);
  let q = randomInt(1, 9);
  if (q === p) q = (p % 9) + 1;
  const sign = chance(0.5) ? 1 : -1;
  const x = monomial(1, { [u]: 1 });
  const inside = `${u} ${sign > 0 ? "+" : "−"} ${p}`;
  const factors = [sign * p - q, sign * p + q].map((c) => [x, constant(c)]) as [Polynomial, Polynomial];
  return factorTask(
    {
      question: `(${inside})² − ${q * q}`,
      hint: `Сприймай (${inside}) як a, а ${q * q} = ${q}². Спрости вирази в дужках`,
      rule: `Тут a = (${inside}), b = ${q}`,
      steps: [`(${inside})² − ${q}²`, `(${inside} − ${q})(${inside} + ${q})`, factors.map((f) => `(${format(f)})`).join("")],
    },
    multiply(...factors),
    2,
  );
}

const trainer: Trainer = {
  storageKey: "riznytsia-v1",
  grade: 7,
  subject: "алгебра",
  title: "Різниця квадратів",
  intro: "Пиши відповідь кнопками або з клавіатури: x^2 → x², Enter — перевірити.",
  modes: [
    { id: "mul", label: "Помножити" },
    { id: "fac", label: "Розкласти на множники" },
    { id: "num", label: "Обчислити зручно" },
    { id: "mix", label: "Змішано" },
  ],
  defaultMode: "mul",
  examples: {
    1: "(x − 3)(x + 3), 51·49",
    2: "(3x − 2y)(3x + 2y), 103·97",
    3: "(5y + 2x^2)(2x^2 − 5y), 67^2 − 33^2",
    4: "(−3x − 2)(3x − 2), 16x^4 − 81, 2025^2 − 2024^2",
  },
  rules: (
    <>
      <div className="f">(a − b)(a + b) = a² − b²</div>
      <div className="f">a² − b² = (a − b)(a + b)</div>
      <p className="note">
        Добуток різниці двох виразів і їхньої суми дорівнює різниці їхніх квадратів. У множниках <b>a</b> має однаковий
        знак, а <b>b</b> — протилежні.
      </p>
    </>
  ),
  generate(level, chosenMode) {
    const mode = chosenMode === "mix" ? pick(["mul", "fac", "num"]) : chosenMode;
    if (mode === "num") return randomNumberTask(level);
    const [u, w] = shuffle(["x", "y", "a", "b", "m", "n", "c", "p"]).slice(0, 2).sort() as [string, string];
    if (level === 4 && chance(0.6)) return mode === "mul" ? hardMultiplication(u, w) : hardFactoring(u, w);
    return formulaTask(level, mode, u, w);
  },
  recordToMarkup: superscriptsToMarkup,
};

export default trainer;
