import type { ReactElement } from "react";
import { MINUS } from "../core/fractionSteps";
import { Plane, type PlaneLine } from "../core/Plane";
import { superscriptsToMarkup } from "../core/polynomial";
import { chance, pick, randomInt, shuffle, until } from "../core/random";
import * as Q from "../core/signed";
import { rational, randomNonZero, type Rational } from "../core/signed";
import { line, note } from "../core/solution";
import type { Level, NumbersAnswer, Task, Trainer } from "../core/types";
import { retry, right, wrongSeeSolution } from "../core/verdict";

// Тексти тут звичайні: "y = 1/2x + 3". Дроби й курсивні букви робить mathText.

/** Дроби a/b і змінні x, y, k, b та точки A, B → розмітка */
const mathText = (text: string) =>
  superscriptsToMarkup(
    text.replace(/(\d+)\/(\d+)/g, "{$1/$2}").replace(/(?<![A-Za-z_])(kx|[xykbAB])(?![A-Za-z_])/g, "$$$1$$"),
  );

const int = (n: number) => rational(n);
const ZERO = int(0);
const show = (a: Rational) => `${a.top < 0 ? MINUS : ""}${Math.abs(a.top)}${a.bottom > 1 ? `/${a.bottom}` : ""}`;
/** Множник після знака дії: (−3), (1/2) */
const factor = (a: Rational) => (a.top < 0 || a.bottom > 1 ? `(${show(a)})` : show(a));
/** Доданок після іншого: " + 3", " − 3"; нуль не пишемо */
const plus = (b: Rational) => (b.top ? ` ${b.top > 0 ? "+" : MINUS} ${show(Q.abs(b))}` : "");
/** 3 · (−2); множник 1 не пишемо */
const productOf = (k: Rational, x: string) => (Q.valueOf(k) === 1 ? "" : Q.valueOf(k) === -1 ? MINUS : `${show(k)} · `) + x;

/** Права частина y = kx + b */
interface Linear {
  k: Rational;
  b: Rational;
}
const linear = (k: number | Rational, b: number | Rational): Linear => ({
  k: typeof k === "number" ? int(k) : k,
  b: typeof b === "number" ? int(b) : b,
});
const valueAt = ({ k, b }: Linear, x: Rational) => Q.add(Q.multiply(k, x), b);
const kx = (k: Rational, unknown = "x") =>
  (Q.valueOf(k) === 1 ? "" : Q.valueOf(k) === -1 ? MINUS : show(k)) + unknown;
const rightSide = ({ k, b }: Linear) => (k.top ? kx(k) + plus(b) : show(b));
const formula = (f: Linear) => `y = ${rightSide(f)}`;
const point = (name: string, x: Rational, y: Rational) => `${name}(${show(x)}; ${show(y)})`;

const swapSigns = "Переносячи доданок у іншу частину рівняння, зміни його знак";
const XY_ORDER = "Спершу записують абсцису x, потім ординату y";
const BY_FORMULA = "Функцію задано формулою";
const PASSES = "проходить через точку";

/* ---------- завдання з числами ---------- */

/** Запис відповіді: число, точка (x; y) або пара k, b */
type Kind = "x" | "y" | "k" | "b" | "point" | "kb";

const FIELDS: Record<Kind, Pick<NumbersAnswer, "fields" | "after">> = {
  x: { fields: [{ before: "$x$ =" }] },
  y: { fields: [{ before: "$y$ =" }] },
  k: { fields: [{ before: "$k$ =" }] },
  b: { fields: [{ before: "$b$ =" }] },
  point: { fields: [{ before: "($x$ =", next: "до y →" }, { before: "; $y$ =", next: "до x →" }], after: ")" },
  kb: { fields: [{ before: "$k$ =", next: "до b →" }, { before: ", $b$ =", next: "до k →" }] },
};

function parseNumber(text: string): Rational | null {
  const m = /^(−?)(\d+)(?:,(\d+)|\/(\d+))?$/.exec(text);
  if (!m) return null;
  const [, sign, whole, decimals = "", bottom] = m;
  if (bottom && !Number(bottom)) return null;
  return rational((sign ? -1 : 1) * Number(whole! + decimals), bottom ? Number(bottom) : 10 ** decimals.length);
}

/** null — яким би не було число в цьому полі */
type Trap = [answer: (Rational | null)[], message: string];

function diagnose(kind: Kind, answer: Rational[], expected: Rational[], traps: Trap[]): string {
  const equal = (a: Rational[], b: (Rational | null)[]) => a.every((x, i) => !b[i] || Q.isEqual(x, b[i]));
  const trap = traps.find(([value]) => equal(answer, value));
  if (trap) return trap[1];
  const isExpected = answer.map((x, i) => Q.isEqual(x, expected[i]!));
  const isOpposite = answer.map((x, i) => x.top !== 0 && Q.isEqual(x, Q.negate(expected[i]!)));
  if (answer.length === 1) return isOpposite[0] ? "Перевір знак" : "Не зовсім";
  if (equal(answer, [...expected].reverse())) return kind === "point" ? XY_ORDER : "Не переплутай k і b";
  if (isOpposite.every((opposite, i) => opposite || isExpected[i])) return "Перевір знаки";
  const names = kind === "point" ? ["Абсцису", "ординату", "Ординату", "абсцису"] : ["k", "b", "b", "k"];
  if (isExpected[0]) return `${names[0]} знайдено правильно — перевір ${names[1]}`;
  if (isExpected[1]) return `${names[2]} знайдено правильно — перевір ${names[3]}`;
  return "Не зовсім";
}

