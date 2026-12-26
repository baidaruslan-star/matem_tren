import { inBrackets, num, plus, productWith, signOf, times, xPlus } from "../core/expression";
import { choice, number, numbers, pictureChoice, sectionTrainer, type Draft, type Section, type Trap } from "../core/expressionTask";
import { plot } from "../core/FunctionGraph";
import { ALL, editInterval, end, INTERVAL_KEYBOARD, interval, intervalText, ray, type Interval } from "../core/interval";
import { intervalAnswer } from "../core/intervalAnswer";
import { IntervalLine } from "../core/IntervalLine";
import { symbolKeys } from "../core/keypads";
import { relation } from "../core/numbers";
import { formulaAnswer, pointAnswer, type PointTrap } from "../core/pointAnswer";
import { chance, pick, randomInt, randomNonZero, shuffle, until } from "../core/random";
import { CurveGraph, randomCurve, type RandomCurve } from "../core/randomCurve";

/* ---------- спільне ---------- */

const f = (formula: string) => `$f(x) = ${formula}$`;
const trap = (value: number, message: string): Trap => [num(value), message];
const linear = (k: number, b: number) => plus(times(k), b);
const SIGN_CHANGES = "Ділимо на від'ємне число, тому знак нерівності змінюється";
const MINUS_SQUARED = "Квадрат від'ємного числа додатний";
/** Проміжок від r до нескінченності, якщо isRight, інакше навпаки */
const rayFrom = (r: number, isRight: boolean, isIncluded: boolean) =>
  isRight ? interval(r, null, isIncluded) : interval(null, r, false, isIncluded);

/** Завдання, відповідь якого — проміжок */
function intervalTask(
  draft: Omit<Draft, "answer">,
  answer: Interval,
  { parts, anyBrackets, letter = "x" }: { parts?: Interval[]; anyBrackets?: boolean; letter?: string } = {},
): Draft {
  return {
    ...draft,
    prompt: `${draft.prompt} Відповідь запиши проміжком`,
    solution: [
      ...draft.solution,
      `Відповідь: ${intervalText(answer)}`,
      <IntervalLine intervals={parts ?? [answer]} result={parts && answer} variable={letter} />,
    ],
    answer: intervalAnswer({
      answer,
      parts,
      anyBrackets,
      letters: [letter],
      messages: {
        brackets: "Межі правильні, перевір дужки: чи входять кінці у проміжок?",
        outside: "Підстав у формулу якесь число поза своїм проміжком",
        opposite: "Межа правильна, але напрям протилежний",
      },
    }),
  };
}

/* ---------- функція ---------- */

function linearValue(): Draft {
  const [k, b, x] = [randomNonZero(-6, 6), randomNonZero(-9, 9), randomNonZero(-5, 5)];
  return {
    prompt: `Знайди f(${num(x)})`,
    question: f(linear(k, b)),
    hint: `Підстав ${num(x)} замість x`,
    solution: [`$${plus(productWith(k, x), b)} = ${num(k * x + b)}$`],
    answer: number(num(k * x + b), { traps: [trap(-k * x + b, "Перевір знак добутку")] }),
  };
}
function squareValue(): Draft {
  const [x, b] = [randomNonZero(-6, 6), randomNonZero(-9, 9)];
  return {
    prompt: `Знайди f(${num(x)})`,
    question: f(plus("x²", b)),
    hint: MINUS_SQUARED,
    solution: [`$${plus(`${inBrackets(x)}²`, b)} = ${num(x * x + b)}$`],
    answer: number(num(x * x + b), { traps: [trap(-x * x + b, MINUS_SQUARED)] }),
  };
}
function inverseValue(): Draft {
  const [x, k] = [pick([-6, -4, -3, -2, 2, 3, 4, 6]), pick([12, 24, -12, -24])];
  return {
    prompt: `Знайди f(${num(x)})`,
    question: f(`${num(k)}/x`),
    hint: `Підстав ${num(x)} замість x`,
    solution: [`${num(k)} : ${inBrackets(x)} = ${num(k / x)}`],
    answer: number(num(k / x)),
  };
}

function argumentOfLinear(): Draft {
  const [k, b, x] = [randomNonZero(-7, 7), randomNonZero(-9, 9), randomNonZero(-7, 7)];
  const y = k * x + b;
  return {
    prompt: `При якому x значення функції дорівнює ${num(y)}?`,
    question: f(linear(k, b)),
    hint: "Прирівняй формулу до цього числа і розв'яжи рівняння",
    solution: [`$${linear(k, b)} = ${num(y)}$`, `$${times(k)} = ${num(k * x)}$, $x = ${num(x)}$`],
    answer: number(num(x), { traps: [trap(k * y + b, "Дано значення функції, а не x")] }),
  };
}
function argumentsOfSquare(): Draft {
  const [x, b] = [randomInt(1, 8), randomNonZero(-9, 9)];
  return {
    prompt: `При яких x значення функції дорівнює ${num(x * x + b)}?`,
    question: f(plus("x²", b)),
    hint: "Таких значень x два",
    solution: [`$x² = ${x * x}$`, `$x = ${x}$ або $x = ${num(-x)}$`],
    answer: numbers([num(x), num(-x)], { placeholder: SEVERAL }),
  };
}
const SEVERAL = "число або числа через ;";
function isPointOnGraph(): Draft {
  const [k, b, x] = [randomNonZero(-4, 4), randomNonZero(-6, 6), randomNonZero(-5, 5)];
  const belongs = chance(0.5);
  const y = k * x + b + (belongs ? 0 : randomNonZero(-3, 3));
  return {
    prompt: "Чи проходить графік функції через точку?",
    question: `$y = ${linear(k, b)}$, A(${num(x)}; ${num(y)})`,
    hint: "Підстав абсцису точки у формулу і порівняй з ординатою",
    solution: [`$${plus(productWith(k, x), b)} = ${num(k * x + b)}$, ордината точки ${num(y)}`],
    answer: choice(["Так", "Ні"], belongs ? "Так" : "Ні"),
  };
}

