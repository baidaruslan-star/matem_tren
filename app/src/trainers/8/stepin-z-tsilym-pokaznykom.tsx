import { Formula } from "../../components/Formula";
import { CARET, ERASE, MINUS, OK, POWER } from "../core/input";
import { groupDigits } from "../core/numbers";
import { expressionToMarkup, superscriptsToMarkup } from "../core/polynomial";
import * as P from "../core/powers";
import { fraction, superscript, type Fraction, type Monomial } from "../core/powers";
import { chance, pick, randomInt, shuffle, until } from "../core/random";
import { randomNonZero } from "../core/signed";
import { line, note } from "../core/solution";
import type { Level, Task, TextAnswer, TextKeypad, Trainer } from "../core/types";
import { retry, right, wrong, wrongSeeSolution } from "../core/verdict";

/* ---------- запис ---------- */

const signed = (n: number) => String(n).replace("-", "−");
const inBrackets = (n: number) => (n < 0 ? `(${signed(n)})` : `${n}`);
/** 2⁻³ у розмітці */
const pow = (base: number | string, exponent: number | string) => `${base}^{${typeof exponent === "number" ? signed(exponent) : exponent}}`;
/** −3+5 і −3−(−5) у показнику */
const sum = (a: number, b: number) => `${signed(a)}${b < 0 ? signed(b) : `+${b}`}`;
const difference = (a: number, b: number) => `${signed(a)}−${inBrackets(b)}`;
const minusNumber = (n: number) => (n < 0 ? `+${-n}` : `−${n}`);

/* ---------- відповідь ---------- */

const DIGIT = /^\d$/;
const ENDS_WITH_POWER = /[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]$/;
/** Клавіша «xⁿ» вмикає показник: доки він увімкнений, цифри й мінус стають надрядковими. Ознака — POWER у кінці тексту. */
const EXPONENT = "ⁿ";
function edit(text: string, key: string): string | null {
  if (!text.endsWith(POWER)) return key === EXPONENT ? text + POWER : null;
  const typed = text.slice(0, -1);
  if (key === EXPONENT) return typed;
  if (key === POWER) return text;
  if (key === ERASE) return typed.slice(0, -1) + POWER;
  if (DIGIT.test(key)) return typed + superscript(Number(key)) + POWER;
  return key === MINUS && !ENDS_WITH_POWER.test(typed) ? `${typed}⁻${POWER}` : null;
}
const KEYPAD: TextKeypad = {
  columns: 5,
  keys: [
    ..."789()456·/123−,0".split("").map((key) => ({ key })),
    { key: EXPONENT, label: "x^n", name: "Показник степеня" }, { key: "10" }, { key: ERASE }, { key: OK },
  ],
};
const answer = (placeholder: string, letters: string[], check: (value: Monomial, text: string) => ReturnType<TextAnswer["check"]>): TextAnswer => ({
  type: "text",
  placeholder,
  keypad: KEYPAD,
  letters,
  maxLength: 60,
  edit,
  toMarkup: (text) => superscriptsToMarkup(text.replace(POWER + CARET, "")) + (text.endsWith(POWER + CARET) ? "^{□}" : ""),
  check(text) {
    const value = P.parse(text);
    return value ? check(value, text) : retry("Не можу прочитати запис — перевір дужки, дроби і показники");
  },
});

/* ---------- обчислення ---------- */

interface Draft {
  /** Умова звичайним текстом: 2⁻³ · 2⁵ */
  question: string;
  hint: string;
  rule: string;
  /** Ланцюжок рівностей у розмітці */
  steps: string;
}
const task = ({ question, hint, rule, steps }: Draft, prompt: string, lead: string, taskAnswer: TextAnswer): Task => ({
  prompt,
  question: expressionToMarkup(question),
  lead,
  hint,
  solution: [note(rule), line(steps)],
  record: question,
  answer: taskAnswer,
});

