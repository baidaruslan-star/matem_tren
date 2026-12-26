import { inBrackets, num, ratio, signOf, sumOf, typedMarkup, type Values } from "../core/expression";
import {
  checkExpression, choice, isSquare, isUnfinishedExpression, isUnfinishedNumber, letterSamples, NONE, number, numbers,
  sectionTrainer, type Draft, type Section, type Trap,
} from "../core/expressionTask";
import { FunctionGraph, type Point } from "../core/FunctionGraph";
import { symbolKeys } from "../core/keypads";
import { gcd, relation } from "../core/numbers";
import { chance, pick, randomInt, randomNonZero, until } from "../core/random";
import { right, wrong } from "../core/verdict";

/* ---------- допоміжне ---------- */

const ROOTS = [2, 3, 5, 6, 7, 10, 11, 13];
const trap = (value: number, message: string): Trap => [num(value), message];
const except = <T,>(value: T, random: () => T) =>
  until(() => {
    const result = random();
    return result === value ? null : result;
  });
/** Два різні числа зі списку */
function twoOf(values: number[]): [number, number] {
  const first = pick(values);
  return [first, except(first, () => pick(values))];
}
/** "+ 3" або "− 3" */
const signed = (n: number) => `${signOf(n)} ${Math.abs(n)}`;
/** Рівняння прямої y = kx + b */
const linear = (k: number, b: number) => sumOf([k, "x"], [b, ""]);

/** Вираз із коренями; letters — букви, які в ньому є */
function expression(answer: string, { letters = [], samples = letterSamples(letters), traps, oneRoot = false }: {
  letters?: string[];
  samples?: Values[];
  traps?: Trap[];
  /** Відповідь — один корінь без множника перед ним */
  oneRoot?: boolean;
} = {}): Draft["answer"] {
  const isUnfinished = oneRoot
    ? (typed: string) => (/^−?√(\d+|\(\d+\))$/.test(typed) ? null : "запиши під одним коренем")
    : isUnfinishedExpression;
  return {
    type: "text",
    placeholder: "відповідь",
    letters,
    toMarkup: typedMarkup,
    check: (text) => checkExpression(text, { answers: [answer], samples, traps, isUnfinished }),
  };
}

/** Рівняння; порожній список коренів — розв'язків немає */
function equation(question: string, roots: string[], { traps, ...rest }: Pick<Draft, "hint" | "solution"> & { traps?: Trap[] }): Draft {
  const isUnfinished = roots.some((r) => r.includes("√")) ? isUnfinishedExpression : isUnfinishedNumber;
  return {
    prompt: "Розв'яжи рівняння",
    question: `$${question}$`,
    ...rest,
    answer: {
      type: "text",
      placeholder: "корені через ;",
      shortcuts: [{ key: NONE, label: "Розв'язків немає" }],
      toMarkup: typedMarkup,
      check(text) {
        if (text === NONE) return roots.length ? wrong("Це рівняння має розв'язки") : right;
        const verdict = checkExpression(text, { answers: roots, several: true, traps, isUnfinished });
        return roots.length || verdict.result === "retry" ? verdict : wrong("Підстав своє число: чи справджується рівняння?");
      },
    },
  };
}

/* ---------- функція y = x² ---------- */

const SQUARE_IS_PRODUCT = "Квадрат — це $x·x$, а не $2·x$";
const squareTraps = (x: number): Trap[] => [
  trap(2 * x, SQUARE_IS_PRODUCT),
  trap(-x * x, "Квадрат числа не буває від'ємним"),
];

/** Парабола y = x², за потреби з прямою [k, b] і точками */
const Parabola = ({ line, points }: { line?: [number, number]; points?: Point[] }) => (
  <FunctionGraph
    xRange={[-5, 5]}
    yRange={[-2, 10]}
    xTicks={[-3, -2, -1, 1, 2, 3]}
    yTicks={[1, 4, 9]}
    curves={[{ formula: "x²" }, ...(line ? [{ formula: linear(...line), style: "second" as const }] : [])]}
    points={points}
    label="Графік функції y = x²"
  />
);

function squareFromGraph(): Draft {
  const x = randomNonZero(-3, 3);
  return {
    prompt: "Знайди значення функції за графіком або формулою",
    question: `$y = x²$, $x = ${num(x)}$`,
    picture: <Parabola points={[[x, x * x]]} />,
    hint: `Знайди $x = ${num(x)}$ на осі x і піднімись до параболи`,
    solution: [`$y = ${inBrackets(x)}² = ${x * x}$`],
    answer: number(num(x * x), { traps: squareTraps(x) }),
  };
}
function squareOf(): Draft {
  const x = randomNonZero(-12, 12);
  return {
    prompt: "Знайди значення функції",
    question: `$y = x²$, $x = ${num(x)}$`,
    hint: "Помнож число саме на себе",
    solution: [`$y = ${inBrackets(x)}² = ${x * x}$`],
    answer: number(num(x * x), { traps: squareTraps(x) }),
  };
}
function argumentsFromGraph(): Draft {
  const a = randomInt(1, 3);
  return {
    prompt: "За графіком знайди всі значення x",
    question: `$y = x²$, $y = ${a * a}$`,
    picture: <Parabola line={[0, a * a]} />,
    hint: `Пряма $y = ${a * a}$ перетинає параболу у двох точках`,
    solution: [`$x² = ${a * a}$`, `$x = ${a}$ або $x = ${num(-a)}$`],
    answer: numbers([num(a), num(-a)]),
  };
}