const FIND_DOMAIN = "Знайди область визначення функції.";
function domainOfRoot(): Draft {
  const [k, r] = [pick([1, 2, 3, 4, -1, -2, -3]), randomNonZero(-7, 7)];
  const inside = linear(k, -k * r);
  return intervalTask(
    {
      prompt: FIND_DOMAIN,
      question: f(`√(${inside})`),
      hint: "Підкореневий вираз має бути невід'ємним",
      solution: [`$${inside} ≥ 0$`],
    },
    rayFrom(r, k > 0, true),
  );
}
function domainOfFraction(): Draft {
  const [a, k, kind] = [randomNonZero(-9, 9), randomInt(1, 3), randomInt(0, 2)];
  const size = Math.abs(a);
  const excluded = {
    prompt: "Які числа не входять до області визначення функції?",
    hint: "Знаменник не може дорівнювати нулю",
  };
  if (kind === 0) {
    const bottom = linear(k, k * a);
    return {
      ...excluded,
      question: f(`${randomInt(2, 9)}/(${bottom})`),
      solution: [`$${bottom} = 0$ при $x = ${num(-a)}$`],
      answer: numbers([num(-a)], { placeholder: SEVERAL }),
    };
  }
  if (kind === 1) {
    return {
      ...excluded,
      question: f(`(x + 1)/(x² − ${a * a})`),
      solution: [`$x² = ${a * a}$ при $x = ${size}$ або $x = ${num(-size)}$`],
      answer: numbers([num(a), num(-a)], { placeholder: SEVERAL }),
    };
  }
  const formulas = [`x² ${signOf(a)} ${times(size)}`, `${randomInt(2, 9)}/(x² + ${size})`, linear(k, a)];
  return intervalTask(
    {
      prompt: FIND_DOMAIN,
      question: f(pick(formulas)),
      hint: "Чи є числа, для яких вираз не має змісту?",
      solution: ["Вираз має зміст при всіх x"],
    },
    ALL,
  );
}
function piecewiseValue(): Draft {
  const c = randomInt(-1, 2);
  const [k, b] = [randomNonZero(-3, 3), randomNonZero(-6, 6)];
  const x = pick([c, c - randomInt(1, 4), c + randomInt(1, 4)]);
  const line = linear(k, b);
  const isSquarePart = x <= c;
  const [y, otherY] = isSquarePart ? [x * x, k * x + b] : [k * x + b, x * x];
  return {
    prompt: `Знайди f(${num(x)})`,
    question: `f(x) = ⟦$x²$, якщо $x ≤ ${num(c)}$|$${line}$, якщо $x > ${num(c)}$⟧`,
    layout: "words",
    record: `f(${num(x)}), $x²$ або $${line}$`,
    hint: `Порівняй ${num(x)} з ${num(c)} і вибери формулу`,
    solution: [
      `$${num(x)} ${isSquarePart ? "≤" : ">"} ${num(c)}$, тому беремо $${isSquarePart ? "x²" : line}$`,
      `f(${num(x)}) = $${isSquarePart ? `${inBrackets(x)}²` : plus(productWith(k, x), b)} = ${num(y)}$`,
    ],
    answer: number(num(y), { traps: [trap(otherY, "Перевір, яка умова справджується для цього x")] }),
  };
}

function domainOfTwoRoots(): Draft {
  const a = randomInt(-7, 4);
  const b = a + randomInt(1, 8);
  const [first, second] = [xPlus(-a), b ? `${num(b)} − x` : "−x"];
  return intervalTask(
    {
      prompt: FIND_DOMAIN,
      question: f(`√(${first}) + √(${second})`),
      hint: "Обидва підкореневі вирази мають бути невід'ємними",
      solution: [`$${first} ≥ 0$ і $${second} ≥ 0$`],
    },
    interval(a, b, true, true),
    { parts: [ray("≥", end(a)), ray("≤", end(b))] },
  );
}
function domainOfRootInBottom(): Draft {
  const [k, r] = [pick([1, 2, 3, -1, -2]), randomNonZero(-7, 7)];
  const inside = linear(k, -k * r);
  return intervalTask(
    {
      prompt: FIND_DOMAIN,
      question: f(`${randomInt(1, 9)}/√(${inside})`),
      hint: "Корінь у знаменнику: підкореневий вираз має бути додатним",
      solution: [`$${inside} > 0$`],
    },
    rayFrom(r, k > 0, false),
  );
}
function rangeOfFunction(): Draft {
  const [family, k] = [pick<Family>(["square", "module", "root"]), pick([1, 1, -1, 2, -2])];
  const [a, b] = [randomNonZero(-6, 6), randomNonZero(-9, 9)];
  const formula = transformed(family, [k, a, b]);
  const base = BASE[family](a);
  return intervalTask(
    {
      prompt: "Знайди область значень функції.",
      question: f(formula),
      hint: `Які значення набуває $${base}$?`,
      solution: [`$${base} ≥ 0$`, `тому $${formula} ${k > 0 ? "≥" : "≤"} ${num(b)}$`],
    },
    rayFrom(b, k > 0, true),
  );
}

/* ---------- властивості за графіком ---------- */

/** Завдання до намальованого графіка y = f(x) */
const onGraph = (curve: RandomCurve, draft: Omit<Draft, "question" | "picture">): Draft => ({
  question: "$y = f(x)$",
  picture: <CurveGraph curve={curve} />,
  ...draft,
});
const intervalOnGraph = (curve: RandomCurve, draft: Parameters<typeof intervalTask>[0], ...rest: [Interval, { anyBrackets?: boolean }?]) =>
  intervalTask({ ...draft, picture: <CurveGraph curve={curve} /> }, ...rest);
const Y_IS_F = "$y = f(x)$";
const joined = (values: number[]) => values.map(num).join("; ");