interface Draft {
  /** Умова */
  given: string;
  /** Запитання; без нього запитанням є сама умова */
  ask?: string;
  hint: string;
  why: string;
  steps: string[];
  /** Формула з дробом у розмітці; тоді ask показуємо під нею */
  shownFormula?: string;
  picture?: ReactElement;
  /** Як записати завдання в історії, якщо не запитанням */
  record?: string;
}

function baseTask({ given, ask = "", hint, why, steps, shownFormula, picture, record = ask }: Draft, answer: string) {
  const short = (record && record.length < 70 ? record : given).replace(/\.$/, "");
  return {
    prompt: mathText(ask ? given : "Лінійна функція"),
    question: shownFormula ?? mathText(ask || given),
    layout: shownFormula ? undefined : picture ? "picture" : "words",
    condition: shownFormula && mathText(ask),
    picture,
    hint: mathText(hint),
    solution: [note(mathText(why)), ...steps.map((s) => line(mathText(s)))],
    record: `${short.length > 80 ? `${short.slice(0, 78)}…` : short} → ${answer}`,
  } satisfies Partial<Task>;
}

function numbersTask(kind: Kind, expected: Rational[], { traps = [], ...draft }: Draft & { traps?: Trap[] }): Task {
  const shown = expected.map(show);
  const answer = kind === "point" ? `(${shown.join("; ")})` : kind === "kb" ? `k = ${shown[0]}, b = ${shown[1]}` : shown[0]!;
  return {
    ...baseTask(draft, answer),
    lead: kind === "point" ? "Спершу абсциса $x$, потім ордината $y$" : "Впиши відповідь",
    answer: {
      type: "numbers",
      ...FIELDS[kind],
      check(texts) {
        const numbers = texts.map(parseNumber);
        if (!numbers.every((n) => n !== null)) {
          return retry("Запиши число: ціле, десятковий дріб (2,5) або звичайний дріб через «/» ({1/2})");
        }
        if (!numbers.every((n, i) => Q.isEqual(n, expected[i]!))) {
          return wrongSeeSolution(mathText(diagnose(kind, numbers, expected, traps)));
        }
        const canReduce = texts.some((text, i) => text.includes("/") && Number(text.split("/")[1]) !== numbers[i]!.bottom);
        return canReduce
          ? { result: "right", message: mathText(`Правильно! Дріб можна скоротити: ${shown.join("; ")}`) }
          : right;
      },
    },
  };
}

function choiceTask(options: string[], correct: string, draft: Draft): Task {
  return {
    ...baseTask(draft, correct),
    lead: "Обери правильну відповідь",
    answer: {
      type: "choice",
      options: options.map((option, i) => ({ key: mathText(option), shortcuts: String(i + 1) })),
      wide: true,
      placeholder: "обери відповідь",
      display: (key) => key,
      check: (key) => (key === mathText(correct) ? right : wrongSeeSolution()),
    },
  };
}

/* ---------- 1. значення функції ---------- */

function findY(f: Linear, x: Rational, decimal = false): Task {
  const y = valueAt(f, x);
  const showX = decimal ? Q.decimal(x) : show(x);
  const X = decimal ? (x.top < 0 ? `(${showX})` : showX) : factor(x);
  const product = Q.multiply(f.k, x);
  return numbersTask("y", [y], {
    given: `${BY_FORMULA} ${formula(f)}`,
    ask: `Знайди значення y, якщо x = ${showX}`,
    why: `Підставимо x = ${showX} у формулу`,
    steps: [`y = ${productOf(f.k, X)}${plus(f.b)} = ${decimal ? Q.decimal(y) : show(y)}`],
    hint: "Підстав значення x у формулу замість x",
    traps: [
      ...(product.top ? ([[[Q.subtract(product, f.b)], "Перевір знак при числі b"]] as Trap[]) : []),
      [[valueAt({ ...f, k: Q.negate(f.k) }, x)], "Перевір знак добутку: мінус на мінус дає плюс"],
    ],
  });
}

function findX(f: Linear, y: Rational): Task {
  const { k, b } = f;
  const moved = Q.subtract(y, b);
  const x = Q.divide(moved, k);
  return numbersTask("x", [x], {
    given: `${BY_FORMULA} ${formula(f)}`,
    ask: `При якому значенні x значення функції дорівнює ${show(y)}?`,
    why: `Підставимо y = ${show(y)} і розв’яжемо рівняння`,
    steps: [
      `${rightSide(f)} = ${show(y)}`,
      ...(b.top ? [`${kx(k)} = ${show(y)}${plus(Q.negate(b))}`] : []),
      `${kx(k)} = ${show(moved)}`,
      `x = ${show(moved)} : ${factor(k)} = ${show(x)}`,
    ],
    hint: "Підстав y у формулу і розв’яжи рівняння",
    traps: [
      [[Q.divide(Q.add(y, b), k)], swapSigns],
      [[Q.multiply(moved, k)], `Щоб знайти x, ділимо на ${show(k)}, а не множимо`],
    ],
  });
}