const calculation = (draft: Draft, value: Fraction): Task =>
  task({ ...draft, steps: `${draft.steps} = ${P.format(value)}` }, "Обчисли", "Згадай властивості степеня",
    answer("число або дріб", [], ({ c }, text) => {
      if (/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]/.test(text)) return retry("Обчисли до кінця — у відповіді не має бути степенів");
      if (P.isEqual(c, value)) return right;
      if (P.isEqual(c, P.negate(value))) return wrong("Майже! Перевір знак");
      if (value.top && P.isEqual(c, P.reciprocal(value))) {
        return wrong("Переплутано чисельник і знаменник: a^{−n} = 1/a^n");
      }
      return wrongSeeSolution();
    }));

function onePower(): Task {
  const base = randomInt(2, 10);
  const exponent = Math.max(pick([0, -1, -1, -2, -2, -3]), base > 5 ? -2 : -3);
  const value = P.power(fraction(base), exponent);
  const question = base + superscript(exponent);
  if (!exponent) {
    return calculation({ question, hint: "a^0 = 1 для a ≠ 0", rule: "Будь-яке число, крім нуля, у нульовому степені дорівнює 1", steps: pow(base, 0) }, value);
  }
  const middle = exponent === -1 ? "" : ` = 1/${pow(base, -exponent)}`;
  return calculation({ question, hint: "a^{−n} = 1/a^n", rule: "a^{−n} = 1/a^n", steps: pow(base, exponent) + middle }, value);
}

function trickyBase(): Task {
  switch (randomInt(0, 3)) {
    case 0: {
      const base = randomInt(2, 5);
      const n = randomInt(1, base > 3 ? 2 : 3);
      return calculation(
        {
          question: `(−${base})${superscript(-n)}`,
          hint: "(−a)^{−n} = 1/(−a)^n. Стеж за знаком",
          rule: "Від'ємна основа в непарному степені дає від'ємне число, у парному — додатне",
          steps: `${pow(`(−${base})`, -n)} = 1/${pow(`(−${base})`, n)} = 1/${signed((-base) ** n)}`,
        },
        P.power(fraction(-base), -n),
      );
    }
    case 1: {
      const [p, q] = pick([[1, 2], [2, 3], [3, 4], [1, 3], [2, 5], [3, 2], [1, 4], [4, 5], [5, 2]] as const);
      const n = randomInt(1, p + q > 6 ? 2 : 3);
      return calculation(
        {
          question: `(${p}/${q})${superscript(-n)}`,
          hint: "Переверни дріб — показник стане додатним",
          rule: "(a/b)^{−n} = (b/a)^n",
          steps: `${pow(`(${p}/${q})`, -n)} = ${pow(`(${q}/${p})`, n)}`,
        },
        P.power(fraction(p, q), -n),
      );
    }
    case 2: {
      const [text, q] = pick([["0,5", 2], ["0,2", 5], ["0,1", 10], ["0,25", 4]] as const);
      const n = randomInt(1, q > 4 ? 2 : 3);
      return calculation(
        {
          question: text + superscript(-n),
          hint: `${text} = 1/${q}`,
          rule: "Запиши десятковий дріб звичайним",
          steps: `${pow(text, -n)} = ${pow(`(1/${q})`, -n)} = ${pow(q, n)}`,
        },
        P.power(fraction(1, q), -n),
      );
    }
    default: {
      const [base, n] = [randomInt(2, 5), randomInt(1, 2)];
      return calculation(
        {
          question: `−${base}${superscript(-n)}`,
          hint: "−a^n — це −(a^n), основа тут додатна",
          rule: "Мінус стоїть перед степенем, а не в основі",
          steps: `−${pow(base, -n)} = −1/${pow(base, n)}`,
        },
        P.negate(P.power(fraction(base), -n)),
      );
    }
  }
}