function valueFromGraph(): Draft {
  const curve = randomCurve(pick([1, 2]));
  const [x, y] = pick(curve.nodes);
  return onGraph(curve, {
    prompt: `За графіком знайди f(${num(x)})`,
    record: `$f(${num(x)})$ за графіком`,
    hint: `Знайди ${num(x)} на осі x і подивись, на якій висоті там графік`,
    solution: [`Графік проходить через точку (${num(x)}; ${num(y)})`],
    answer: number(num(y)),
  });
}
function domainFromGraph(): Draft {
  const curve = randomCurve(pick([1, 2]));
  const { from, to } = curve;
  return intervalOnGraph(
    curve,
    {
      prompt: "За графіком знайди область визначення.",
      question: Y_IS_F,
      record: "область визначення за графіком",
      hint: "Спроєктуй графік на вісь x",
      solution: [`Графік починається при $x = ${num(from)}$ і закінчується при $x = ${num(to)}$, крайні точки зафарбовані`],
    },
    interval(from, to, true, true),
  );
}

function zerosFromGraph(): Draft {
  const curve = randomCurve(pick([1, 2, 3]));
  return onGraph(curve, {
    prompt: "За графіком знайди нулі функції",
    record: "нулі функції за графіком",
    hint: "Нулі — це абсциси точок перетину з віссю x",
    solution: [`Графік перетинає вісь x при $x$ = ${joined(curve.zeros)}`],
    answer: numbers(curve.zeros.map(num), { placeholder: SEVERAL }),
  });
}
function rangeFromGraph(): Draft {
  const curve = randomCurve(pick([1, 2]));
  const { min, max } = curve;
  return intervalOnGraph(
    curve,
    {
      prompt: "За графіком знайди область значень.",
      question: Y_IS_F,
      record: "область значень за графіком",
      hint: "Спроєктуй графік на вісь y",
      solution: [`Найменше значення $${num(min)}$, найбільше $${num(max)}$`],
    },
    interval(min, max, true, true),
  );
}
function extremeValueFromGraph(): Draft {
  const curve = randomCurve(2);
  const isMax = chance(0.5);
  const [y, name] = isMax ? [curve.max, "найбільше"] : [curve.min, "найменше"];
  const [x] = curve.nodes.find((node) => node[1] === y)!;
  return onGraph(curve, {
    prompt: `За графіком знайди ${name} значення функції`,
    record: `${name} значення за графіком`,
    hint: `Знайди ${isMax ? "найвищу" : "найнижчу"} точку графіка`,
    solution: [`Це ордината ${isMax ? "найвищої" : "найнижчої"} точки: $${num(y)}$`],
    answer: number(num(y), { traps: [trap(x, "Це абсциса точки, а значення функції — ордината")] }),
  });
}

function monotoneFromGraph(): Draft {
  const count = pick([1, 2]);
  const curve = randomCurve(count);
  const { low, high, isGrowing } = count === 2 ? curve.monotone[1]! : pick(curve.monotone);
  const name = isGrowing ? "зростання" : "спадання";
  const direction = isGrowing ? "вгору" : "вниз";
  return intervalOnGraph(
    curve,
    {
      prompt: `За графіком знайди проміжок ${name}.`,
      question: Y_IS_F,
      record: `проміжок ${name} за графіком`,
      hint: `${isGrowing ? "Зростання" : "Спадання"}: графік іде ${direction} зліва направо. Проміжок записуємо по осі x`,
      solution: [`Графік іде ${direction} від $x = ${num(low)}$ до $x = ${num(high)}$`],
    },
    interval(low, high, true, true),
    { anyBrackets: true },
  );
}
function signFromGraph(): Draft {
  const { curve, isPositive, part } = until(() => {
    const candidate = randomCurve(pick([1, 2]));
    const wanted = chance(0.5);
    const parts = candidate.signs.filter((s) => s.isPositive === wanted);
    return parts.length === 1 ? { curve: candidate, isPositive: wanted, part: parts[0]! } : null;
  });
  const [sign, place] = isPositive ? [">", "вище від"] : ["<", "нижче від"];
  return intervalOnGraph(
    curve,
    {
      prompt: `За графіком розв'яжи нерівність f(x) ${sign} 0.`,
      question: Y_IS_F,
      record: `$f(x) ${sign} 0$ за графіком`,
      hint: `Де графік розміщений ${place} осі x? Нулі не входять`,
      solution: [
        `Графік ${place} осі x між $x = ${num(part.low)}$ і $x = ${num(part.high)}$`,
        "У нулях функції нерівність строга, тому дужка кругла",
      ],
    },
    interval(part.low, part.high, part.hasLow, part.hasHigh),
  );
}

function countRootsFromGraph(): Draft {
  const curve = randomCurve(3);
  const { nodes } = curve;
  const level = until(() => {
    const y = randomInt(-4, 4);
    return nodes.some((node) => node[1] === y) ? null : y;
  });
  const count = nodes.slice(1).filter(([, y], i) => (y - level) * (nodes[i]![1] - level) < 0).length;
  return onGraph(curve, {
    prompt: `Скільки коренів має рівняння f(x) = ${num(level)}?`,
    record: `кількість коренів $f(x) = ${num(level)}$`,
    hint: `Уяви пряму y = ${num(level)} і порахуй спільні точки з графіком`,
    solution: [`Пряма $y = ${num(level)}$ перетинає графік стільки разів: ${count}`, <CurveGraph curve={curve} level={level} />],
    answer: number(num(count)),
  });
}
function extremePointsFromGraph(): Draft {
  const curve = randomCurve(3);
  const isMax = chance(0.5);
  const extremes = curve.extremes.filter((_, i) => curve.monotone[i]!.isGrowing === isMax);
  const name = isMax ? "точки максимуму" : "точки мінімуму";
  return onGraph(curve, {
    prompt: `За графіком знайди ${name} функції`,
    record: `${name} за графіком`,
    hint:
      `Точка ${isMax ? "максимуму" : "мінімуму"} — це значення x, у якому ` +
      (isMax ? "зростання змінюється на спадання" : "спадання змінюється на зростання"),
    solution: [`Графік змінює напрям при $x$ = ${joined(extremes.map(([x]) => x))}`],
    answer: numbers(extremes.map(([x]) => num(x)), {
      placeholder: SEVERAL,
      traps: extremes
        .filter(([, y]) => !extremes.some(([x]) => x === y))
        .map(([, y]) => trap(y, "Це значення функції. Точка екстремуму — це x")),
    }),
  });
}
function combineValuesFromGraph(): Draft {
  const curve = randomCurve(2);
  const [x2, y2] = pick(curve.nodes.slice(1));
  const [x1, y1] = curve.nodes[0]!;
  const k = randomInt(2, 4);
  const expression = `${k}·f(${num(x1)}) − f(${num(x2)})`;
  const answer = num(k * y1 - y2);
  return onGraph(curve, {
    prompt: `За графіком обчисли ${expression}`,
    record: `${expression} за графіком`,
    hint: "Спочатку знайди обидва значення за графіком",
    solution: [
      `f(${num(x1)}) = $${num(y1)}$, f(${num(x2)}) = $${num(y2)}$`,
      `$${k}·${inBrackets(y1)} − ${inBrackets(y2)} = ${answer}$`,
    ],
    answer: number(answer),
  });
}