function nonLinearValue(): Task {
  const kind = randomInt(0, 2);
  if (kind === 0) {
    const [c, x] = [int(randomInt(-9, 9)), int(randomNonZero(-6, 6))];
    const square = Q.multiply(x, x);
    const y = Q.add(square, c);
    return numbersTask("y", [y], {
      given: `${BY_FORMULA} y = x²${plus(c)}`,
      ask: `Знайди значення y, якщо x = ${show(x)}`,
      why: `Підставимо x = ${show(x)}. Квадрат від’ємного числа — додатне число`,
      steps: [`y = ${factor(x)}²${plus(c)} = ${show(square)}${plus(c)} = ${show(y)}`],
      hint: "Підстав x і піднеси до квадрата",
      traps: [
        [[Q.subtract(c, square)], `Квадрат від’ємного числа додатний: ${factor(x)}² = ${show(square)}`],
        [[Q.add(Q.add(x, x), c)], "x² — це x · x, а не 2x"],
      ],
    });
  }
  if (kind === 1) {
    const x = randomNonZero(-6, 6);
    const y = int(randomNonZero(-5, 5));
    const top = show(int(x * y.top));
    return numbersTask("y", [y], {
      given: BY_FORMULA,
      shownFormula: `$y$ = {${top}/$x$}`,
      record: `y = ${top}/x`,
      ask: `Знайди значення y, якщо x = ${show(int(x))}`,
      why: `Підставимо x = ${show(int(x))}`,
      steps: [`y = ${top} : ${factor(int(x))} = ${show(y)}`],
      hint: "Поділи чисельник на значення x",
      traps: [[[Q.negate(y)], "Перевір знак частки"]],
    });
  }
  const [k, c, x] = [int(randomNonZero(-4, 4)), int(randomInt(-6, 6)), int(randomNonZero(-5, 5))];
  const y = Q.add(Q.multiply(k, Q.multiply(x, x)), c);
  const kxValue = Q.multiply(k, x);
  return numbersTask("y", [y], {
    given: `${BY_FORMULA} y = ${kx(k, "x²")}${plus(c)}`,
    ask: `Знайди значення y, якщо x = ${show(x)}`,
    why: `Підставимо x = ${show(x)}: спершу піднесемо до квадрата, потім помножимо`,
    steps: [`y = ${productOf(k, `${factor(x)}²`)}${plus(c)} = ${show(y)}`],
    hint: "Спершу степінь, потім множення",
    traps: [[[Q.add(Q.multiply(kxValue, kxValue), c)], `Квадрат стосується лише x: ${show(k)}x² = ${show(k)} · x²`]],
  });
}

function belongsToGraph(): Task {
  const f = linear(randomNonZero(-4, 4), randomInt(-8, 8));
  const x = int(randomNonZero(-6, 6));
  const value = valueAt(f, x);
  const belongs = chance(0.5);
  const y = belongs ? value : Q.add(value, int(pick([1, -1, 2, -2, 3])));
  const options = ["Так, належить", "Ні, не належить"];
  return choiceTask(options, options[belongs ? 0 : 1]!, {
    given: `${BY_FORMULA} ${formula(f)}`,
    ask: `Чи належить графіку функції точка ${point("A", x, y)}?`,
    why: `Підставимо x = ${show(x)} у формулу і порівняємо результат з ординатою точки y = ${show(y)}`,
    steps: [
      `y = ${productOf(f.k, factor(x))}${plus(f.b)} = ${show(value)}`,
      `${show(value)} ${belongs ? "=" : "≠"} ${show(y)} — точка ${belongs ? "" : "не "}належить графіку`,
    ],
    hint: "Підстав абсцису точки у формулу і порівняй з ординатою",
  });
}

function findShift(): Task {
  const f = linear(randomNonZero(-4, 4), randomInt(-9, 9));
  const x = int(randomNonZero(-5, 5));
  const y = valueAt(f, x);
  const product = Q.multiply(f.k, x);
  return numbersTask("b", [f.b], {
    given: `Графік функції y = ${kx(f.k)} + b ${PASSES} ${point("A", x, y)}.`,
    ask: "Знайди b",
    why: `Координати точки A задовольняють формулу: підставимо x = ${show(x)}, y = ${show(y)}`,
    steps: [
      `${show(y)} = ${productOf(f.k, factor(x))} + b`,
      `${show(y)} = ${show(product)} + b`,
      `b = ${show(y)}${plus(Q.negate(product))} = ${show(f.b)}`,
    ],
    hint: "Підстав координати точки у формулу",
    traps: [[[Q.add(y, product)], swapSigns]],
  });
}

const WHOLE_SLOPES = [1, 2, -1, -2, 3, -3].map(int);
const FRACTION_SLOPES = [[1, 2], [-1, 2], [1, 3], [-1, 3], [2, 3], [-2, 3], [3, 2], [-3, 2]].map(([n, d]) => rational(n!, d));

const findSlope = () =>
  until((): Task | null => {
    const [b, x] = [int(randomInt(-6, 6)), int(randomNonZero(-4, 4))];
    const k = pick([...WHOLE_SLOPES, int(4), int(-4), ...FRACTION_SLOPES]);
    const y = valueAt({ k, b }, x);
    if (!Q.isWhole(y)) return null;
    const moved = Q.subtract(y, b);
    return numbersTask("k", [k], {
      given: `Графік функції y = kx${plus(b)} ${PASSES} ${point("A", x, y)}.`,
      ask: "Знайди k",
      why: "Підставимо координати точки A у формулу",
      steps: [
        `${show(y)} = k · ${factor(x)}${plus(b)}`,
        `k · ${factor(x)} = ${show(moved)}`,
        `k = ${show(moved)} : ${factor(x)} = ${show(k)}`,
      ],
      hint: "Підстав координати точки і розв’яжи рівняння відносно k",
      traps: [
        [[Q.divide(Q.add(y, b), x)], "Переносячи b, зміни його знак"],
        [[Q.divide(x, moved)], "Ділимо на x, а не x ділимо"],
      ],
    });
  });