function sameBase(): Task {
  const base = pick([2, 2, 3, 3, 4, 5, 10]);
  const limit = base === 10 ? 4 : base <= 3 ? 3 : 2;
  const result = randomInt(-limit, limit);
  const kind = randomInt(0, 2);
  const value = P.power(fraction(base), result);
  if (kind === 0) {
    const m = -randomInt(1, 7);
    const n = result - m;
    return calculation(
      {
        question: `${base}${superscript(m)} · ${base}${superscript(n)}`,
        hint: "При множенні степенів з однаковою основою показники додають",
        rule: "a^{m} · a^n = a^{m+n}",
        steps: `${pow(base, m)} · ${pow(base, n)} = ${pow(base, sum(m, n))} = ${pow(base, result)}`,
      },
      value,
    );
  }
  if (kind === 1) {
    const [negative, positive] = [-randomInt(1, 6), randomInt(1, 5)];
    const n = pick([negative, positive]);
    const m = result + n;
    return calculation(
      {
        question: `${base}${superscript(m)} : ${base}${superscript(n)}`,
        hint: "При діленні степенів з однаковою основою показники віднімають",
        rule: "a^{m} : a^n = a^{m−n}",
        steps: `${pow(base, m)} : ${pow(base, n)} = ${pow(base, difference(m, n))} = ${pow(base, result)}`,
      },
      value,
    );
  }
  const [m, k] = until<[number, number]>(() => {
    const [inner, outer] = [pick([-1, -2, -3, 1, 2]), pick([-1, -2, -3, 1, 2, 3])];
    return (inner < 0 || outer < 0) && Math.abs(inner * outer) <= limit ? [inner, outer] : null;
  });
  return calculation(
    {
      question: `(${base}${superscript(m)})${superscript(k)}`,
      hint: "При піднесенні степеня до степеня показники множать",
      rule: "(a^{m})^n = a^{mn}",
      steps: `${pow(`(${pow(base, m)})`, k)} = ${pow(base, `${signed(m)}·${inBrackets(k)}`)} = ${pow(base, m * k)}`,
    },
    P.power(fraction(base), m * k),
  );
}

/** (bᵐ · bⁿ)ᵏ */
function powerOfProduct(): Task {
  const base = pick([2, 3]);
  const [m, n, k] = until<[number, number, number]>(() => {
    const [a, b, c] = [randomInt(-6, 4), randomInt(-6, 4), pick([-1, -2, 2, -3])];
    const result = Math.abs((a + b) * c);
    return a && b && (a < 0 || b < 0) && result && result <= (base === 2 ? 5 : 3) ? [a, b, c] : null;
  });
  const result = (m + n) * k;
  return calculation(
    {
      question: `(${base}${superscript(m)} · ${base}${superscript(n)})${superscript(k)}`,
      hint: "Додай показники в дужках, потім помнож на зовнішній показник",
      rule: "Спершу дужки, потім степінь",
      steps: `${pow(`(${pow(base, m)} · ${pow(base, n)})`, k)} = ${pow(`(${pow(base, m + n)})`, k)} = ${pow(base, result)}`,
    },
    P.power(fraction(base), result),
  );
}

/** bᵐ · bⁿ : bᵏ */
function productAndQuotient(): Task {
  const base = pick([2, 3, 5, 10]);
  const limit = { 2: 5, 10: 4 }[base] ?? 2;
  const [m, n, k] = until<[number, number, number]>(() => {
    const [a, b, c] = [randomInt(-7, 6), randomInt(-7, 6), randomInt(-7, 6)];
    return a && b && c && Math.abs(a + b - c) <= limit && (a < 0 || b < 0 || c < 0) ? [a, b, c] : null;
  });
  const result = m + n - k;
  return calculation(
    {
      question: `${base}${superscript(m)} · ${base}${superscript(n)} : ${base}${superscript(k)}`,
      hint: "a^{m} · a^n : a^{k} = a^{m+n−k}",
      rule: "Додай показники при множенні і відніми при діленні",
      steps: `${pow(base, sum(m, n) + minusNumber(k))} = ${pow(base, result)}`,
    },
    P.power(fraction(base), result),
  );
}