/* ---------- властивості за формулою ---------- */

function zeroOfLinear(): Draft {
  const [k, r] = [randomNonZero(-7, 7), randomNonZero(-8, 8)];
  const formula = linear(k, -k * r);
  return {
    prompt: "Знайди нуль функції",
    question: f(formula),
    hint: "Нуль функції — це x, при якому f(x) = 0",
    solution: [`$${formula} = 0$`, `$x = ${num(r)}$`],
    answer: number(num(r), { traps: [trap(-k * r, "Це f(0), а не нуль функції")] }),
  };
}
function isGrowing(): Draft {
  const [k, b] = [randomNonZero(-7, 7), randomNonZero(-9, 9)];
  const formula = chance(0.5) ? linear(k, b) : `${num(b)} ${signOf(k)} ${times(Math.abs(k))}`;
  return {
    prompt: "Зростає чи спадає функція?",
    question: f(formula),
    hint: "Подивись на знак коефіцієнта при x",
    solution: [
      `Коефіцієнт при x дорівнює ${num(k)}, він ${k > 0 ? "додатний, функція зростає" : "від'ємний, функція спадає"}`,
    ],
    answer: choice(["Зростає", "Спадає"], k > 0 ? "Зростає" : "Спадає"),
  };
}

type Parity = "Парна" | "Непарна" | "Ні парна, ні непарна";
const [EVEN, ODD, NEITHER]: Parity[] = ["Парна", "Непарна", "Ні парна, ні непарна"];
const PARITY_REASONS: Record<Parity, string> = {
  "Парна": "$f(−x) = f(x)$ для всіх x з області визначення, функція парна",
  "Непарна": "$f(−x) = −f(x)$ для всіх x з області визначення, функція непарна",
  "Ні парна, ні непарна":
    "$f(−x)$ не дорівнює ні $f(x)$, ні $−f(x)$. Графік не симетричний ні відносно осі y, ні відносно початку координат",
};
const parityTask = ([formula, parity]: readonly [string, Parity | undefined]): Draft => ({
  prompt: "Визнач, чи є функція парною або непарною",
  question: f(formula),
  hint: "Знайди f(−x) і порівняй з f(x)",
  solution: [PARITY_REASONS[parity!]],
  answer: choice([EVEN!, ODD!, NEITHER!], parity!),
});
const simpleParity = () =>
  parityTask(pick([
    ["x²", EVEN], ["x³", ODD], ["x⁴", EVEN], ["5x", ODD], ["4/x", ODD], ["x + 3", NEITHER],
    ["x² + 1", EVEN], ["⟨x⟩", EVEN], ["√x", NEITHER], ["−2x", ODD], ["x − 7", NEITHER],
  ] as const));
function sumParity(): Draft {
  const [k, m] = [randomInt(2, 9), randomInt(1, 9)];
  return parityTask(pick([
    [`x² − ${m}`, EVEN], [`x³ + ${k}x`, ODD], [`x⁴ + ${k}x²`, EVEN], [`x² + ${k}x`, NEITHER],
    [`x³ + ${m}`, NEITHER], [`${k}/x²`, EVEN], [`−${k}/x`, ODD], [`⟨x⟩ + ${m}`, EVEN],
  ] as const));
}

function zerosOfQuadratic(): Draft {
  const r = randomInt(1, 9);
  const isDifference = chance(0.5);
  const a = randomNonZero(-9, 9);
  if (isDifference) {
    return {
      prompt: "Знайди нулі функції",
      question: f(`x² − ${r * r}`),
      hint: "Прирівняй функцію до нуля",
      solution: [`$x² = ${r * r}$`, `$x = ${r}$ або $x = ${num(-r)}$`],
      answer: numbers([num(r), num(-r)], { placeholder: SEVERAL }),
    };
  }
  return {
    prompt: "Знайди нулі функції",
    question: f(`x² ${signOf(a)} ${times(Math.abs(a))}`),
    hint: "Винеси x за дужки",
    solution: [`$x(${xPlus(a)}) = 0$`, `$x = 0$ або $x = ${num(-a)}$`],
    answer: numbers(["0", num(-a)], { placeholder: SEVERAL }),
  };
}
function extremeOfFormula(): Draft {
  const [a, b, k] = [randomNonZero(-8, 8), randomNonZero(-9, 9), pick([1, -1])];
  const family = pick<Family>(["square", "module"]);
  return {
    prompt: `Знайди ${k > 0 ? "найменше" : "найбільше"} значення функції`,
    question: f(transformed(family, [k, a, b])),
    hint: `Коли вираз ${family === "square" ? "у квадраті" : "під модулем"} дорівнює нулю?`,
    solution: [`При $x = ${num(a)}$ маємо $f(${num(a)}) = ${num(b)}$, а при інших x значення ${k > 0 ? "більші" : "менші"}`],
    answer: number(num(b), { traps: [trap(a, "Це x, при якому досягається значення, а не саме значення")] }),
  };
}