function undefinedAt(): Task {
  const c = randomNonZero(-7, 7);
  const constantTop = int(randomNonZero(-9, 9));
  const top = chance(0.5) ? show(constantTop) : `x ${randomInt(0, 1) ? "+" : MINUS} ${randomInt(1, 9)}`;
  const bottom = `x${plus(int(-c))}`;
  return numbersTask("x", [int(c)], {
    given: BY_FORMULA,
    shownFormula: `$y$ = {${mathText(top)}/${mathText(bottom)}}`,
    record: `y = (${top})/(${bottom})`,
    ask: "При якому значенні x функція не визначена?",
    why: "На нуль ділити не можна. Функція не визначена, коли знаменник дорівнює нулю",
    steps: [`${bottom} = 0`, `x = ${show(int(c))}`],
    hint: "Знаменник не може дорівнювати нулю",
    traps: [[[int(-c)], `Розв’яжи рівняння ${bottom} = 0 — перевір знак`]],
  });
}

function functionValue(level: Level): Task {
  const kind = Math.random();
  switch (level) {
    case 1:
      return findY(linear(randomNonZero(-5, 5), randomInt(-9, 9)), int(randomInt(-6, 6)));
    case 2:
      if (kind >= 0.45) return nonLinearValue();
      return findX(linear(randomNonZero(-5, 5), randomInt(-9, 9)), int(randomInt(-12, 12)));
    case 3: {
      if (kind < 0.35) return belongsToGraph();
      if (kind < 0.7) {
        const x = rational(2 * randomInt(-6, 5) + 1, 2);
        return findY(linear(randomNonZero(-6, 6), randomInt(-9, 9)), x, true);
      }
      const k = pick(FRACTION_SLOPES);
      const x = int(k.bottom * randomNonZero(-3, 3));
      return findY(linear(k, randomInt(-6, 6)), x);
    }
    case 4:
      if (kind < 0.3) return findShift();
      if (kind < 0.6) return findSlope();
      if (kind < 0.85) return undefinedAt();
      return until(() => {
        const f = linear(randomNonZero(-5, 5), randomInt(-9, 9));
        const y = valueAt(f, rational(randomNonZero(-9, 9), f.k.top));
        return Q.isWhole(y) ? findX(f, y) : null;
      });
  }
}

/* ---------- 2. читаємо графік ---------- */

const onPlane = ({ k, b }: Linear): PlaneLine => ({ slope: Q.valueOf(k), shift: Q.valueOf(b) });
const ON_PICTURE = "На рисунку — графік лінійної функції";

/** Цілі точки графіка в межах рисунка */
const wholePoints = (f: Linear) =>
  Array.from({ length: 13 }, (_, i) => int(i - 6))
    .map((x) => ({ x, y: valueAt(f, x) }))
    .filter(({ y }) => Q.isWhole(y) && Math.abs(y.top) <= 6);

/** Функція, графік якої має принаймні три зручні точки */
const niceFunction = (slopes: Rational[]) =>
  until(() => {
    const f = linear(pick(slopes), randomInt(-4, 4));
    const points = wholePoints(f);
    return points.length >= 3 ? { f, points } : null;
  });

const increase = ({ k }: Linear) => `При збільшенні x на ${k.bottom} y змінюється на ${show(int(k.top))}`;

function readCoordinate(): Task {
  const kind = Math.random();
  const { f, points } = niceFunction(WHOLE_SLOPES.slice(0, 4));
  const { x, y } = pick(points);
  const common = { given: "На рисунку — графік функції", picture: <Plane lines={[onPlane(f)]} /> };
  if (kind < 0.5) {
    return numbersTask("y", [y], {
      ...common,
      ask: `Знайди за графіком значення y, якщо x = ${show(x)}`,
      record: `графік ${formula(f)}; y(${show(x)})`,
      why: `Знайдемо на осі x число ${show(x)}, піднімемося (опустимося) до графіка і подивимося, якій ординаті відповідає ця точка`,
      steps: [
        `Точка графіка (${show(x)}; ${show(y)}), отже y = ${show(y)}`,
        `Перевірка за формулою ${formula(f)}: y = ${show(y)}`,
      ],
      hint: "Від точки на осі x іди вертикально до графіка",
      traps: [[[x], "Шукаємо ординату y, а не абсцису"]],
    });
  }
  return numbersTask("x", [x], {
    ...common,
    ask: `Знайди за графіком значення x, при якому y = ${show(y)}`,
    record: `графік ${formula(f)}; y = ${show(y)}`,
    why: `Знайдемо на осі y число ${show(y)}, підемо горизонтально до графіка, а потім — до осі x`,
    steps: [`Точка графіка (${show(x)}; ${show(y)}), отже x = ${show(x)}`],
    hint: "Від точки на осі y іди горизонтально до графіка",
    traps: [[[y], "Шукаємо абсцису x, а не ординату"]],
  });
}

function readAxisCrossing(): Task {
  if (chance(0.5)) {
    const { f } = niceFunction(WHOLE_SLOPES);
    return numbersTask("point", [ZERO, f.b], {
      given: ON_PICTURE,
      picture: <Plane lines={[onPlane(f)]} />,
      ask: "Знайди координати точки перетину графіка з віссю y",
      record: `графік ${formula(f)}; перетин з віссю y`,
      why: `Точка на осі y має абсцису 0. Графік перетинає вісь y у точці з ординатою ${show(f.b)}`,
      steps: [`(0; ${show(f.b)})`, `За формулою ${formula(f)}: при x = 0 y = ${show(f.b)}`],
      hint: "На осі y абсциса дорівнює 0",
      traps: [[[f.b, ZERO], "На осі y абсциса дорівнює 0: спершу пишемо x = 0, потім y"]],
    });
  }
  return until((): Task | null => {
    const [k, x] = [pick(WHOLE_SLOPES), int(randomInt(-5, 5))];
    const f = { k, b: Q.negate(Q.multiply(k, x)) };
    if (Math.abs(f.b.top) > 6) return null;
    return numbersTask("point", [x, ZERO], {
      given: ON_PICTURE,
      picture: <Plane lines={[onPlane(f)]} />,
      ask: "Знайди координати точки перетину графіка з віссю x",
      record: `графік ${formula(f)}; перетин з віссю x`,
      why: `Точка на осі x має ординату 0. Графік перетинає вісь x у точці з абсцисою ${show(x)}`,
      steps: [`(${show(x)}; 0)`, `Перевірка: ${rightSide(f)} = 0 при x = ${show(x)}`],
      hint: "На осі x ордината дорівнює 0",
      traps: [
        [[ZERO, x], "На осі x ордината дорівнює 0: спершу абсциса, потім 0"],
        [[ZERO, f.b], "Це перетин з віссю y, а треба з віссю x"],
      ],
    });
  });
}