/** 4ᵐ · 2ⁿ */
function differentBases(): Task {
  const [big, base, p] = pick([[4, 2, 2], [8, 2, 3], [9, 3, 2], [27, 3, 3], [25, 5, 2]] as const);
  const [m, n] = until<[number, number]>(() => {
    const [a, b] = [-randomInt(1, 3), randomInt(1, 8)];
    return Math.abs(p * a + b) <= (base === 2 ? 4 : 2) ? [a, b] : null;
  });
  const result = p * m + n;
  return calculation(
    {
      question: `${big}${superscript(m)} · ${base}${superscript(n)}`,
      hint: `${big} = ${pow(base, p)}`,
      rule: `Зведи до однієї основи: ${big} = ${pow(base, p)}`,
      steps: `${pow(big, m)} · ${pow(base, n)} = ${pow(base, `${p}·(${signed(m)})`)} · ${pow(base, n)} = ${pow(base, sum(p * m, n))} = ${pow(base, result)}`,
    },
    P.power(fraction(base), result),
  );
}

/** a⁻¹ + b⁻¹ або (a⁻¹ − b⁻¹)⁻¹ */
function sumOfReciprocals(): Task {
  const a = randomInt(2, 5);
  const b = randomInt(a + 1, 7);
  const [A, B] = [fraction(1, a), fraction(1, b)];
  if (chance(0.5)) {
    return calculation(
      {
        question: `${a}⁻¹ + ${b}⁻¹`,
        hint: "Заміни кожен степінь дробом і додай дроби",
        rule: "a^{−1} = 1/a, далі додай дроби",
        steps: `${pow(a, -1)} + ${pow(b, -1)} = 1/${a} + 1/${b} = ${b}/${a * b} + ${a}/${a * b}`,
      },
      P.add(A, B),
    );
  }
  return calculation(
    {
      question: `(${a}⁻¹ − ${b}⁻¹)⁻¹`,
      hint: "Обчисли різницю дробів у дужках і переверни результат",
      rule: "Спершу дужки, потім обернене число",
      steps: `${pow(`(1/${a} − 1/${b})`, -1)} = ${pow(`(${b - a}/${a * b})`, -1)}`,
    },
    P.reciprocal(P.add(A, P.negate(B))),
  );
}

const calculationTask = (level: Level): Task => {
  if (level === 4) return pick([powerOfProduct, productAndQuotient, differentBases, sumOfReciprocals])();
  return { 1: onePower, 2: trickyBase, 3: sameBase }[level]();
};

/* ---------- спрощення ---------- */

/** (k · v)ᵖ — множник або дільник виразу */
interface Part {
  k: number;
  v: Record<string, number>;
  p: number;
  isDivisor?: boolean;
}
const valueOf = ({ k, v, p }: Part) => P.powerOf(P.monomial(fraction(k), v), p);

const CORRECT_COEFFICIENT = "Коефіцієнт правильний, перевір показники степенів";
function checkSimplified(value: Monomial, text: string, expected: Monomial) {
  if (text.includes("(")) return retry("Розкрий дужки — запиши відповідь без дужок");
  if (/\d[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]/.test(text)) return retry("Обчисли числовий коефіцієнт — без степеня");
  const letters = text.match(/[a-z]/g) ?? [];
  if (new Set(letters).size !== letters.length) return retry("Кожну змінну запиши один раз — об’єднай степені");
  if (P.isEqualMonomial(value, expected)) return right;
  if (P.isEqual(value.c, expected.c)) return wrong(CORRECT_COEFFICIENT);
  if (P.hasSameLetters(value, expected)) return wrong("Показники правильні, перевір числовий коефіцієнт");
  return P.hasSameLetters(value, P.powerOf(P.monomial(P.ONE, expected.v), -1))
    ? wrong("Перевір знаки показників")
    : wrongSeeSolution();
}