function signOfLinear(): Draft {
  const [k, r, sign] = [randomNonZero(-6, 6), randomNonZero(-8, 8), pick([">", "<"])];
  const formula = linear(k, -k * r);
  return intervalTask(
    {
      prompt: `При яких x функція набуває ${sign === ">" ? "додатних" : "від'ємних"} значень?`,
      question: f(formula),
      hint: `Розв'яжи нерівність $f(x) ${sign} 0$`,
      solution: [`$${formula} ${sign} 0$`, ...(k < 0 ? [SIGN_CHANGES] : [])],
    },
    rayFrom(r, k > 0 === (sign === ">"), false),
  );
}
function monotoneOfFormula(): Draft {
  const [a, b, k] = [randomNonZero(-8, 8), randomNonZero(-9, 9), pick([1, -1])];
  const wantsGrowth = chance(0.5);
  return intervalTask(
    {
      prompt: `Знайди проміжок ${wantsGrowth ? "зростання" : "спадання"} функції.`,
      question: f(transformed(pick<Family>(["square", "module"]), [k, a, b])),
      hint: "Знайди вершину графіка і напрям віток",
      solution: [`Вершина в точці (${num(a)}; ${num(b)}), вітки напрямлені ${k > 0 ? "вгору" : "вниз"}`],
    },
    rayFrom(a, k > 0 === wantsGrowth, true),
    { anyBrackets: true },
  );
}
function zerosWithDomain(): Draft {
  const a = randomNonZero(-8, 8);
  const b = until(() => {
    const n = randomNonZero(-8, 8);
    return n === a ? null : n;
  });
  if (chance(0.5)) {
    return {
      prompt: "Знайди нулі функції",
      question: f(`(x² − ${a * a})/(${xPlus(a)})`),
      hint: "Чисельник дорівнює нулю, а знаменник — ні",
      solution: [
        `$x² = ${a * a}$ при $x = ${num(a)}$ або $x = ${num(-a)}$`,
        `$x = ${num(-a)}$ не входить до області визначення`,
      ],
      answer: numbers([num(a)], { placeholder: SEVERAL }),
    };
  }
  const isSecondInDomain = -b >= -a;
  return {
    prompt: "Знайди нулі функції",
    question: f(`√(${xPlus(a)})·(${xPlus(b)})`),
    hint: "Добуток дорівнює нулю, коли множник нуль, але пам'ятай про область визначення",
    solution: [
      `$x = ${num(-a)}$ або $x = ${num(-b)}$`,
      isSecondInDomain
        ? "Обидва числа входять до області визначення"
        : `$x = ${num(-b)}$ не входить до області визначення, бо $x ≥ ${num(-a)}$`,
    ],
    answer: numbers(isSecondInDomain ? [num(-a), num(-b)] : [num(-a)], { placeholder: SEVERAL }),
  };
}

function valueByParity(): Draft {
  const isEven = chance(0.5);
  const [x, y, k, m] = [randomInt(1, 9), randomNonZero(-9, 9), randomInt(2, 5), randomNonZero(-9, 9)];
  const opposite = isEven ? y : -y;
  const [name, rule] = isEven ? ["парна", "$f(−x) = f(x)$"] : ["непарна", "$f(−x) = −f(x)$"];
  const answer = num(k * opposite + m);
  return {
    prompt: `Функція f ${name} і f(${x}) = ${num(y)}. Обчисли`,
    question: `$${plus(`${k}·f(−${x})`, m)}$`,
    hint: `Для ${isEven ? "парної" : "непарної"} функції ${rule}`,
    solution: [`f(−${x}) = $${num(opposite)}$`, `$${plus(`${k}·${inBrackets(opposite)}`, m)} = ${answer}$`],
    answer: number(answer, { traps: [trap(-k * opposite + m, `Функція ${name}: ${rule}`)] }),
  };
}
function compareByMonotony(): Draft {
  const grows = chance(0.5);
  const a = randomNonZero(-9, 9);
  const b = until(() => {
    const n = randomNonZero(-9, 9);
    return n === a ? null : n;
  });
  const sign = grows ? relation(a, b) : relation(b, a);
  return {
    prompt: `Функція f ${grows ? "зростає" : "спадає"} на всій числовій прямій. Порівняй`,
    question: `$f(${num(a)})$ … $f(${num(b)})$`,
    hint: grows ? "Більшому x відповідає більше значення" : "Більшому x відповідає менше значення",
    solution: [
      `$${num(a)} ${relation(a, b)} ${num(b)}$, функція ${grows ? "зростає, знак той самий" : "спадає, знак протилежний"}: $f(${num(a)}) ${sign} f(${num(b)})$`,
    ],
    answer: choice(["<", ">"], sign),
  };
}
function parameterOfMonotony(): Draft {
  const [k, r] = [randomNonZero(-4, 4), randomNonZero(-6, 6)];
  const grows = chance(0.5);
  const slope = plus(times(k, "m"), -k * r);
  return intervalTask(
    {
      prompt: `При яких значеннях m функція ${grows ? "зростає" : "спадає"}?`,
      question: `$y = ${plus(`(${slope})x`, randomNonZero(-9, 9))}$`,
      hint: `Коефіцієнт при x має бути ${grows ? "додатним" : "від'ємним"}`,
      solution: [`$${slope} ${grows ? ">" : "<"} 0$`, ...(k < 0 ? [SIGN_CHANGES] : [])],
    },
    rayFrom(r, k > 0 === grows, false),
    { letter: "m" },
  );
}

/* ---------- перетворення графіків: y = k·F(x − a) + b ---------- */

type Family = "square" | "root" | "module" | "hyperbola";
type Transformation = [k: number, a: number, b: number];