function isPointOnParabola(): Draft {
  const x = randomNonZero(-9, 9);
  const y = { square: x * x, opposite: -x * x, double: 2 * x }[pick(["square", "square", "opposite", "double"] as const)];
  const belongs = x * x === y;
  return {
    prompt: "Чи належить точка графіку функції y = x²?",
    question: `A(${num(x)}; ${num(y)})`,
    layout: undefined,
    hint: `Підстав $x = ${num(x)}$ у формулу і порівняй з ординатою`,
    solution: [
      `$${inBrackets(x)}² = ${x * x}$, ордината точки ${num(y)}`,
      belongs ? "Точка належить графіку" : "Точка не належить графіку",
    ],
    answer: choice(["Так", "Ні"], belongs ? "Так" : "Ні"),
  };
}
function argumentsOfDecimal(): Draft {
  const a = pick([0.5, 1.5, 0.2, 0.6, 1.1, 0.9, 2.5, 0.3]);
  const answer = [num(a), num(-a)];
  return {
    ...equation(`y = ${num(a * a)}`, answer, {
      hint: "Таких значень x два, вони протилежні",
      solution: [`$x² = ${num(a * a)}$`, `$x = ${num(a)}$ або $x = ${num(-a)}$`],
    }),
    prompt: "При яких x значення функції y = x² дорівнює даному?",
  };
}
function compareSquares(): Draft {
  const a = randomNonZero(-9, 9);
  const b = except(a, () => (chance(0.3) ? -a : randomNonZero(-9, 9)));
  return {
    prompt: "Для функції f(x) = x² порівняй значення",
    question: `f(${num(a)}) … f(${num(b)})`,
    hint: "Чим далі x від нуля, тим більше значення функції",
    solution: [`f(${num(a)}) = $${a * a}$, f(${num(b)}) = $${b * b}$`],
    answer: choice(["<", "=", ">"], relation(a * a, b * b)),
  };
}

function solveByGraph(): Draft {
  const [p, q] = pick([[-1, 2], [-2, 1], [-1, 3], [-3, 1], [-2, 3], [-3, 2], [0, 2], [0, 3], [-2, 0], [1, 2], [1, 3], [2, 3]] as const);
  const [k, b] = [p + q, -p * q];
  return {
    prompt: "Розв'яжи рівняння графічно",
    question: `$x² = ${linear(k, b)}$`,
    picture: <Parabola line={[k, b]} />,
    hint: "Корені — абсциси точок перетину параболи й прямої",
    solution: [
      `Пряма $y = ${linear(k, b)}$ перетинає параболу в точках (${num(p)}; ${p * p}) і (${num(q)}; ${q * q})`,
      `$x = ${num(p)}$, $x = ${num(q)}$`,
    ],
    answer: numbers([num(p), num(q)]),
  };
}
function countRoots(): Draft {
  const [k, b] = pick([
    [0, 4], [0, -1], [0, 0], [1, 2], [1, -2], [2, -1], [-2, -1], [2, 3], [1, -1], [-1, 2], [0, 5], [0, -2], [2, -2], [4, -4], [-1, -1],
  ] as const);
  const D = k * k + 4 * b;
  const count = D < 0 ? 0 : D ? 2 : 1;
  const names = ["Жодного", "Один", "Два"];
  return {
    prompt: "Скільки коренів має рівняння? Уяви графіки обох частин",
    question: `$x² = ${linear(k, b)}$`,
    picture: <Parabola />,
    hint: `Побудуй пряму $y = ${linear(k, b)}$ і порахуй спільні точки з параболою`,
    solution: [`Пряма $y = ${linear(k, b)}$ має з параболою стільки спільних точок: ${count}`, <Parabola line={[k, b]} />],
    answer: choice(names, names[count]!),
  };
}

function rangeOnSegment(): Draft {
  const [a, b] = until(() => {
    const from = randomInt(-7, 5);
    const to = from + randomInt(2, 8);
    return to > 8 || from === -to ? null : [from, to];
  });
  const hasZero = a! <= 0 && b! >= 0;
  const [low, high] = [hasZero ? 0 : Math.min(a! ** 2, b! ** 2), Math.max(a! ** 2, b! ** 2)];
  return {
    prompt: "Знайди найменше і найбільше значення функції y = x² на проміжку",
    question: `[${num(a!)}; ${num(b!)}]`,
    hint: a! < 0 && b! > 0 ? "Проміжок містить нуль. Де вершина параболи?" : "Порівняй значення на кінцях проміжку",
    solution: [
      `На кінцях: $${inBrackets(a!)}² = ${a! ** 2}$, $${inBrackets(b!)}² = ${b! ** 2}$`,
      hasZero
        ? "Проміжок містить $x = 0$, тож найменше значення $0$"
        : "Нуля в проміжку немає, тож обидва значення на кінцях",
      `Найменше $${low}$, найбільше $${high}$`,
    ],
    answer: numbers([num(low), num(high)]),
  };
}
function piecewise(): Draft {
  const c = randomInt(-1, 2);
  const [k, b] = [randomNonZero(-3, 3), randomNonZero(-6, 6)];
  const x = pick([c, c - randomInt(1, 5), c + randomInt(1, 4)]);
  const isSquarePart = x <= c;
  const [y, otherY] = isSquarePart ? [x * x, k * x + b] : [k * x + b, x * x];
  return {
    prompt: `Знайди f(${num(x)})`,
    question: `f(x) = ⟦$x²$, якщо $x ≤ ${num(c)}$|$${linear(k, b)}$, якщо $x > ${num(c)}$⟧`,
    layout: "words",
    record: `f(${num(x)}), $x²$ або $${linear(k, b)}$`,
    hint: `Порівняй ${num(x)} з ${num(c)} і вибери формулу`,
    solution: [
      `$${num(x)} ${isSquarePart ? "≤" : ">"} ${num(c)}$, тому беремо $${isSquarePart ? "x²" : linear(k, b)}$`,
      isSquarePart
        ? `f(${num(x)}) = $${inBrackets(x)}² = ${y}$`
        : `f(${num(x)}) = $${num(k)}·${inBrackets(x)} ${signed(b)} = ${num(y)}$`,
    ],
    answer: number(num(y), { traps: [trap(otherY, `Перевір, яка умова справджується для $x = ${num(x)}$`)] }),
  };
}
function secondIntersection(): Draft {
  const [p, q] = until(() => {
    const [first, second] = [randomNonZero(-9, 9), randomNonZero(-9, 9)];
    return first >= second || first === -second ? null : [first, second];
  });
  const right = linear(p! + q!, -p! * q!);
  return {
    prompt: "Парабола y = x² і пряма перетинаються у двох точках. Одна абсциса відома, знайди другу",
    question: `$y = ${right}$, $x = ${num(p!)}$`,
    hint: `Прирівняй: $x² = ${right}$, перенеси все ліворуч і згадай, що один корінь ${num(p!)}`,
    solution: [
      `$x² = ${right}$`,
      `$${sumOf([1, "x²"], [-p! - q!, "x"], [p! * q!, ""])} = (x ${signed(-p!)})(x ${signed(-q!)}) = 0$`,
      `$x = ${num(q!)}$`,
    ],
    answer: number(num(q!)),
  };
}