function readFormula(): Task | null {
  const kind = Math.random();
  const { f, points } = niceFunction(kind < 0.6 ? [...WHOLE_SLOPES, ...FRACTION_SLOPES.slice(0, 4)] : WHOLE_SLOPES);
  const { k, b } = f;
  const isGrowing = k.top > 0;
  const picture = <Plane lines={[onPlane(f)]} />;
  if (kind < 0.35) {
    const options = [f, linear(Q.negate(k), b), linear(k, Q.negate(b)), linear(b.top ? b : 2, k)].map(formula);
    if (new Set(options).size < 4) return null;
    return choiceTask(shuffle(options), formula(f), {
      given: ON_PICTURE,
      picture,
      ask: "Яка формула задає цю функцію?",
      record: `графік ${formula(f)}: формула?`,
      why:
        `За графіком: пряма перетинає вісь y у точці (0; ${show(b)}), тому b = ${show(b)}. ` +
        `Функція ${isGrowing ? "зростає, отже k > 0" : "спадає, отже k < 0"}`,
      steps: [`${increase(f)}: k = ${show(k)}`, formula(f)],
      hint: "Подивись, де пряма перетинає вісь y, і чи вона зростає",
    });
  }
  if (kind < 0.6) {
    return choiceTask(["Зростає", "Спадає"], isGrowing ? "Зростає" : "Спадає", {
      given: ON_PICTURE,
      picture,
      ask: "Ця функція зростає чи спадає?",
      record: `графік ${formula(f)}: зростає чи спадає?`,
      why: `Рухаючись по графіку зліва направо (x збільшується), ми ${isGrowing ? "піднімаємось — y збільшується" : "спускаємось — y зменшується"}`,
      steps: [`Функція ${isGrowing ? "зростає, k > 0" : "спадає, k < 0"}; тут ${formula(f)}`],
      hint: "Рухайся по графіку зліва направо",
    });
  }
  const [first, second] = [points[0]!, points[1 + randomInt(0, 1)]!];
  const [A, B] = [point("A", first.x, first.y), point("B", second.x, second.y)];
  const [dx, dy] = [Q.subtract(second.x, first.x), Q.subtract(second.y, first.y)];
  const marks = [first, second].map(({ x, y }, i) => ({ x: x.top, y: y.top, name: "AB"[i]! }));
  return numbersTask("k", [k], {
    given: `${ON_PICTURE} y = kx + b`,
    picture: <Plane lines={[onPlane(f)]} points={marks} />,
    ask: "Знайди кутовий коефіцієнт k",
    record: `графік ${formula(f)} через ${A}, ${B}; k = ?`,
    why: `Візьмемо дві точки графіка: ${A} і ${B}`,
    steps: [`k = (y₂ − y₁) : (x₂ − x₁) = ${slopeSteps(first, second)} = ${show(k)}`],
    hint: "k = (y₂ − y₁) : (x₂ − x₁)",
    traps: [
      [[Q.divide(dx, dy)], "k = зміна y : зміна x, а не навпаки"],
      [[Q.negate(k)], "Перевір знак: якщо функція спадає, k від’ємне"],
    ],
  });
}

interface Point {
  x: Rational;
  y: Rational;
}
/** (5 − (−1)) : (3 − 1) = 6 : 2 */
const slopeSteps = (a: Point, b: Point) =>
  `(${show(b.y)} − ${factor(a.y)}) : (${show(b.x)} − ${factor(a.x)}) = ${show(Q.subtract(b.y, a.y))} : ${show(Q.subtract(b.x, a.x))}`;

/** Дві прямі через точку (x0; y0) */
function linesThrough(x0: number, y0: number, k1: Rational, k2: Rational, maxShift: number): [Linear, Linear] | null {
  const [f, g] = [k1, k2].map((k) => linear(k, y0 - k.top * x0)) as [Linear, Linear];
  return [f, g].some(({ b }) => Math.abs(b.top) > maxShift) ? null : [f, g];
}