function simplification(parts: Part[], hint: string): Task {
  const letters = [...new Set(parts.flatMap(({ v }) => Object.keys(v)))].sort();
  const operation = (part: Part, i: number) => (!i ? "" : part.isDivisor ? " : " : " · ");
  const question = parts
    .map((part, i) => {
      const inside = P.formatMonomial(P.monomial(fraction(part.k), part.v));
      const isBare = part.p === 1 && (!i || part.k > 0);
      return operation(part, i) + (isBare ? inside : `(${inside})`) + (part.p === 1 ? "" : superscript(part.p));
    })
    .join("");
  const expected = parts.reduce(
    (result, part) => (part.isDivisor ? P.divideMonomials : P.multiplyMonomials)(result, valueOf(part)),
    P.monomial(P.ONE),
  );

  const steps = [question];
  if (parts.some(({ p }) => p !== 1)) {
    const raised = parts.map((part, i) => {
      const text = P.formatMonomial(valueOf(part));
      return operation(part, i) + ((i && text.startsWith("−")) || text.includes("/") ? `(${text})` : text);
    });
    steps.push(raised.join(""));
  }
  const exponents = letters.map((x) => {
    let exponent = "";
    for (const { v, p, isDivisor } of parts) {
      const n = (v[x] ?? 0) * p;
      if (!n) continue;
      if (!exponent) exponent = signed(isDivisor ? -n : n);
      else exponent += isDivisor ? `−${inBrackets(n)}` : n < 0 ? signed(n) : `+${n}`;
    }
    return pow(x, exponent);
  });
  const c = P.format(expected.c);
  steps.push((c === "1" ? "" : c === "−1" ? "−" : `${c} · `) + exponents.join(""), P.formatMonomial(expected));
  const positive = P.formatWithoutNegativePowers(expected);
  if (positive) steps.push(positive);

  return task(
    {
      question,
      hint,
      rule: "Дії над степенями: показники додаємо при множенні, віднімаємо при діленні, множимо при піднесенні до степеня. Числові коефіцієнти обчислюємо окремо",
      steps: superscriptsToMarkup(steps.join(" = ")),
    },
    "Спрости вираз",
    "Застосуй властивості степеня",
    answer("відповідь", letters, (value, text) => checkSimplified(value, text, expected)),
  );
}

function simplificationTask(level: Level): Task {
  const [u, w] = shuffle(["x", "y", "a", "b", "m", "n", "c", "p"]).slice(0, 2).sort() as [string, string];
  const upTo = (n: number) => randomNonZero(-n, n);
  /** k·uᵐ */
  const one = (m: number, p = 1, k = 1): Part => ({ k, v: { [u]: m }, p });
  /** k·uᵐwⁿ */
  const two = (k: number, m: number, n: number, p = 1): Part => ({ k, v: { [u]: m, [w]: n }, p });
  const divideBy = (part: Part): Part => ({ ...part, isDivisor: true });

  if (level === 1) {
    const [negative, other] = [-randomInt(1, 9), upTo(9)];
    const isProduct = chance(0.5);
    const [m, n] = chance(0.5) ? [other, negative] : [negative, other];
    return isProduct
      ? simplification([one(m), one(n)], "a^{m} · a^n = a^{m+n}: додай показники")
      : simplification([one(m), divideBy(one(n))], "a^{m} : a^n = a^{m−n}: відніми показники");
  }
  if (level === 2) {
    switch (randomInt(0, 3)) {
      case 0: {
        const [m, k] = until<[number, number]>(() => {
          const [a, b] = [upTo(5), upTo(4)];
          return a > 0 && b > 0 ? null : [a, b];
        });
        return simplification([one(m, k)], "(a^{m})^n = a^{mn}: помнож показники");
      }
      case 1:
        return simplification([one(upTo(8)), one(-randomInt(1, 8)), one(upTo(8))], "Додай усі три показники");
      case 2:
        return simplification([one(upTo(4), -randomInt(1, 3)), one(upTo(8))], "Спершу піднеси до степеня, потім додай показники");
      default:
        return simplification(
          [one(-randomInt(1, 9)), divideBy(one(-randomInt(1, 9)))],
          "a^{−m} : a^{−n} = a^{−m−(−n)} — мінус на мінус дає плюс",
        );
    }
  }
  if (level === 3) {
    switch (randomInt(0, 2)) {
      case 0:
        return simplification(
          [two(randomInt(2, 6), upTo(6), upTo(5)), two(pick([2, 3, 4, 5, -2, -3]), upTo(6), upTo(5))],
          "Перемнож коефіцієнти окремо, а степені з однаковою основою — окремо",
        );
      case 1: {
        const k = randomInt(2, 5);
        return simplification(
          [two(k * randomInt(2, 6), upTo(6), upTo(5)), divideBy(two(k, upTo(6), upTo(5)))],
          "Поділи коефіцієнти, а показники відніми",
        );
      }
      default: {
        const [k, m, p] = [pick([2, 3, 5]), upTo(4), pick([-1, -2, 2, -3])];
        return simplification(
          [one(m, k === 5 && p === -3 ? -2 : p, k)],
          "(ka)^n = k^na^n: піднеси до степеня і коефіцієнт, і змінну. 2^{−2} = 1/4",
        );
      }
    }
  }
  const [kind, k, p] = [randomInt(0, 2), pick([2, 3]), pick([-1, -2])];
  switch (kind) {
    case 0:
      return simplification(
        [two(k, upTo(4), upTo(3), p), two(k ** -p * randomInt(1, 3), upTo(6), upTo(6))],
        "Спершу піднеси дужку до степеня (і коефіцієнт теж), потім перемнож",
      );
    case 1:
      return simplification(
        [two(k, upTo(4), upTo(3), p), divideBy(two(randomInt(2, 3), upTo(6), upTo(6)))],
        "Спершу піднеси дужку до степеня, потім поділи",
      );
    default:
      return simplification(
        [one(upTo(3), p, k), two(1, upTo(4), upTo(3), pick([-1, -2, 2]))],
        "Піднеси кожну дужку до степеня, потім перемнож",
      );
  }
}