const BASE: Record<Family, (a: number) => string> = {
  square: (a) => (a ? `(${xPlus(-a)})²` : "x²"),
  root: (a) => (a ? `√(${xPlus(-a)})` : "√x"),
  module: (a) => `⟨${xPlus(-a)}⟩`,
  hyperbola: (a) => `2/${a ? `(${xPlus(-a)})` : "x"}`,
};
function transformed(family: Family, [k, a, b]: Transformation): string {
  if (family === "hyperbola") return plus(`${num(k)}${BASE.hyperbola(a).slice(1)}`, b);
  const isHalf = Math.abs(k) === 0.5;
  return plus(isHalf ? `${k < 0 ? "−" : ""}1/2·${BASE[family](a)}` : times(k, BASE[family](a)), b);
}

/** "праворуч на 2 і вниз на 1" */
const shiftWords = (a: number, b: number) =>
  [
    a && `${a > 0 ? "праворуч" : "ліворуч"} на ${Math.abs(a)}`,
    b && `${b > 0 ? "угору" : "униз"} на ${Math.abs(b)}`,
  ].filter(Boolean).join(" і ");
const SHIFT_HINT = "$f(x − a)$ зсуває графік праворуч на a, $f(x) + b$ — угору на b";

function chooseGraph(family: Family, [k, a, b]: Transformation): Draft {
  const mistakes: Transformation[] = [
    [k, -a, b], [k, a, -b], [k, -a, -b], [-k, a, b], [k, b, a],
    ...(a && b ? [] : [[k, -b, -a] as Transformation]),
  ];
  const formula = transformed(family, [k, a, b]);
  const different = new Set([formula, ...shuffle(mistakes.map((t) => transformed(family, t)))]);
  const options = shuffle([...different].slice(0, 4));
  const isStretched = Math.abs(k) === 2 && family !== "hyperbola";
  return {
    prompt: "Обери графік функції",
    question: `$y = ${formula}$`,
    hint: SHIFT_HINT,
    solution: [
      `Базовий графік: $y = ${transformed(family, [family === "hyperbola" ? 2 : 1, 0, 0])}$`,
      ...(isStretched ? ["Множник 2 розтягує графік від осі x у 2 рази"] : []),
      ...(k < 0 ? ["Мінус перед функцією відображає графік відносно осі x"] : []),
      ...(a || b ? [`Зсув: ${shiftWords(a, b)}`] : []),
    ],
    answer: pictureChoice(options.map((option) => plot(option, { mini: true })), options.indexOf(formula)),
  };
}

function writeFormula(family: Family, [k, a, b]: Transformation, given: "graph" | "words"): Draft {
  const formula = transformed(family, [k, a, b]);
  const size = Math.abs(k);
  const candidates: [Transformation, string][] = [
    ...(a ? [[[k, -a, b], `Зсув ${a > 0 ? "праворуч" : "ліворуч"} на ${Math.abs(a)} — це $${xPlus(-a)}$`] as [Transformation, string]] : []),
    ...(b ? [[[k, a, -b], "Перевір знак вертикального зсуву"] as [Transformation, string]] : []),
    ...(a && b ? [[[k, -a, -b], "Перевір обидва знаки"] as [Transformation, string]] : []),
    [[-k, a, b], "Перевір, куди напрямлений графік"],
    ...(size !== 1 ? [[[Math.sign(k), a, b], "Перевір коефіцієнт: наскільки графік розтягнуто або стиснуто"] as [Transformation, string]] : []),
  ];
  const traps = candidates.map(([t, message]): Trap => [transformed(family, t), message]).filter(([wrong]) => wrong !== formula);
  const base = BASE[family](0);
  const story = [
    size > 1 && `розтягнули від осі x у ${size} рази`,
    size < 1 && "стиснули до осі x у 2 рази",
    k < 0 && "відобразили відносно осі x",
    (a || b) && `перенесли ${shiftWords(a, b)}`,
  ].filter(Boolean).join(", потім ");
  const answer = formulaAnswer(formula, traps, { samples: [0.8, 2.3, 4.1].map((d) => ({ x: Math.abs(a) + d })) });
  if (given === "words") {
    const isVisible = Math.abs(a) < 5 && Math.abs(b) < 5;
    return {
      prompt: "Запиши формулу функції, графік якої отримали",
      question: `Графік $y = ${base}$ ${story}`,
      layout: "words",
      record: `$y = ${base}$: ${story}`,
      hint: SHIFT_HINT,
      solution: [`$y = ${formula}$`, ...(isVisible ? [plot(formula, { faded: base })] : [])],
      answer,
    };
  }
  return {
    prompt: "Запиши формулу функції за графіком",
    question: "$y$ = ?",
    picture: plot(formula),
    record: `формула за графіком: $y = ${formula}$`,
    hint: family === "square"
      ? "Знайди вершину параболи: її координати показують зсув"
      : "Знайди початкову точку графіка: її координати показують зсув",
    solution: [`Базова функція $y = ${base}$: ${story || "без змін"}`, `$y = ${formula}$`],
    answer,
  };
}

interface Move {
  from: [x: number, y: number];
  to: [x: number, y: number];
  formula: string;
  hint: string;
  solution: string[];
  traps: PointTrap[];
}
const movePoint = ({ from, to, formula, hint, solution, traps }: Move): Draft => ({
  prompt: `Точка A(${num(from[0])}; ${num(from[1])}) належить графіку y = f(x). Куди вона перейде на графіку функції?`,
  question: `$y = ${formula}$`,
  hint,
  solution: [...solution, `Відповідь: (${num(to[0])}; ${num(to[1])})`],
  answer: pointAnswer(...to, traps),
});