function readTwoValues(): Task {
  if (chance(0.5)) {
    const { f } = niceFunction([...WHOLE_SLOPES, ...FRACTION_SLOPES.slice(0, 4)]);
    const { k, b } = f;
    return numbersTask("kb", [k, b], {
      given: "На рисунку — графік функції y = kx + b",
      picture: <Plane lines={[onPlane(f)]} />,
      ask: "Знайди k і b",
      record: `графік ${formula(f)}; k, b?`,
      why: `b — ордината точки перетину з віссю y: (0; ${show(b)}), отже b = ${show(b)}`,
      steps: [`${increase(f)}, отже k = ${show(k)}`, `Формула: ${formula(f)}`],
      hint: "b — де пряма перетинає вісь y; k — на скільки змінюється y, коли x збільшується на 1",
      traps: [
        [[b, k], "Не переплутай: k — коефіцієнт при x, b — вільний член"],
        [[Q.negate(k), b], "Перевір знак k"],
      ],
    });
  }
  return until((): Task | null => {
    const [x0, y0] = [randomInt(-4, 4), randomInt(-4, 4)];
    const [k1, k2] = [pick(WHOLE_SLOPES), pick(WHOLE_SLOPES)];
    const lines = Math.abs(k1.top - k2.top) < 2 ? null : linesThrough(x0, y0, k1, k2, 8);
    if (!lines) return null;
    const [x, y] = [int(x0), int(y0)];
    const check = lines.map((f) => `${formula(f)}: ${show(valueAt(f, x))} = ${show(y)}`).join("; ");
    return numbersTask("point", [x, y], {
      given: "На рисунку — графіки двох лінійних функцій",
      picture: <Plane lines={lines.map(onPlane)} />,
      ask: "Знайди координати точки перетину графіків",
      record: `графіки ${lines.map(formula).join(" і ")}; перетин`,
      why: `Графіки перетинаються в точці (${show(x)}; ${show(y)}) — це видно на рисунку`,
      steps: [`Перевірка: ${check}`],
      hint: "Знайди спільну точку прямих і її координати",
      traps: [[[y, x], XY_ORDER]],
    });
  });
}

const GRAPH_TASKS: Record<Level, () => Task | null> = {
  1: readCoordinate, 2: readAxisCrossing, 3: readFormula, 4: readTwoValues,
};

/* ---------- 3. лінійна функція ---------- */

const NOT_LINEAR = ["y = x² + 1", "y = 5/x", "y = x(x − 2)", "y = 3/x − 1", "y = 2x² − x", "y = x³", "y = 1/(x + 1)"];
const randomLinear = (slope: number) => linear(randomNonZero(-slope, slope), randomInt(-9, 9));

function formulaParts(): Task {
  const kind = Math.random();
  if (kind < 0.35) {
    const [k, b] = [int(randomNonZero(-7, 7)), int(randomNonZero(-9, 9))];
    const form = randomInt(0, 2);
    const f = { k, b: form === 2 ? ZERO : b };
    const shown = form === 1 ? `y = ${show(b)} ${k.top > 0 ? "+" : MINUS} ${kx(Q.abs(k))}` : formula(f);
    const askSlope = randomInt(0, 1) === 1;
    const [asked, other] = askSlope ? [k, f.b] : [f.b, k];
    const traps: Trap[] = [
      [[other], "Не переплутай: k — коефіцієнт при x, b — вільний член"],
      [[Q.negate(asked)], "Число береться разом зі своїм знаком"],
    ];
    return numbersTask(askSlope ? "k" : "b", [asked], {
      given: `Лінійну функцію задано формулою ${shown}`,
      ask: askSlope ? "Чому дорівнює коефіцієнт k?" : "Чому дорівнює b?",
      why: "Запишемо формулу у вигляді y = kx + b",
      steps: [`${formula(f)}: k = ${show(k)}, b = ${show(f.b)}`],
      hint: "k — число перед x (зі своїм знаком), b — вільний член",
      traps,
    });
  }
  if (kind < 0.7) {
    const good = pick([
      formula(randomLinear(5)), "y = x/3 + 2", "y = 7", `y = ${randomInt(2, 9)} − ${randomInt(2, 5)}x`, "y = −x",
      `y = 0,5x − ${randomInt(1, 9)}`,
    ]);
    return choiceTask(shuffle([good, ...shuffle(NOT_LINEAR).slice(0, 3)]), good, {
      given: "Яка з функцій є лінійною?",
      why: "Лінійна функція має вигляд y = kx + b (k і b — числа, k може дорівнювати 0). У ній немає x², x³ і x у знаменнику",
      steps: [`${good} — лінійна`],
      hint: "Шукай формулу вигляду y = kx + b",
    });
  }
  const k = pick([int(randomNonZero(-6, 6)), int(randomNonZero(-6, 6)), ZERO, pick(FRACTION_SLOPES)]);
  const f = linear(k, randomInt(-9, 9));
  const options = ["Зростає", "Спадає", "Ні те, ні інше (стала)"];
  const [answer, why] =
    k.top > 0 ? [0, "k > 0 — функція зростає"]
    : k.top < 0 ? [1, "k < 0 — функція спадає"]
    : [2, "k = 0 — функція стала, графік паралельний осі x"];
  return choiceTask(options, options[answer as number]!, {
    given: `Лінійну функцію задано формулою ${formula(f)}`,
    ask: "Ця функція зростає чи спадає?",
    why: "Усе залежить від знака k",
    steps: [`k = ${show(k)}: ${why}`],
    hint: "Подивись на знак коефіцієнта k",
  });
}

function axisCrossing(): Task {
  const given = (f: Linear, axis: string) => `Знайди координати точки перетину графіка функції ${formula(f)} з віссю ${axis}`;
  if (chance(0.4)) {
    const f = randomLinear(6);
    return numbersTask("point", [ZERO, f.b], {
      given: given(f, "y"),
      why: "На осі y абсциса дорівнює 0. Підставимо x = 0",
      steps: [`y = ${show(f.k)} · 0${plus(f.b) || " + 0"} = ${show(f.b)}`, `Точка (0; ${show(f.b)})`],
      hint: "Підстав x = 0",
      traps: [[[f.b, ZERO], "На осі y абсциса дорівнює 0: (0; b)"]],
    });
  }
  return until((): Task | null => {
    const k = int(randomNonZero(-6, 6));
    const x = chance(0.75) ? int(randomInt(-6, 6)) : rational(randomNonZero(-9, 9), k.top);
    const b = Q.negate(Q.multiply(k, x));
    if (!Q.isWhole(b) || Math.abs(b.top) > 20) return null;
    const f = { k, b };
    return numbersTask("point", [x, ZERO], {
      given: given(f, "x"),
      why: `На осі x ордината дорівнює 0. Розв’яжемо рівняння ${rightSide(f)} = 0`,
      steps: [`${kx(k)} = ${show(Q.negate(b))}`, `x = ${show(Q.negate(b))} : ${factor(k)} = ${show(x)}`, `Точка (${show(x)}; 0)`],
      hint: "Підстав y = 0 і розв’яжи рівняння",
      traps: [
        [[ZERO, x], "На осі x ордината дорівнює 0: (x; 0)"],
        [[ZERO, b], "Це точка перетину з віссю y, а треба з віссю x"],
        [[Q.divide(b, k), ZERO], "Переносячи b, зміни його знак"],
      ],
    });
  });
}