/* ---------- стандартний вигляд ---------- */

const decimalText = (value: Fraction) => P.decimal(value)!;
const tenTo = (n: number) => P.power(fraction(10), n);
/** a·10ⁿ у розмітці */
const standardMarkup = (value: Fraction) => {
  const { a, n } = P.toStandard(value);
  return `${decimalText(a)}·${pow(10, n)}`;
};
/** 1234567,89 → 1 234 567,89 */
const grouped = (value: Fraction) => decimalText(value).replace(/\d+/, groupDigits);
const ofPick = (items: string[]) => P.fromDecimal(pick(items));
const COEFFICIENTS = ["1,2", "1,5", "2", "2,4", "2,5", "3", "3,2", "3,6", "4", "4,5", "5", "6", "6,4", "7", "7,5", "8", "8,5", "9"];

const STANDARD_FORM = /^−?(?:(\d+(?:,\d+)?)·)?10⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/;
function checkStandard({ c }: Monomial, text: string, expected: Fraction) {
  const isRight = P.isEqual(c, expected);
  const form = STANDARD_FORM.exec(text);
  if (!form) {
    return retry(isRight
      ? "Значення правильне, а тепер запиши у вигляді a·10^n"
      : "Запиши відповідь у вигляді a·10^n, наприклад 3,4·10^{−5}");
  }
  const { top, bottom } = form[1] ? P.fromDecimal(form[1]) : P.ONE;
  if (top < bottom || top >= 10n * bottom) {
    return retry(isRight
      ? "Значення правильне, але в стандартному вигляді 1 ≤ a < 10"
      : "У стандартному вигляді множник a має бути від 1 до 10: 1 ≤ a < 10");
  }
  if (isRight) return right;
  const [actual, standard] = [P.toStandard(c), P.toStandard(expected)];
  if (P.isEqual(actual.a, standard.a)) return wrong("Множник правильний, перевір показник степеня 10");
  return actual.n === standard.n ? wrong("Показник правильний, перевір множник a") : wrongSeeSolution();
}
/** steps — ланцюжок без останнього кроку: його додаємо самі */
const standardForm = (draft: Draft, value: Fraction, prompt = "Обчисли й запиши у стандартному вигляді"): Task =>
  task({ ...draft, steps: `${draft.steps} = ${standardMarkup(value)}` }, prompt, "a·10^n, де 1 ≤ a < 10",
    answer("a·10^n", [], (answered, text) => checkStandard(answered, text, value)));