/* ---------- квадратні корені ---------- */

const ROOT_IS_NOT_NEGATIVE = "Арифметичний корінь невід'ємний";

function rootOfSquare(): Draft {
  const a = randomInt(0, 20);
  return {
    prompt: "Обчисли",
    question: `$√${a * a}$`,
    hint: "Яке невід'ємне число в квадраті дає це число?",
    solution: [`$√${a * a} = ${a}$, бо $${a}² = ${a * a}$`],
    answer: number(num(a), { traps: [trap(-a || 0.5, ROOT_IS_NOT_NEGATIVE), trap((a * a) / 2, "Корінь — це не половина числа")] }),
  };
}
function squareEquation(): Draft {
  const a = randomInt(1, 12);
  return equation(`x² = ${a * a}`, [num(a), num(-a)], {
    hint: "Коренів два: додатний і від'ємний",
    solution: [`$x = √${a * a}$ або $x = −√${a * a}$`, `$x = ${a}$, $x = ${num(-a)}$`],
  });
}
function squareOfRoot(): Draft {
  const a = randomInt(2, 30);
  return {
    prompt: "Обчисли",
    question: `$(√${a})²$`,
    hint: "За означенням $(√a)² = a$",
    solution: [`$(√${a})² = ${a}$`],
    answer: number(num(a), { traps: [trap(a * a, "Піднесення до квадрата знищує корінь: $(√a)² = a$")] }),
  };
}

function rootOfDecimal(): Draft {
  const a = pick([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15]) / 10;
  const checkComma = "Перевір кому: у квадраті знаків після коми вдвічі більше";
  return {
    prompt: "Обчисли",
    question: `$√(${num(a * a)})$`,
    hint: "Знайди корінь без коми, а потім постав кому",
    solution: [`$√(${num(a * a)}) = ${num(a)}$, бо $${num(a)}² = ${num(a * a)}$`],
    answer: number(num(a), { traps: [trap(a / 10, checkComma), trap(a * 10, checkComma)] }),
  };
}
function rootInSum(): Draft {
  const [k, a, m] = [randomInt(2, 5), randomInt(2, 12), randomNonZero(-9, 9)];
  return {
    prompt: "Обчисли",
    question: `$${k}√${a * a} ${signed(m)}$`,
    hint: `Спочатку корінь: $√${a * a} = ${a}$`,
    solution: [`$${k}·${a} ${signed(m)} = ${num(k * a + m)}$`],
    answer: number(num(k * a + m)),
  };
}
function irrationalRoots(): Draft {
  const a = pick(ROOTS);
  return equation(`x² = ${a}`, [`√${a}`, `−√${a}`], {
    hint: `Число ${a} не є точним квадратом, тому корінь залишається у відповіді`,
    solution: [`$x = √${a}$, $x = −√${a}$`],
  });
}
function noRootsEquation(): Draft {
  const a = randomInt(1, 49);
  return equation(`x² = −${a}`, [], {
    hint: "Чи може квадрат числа бути від'ємним?",
    solution: [`Квадрат числа невід'ємний, тож $x² = −${a}$ не має розв'язків`],
  });
}

function rootOfMixed(): Draft {
  const [p, q] = until(() => {
    const bottom = randomInt(2, 7);
    const top = randomInt(bottom + 1, bottom * 3);
    return gcd(top, bottom) > 1 ? null : [top, bottom];
  });
  const [top, bottom] = [p! * p!, q! * q!];
  const mixed = `${Math.floor(top / bottom)}_${top % bottom}/${bottom}`;
  return {
    prompt: "Обчисли",
    question: `$√(${mixed})$`,
    hint: "Перетвори мішане число на неправильний дріб",
    solution: [`$√(${mixed}) = √(${top}/${bottom}) = ${p}/${q}$`],
    answer: number(ratio(p!, q!)),
  };
}
function squareOfMultiple(): Draft {
  const [k, a, sign] = [randomInt(2, 5), pick([2, 3, 5, 6, 7, 10]), pick([1, -1])];
  const answer = k * k * a;
  return {
    prompt: "Обчисли",
    question: `$(${sign < 0 ? "−" : ""}${k}√${a})²$`,
    hint: "Піднеси до квадрата кожен множник",
    solution: [`$${inBrackets(sign * k)}²·(√${a})² = ${k * k}·${a} = ${answer}$`],
    answer: number(num(answer), {
      traps: [trap(k * a, `Множник ${k} теж підноситься до квадрата`), trap(-answer, "Квадрат не буває від'ємним")],
    }),
  };
}
function betweenIntegers(): Draft {
  const n = until(() => {
    const candidate = randomInt(3, 140);
    return isSquare(candidate) ? null : candidate;
  });
  const floor = Math.floor(Math.sqrt(n));
  return {
    prompt: "Між якими двома послідовними цілими числами лежить корінь?",
    question: `$√${n}$`,
    hint: "Знайди найближчі точні квадрати",
    solution: [`$${floor * floor} < ${n} < ${(floor + 1) ** 2}$`, `$${floor} < √${n} < ${floor + 1}$`],
    answer: numbers([num(floor), num(floor + 1)]),
  };
}
function rootEquation(): Draft {
  const a = randomInt(0, 12);
  if (chance(0.3)) {
    return equation(`√x = −${a + 1}`, [], {
      hint: ROOT_IS_NOT_NEGATIVE,
      solution: ["Корінь не може дорівнювати від'ємному числу"],
    });
  }
  return equation(`√x = ${a}`, [num(a * a)], {
    traps: [[`√${a}`, "Потрібно піднести до квадрата, а не добути корінь"]],
    hint: "Піднеси обидві частини до квадрата",
    solution: [`$x = ${a}² = ${a * a}$`],
  });
}

