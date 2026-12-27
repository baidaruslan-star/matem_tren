import {
  collect, constant, countTerms, expressionToMarkup, format, formatMonomial, formatSigned, isEqual, monomial, negate, parsePolynomial,
  polynomialAnswer, sameLetters, square, superscriptsToMarkup, times, type Monomial, type Polynomial,
} from "../core/polynomial";
import { chance, pick, randomInt, shuffle } from "../core/random";
import { line, note } from "../core/solution";
import type { Level, Task, TextAnswer, Trainer } from "../core/types";
import { retry, right, wrong, wrongSeeSolution } from "../core/verdict";

const NOT_QUITE = wrongSeeSolution();
const UNREADABLE = retry("Не можу прочитати запис — перевір дужки і знаки");

/** (a ± b)² */
interface Binomial {
  a: Monomial;
  b: Monomial;
  sign: 1 | -1;
}
const operator = (sign: number) => (sign > 0 ? "+" : "−");
/** a² ± 2ab + b² */
const squareTerms = ({ a, b, sign }: Binomial) => [square(a), times(a, b, 2 * sign), square(b)] as [Monomial, Monomial, Monomial];
const formatSquare = ({ a, b, sign }: Binomial) => `(${format([a, { ...b, c: sign * b.c }])})²`;
/** Одночлен, який підносять до степеня: x, (3x), (−2y) */
const asBase = (m: Monomial) => (formatSigned(m).length > 1 ? `(${formatSigned(m)})` : formatSigned(m));
const asFactor = (m: Monomial) => (m.c < 0 ? `(${formatSigned(m)})` : formatMonomial(m));

interface Draft {
  prompt: string;
  question: string;
  lead: string;
  hint: string;
  rule: string;
  /** Ланцюжок рівностей */
  steps: string[];
  answer: Task["answer"];
}
const task = ({ question, rule, steps, hint, ...draft }: Draft): Task => ({
  ...draft,
  question: expressionToMarkup(question),
  hint: superscriptsToMarkup(hint),
  solution: [note(superscriptsToMarkup(rule)), line(superscriptsToMarkup([question, ...steps].join(" = ")))],
  record: question,
});

const lettersOf = (p: Polynomial) => [...new Set(p.flatMap((m) => Object.keys(m.v)))].sort();

/** Відповідь — многочлен без дужок. */
const expandedAnswer = (expected: Polynomial, diagnose: (answer: Polynomial) => string | null = () => null): TextAnswer =>
  polynomialAnswer({
    placeholder: "відповідь",
    letters: lettersOf(expected),
    maxLength: 40,
    check(text) {
      const answer = parsePolynomial(text);
      if (!answer) return UNREADABLE;
      if (text.includes("(")) return retry("Розкрий дужки повністю — у відповіді не має бути дужок");
      if (isEqual(answer, expected)) {
        return countTerms(text) > collect(expected).length ? retry("Майже! Зведи подібні доданки") : right;
      }
      const reason = diagnose(answer);
      return reason ? wrong(reason) : NOT_QUITE;
    },
  });

/** Відповідь — квадрат двочлена. */
function squareAnswer(binomial: Binomial): TextAnswer {
  const terms = squareTerms(binomial);
  const [a2, middle, b2] = terms;
  return polynomialAnswer({
    placeholder: "( … )^2",
    letters: lettersOf(terms),
    maxLength: 40,
    check(text) {
      const answer = parsePolynomial(text);
      if (!answer) return UNREADABLE;
      const inside = /^\(([^()]+)\)²$/.exec(text)?.[1];
      if (!inside) return retry("Запиши відповідь у вигляді (… ± …)^2");
      if (countTerms(inside) !== 2) return retry("У дужках має бути двочлен — два доданки");
      if (isEqual(answer, terms)) return right;
      return isEqual(answer, [a2, negate(middle), b2])
        ? wrong("Перевір знак у дужках: він такий самий, як у середнього члена")
        : NOT_QUITE;
    },
  });
}

/* ---------- завдання ---------- */

function expandTask(binomial: Binomial): Task {
  const { a, b, sign } = binomial;
  const terms = squareTerms(binomial);
  const [a2, middle, b2] = terms;
  const op = operator(sign);
  const names = `a = ${formatSigned(a)}, b = ${formatMonomial(b)}`;
  return task({
    prompt: "Розкрий дужки",
    question: formatSquare(binomial),
    lead: "Застосуй формулу",
    hint: `Тут ${names}. a² = ${formatMonomial(a2)}, b² = ${formatMonomial(b2)}`,
    rule: `За формулою (a ${op} b)² = a² ${op} 2ab + b², де ${names}`,
    steps: [`${asBase(a)}² ${op} 2·${asFactor(a)}·${asFactor(b)} + ${asBase(b)}²`, format(terms)],
    answer: expandedAnswer(terms, (answer) => {
      if (isEqual(answer, [a2, b2])) return "Ти пропустив подвоєний добуток 2ab";
      if (isEqual(answer, [a2, negate(middle), b2])) return "Перевір знак середнього члена";
      if (isEqual(answer, [a2, { ...middle, c: middle.c / 2 }, b2])) return "Середній член — це подвоєний добуток: 2·a·b";
      const answered = collect(answer).find((m) => sameLetters(m, middle));
      return answered?.c === middle.c ? "Квадрат одночлена: підноси до квадрата і коефіцієнт, і змінні" : null;
    }),
  });
}