const WRITE = "Запиши число у стандартному вигляді";

function plainNumber(): Task {
  const a = ofPick(COEFFICIENTS);
  const n = pick([-6, -5, -4, -3, -2, 3, 4, 5, 6, 7]);
  const value = P.multiply(a, tenTo(n));
  return standardForm(
    {
      question: grouped(value),
      hint: "a·10^n, де 1 ≤ a < 10. Порахуй, на скільки знаків зсувається кома",
      rule: `Перенеси кому так, щоб перед нею стояла одна ненульова цифра. Кома зсунулась ${n > 0 ? "ліворуч" : "праворуч"} на ${Math.abs(n)} — показник ${signed(n)}`,
      steps: grouped(value),
    },
    value,
    WRITE,
  );
}

function wrongCoefficient(): Task {
  const a = ofPick(COEFFICIENTS);
  const [shift, n] = [pick([-2, -1, 1, 2]), randomInt(-8, 8) || 3];
  const k = P.multiply(a, tenTo(shift));
  const [A, K] = [decimalText(a), decimalText(k)];
  return standardForm(
    {
      question: `${K}·10${superscript(n)}`,
      hint: `${K} = ${A}·${pow(10, shift)}`,
      rule: `Множник ${K} не задовольняє умову 1 ≤ a < 10, запиши його у стандартному вигляді`,
      steps: `${K}·${pow(10, n)} = ${A}·${pow(10, shift)}·${pow(10, n)} = ${A}·${pow(10, sum(shift, n))}`,
    },
    P.multiply(k, tenTo(n)),
    WRITE,
  );
}

const number = (a: Fraction, n: number) => `(${decimalText(a)}·10${superscript(n)})`;

function productOrQuotient(): Task {
  const [m, n] = [randomInt(-9, 9) || -4, randomInt(-9, 9) || 5];
  if (chance(0.5)) {
    const a = ofPick(["1,5", "2", "2,5", "3", "4", "5", "6", "8", "1,2"]);
    const b = ofPick(["2", "3", "4", "5", "1,5", "2,5", "6"]);
    const c = P.multiply(a, b);
    return standardForm(
      {
        question: `${number(a, m)}·${number(b, n)}`,
        hint: "Перемнож коефіцієнти, показники при 10 додай. Потім перевір, чи 1 ≤ a < 10",
        rule: "Перемнож числа окремо, а степені 10 — окремо",
        steps: `(${decimalText(a)}·${decimalText(b)})·${pow(10, sum(m, n))} = ${decimalText(c)}·${pow(10, m + n)}`,
      },
      P.multiply(c, tenTo(m + n)),
    );
  }
  const b = ofPick(["2", "4", "5", "8", "2,5", "1,6"]);
  const c = ofPick(COEFFICIENTS);
  const a = P.multiply(b, c);
  return standardForm(
    {
      question: `${number(a, m)} : ${number(b, n)}`,
      hint: "Поділи коефіцієнти, показники при 10 відніми",
      rule: "Поділи числа окремо, а степені 10 — окремо",
      steps: `(${decimalText(a)} : ${decimalText(b)})·${pow(10, difference(m, n))} = ${decimalText(c)}·${pow(10, m - n)}`,
    },
    P.multiply(c, tenTo(m - n)),
  );
}

function powerOfNumber(): Task {
  const a = ofPick(["2", "4", "5", "2,5", "8", "1,5", "3"]);
  const m = randomInt(-6, 6) || -3;
  const chosen = pick([2, 3, -1, -2]);
  const k = P.decimal(P.power(a, chosen)) === null ? 2 : chosen;
  const c = P.power(a, k);
  return standardForm(
    {
      question: number(a, m) + superscript(k),
      hint: "Піднеси до степеня і коефіцієнт, і 10^{m}",
      rule: "(ab)^n = a^nb^n, (10^{m})^n = 10^{mn}",
      steps: `${pow(decimalText(a), k)}·${pow(10, `${signed(m)}·${inBrackets(k)}`)} = ${decimalText(c)}·${pow(10, m * k)}`,
    },
    P.multiply(c, tenTo(m * k)),
  );
}