function shiftedRootEquation(): Draft {
  const [b, a] = [randomNonZero(-9, 9), randomInt(1, 9)];
  return equation(`√(x ${signed(b)}) = ${a}`, [num(a * a - b)], {
    traps: [
      trap(a * a + b, "Перевір знак при перенесенні"),
      trap(a - b, "Не забудь піднести праву частину до квадрата"),
    ],
    hint: "Піднеси обидві частини до квадрата",
    solution: [`$x ${signed(b)} = ${a * a}$`, `$x = ${num(a * a - b)}$`],
  });
}
function shiftedSquareEquation(): Draft {
  const [a, b] = [randomNonZero(-8, 8), randomInt(1, 9)];
  const inside = `x ${signed(-a)}`;
  return equation(`(${inside})² = ${b * b}`, [num(a + b), num(a - b)], {
    hint: `Вираз у дужках дорівнює ${b} або ${num(-b)}`,
    solution: [`$${inside} = ${b}$ або $${inside} = ${num(-b)}$`, `$x = ${num(a + b)}$, $x = ${num(a - b)}$`],
  });
}
function domainOfRoot(): Draft {
  const [k, c] = [pick([1, 2, 3, -1, -2, -3]), randomNonZero(-5, 5)];
  const inside = linear(k, -k * c);
  const answer = `$x ${k > 0 ? "≥" : "≤"} ${num(c)}$`;
  return {
    prompt: "При яких x вираз має зміст?",
    question: `$√(${inside})$`,
    hint: "Підкореневий вираз має бути невід'ємним",
    solution: [
      `$${inside} ≥ 0$`,
      answer,
      ...(k < 0 ? ["Ділимо на від'ємне число, тому знак нерівності змінюється"] : []),
    ],
    answer: choice(["≥", "≤", ">", "<"].map((sign) => `$x ${sign} ${num(c)}$`), answer),
  };
}
function differenceOfRootSquares(): Draft {
  const [a, b] = twoOf([2, 3, 5, 6, 7]);
  const [k, m] = [randomInt(2, 5), randomInt(2, 5)];
  const answer = num(k * k * a - m * m * b);
  return {
    prompt: "Обчисли",
    question: `$(${k}√${a})² − (${m}√${b})²$`,
    hint: "Піднеси до квадрата кожен множник окремо",
    solution: [`$${k * k}·${a} − ${m * m}·${b} = ${k * k * a} − ${m * m * b} = ${answer}$`],
    answer: number(answer, { traps: [trap(k * a - m * b, "Числові множники теж підносяться до квадрата")] }),
  };
}

/* ---------- властивості кореня ---------- */

const ROOT_IS_ABSOLUTE = "$√(a²)$ дорівнює |a|";
const superscript = (n: number) => [...String(n)].map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]).join("");

function rootOfProduct(): Draft {
  const a = randomInt(2, 10);
  const b = except(a, () => randomInt(2, 10));
  return {
    prompt: "Обчисли",
    question: `$√(${a * a}·${b * b})$`,
    hint: "Корінь із добутку дорівнює добутку коренів",
    solution: [`$√${a * a}·√${b * b} = ${a}·${b} = ${a * b}$`],
    answer: number(num(a * b), { traps: [trap(a + b, "Корені множаться, а не додаються")] }),
  };
}
function rootOfFraction(): Draft {
  const [a, b] = until(() => {
    const [top, bottom] = [randomInt(1, 12), randomInt(2, 12)];
    return gcd(top, bottom) > 1 ? null : [top, bottom];
  });
  return {
    prompt: "Обчисли",
    question: `$√(${a! ** 2}/${b! ** 2})$`,
    hint: "Добудь корінь окремо з чисельника і знаменника",
    solution: [`$√${a! ** 2}/√${b! ** 2} = ${a}/${b}$`],
    answer: number(ratio(a!, b!), { traps: [[ratio(b!, a!), "Чисельник і знаменник переплутано"]] }),
  };
}
function rootOfSignedSquare(): Draft {
  const a = randomNonZero(-19, 19);
  const size = Math.abs(a);
  return {
    prompt: "Обчисли",
    question: `$√(${inBrackets(a)}²)$`,
    hint: ROOT_IS_ABSOLUTE,
    solution: [`$√(${inBrackets(a)}²)$ = |${num(a)}| = ${size}`],
    answer: number(num(size), {
      traps: [
        trap(-size, "Корінь невід'ємний: $√(a²)$ дорівнює модулю a"),
        trap(a * a, "Корінь і квадрат знищують один одного"),
      ],
    }),
  };
}

function productOfRoots(): Draft {
  const [s, a] = [pick([2, 3, 5, 6, 7]), randomInt(1, 4)];
  const b = except(a, () => randomInt(2, 5));
  const [p, q] = [s * a * a, s * b * b];
  return {
    prompt: "Обчисли",
    question: `$√${p}·√${q}$`,
    hint: "Занеси добуток під один корінь",
    solution: [`$√(${p}·${q}) = √${p * q} = ${s * a * b}$`],
    answer: number(num(s * a * b)),
  };
}
function quotientOfRoots(): Draft {
  const [s, a] = [pick([2, 3, 5, 6, 7]), randomInt(2, 9)];
  return {
    prompt: "Обчисли",
    question: `$√${s * a * a}/√${s}$`,
    hint: "Частка коренів дорівнює кореню з частки",
    solution: [`$√(${s * a * a}/${s}) = √${a * a} = ${a}$`],
    answer: number(num(a), { traps: [trap(a * a, "Лишилося добути корінь")] }),
  };
}
function rootOfPower(): Draft {
  const [b, n] = pick([[2, 4], [3, 4], [5, 4], [2, 6], [3, 6], [2, 8], [2, 10], [10, 4], [10, 6], [7, 4]] as const);
  const power = `${b}${superscript(n)}`;
  return {
    prompt: "Обчисли",
    question: `$√(${power})$`,
    hint: "Показник степеня поділи на 2",
    solution: [`$√(${power}) = ${b}${superscript(n / 2)} = ${b ** (n / 2)}$`],
    answer: number(num(b ** (n / 2)), { traps: [trap((b * n) / 2, "Показник ділиться на 2, але це степінь, а не добуток")] }),
  };
}