function foldTask(binomial: Binomial): Task {
  const { a, b, sign } = binomial;
  const op = operator(sign);
  const names = `a = ${formatSigned(a)}, b = ${formatMonomial(b)}`;
  return task({
    prompt: "Запиши у вигляді квадрата двочлена",
    question: format(squareTerms(binomial)),
    lead: "Знайди a і b",
    hint: `Тут ${names}. Знак у дужках: ${op}`,
    rule: `Тричлен має вигляд a² ${op} 2ab + b², де ${names}`,
    steps: [`${asBase(a)}² ${op} 2·${asFactor(a)}·${asFactor(b)} + ${asBase(b)}²`, formatSquare(binomial)],
    answer: squareAnswer(binomial),
  });
}

/** Відновити пропущені члени: (3x + …)² = 9x² + 12xy + … */
function restoreTask(binomial: Binomial): Task {
  const { a, b, sign } = binomial;
  const [op, A, B] = [operator(sign), formatSigned(a), formatMonomial(b)];
  const [a2, middle, b2] = squareTerms(binomial).map(formatMonomial) as [string, string, string];
  const [left, rightSide] = pick([
    [`(${A} ${op} …)²`, `${a2} ${op} ${middle} + …`],
    [`(… ${op} ${B})²`, `… ${op} ${middle} + ${b2}`],
    [`(${A} ${op} …)²`, `… ${op} ${middle} + ${b2}`],
    [`(… ${op} ${B})²`, `${a2} ${op} … + …`],
  ]) as [string, string];
  const full = format(squareTerms(binomial));
  const question = `${left} = ${rightSide}`;
  return {
    ...task({
      prompt: "Віднови пропущене й запиши квадрат двочлена",
      question,
      lead: "Знайди a і b",
      hint: "Середній член — це 2ab: поділи його на 2a, щоб знайти b (або на 2b, щоб знайти a)",
      rule: "",
      steps: [],
      answer: squareAnswer(binomial),
    }),
    solution: [
      note(superscriptsToMarkup(`a = ${A}, b = ${B}: a² = ${a2}, 2ab = ${middle}, b² = ${b2}`)),
      line(superscriptsToMarkup(`${full} = ${formatSquare(binomial)}`)),
    ],
  };
}

/** Вираз із двома квадратами: (a + b)² − (a − b)² */
function simplifyTask(u: string, w: string): Task {
  const twoLetters = chance(0.5);
  const a = monomial(randomInt(1, 5), { [u]: 1 });
  const b = twoLetters ? monomial(randomInt(1, 5), { [w]: 1 }) : constant(randomInt(1, 9));
  if (twoLetters && a.c === b.c) b.c++;
  const plus: Binomial = { a, b, sign: 1 };
  const minus: Binomial = { a, b, sign: -1 };
  const [P, M] = [squareTerms(plus), squareTerms(minus)];
  const doubled = times(a, b, 2);
  const [question, opened, value] = pick([
    [`${formatSquare(plus)} − ${formatSquare(minus)}`, `${format(P)} − (${format(M)})`, [...P, ...M.map(negate)]],
    [`${formatSquare(plus)} + ${formatSquare(minus)}`, `${format(P)} + ${format(M)}`, [...P, ...M]],
    [`${formatSquare(minus)} + ${formatMonomial(doubled)}`, `${format(M)} + ${formatMonomial(doubled)}`, [...M, doubled]],
  ] as [string, string, Polynomial][]);
  return task({
    prompt: "Спрости вираз",
    question,
    lead: "Розкрий дужки і зведи подібні",
    hint: "Розкрий кожен квадрат окремо. Не забудь: мінус перед дужками змінює всі знаки",
    rule: "Розкрий кожен квадрат за формулою і зведи подібні доданки",
    steps: [opened, format(collect(value))],
    answer: { ...expandedAnswer(collect(value)), letters: lettersOf([a, b]) },
  });
}