function longExpression(): Task | null {
  const a = ofPick(["2", "3", "4", "6", "1,5", "2,5"]);
  const b = ofPick(["2", "4", "5", "3"]);
  const c = ofPick(["2", "4", "5", "1,5", "2,5", "3"]);
  const [m, n, k] = [randomInt(-7, 7) || 2, randomInt(-7, 7) || -3, randomInt(-7, 7) || 4];
  const coefficient = P.divide(P.multiply(a, b), c);
  const C = P.decimal(coefficient);
  if (C === null) return null;
  return standardForm(
    {
      question: `${number(a, m)}·${number(b, n)} : ${number(c, k)}`,
      hint: "Перемнож і поділи коефіцієнти, показники при 10 додай і відніми",
      rule: "Коефіцієнти — окремо, степені 10 — окремо",
      steps: `(${[a, b].map(decimalText).join("·")} : ${decimalText(c)})·${pow(10, sum(m, n) + minusNumber(k))} = ${C}·${pow(10, m + n - k)}`,
    },
    P.multiply(coefficient, tenTo(m + n - k)),
  );
}

function standardFormTask(level: Level): Task {
  switch (level) {
    case 1: return plainNumber();
    case 2: return wrongCoefficient();
    case 3: return productOrQuotient();
    case 4: return until(() => (chance(0.5) ? powerOfNumber() : longExpression()));
  }
}

const trainer: Trainer = {
  storageKey: "stepin-v1",
  grade: 8,
  subject: "алгебра",
  title: "Степінь з цілим показником",
  intro: (
    <>
      Показник степеня вводь кнопкою x<sup>n</sup> або з клавіатури: a^-3 → a<sup>−3</sup>. Дріб — через /, десятковий
      дріб — через кому, множення — ·.
    </>
  ),
  modes: [
    { id: "calc", label: "Обчислити" },
    { id: "simp", label: "Спростити вираз" },
    { id: "std", label: "Стандартний вигляд" },
    { id: "mix", label: "Змішано" },
  ],
  defaultMode: "calc",
  examples: {
    1: superscriptsToMarkup("2⁻³, 7⁰, a⁻³ · a⁵, 0,0052 → 5,2·10⁻³"),
    2: superscriptsToMarkup("(2/3)⁻², (−2)⁻³, (a⁻²)³, 45·10⁻⁵"),
    3: superscriptsToMarkup("3⁻⁴ · 3⁶, 3a⁻²b · 4a⁵b⁻³, (3·10⁻²)·(4·10⁵)"),
    4: superscriptsToMarkup("4⁻² · 2⁵, (2⁻¹ − 3⁻¹)⁻¹, (2a⁻³b²)⁻² · 8a⁻⁴b⁵, (2·10⁻³)⁻²"),
  },
  rules: (
    <>
      <div className="f"><Formula>{"a^0 = 1, \u00a0 a^{−n} = **1/a^n** \u00a0 (a ≠ 0)"}</Formula></div>
      <div className="f"><Formula>{"a^{m} · a^n = a^{**m+n**}, \u00a0 a^{m} : a^n = a^{**m−n**}"}</Formula></div>
      <div className="f"><Formula>{"(a^{m})^n = a^{**mn**}, \u00a0 (ab)^n = a^nb^n, \u00a0 (a/b)^{−n} = (b/a)^n"}</Formula></div>
      <p className="note">
        <Formula>{"Стандартний вигляд числа: **a·10^n**, де 1 ≤ a < 10, n — ціле число. Наприклад, 0,0052 = 5,2·10^{−3}, 3\u202f400\u202f000 = 3,4·10^6."}</Formula>
      </p>
    </>
  ),
  generate(level, chosenMode) {
    const mode = chosenMode === "mix" ? pick(["calc", "simp", "std"]) : chosenMode;
    if (mode === "calc") return calculationTask(level);
    return mode === "simp" ? simplificationTask(level) : standardFormTask(level);
  },
  recordToMarkup: superscriptsToMarkup,
};

export default trainer;