function rootOfDifferenceOfSquares(): Draft {
  const [c, a, b] = pick([
    [5, 4, 3], [13, 12, 5], [17, 15, 8], [25, 24, 7], [10, 8, 6], [41, 40, 9], [29, 21, 20], [37, 35, 12], [61, 60, 11],
  ] as const);
  return {
    prompt: "Обчисли зручним способом",
    question: `$√(${c}² − ${a}²)$`,
    hint: "Розклади різницю квадратів на множники",
    solution: [`$√((${c} − ${a})(${c} + ${a})) = √(${c - a}·${c + a}) = √${b * b} = ${b}$`],
    answer: number(num(b), { traps: [trap(c - a, "Корінь із різниці не дорівнює різниці коренів")] }),
  };
}
function rootOfFactoredProduct(): Draft {
  const [s, a] = [pick([2, 3, 5, 6, 7]), randomInt(2, 4)];
  const b = except(a, () => randomInt(2, 5));
  return {
    prompt: "Обчисли",
    question: `$√(${s * a * a}·${s * b * b})$`,
    hint: `Розклади: ${s * a * a} = ${s} · ${a * a}`,
    solution: [`$√(${s}·${a * a}·${s}·${b * b}) = ${s}·${a}·${b} = ${s * a * b}$`],
    answer: number(num(s * a * b)),
  };
}
function rootOfLetterSquare(): Draft {
  const letter = pick(["a", "x", "b"]);
  const isNegative = chance(0.65);
  const k = randomInt(2, 9);
  const exponent = pick([2, 2, 6]);
  const root = exponent === 2 ? letter : `${letter}³`;
  const answer = `${isNegative ? "−" : ""}${k}${root}`;
  const question = `√(${k * k}${letter}${superscript(exponent)})`;
  return {
    prompt: "Спрости вираз",
    question: `$${question}$`,
    condition: `$${letter} ${isNegative ? "< 0" : "≥ 0"}$`,
    hint: `${ROOT_IS_ABSOLUTE}. Врахуй умову`,
    solution: [
      `$${question}$ = ${k}|$${root}$|`,
      isNegative
        ? `$${letter} < 0$, тому |$${root}$| = −$${root}$. Відповідь $${answer}$`
        : `$${letter} ≥ 0$, тому відповідь $${answer}$`,
    ],
    answer: expression(answer, {
      letters: [letter],
      samples: letterSamples([letter], isNegative),
      traps: [
        [
          `${isNegative ? "" : "−"}${k}${root}`,
          isNegative ? `Якщо ${letter} від'ємне, то $${k}${root}$ теж від'ємне, а корінь ні` : "Корінь невід'ємний",
        ],
        [`${k * k}${root}`, `Добудь корінь і з числа ${k * k}`],
      ],
    }),
  };
}
function rootOfFourthPower(): Draft {
  const letter = pick(["a", "x", "b"]);
  const k = randomInt(2, 9);
  return {
    prompt: "Спрости вираз",
    question: `$√(${k * k}${letter}⁴)$`,
    hint: `$${letter}⁴ = (${letter}²)²$`,
    solution: [`$√((${k}${letter}²)²) = ${k}${letter}²$`],
    answer: expression(`${k}${letter}²`, { letters: [letter], traps: [[`${k}${letter}`, "Показник 4 ділиться на 2"]] }),
  };
}

function rootOfIrrationalSquare(): Draft {
  const [a, k] = until(() => {
    const [radicand, integer] = [pick([2, 3, 5, 6, 7, 10]), randomInt(1, 4)];
    return Math.abs(Math.sqrt(radicand) - integer) < 0.1 ? null : [radicand, integer];
  });
  const isIntegerBigger = k! > Math.sqrt(a!);
  const [rootFirst, integerFirst] = [`√${a} − ${k}`, `${k} − √${a}`];
  const [answer, negative] = isIntegerBigger ? [integerFirst, rootFirst] : [rootFirst, integerFirst];
  const sign = isIntegerBigger ? "<" : ">";
  return {
    prompt: "Спрости вираз",
    question: `$√((${chance(0.5) ? rootFirst : integerFirst})²)$`,
    hint: `${ROOT_IS_ABSOLUTE}. Визнач знак різниці в дужках`,
    solution: [`$√${a} ${sign} ${k}$, бо $${a} ${sign} ${k! ** 2}$`, `Відповідь: $${answer}$`],
    answer: expression(answer, { traps: [[negative, `Це число від'ємне. Порівняй $√${a}$ і $${k}$`]] }),
  };
}
function rootOfTrinomial(): Draft {
  const k = randomInt(1, 9);
  const isLess = chance(0.65);
  const [answer, negative] = isLess ? [`${k} − x`, `x − ${k}`] : [`x − ${k}`, `${k} − x`];
  return {
    prompt: "Спрости вираз",
    question: `$√(x² − ${2 * k}x + ${k * k})$`,
    condition: `$x ${isLess ? "<" : "≥"} ${k}$`,
    hint: "Під коренем квадрат двочлена",
    solution: [`$√((x − ${k})²)$ = |x − ${k}|`, `Оскільки $x ${isLess ? "<" : "≥"} ${k}$, відповідь $${answer}$`],
    answer: expression(answer, {
      letters: ["x"],
      samples: [0.7, 2.3, 5.1].map((d) => ({ x: isLess ? k - d : k + d })),
      traps: [[negative, "За умовою це число від'ємне"]],
    }),
  };
}
function rootOfTwoLetters(): Draft {
  const k = randomInt(2, 9);
  const isNegative = chance(0.7);
  const answer = `${isNegative ? "−" : ""}${k}ab²`;
  return {
    prompt: "Спрости вираз",
    question: `$√(${k * k}a²b⁴)$`,
    condition: `$a ${isNegative ? "<" : "≥"} 0$`,
    hint: "Добудь корінь з кожного множника; $b²$ завжди невід'ємне",
    solution: [`$√${k * k}·√(a²)·√(b⁴)$ = ${k} · |a| · $b²$`, `Відповідь: $${answer}$`],
    answer: expression(answer, {
      letters: ["a", "b"],
      samples: letterSamples(["a", "b"], isNegative),
      traps: [[`${isNegative ? "" : "−"}${k}ab²`, "Врахуй знак a: корінь невід'ємний"]],
    }),
  };
}
function productOverRoot(): Draft {
  const [s, a, b, c] = [pick([2, 3, 5]), randomInt(2, 4), randomInt(2, 5), randomInt(2, 4)];
  const top = s * a * b;
  const reduced = gcd(top, c) > 1 ? ` = ${ratio(top, c)}` : "";
  return {
    prompt: "Обчисли",
    question: `$(√${s * a * a}·√${s * b * b})/√${c * c}$`,
    hint: "Спочатку перемнож корені в чисельнику",
    solution: [`$√(${s * a * a}·${s * b * b})/${c} = ${top}/${c}${reduced}$`],
    answer: number(ratio(top, c)),
  };
}