/** Точка перетину графіків: прирівнюємо праві частини */
function crossing(f: Linear, g: Linear, { x, y }: Point, draft: Pick<Draft, "why" | "hint"> & { ask?: string; findY: string }): Task {
  const [dk, db] = [Q.subtract(f.k, g.k), Q.subtract(g.b, f.b)];
  return numbersTask("point", [x, y], {
    ...draft,
    given: `Знайди координати точки перетину графіків функцій ${formula(f)} і ${formula(g)}`,
    steps: [
      `${rightSide(f)} = ${rightSide(g)}`,
      `${kx(dk)} = ${show(db)}`,
      `x = ${show(x)}`,
      draft.findY,
      `Точка (${show(x)}; ${show(y)})`,
    ],
    traps: [[[y, x], XY_ORDER]],
  });
}

function twoGraphs(): Task | null {
  const kind = Math.random();
  if (kind < 0.45) {
    return until((): Task | null => {
      const [x0, y0] = [randomInt(-6, 6), randomInt(-9, 9)];
      const [k1, k2] = [int(randomNonZero(-5, 5)), int(randomNonZero(-5, 5))];
      const lines = Q.isEqual(k1, k2) ? null : linesThrough(x0, y0, k1, k2, 15);
      const [x, y] = [int(x0), int(y0)];
      return lines && crossing(...lines, { x, y }, {
        why: "У точці перетину значення y однакові — прирівняємо праві частини",
        findY: `Підставимо x = ${show(x)} у першу формулу: y = ${show(y)}`,
        hint: "Прирівняй праві частини формул",
      });
    });
  }
  if (kind < 0.75) {
    const [k, b1, b2] = [int(randomNonZero(-6, 6)), int(randomInt(-9, 9)), int(randomInt(-9, 9))];
    if (Q.isEqual(b1, b2)) return null;
    return numbersTask("k", [k], {
      given: `Графік функції y = kx${plus(b2) || " + 0"} паралельний графіку функції ${formula({ k, b: b1 })}.`,
      ask: "Знайди k",
      why: "Графіки лінійних функцій паралельні, якщо їхні кутові коефіцієнти рівні, а b — різні",
      steps: [`k = ${show(k)}`],
      hint: "У паралельних прямих однакові k",
      traps: [
        [[b1], "Шукаємо кутовий коефіцієнт k, а не b"],
        [[Q.negate(k)], "У паралельних прямих k однакові — і за знаком теж"],
      ],
    });
  }
  const f = randomLinear(5);
  const position = randomInt(0, 2); // перетинаються, паралельні, збігаються
  const k2 = position === 0 ? int(randomNonZero(-5, 5)) : f.k;
  const b2 = position === 2 ? f.b : int(randomInt(-9, 9));
  if ((position === 0 && Q.isEqual(f.k, k2)) || (position === 1 && Q.isEqual(f.b, b2))) return null;
  const options = ["Перетинаються", "Паралельні", "Збігаються"];
  return choiceTask(options, options[position]!, {
    given: `Як розміщені графіки функцій ${formula(f)} і ${formula({ k: k2, b: b2 })}?`,
    why: "Порівняємо кутові коефіцієнти і вільні члени",
    steps: [
      `k₁ = ${show(f.k)}, k₂ = ${show(k2)}; b₁ = ${show(f.b)}, b₂ = ${show(b2)}`,
      ["k₁ ≠ k₂ — прямі перетинаються", "k₁ = k₂, b₁ ≠ b₂ — прямі паралельні", "k₁ = k₂ і b₁ = b₂ — прямі збігаються"][position]!,
    ],
    hint: "Порівняй k, а потім b",
  });
}