function nameShift(): Draft {
  const n = randomInt(1, 9);
  const shift = pick(["right", "left", "up", "down"] as const);
  const formula = { right: `f(x − ${n})`, left: `f(x + ${n})`, up: `f(x) + ${n}`, down: `f(x) − ${n}` }[shift];
  const names = { up: `Угору на ${n}`, down: `Униз на ${n}`, left: `Ліворуч на ${n}`, right: `Праворуч на ${n}` };
  const isHorizontal = shift === "right" || shift === "left";
  const reason = `: зміна в дужках діє «навпаки», $x ${shift === "right" ? "−" : "+"} ${n}$ — це зсув ${shift === "right" ? "праворуч" : "ліворуч"}`;
  return {
    prompt: "Куди треба перенести графік y = f(x), щоб отримати графік функції?",
    question: `$y = ${formula}$`,
    hint: "Число поза дужками зсуває по вертикалі, у дужках — по горизонталі у протилежний до знака бік",
    solution: [names[shift] + (isHorizontal ? reason : "")],
    answer: choice(Object.values(names), names[shift]),
  };
}
function chooseOneShift(): Draft {
  const family = pick<Family>(["square", "module"]);
  const isVertical = chance(0.5);
  const n = randomNonZero(-3, 3);
  return chooseGraph(family, isVertical ? [1, 0, n] : [1, n, 0]);
}
function movePointByShift(): Draft {
  const [p, q, n] = [randomNonZero(-6, 6), randomNonZero(-6, 6), randomNonZero(-6, 6)];
  if (chance(0.5)) {
    return movePoint({
      from: [p, q],
      to: [p, q + n],
      formula: plus("f(x)", n),
      hint: "Змінюється лише ордината",
      solution: [`Зсув ${shiftWords(0, n)}`],
      traps: [[p + n, q, "Число поза дужками змінює y, а не x"]],
    });
  }
  return movePoint({
    from: [p, q],
    to: [p - n, q],
    formula: `f(${xPlus(n)})`,
    hint: "Змінюється лише абсциса",
    solution: [`Зсув ${shiftWords(-n, 0)}`],
    traps: [
      [p + n, q, `$${xPlus(n)}$ — це зсув ${n > 0 ? "ліворуч" : "праворуч"}`],
      [p, q + n, "Число в дужках змінює x, а не y"],
    ],
  });
}

const writeShifted = () =>
  writeFormula(pick<Family>(["square", "root"]), [1, randomNonZero(-7, 7), randomNonZero(-9, 9)], "words");
const chooseShifted = (k: number) =>
  chooseGraph(pick<Family>(["square", "module", "root"]), [k, randomNonZero(-3, 3), randomNonZero(-3, 3)]);
function vertexOfFormula(): Draft {
  const [family, a, b] = [pick<Family>(["square", "module"]), randomNonZero(-9, 9), randomNonZero(-9, 9)];
  return {
    prompt: "Знайди координати вершини графіка",
    question: `$y = ${transformed(family, [1, a, b])}$`,
    hint: SHIFT_HINT,
    solution: [`Вершина (0; 0) зсувається ${shiftWords(a, b)}`, `Відповідь: (${num(a)}; ${num(b)})`],
    answer: pointAnswer(a, b, [
      [-a, b, `$${xPlus(-a)}$ — це зсув ${a > 0 ? "праворуч" : "ліворуч"}`],
      [b, a, "Переплутано координати"],
    ]),
  };
}

const writeParabola = () => writeFormula("square", [pick([1, -1]), randomNonZero(-3, 3), randomNonZero(-3, 3)], "graph");
const writeRoot = () => writeFormula("root", [1, randomNonZero(-4, 2), randomNonZero(-3, 3)], "graph");
function movePointWithReflection(): Draft {
  const [p, q, a, b] = [randomNonZero(-6, 6), randomNonZero(-6, 6), randomNonZero(-6, 6), randomNonZero(-6, 6)];
  return movePoint({
    from: [p, q],
    to: [p + a, -q + b],
    formula: plus(`−f(${xPlus(-a)})`, b),
    hint: "Спочатку відображення відносно осі x, потім зсуви",
    solution: [`Відображення: (${num(p)}; ${num(-q)})`, `Зсув ${shiftWords(a, b)}`],
    traps: [
      [p - a, -q + b, "Перевір напрям горизонтального зсуву"],
      [p + a, q + b, "Не забудь про мінус перед f"],
    ],
  });
}

function nameStretch(): Draft {
  const k = randomInt(2, 4);
  const variants = [
    [`${k}f(x)`, `Розтягнути від осі x у ${k} рази`],
    [`1/${k}·f(x)`, `Стиснути до осі x у ${k} рази`],
    [`f(${k}x)`, `Стиснути до осі y у ${k} рази`],
    [`f(x/${k})`, `Розтягнути від осі y у ${k} рази`],
  ] as const;
  const [formula, name] = pick(variants);
  return {
    prompt: "Як із графіка y = f(x) отримати графік функції?",
    question: `$y = ${formula}$`,
    hint: "Множник перед f змінює ординати, множник при x змінює абсциси, причому «навпаки»",
    solution: [name],
    answer: choice(variants.map((v) => v[1]), name),
  };
}
const writeStretchedParabola = () =>
  writeFormula("square", [pick([2, -2, 0.5, -0.5]), randomInt(-2, 2), randomNonZero(-3, 3)], "graph");
const chooseStretched = () =>
  chooseGraph(pick<Family>(["hyperbola", "hyperbola", "square", "root"]), [pick([2, -2]), randomNonZero(-3, 3), randomNonZero(-3, 3)]);
const writeStretched = () =>
  writeFormula(pick<Family>(["square", "root"]), [pick([-1, 2, -2, 3, -3]), randomNonZero(-7, 7), randomNonZero(-9, 9)], "words");