/* ---------- перетворення виразів ---------- */

const TAKE_OUT_OF_EACH = "Винеси множник з-під кожного кореня";
const TAKE_OUT = "Винеси множник з-під знака кореня";
const WRONG_FACTOR_LEFT = "Скорочується саме цей множник, лишається інший";
const root = (k: number, radicand: number): [number, string] => [k, `√${radicand}`];

function takeOut(): Draft {
  const [s, k] = [pick([2, 3, 5, 6, 7]), randomInt(2, 7)];
  const n = s * k * k;
  return {
    prompt: TAKE_OUT,
    question: `$√${n}$`,
    hint: `Розклади ${n} так, щоб один множник був точним квадратом`,
    solution: [`$√${n} = √(${k * k}·${s}) = ${k}√${s}$`],
    answer: expression(`${k}√${s}`, {
      traps: [
        [`${k * k}√${s}`, `Із $${k * k}$ треба добути корінь`],
        [`${s}√${k}`, "Множники переплутано місцями"],
      ],
    }),
  };
}
function addLikeRoots(): Draft {
  const [s, a] = [pick(ROOTS), randomInt(2, 9)];
  const b = until(() => {
    const n = randomNonZero(-8, 9);
    return Math.abs(a + n) <= 1 ? null : n;
  });
  const total = a + b;
  return {
    prompt: "Спрости вираз",
    question: `$${sumOf(root(a, s), root(b, s))}$`,
    hint: "Додай коефіцієнти, як у подібних доданках",
    solution: [`$(${a} ${signed(b)})√${s} = ${sumOf(root(total, s))}$`],
    answer: expression(sumOf(root(total, s)), {
      traps: [[sumOf(root(total, 2 * s)), "Підкореневий вираз не змінюється, як буква в подібних доданках"]],
    }),
  };
}

function bringIn(): Draft {
  const [s, k] = [pick([2, 3, 5, 6, 7]), randomInt(2, 7)];
  const [minus, opposite] = chance(0.35) ? ["−", ""] : ["", "−"];
  return {
    prompt: "Внеси множник під знак кореня",
    question: `$${minus}${k}√${s}$`,
    hint: `$${k} = √${k * k}$`,
    solution: [`$${minus}√(${k * k}·${s}) = ${minus}√${k * k * s}$`],
    answer: expression(`${minus}√${k * k * s}`, {
      oneRoot: true,
      traps: [
        [`${minus}√${k * s}`, `Під корінь вноситься квадрат: $${k} = √${k * k}$`],
        [`${opposite}√${k * k * s}`, "Мінус залишається перед коренем"],
      ],
    }),
  };
}
function addRoots(): Draft {
  const [s, a] = [pick([2, 3, 5, 6]), randomInt(2, 6)];
  const b = except(a, () => randomInt(1, 6));
  const sign = a > b && chance(0.5) ? -1 : 1;
  const answer = sumOf(root(a + sign * b, s));
  return {
    prompt: "Спрости вираз",
    question: `$√${s * a * a} ${signOf(sign)} √${s * b * b}$`,
    hint: TAKE_OUT_OF_EACH,
    solution: [`$${sumOf(root(a, s), root(sign * b, s))} = ${answer}$`],
    answer: expression(answer, {
      traps: [[`√${s * a * a + sign * s * b * b}`, "Корінь із суми не дорівнює сумі коренів"]],
    }),
  };
}
function rationalizeRoot(): Draft {
  const [s, k] = [pick(ROOTS), randomInt(1, 5)];
  const answer = sumOf(root(k, s));
  return {
    prompt: "Звільнись від ірраціональності в знаменнику",
    question: `$${s * k}/√${s}$`,
    hint: `Помнож чисельник і знаменник на $√${s}$`,
    solution: [`$${s * k}√${s}/${s} = ${answer}$`],
    answer: expression(answer),
  };
}