/** Квадрат числа, близького до круглого: 98² */
function numberTask(): Task {
  const round = pick([20, 30, 40, 50, 60, 70, 80, 90, 100, 200, 1000]);
  const difference = randomInt(1, 3);
  const sign = chance(0.5) ? 1 : -1;
  const [n, op] = [round + sign * difference, operator(sign)];
  return task({
    prompt: "Обчисли зручним способом",
    question: `${n}²`,
    lead: "Без калькулятора!",
    hint: `${n} = ${round} ${op} ${difference}`,
    rule: `Подай число як (${round} ${op} ${difference}) і застосуй формулу`,
    steps: [
      `(${round} ${op} ${difference})²`,
      `${round}² ${op} 2·${round}·${difference} + ${difference}²`,
      `${round * round} ${op} ${2 * round * difference} + ${difference * difference}`,
      `${n * n}`,
    ],
    answer: {
      type: "integer",
      prefix: "",
      suffix: "",
      placeholder: "число",
      maxDigits: 9,
      check: (value) => (value === n * n ? right : NOT_QUITE),
    },
  });
}

/* ---------- випадковий двочлен ---------- */

const randomLetters = () => shuffle(["x", "y", "a", "b", "m", "n", "c", "p"]).slice(0, 2).sort() as [string, string];

function randomBinomial(level: Level, [u, w]: [string, string]): Binomial {
  const m = (min: number, max: number, v: Monomial["v"] = {}) => monomial(randomInt(min, max), v);
  let a: Monomial;
  let b: Monomial;
  switch (level) {
    case 1:
      [a, b] = [monomial(1, { [u]: 1 }), m(1, 9)];
      break;
    case 2:
      switch (randomInt(0, 2)) {
        case 0: [a, b] = [m(2, 7, { [u]: 1 }), m(1, 9)]; break;
        case 1: [a, b] = [monomial(1, { [u]: 1 }), m(2, 6, { [w]: 1 })]; break;
        default:
          [a, b] = [m(2, 5, { [u]: 1 }), m(2, 5, { [w]: 1 })];
          if (a.c === b.c) b.c++;
      }
      break;
    case 3:
      switch (randomInt(0, 3)) {
        case 0: [a, b] = [m(2, 5, { [u]: 2 }), m(2, 6, { [w]: 1 })]; break;
        case 1: [a, b] = [m(2, 4, { [u]: 1, [w]: 1 }), m(1, 9)]; break;
        case 2: [a, b] = [negate(m(2, 5, { [u]: 1 })), m(2, 6, { [w]: 1 })]; break;
        default: [a, b] = [m(1, 4, { [u]: 2 }), m(2, 5, { [w]: 2 })];
      }
      break;
    case 4:
      switch (randomInt(0, 3)) {
        case 0: [a, b] = [m(2, 5, { [u]: 3 }), m(2, 7, { [w]: 1 })]; break;
        case 1: [a, b] = [m(2, 4, { [u]: 2, [w]: 1 }), m(1, 9)]; break;
        case 2: [a, b] = [negate(m(2, 6, { [u]: 1 })), m(2, 5, { [w]: 2 })]; break;
        default: [a, b] = [m(2, 3, { [u]: 2 }), m(2, 3, { [w]: 3 })];
      }
  }
  if (level < 3 && chance(0.35)) [a, b] = [b, a]; // (7 − a)²
  return { a, b, sign: chance(0.5) ? 1 : -1 };
}

const trainer: Trainer = {
  storageKey: "kvadrat-v1",
  grade: 7,
  subject: "алгебра",
  title: "Квадрат суми і різниці",
  intro: "Пиши відповідь кнопками або з клавіатури: x^2 → x², Enter — перевірити.",
  modes: [
    { id: "exp", label: "Розкрити дужки" },
    { id: "fold", label: "Згорнути в квадрат" },
    { id: "mix", label: "Змішано" },
  ],
  defaultMode: "exp",
  examples: {
    1: "(x + 5)^2, a^2 − 6a + 9",
    2: "(3x − 2)^2, x^2 + 8xy + 16y^2",
    3: "(2a^2 − 3b)^2, (−4x + 5y)^2, 9x^4 + 12x^{2}y^2 + 4y^4",
    4: "(a + 3)^2 − (a − 3)^2, 98^2, (3x + …)^2 = 9x^2 + 12xy + …",
  },
  rules: (
    <>
      <div className="f">(a + b)² = a² <b>+ 2ab</b> + b²</div>
      <div className="f">(a − b)² = a² <b>− 2ab</b> + b²</div>
    </>
  ),
  generate(level, chosenMode) {
    const mode = chosenMode === "mix" ? pick(["exp", "fold"]) : chosenMode;
    const letters = randomLetters();
    if (level === 4) {
      const kind = Math.random();
      if (mode === "exp" && kind < 0.35) return simplifyTask(...letters);
      if (mode === "exp" && kind < 0.6) return numberTask();
      if (mode === "fold" && kind < 0.55) return restoreTask(randomBinomial(3, letters));
    }
    return (mode === "exp" ? expandTask : foldTask)(randomBinomial(level, letters));
  },
  recordToMarkup: superscriptsToMarkup,
};

export default trainer;