function findFormula(): Task | null {
  const kind = Math.random();
  if (kind < 0.45) {
    return until((): Task | null => {
      const k = pick([...WHOLE_SLOPES, int(4), int(-4), ...FRACTION_SLOPES]);
      const f = linear(k, randomInt(-8, 8));
      const x1 = k.bottom * randomInt(-3, 2);
      const x2 = x1 + k.bottom * randomInt(1, 3);
      const [A, B] = [x1, x2].map((x) => ({ x: int(x), y: valueAt(f, int(x)) })) as [Point, Point];
      return numbersTask("kb", [f.k, f.b], {
        given: `Графік лінійної функції y = kx + b проходить через точки ${point("A", A.x, A.y)} і ${point("B", B.x, B.y)}.`,
        ask: "Знайди k і b",
        why: "Кутовий коефіцієнт — відношення зміни y до зміни x",
        steps: [
          `k = ${slopeSteps(A, B)} = ${show(k)}`,
          `Підставимо точку A: ${show(A.y)} = ${show(k)} · ${factor(A.x)} + b, звідки b = ${show(f.b)}`,
          `Формула: ${formula(f)}`,
        ],
        hint: "Спершу k = (y₂ − y₁) : (x₂ − x₁), потім підстав точку, щоб знайти b",
        traps: [
          [[Q.divide(Q.subtract(B.x, A.x), Q.subtract(B.y, A.y)), null], "k = (y₂ − y₁) : (x₂ − x₁), а не навпаки"],
          [[f.b, f.k], "Не переплутай k і b"],
        ],
      });
    });
  }
  if (kind < 0.8) {
    const [k, b0, x, b] = [int(randomNonZero(-5, 5)), int(randomInt(-9, 9)), int(randomNonZero(-5, 5)), int(randomInt(-9, 9))];
    if (Q.isEqual(b, b0)) return null;
    const y = valueAt({ k, b }, x);
    return numbersTask("kb", [k, b], {
      given: `Графік лінійної функції y = kx + b паралельний графіку ${formula({ k, b: b0 })} і ${PASSES} ${point("A", x, y)}.`,
      ask: "Знайди k і b",
      why: `Паралельні прямі мають однаковий k, тому k = ${show(k)}`,
      steps: [
        `Підставимо A: ${show(y)} = ${show(k)} · ${factor(x)} + b`,
        `b = ${show(y)}${plus(Q.negate(Q.multiply(k, x)))} = ${show(b)}`,
        `Формула: ${formula({ k, b })}`,
      ],
      hint: "k такий самий, як у даної прямої; b знайди, підставивши точку",
      traps: [[[k, b0], "b інше: пряма проходить через точку A, тож b знайди з її координат"]],
    });
  }
  return until((): Task | null => {
    const [k1, k2] = [int(randomNonZero(-4, 4)), int(randomNonZero(-4, 4))];
    if (Q.isEqual(k1, k2)) return null;
    const [f, g] = [linear(k1, randomInt(-6, 6)), linear(k2, randomInt(-6, 6))];
    const x = Q.divide(Q.subtract(g.b, f.b), Q.subtract(k1, k2));
    if (Q.isWhole(x) || x.bottom > 4) return null;
    const y = valueAt(f, x);
    return crossing(f, g, { x, y }, {
      ask: "Відповідь може бути дробом: вводь його через «/»",
      why: "Прирівняємо праві частини формул",
      findY: `y = ${show(y)}`,
      hint: "Прирівняй праві частини і розв’яжи рівняння",
    });
  });
}

const LINEAR_TASKS: Record<Level, () => Task | null> = { 1: formulaParts, 2: axisCrossing, 3: twoGraphs, 4: findFormula };

/* ---------- тренажер ---------- */

const trainer: Trainer = {
  storageKey: "funktsiia-v1",
  grade: 7,
  subject: "алгебра",
  title: "Функція. Лінійна функція",
  intro:
    "Значення функції, графік функції, лінійна функція y = kx + b. Числа вводь з клавіатури або кнопками: «−» — мінус, " +
    "«/» — дріб (1/2), «,» — десятковий дріб. Enter — перевірити.",
  modes: [
    { id: "val", label: "Значення функції" },
    { id: "graph", label: "Читаємо графік" },
    { id: "lin", label: "Лінійна функція" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "val",
  examples: {
    1: mathText("y = 3x − 2, x = 4; значення за графіком; k і b у формулі; яка функція лінійна"),
    2: mathText("3x − 2 = 10; y = x² − 5; y = 12/x; перетин з осями"),
    3: mathText("чи належить точка графіку; x = −1,5; k за графіком; паралельні чи перетинаються"),
    4: mathText("знайди b або k за точкою; область визначення; k і b за двома точками; точка перетину"),
  },
  rules: (
    <>
      <div className="f"><b>Функція</b> — правило, за яким кожному значенню аргументу <i>x</i> відповідає <b>одне</b> значення <i>y</i>. Щоб знайти значення функції, підстав <i>x</i> у формулу. Точка <i>A</i>(<i>x</i>; <i>y</i>) належить графіку, якщо її координати перетворюють формулу на правильну рівність.</div>
      <div className="f"><b>Лінійна функція</b>: <i>y</i> = <i>kx</i> + <i>b</i>, її графік — пряма. Якщо <i>k</i> &gt; 0, функція зростає; якщо <i>k</i> &lt; 0 — спадає; якщо <i>k</i> = 0, пряма паралельна осі <i>x</i>. Число <i>b</i> — ордината точки перетину з віссю <i>y</i>: (0; <i>b</i>).</div>
      <div className="f">Перетин з віссю <i>x</i>: <i>y</i> = 0, розв’язуємо <i>kx</i> + <i>b</i> = 0. Кутовий коефіцієнт за двома точками: <i>k</i> = (<i>y</i>₂ − <i>y</i>₁) : (<i>x</i>₂ − <i>x</i>₁). Графіки <i>y</i> = <i>k</i>₁<i>x</i> + <i>b</i>₁ і <i>y</i> = <i>k</i>₂<i>x</i> + <i>b</i>₂ паралельні, якщо <i>k</i>₁ = <i>k</i>₂ і <i>b</i>₁ ≠ <i>b</i>₂; якщо <i>k</i>₁ ≠ <i>k</i>₂ — перетинаються.</div>
      <p className="note">Координати точки записують так: спершу абсциса <i>x</i>, потім ордината <i>y</i>. Щоб знайти точку перетину двох прямих, прирівняй праві частини формул.</p>
    </>
  ),
  generate(level, chosenMode) {
    const mode = chosenMode === "all" ? pick(["val", "graph", "lin"]) : chosenMode;
    if (mode === "val") return functionValue(level);
    return until(mode === "graph" ? GRAPH_TASKS[level] : LINEAR_TASKS[level]);
  },
  recordToMarkup: mathText,
};

export default trainer;