function conjugateProduct(): Draft {
  const [p, q] = twoOf(ROOTS).sort((a, b) => b - a) as [number, number];
  return {
    prompt: "Спрости вираз",
    question: `$(√${p} − √${q})(√${p} + √${q})$`,
    hint: "Скористайся формулою різниці квадратів",
    solution: [`$(√${p})² − (√${q})² = ${p} − ${q} = ${p - q}$`],
    answer: number(num(p - q), {
      traps: [trap(p * p - q * q, "$(√a)² = a$"), trap(p + q, "Це різниця квадратів, а не сума")],
    }),
  };
}
function squareOfSum(): Draft {
  const [a, k, sign] = [pick(ROOTS), randomInt(1, 6), pick([1, -1])];
  const free = a + k * k;
  const answer = sumOf([free, ""], root(2 * sign * k, a));
  return {
    prompt: "Розкрий дужки і спрости",
    question: `$(√${a} ${signOf(sign)} ${k})²$`,
    hint: "Формула квадрата двочлена",
    solution: [`$(√${a})² ${signOf(sign)} 2·√${a}·${k} + ${k}² = ${answer}$`],
    answer: expression(answer, {
      traps: [
        trap(free, "Пропущено подвоєний добуток"),
        trap(a - k * k, "Це квадрат різниці, а не різниця квадратів"),
        [sumOf([free, ""], root(-2 * sign * k, a)), "Перевір знак подвоєного добутку"],
        [sumOf([free, ""], root(sign * k, a)), "Добуток має бути подвоєним"],
      ],
    }),
  };
}
function threeRoots(): Draft {
  const [s, a, b, c] = [pick([2, 3, 5]), randomInt(2, 6), randomInt(2, 5), randomInt(2, 5)];
  const total = a - b + c;
  if (total < 2) return squareOfSum();
  return {
    prompt: "Спрости вираз",
    question: `$√${s * a * a} − √${s * b * b} + √${s * c * c}$`,
    hint: TAKE_OUT_OF_EACH,
    solution: [`$${a}√${s} − ${b}√${s} + ${c}√${s} = ${total}√${s}$`],
    answer: expression(`${total}√${s}`),
  };
}
function compareRoots(): Draft {
  const { a, b, k, m } = until(() => {
    const [first, second] = twoOf([2, 3, 5, 6, 7]);
    const t = { a: first, b: second, k: randomInt(2, 6), m: randomInt(2, 6) };
    return t.k === t.m ? null : t;
  });
  const [p, q] = [k * k * a, m * m * b];
  const sign = relation(p, q);
  return {
    prompt: "Порівняй числа",
    question: `$${k}√${a}$ … $${m}√${b}$`,
    hint: "Внеси множники під корінь",
    solution: [`$${k}√${a} = √${p}$, $${m}√${b} = √${q}$`, `$${p} ${sign} ${q}$, тому $${k}√${a} ${sign} ${m}√${b}$`],
    answer: choice(["<", "=", ">"], sign),
  };
}
function reduceBySquares(): Draft {
  const [letter, s, sign] = [pick(["x", "a"]), pick(ROOTS), pick([1, -1])];
  const [answer, cancelled] = [`${letter} ${signOf(-sign)} √${s}`, `${letter} ${signOf(sign)} √${s}`];
  return {
    prompt: "Скороти дріб",
    question: `$(${letter}² − ${s})/(${cancelled})$`,
    hint: `$${s} = (√${s})²$, у чисельнику різниця квадратів`,
    solution: [`$(${letter} − √${s})(${letter} + √${s})/(${cancelled}) = ${answer}$`],
    answer: expression(answer, { letters: [letter], traps: [[cancelled, WRONG_FACTOR_LEFT]] }),
  };
}

function rationalizeDifference(): Draft {
  const [a, b] = until(() => {
    const [first, second] = twoOf([2, 3, 5, 6, 7, 10, 11]);
    return first < second ? null : [first, second];
  }) as [number, number];
  const difference = a - b;
  const m = randomInt(1, difference > 5 ? 2 : 4);
  const sign = pick([1, -1]);
  const answer = sumOf(root(m, a), root(-sign * m, b));
  const conjugate = `√${a} ${signOf(-sign)} √${b}`;
  return {
    prompt: "Звільнись від ірраціональності в знаменнику",
    question: `$${difference * m}/(√${a} ${signOf(sign)} √${b})$`,
    hint: `Помнож чисельник і знаменник на $${conjugate}$`,
    solution: [`$${difference * m}(${conjugate})/(${a} − ${b}) = ${answer}$`],
    answer: expression(answer, {
      traps: [[sumOf(root(m, a), root(sign * m, b)), "Множити треба на спряжений вираз, з іншим знаком"]],
    }),
  };
}
function nestedRoot(): Draft {
  const [q, p, sign] = [pick([2, 3, 5, 6, 7]), randomInt(1, 5), pick([1, -1])];
  const inside = p * p + q;
  const [difference, opposite] = p > Math.sqrt(q) ? [`${p} − √${q}`, `√${q} − ${p}`] : [`√${q} − ${p}`, `${p} − √${q}`];
  const answer = sign > 0 ? `${p} + √${q}` : difference;
  return {
    prompt: "Спрости вираз",
    question: `$√(${inside} ${signOf(sign)} ${2 * p}√${q})$`,
    hint: "Подай підкореневий вираз як квадрат двочлена",
    solution: [`$${inside} ${signOf(sign)} ${2 * p}√${q} = (${p} ${signOf(sign)} √${q})²$`, `Відповідь: $${answer}$`],
    answer: expression(answer, { traps: sign < 0 ? [[opposite, "Корінь невід'ємний, а це число від'ємне"]] : [] }),
  };
}
function reduceByRoots(): Draft {
  const [k, sign, letter] = [randomInt(1, 7), pick([1, -1]), pick(["a", "x"])];
  const [answer, conjugate] = [`√${letter} ${signOf(sign)} ${k}`, `√${letter} ${signOf(-sign)} ${k}`];
  if (chance(0.5)) {
    return {
      prompt: "Скороти дріб",
      question: `$(${letter} − ${k * k})/(${conjugate})$`,
      hint: `$${letter} = (√${letter})²$, у чисельнику різниця квадратів`,
      solution: [`$(√${letter} − ${k})(√${letter} + ${k})/(${conjugate}) = ${answer}$`],
      answer: expression(answer, { letters: [letter], traps: [[conjugate, WRONG_FACTOR_LEFT]] }),
    };
  }
  return {
    prompt: "Скороти дріб",
    question: `$(${letter} ${signOf(sign)} ${2 * k}√${letter} + ${k * k})/(${answer})$`,
    hint: "У чисельнику квадрат двочлена",
    solution: [`$(${answer})²/(${answer}) = ${answer}$`],
    answer: expression(answer, { letters: [letter] }),
  };
}
function takeOutLetter(): Draft {
  const [s, k] = [pick([2, 3, 5, 6, 7]), randomInt(2, 5)];
  const answer = `${k}a√(${s}a)`;
  return {
    prompt: TAKE_OUT,
    question: `$√(${s * k * k}a³)$`,
    condition: "$a ≥ 0$",
    hint: `$a³ = a²·a$, а $${s * k * k} = ${k * k}·${s}$`,
    solution: [`$√(${k * k}a²·${s}a) = ${answer}$`],
    answer: expression(answer, { letters: ["a"] }),
  };
}
function addLetterRoots(): Draft {
  const { a, b, c } = until(() => {
    const t = { a: randomInt(2, 7), b: randomInt(2, 7), c: randomInt(1, 6) };
    return t.a + t.b - t.c < 2 ? null : t;
  });
  const last = `${c === 1 ? "" : c}√a`;
  const answer = `${a + b - c}√a`;
  return {
    prompt: "Спрости вираз",
    question: `$√(${a * a}a) + √(${b * b}a) − ${last}$`,
    condition: "$a ≥ 0$",
    hint: "Винеси числові множники з-під коренів",
    solution: [`$${a}√a + ${b}√a − ${last} = ${answer}$`],
    answer: expression(answer, { letters: ["a"] }),
  };
}