function movePointWithStretch(): Draft {
  const [k, p, q] = [pick([-3, -2, 2, 3]), randomNonZero(-6, 6), randomNonZero(-6, 6)];
  const [a, b] = [randomNonZero(-5, 5), randomNonZero(-6, 6)];
  if (chance(0.35)) {
    const m = pick([2, 3]);
    const x = m * randomNonZero(-4, 4);
    return movePoint({
      from: [x, q],
      to: [x / m, q + b],
      formula: plus(`f(${m}x)`, b),
      hint: "Множник при x ділить абсциси",
      solution: [`Абсциса: ${num(x)} : ${m} = ${num(x / m)}, ордината: $${plus(num(q), b)} = ${num(q + b)}$`],
      traps: [[x * m, q + b, "Множник при x стискає графік до осі y: абсцису ділимо"]],
    });
  }
  return movePoint({
    from: [p, q],
    to: [p + a, k * q + b],
    formula: plus(`${num(k)}f(${xPlus(-a)})`, b),
    hint: "Спочатку помнож ординату, потім виконай зсуви",
    solution: [
      `Ордината: $${plus(`${num(k)}·${inBrackets(q)}`, b)} = ${num(k * q + b)}$, абсциса: $${plus(num(p), a)} = ${num(p + a)}$`,
    ],
    traps: [
      [p - a, k * q + b, "Перевір напрям горизонтального зсуву"],
      [p + a, k * (q + b), "Спочатку множення, потім зсув"],
    ],
  });
}

/* ---------- тренажер ---------- */

const sections: Record<string, Section> = {
  fn: {
    label: "Функція",
    title: "Функція",
    rules: [
      "Область визначення — усі x, для яких вираз має зміст",
      "Область значень — усі значення, яких набуває функція",
      "Знаменник не дорівнює нулю",
      "Під коренем число невід'ємне",
      "Точка (a; b) належить графіку, якщо $f(a) = b$",
    ],
    examples: [
      "$f(x) = 3x − 5$, знайди $f(−2)$",
      "при якому x $f(x) = 7$",
      "область визначення $f(x) = √(2x − 6)$",
      "область значень $f(x) = (x − 2)² + 3$",
    ],
    tasks: {
      1: [linearValue, squareValue, inverseValue],
      2: [argumentOfLinear, argumentsOfSquare, isPointOnGraph],
      3: [domainOfRoot, domainOfFraction, piecewiseValue],
      4: [domainOfTwoRoots, domainOfRootInBottom, rangeOfFunction],
    },
  },
  graph: {
    label: "За графіком",
    title: "Властивості за графіком",
    rules: [
      "Область визначення читаємо по осі x, область значень — по осі y",
      "Нулі функції — точки перетину з віссю x",
      "Функція зростає, де графік іде вгору зліва направо",
      "$f(x) > 0$ там, де графік вище від осі x",
    ],
    examples: [
      "$f(2)$ і область визначення",
      "нулі, область значень, найбільше значення",
      "проміжки зростання і знакосталості",
      "кількість коренів $f(x) = 2$, точки екстремуму",
    ],
    tasks: {
      1: [valueFromGraph, domainFromGraph],
      2: [zerosFromGraph, rangeFromGraph, extremeValueFromGraph],
      3: [monotoneFromGraph, signFromGraph],
      4: [countRootsFromGraph, extremePointsFromGraph, combineValuesFromGraph],
    },
  },
  prop: {
    label: "За формулою",
    title: "Властивості за формулою",
    rules: [
      "Нулі функції: розв'яжи рівняння $f(x) = 0$",
      "Парна функція: $f(−x) = f(x)$, графік симетричний відносно осі y",
      "Непарна функція: $f(−x) = −f(x)$, графік симетричний відносно точки (0; 0)",
      "$y = kx + b$ зростає при $k > 0$ і спадає при $k < 0$",
    ],
    examples: [
      "нуль функції $f(x) = 2x − 8$, парність $f(x) = x³$",
      "нулі $f(x) = x² − 9$, парність $f(x) = x² + 4x$",
      "проміжок зростання $f(x) = (x − 3)² + 1$",
      "f непарна, $f(2) = 5$, знайди $3·f(−2) + 1$",
    ],
    tasks: {
      1: [zeroOfLinear, isGrowing, simpleParity],
      2: [zerosOfQuadratic, sumParity, extremeOfFormula],
      3: [signOfLinear, monotoneOfFormula, zerosWithDomain],
      4: [valueByParity, compareByMonotony, parameterOfMonotony],
    },
  },
  tr: {
    label: "Перетворення",
    title: "Перетворення графіків",
    rules: [
      "$y = f(x) + b$: угору на b, $y = f(x) − b$: униз на b",
      "$y = f(x − a)$: праворуч на a, $y = f(x + a)$: ліворуч на a",
      "$y = −f(x)$: симетрія відносно осі x",
      "$y = f(−x)$: симетрія відносно осі y",
      "$y = kf(x)$: розтяг від осі x у k разів, якщо $k > 1$",
      "$y = f(kx)$: стиск до осі y у k разів, якщо $k > 1$",
    ],
    examples: [
      "$y = f(x) + 3$, $y = (x − 2)²$",
      "$y = (x − 2)² + 1$, $y = √(x + 3) − 2$",
      "$y = −⟨x + 1⟩ + 3$, формула за графіком",
      "$y = −2(x − 1)² + 3$, $y = f(2x)$",
    ],
    tasks: {
      1: [nameShift, chooseOneShift, movePointByShift],
      2: [writeShifted, () => chooseShifted(1), vertexOfFormula],
      3: [() => chooseShifted(-1), writeParabola, writeRoot, movePointWithReflection],
      4: [nameStretch, writeStretchedParabola, chooseStretched, writeStretched, movePointWithStretch],
    },
  },
};

export default sectionTrainer(
  {
    storageKey: "funkciyi-v1",
    grade: 9,
    subject: "алгебра",
    title: "Функції та їхні графіки",
    intro:
      "Проміжок можна записати як [−2;\u00a03) або нерівністю. " +
      "З клавіатури: ∞ — клавіша I, √ — R, квадрат — ^2, ≤ — «<» і «=», дріб — /.",
    defaultMode: "fn",
  },
  {
    keypad: {
      columns: 6,
      keys: symbolKeys("789()∞456[]−123<>+0,;≤≥/√²", { enter: 3 }),
      keyboard: { ...INTERVAL_KEYBOARD, r: "√", к: "√" },
    },
    maxLength: 30,
    edit: editInterval,
  },
  sections,
);