/* ---------- тренажер ---------- */

const sections: Record<string, Section> = {
  fn: {
    label: "Функція y = x²",
    title: "Функція y = x²",
    rules: [
      "Графік — парабола з вершиною в точці (0; 0), вітки вгору",
      "$y ≥ 0$ при всіх x",
      "Протилежним значенням x відповідає те саме y",
      "При $x ≥ 0$ функція зростає, при $x ≤ 0$ спадає",
    ],
    examples: [
      "$y = x²$, $x = −3$",
      "Чи належить A(−4; 16) графіку; $y = 0,25$",
      "$x² = x + 2$ за графіком",
      "найбільше і найменше значення на [−3; 2]",
    ],
    tasks: {
      1: [squareFromGraph, squareOf, argumentsFromGraph],
      2: [isPointOnParabola, argumentsOfDecimal, compareSquares],
      3: [solveByGraph, countRoots],
      4: [rangeOnSegment, piecewise, secondIntersection],
    },
  },
  root: {
    label: "Квадратні корені",
    title: "Квадратні корені",
    rules: [
      "$√a = b$, якщо $b ≥ 0$ і $b² = a$",
      "$(√a)² = a$ при $a ≥ 0$",
      "$x² = a$: при $a > 0$ два корені $√a$ і $−√a$, при $a = 0$ один, при $a < 0$ немає",
      "$√a$ має зміст лише при $a ≥ 0$",
    ],
    examples: [
      "$√49$, $x² = 16$, $(√5)²$",
      "$√(0,64)$, $3√16 − 2$, $x² = 7$",
      "$√(2_1/4)$, $(−2√3)²$, $√x = 5$",
      "$√(x − 3) = 4$, $(x − 2)² = 25$",
    ],
    tasks: {
      1: [rootOfSquare, squareEquation, squareOfRoot],
      2: [rootOfDecimal, rootInSum, irrationalRoots, noRootsEquation],
      3: [rootOfMixed, squareOfMultiple, betweenIntegers, rootEquation],
      4: [shiftedRootEquation, shiftedSquareEquation, domainOfRoot, differenceOfRootSquares],
    },
  },
  prop: {
    label: "Властивості",
    title: "Властивості кореня",
    rules: [
      "$√(ab) = √a·√b$ при $a ≥ 0$, $b ≥ 0$",
      "$√(a/b) = √a/√b$ при $a ≥ 0$, $b > 0$",
      "$√(a²)$ = |a|",
      "$√(a⁴) = a²$",
    ],
    examples: [
      "$√(16·25)$, $√(4/49)$, $√((−5)²)$",
      "$√2·√18$, $√75/√3$, $√(3⁴)$",
      "$√(13² − 12²)$, $√(16a²)$, якщо $a < 0$",
      "$√((√5 − 3)²)$, $√(x² − 6x + 9)$",
    ],
    tasks: {
      1: [rootOfProduct, rootOfFraction, rootOfSignedSquare],
      2: [productOfRoots, quotientOfRoots, rootOfPower],
      3: [rootOfDifferenceOfSquares, rootOfFactoredProduct, rootOfLetterSquare, rootOfFourthPower],
      4: [rootOfIrrationalSquare, rootOfTrinomial, rootOfTwoLetters, productOverRoot],
    },
  },
  tr: {
    label: "Перетворення",
    title: "Перетворення виразів",
    rules: [
      "Винести множник: $√(a²b) = a√b$ при $a ≥ 0$",
      "Внести множник: $a√b = √(a²b)$ при $a ≥ 0$",
      "Подібні: $m√a + n√a = (m + n)√a$",
      "Знаменник $√a$: домнож на $√a$",
      "Знаменник $√a − √b$: домнож на $√a + √b$",
    ],
    examples: [
      "$√12$, $3√5 + 4√5$",
      "$√8 + √18$, $6/√3$",
      "$(√3 + 2)²$, $(x² − 3)/(x + √3)$",
      "$4/(√7 − √3)$, $√(7 + 4√3)$",
    ],
    tasks: {
      1: [takeOut, addLikeRoots],
      2: [bringIn, addRoots, rationalizeRoot],
      3: [conjugateProduct, squareOfSum, threeRoots, compareRoots, reduceBySquares],
      4: [rationalizeDifference, nestedRoot, reduceByRoots, takeOutLetter, addLetterRoots],
    },
  },
};

export default sectionTrainer(
  {
    storageKey: "koreni-v1",
    grade: 8,
    subject: "алгебра",
    title: "Функція y = x² і квадратні корені",
    intro:
      "Корінь вводь кнопкою √ або клавішею R: він охоплює наступне число, а суму під коренем бери в дужки. " +
      "Дріб — через /, степінь — x^2, кілька чисел — через крапку з комою.",
    defaultMode: "root",
  },
  {
    keypad: { columns: 6, keys: symbolKeys("789√+−456²·/123³()0,;", { enter: 2 }), keyboard: { r: "√", к: "√" } },
    maxLength: 36,
  },
  sections,
);
