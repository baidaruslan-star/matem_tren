import { num } from "./expression";
import { CIRCLE, linearText, PRODUCT, solveQuadratic, substitute, type CurveForm } from "./systems";
import type { Pair } from "./pairsAnswer";
import { chance, pick, randomInt, until } from "./random";

/** Текстові задачі, які розв'язують системою рівнянь. */

type System = [first: string, second: string];
export interface Problem {
  story: string;
  question: string;
  /** Що позначено буквами: "x і y — шукані числа" */
  unknowns: string;
  equations: System;
  values: Pair;
  /** Відповідь: одне число або обидва */
  answer: number | Pair;
  /** Числа, які легко сплутати з відповіддю */
  traps?: [value: number, message: string][];
  solution: string[];
}
/** Задача, до якої є три неправильні системи */
export interface ModelProblem extends Problem {
  wrongSystems: System[];
}

const bySubstitution = (a: number, b: number, c: number, form: CurveForm, k: number) => substitute([a, b, c], form, k).solution;
/** Два числа, перше більше */
const descending = (min: number, max: number): Pair =>
  until(() => {
    const [x, y] = [randomInt(min, max), randomInt(min, max)];
    return x > y ? [x, y] : null;
  });
const times = (k: number, variable: string) => `${k === 1 ? "" : k}${variable}`;

/* ---------- числа ---------- */

export function sumAndProduct(): ModelProblem {
  const [x, y] = descending(2, 15);
  const [s, p] = [x + y, x * y];
  return {
    story: `Сума двох чисел дорівнює ${s}, а їхній добуток ${p}.`,
    question: "Знайди ці числа",
    unknowns: "x і y — шукані числа",
    equations: [`x + y = ${s}`, `xy = ${p}`],
    values: [x, y],
    answer: [x, y],
    wrongSystems: [[`x − y = ${s}`, `xy = ${p}`], [`x + y = ${p}`, `xy = ${s}`], [`x + y = ${s}`, `x/y = ${p}`]],
    solution: bySubstitution(1, 1, s, PRODUCT, p),
  };
}
export function differenceAndProduct(): ModelProblem {
  const [x, y] = descending(2, 15);
  const [d, p] = [x - y, x * y];
  return {
    story: `Одне натуральне число на ${d} більше за друге, а їхній добуток дорівнює ${p}.`,
    question: "Знайди ці числа",
    unknowns: "x — більше число, y — менше",
    equations: [`x − y = ${d}`, `xy = ${p}`],
    values: [x, y],
    answer: [x, y],
    wrongSystems: [
      [`y − x = ${d}`, `xy = ${p}`],
      [`x + y = ${d}`, `xy = ${p}`],
      d === 1 ? [`x − y = ${p}`, `xy = ${d}`] : [`x = ${d}y`, `xy = ${p}`],
    ],
    solution: bySubstitution(1, -1, d, PRODUCT, p),
  };
}
export function sumAndSquares(): ModelProblem {
  const [x, y] = descending(1, 12);
  const [s, squares] = [x + y, x * x + y * y];
  return {
    story: `Сума двох натуральних чисел дорівнює ${s}, а сума їхніх квадратів ${squares}.`,
    question: "Знайди ці числа",
    unknowns: "x і y — шукані числа",
    equations: [`x + y = ${s}`, `x² + y² = ${squares}`],
    values: [x, y],
    answer: [x, y],
    wrongSystems: [
      [`x + y = ${s}`, `(x + y)² = ${squares}`],
      [`x + y = ${s}`, `2x + 2y = ${squares}`],
      [`x² + y² = ${s}`, `x + y = ${squares}`],
    ],
    solution: bySubstitution(1, 1, s, CIRCLE, squares),
  };
}
export function differenceOfSquares(): Problem {
  const [x, y] = descending(2, 14);
  const [d, squares] = [x - y, x * x - y * y];
  return {
    story: `Різниця двох натуральних чисел дорівнює ${d}, а різниця їхніх квадратів ${squares}.`,
    question: "Знайди ці числа",
    unknowns: "x — більше число, y — менше",
    equations: [`x − y = ${d}`, `x² − y² = ${squares}`],
    values: [x, y],
    answer: [x, y],
    solution: [
      `$(x − y)(x + y) = ${squares}$, тому $x + y = ${x + y}$`,
      `Додаємо: $2x = ${2 * x}$, $x = ${x}$, $y = ${y}$`,
    ],
  };
}
export function digitsOfNumber(): ModelProblem {
  const [x, y] = until((): Pair | null => {
    const digits: Pair = [randomInt(1, 9), randomInt(1, 9)];
    return digits[0] === digits[1] ? null : digits;
  });
  const isDecreasing = x > y;
  const p = x * y;
  const d = 9 * Math.abs(x - y);
  const minus = (first: string, second: string) => `(${first}) − (${second}) = ${d}`;
  /** Різниця, у якій число з більшою цифрою десятків стоїть першим */
  const inOrder = (first: string, second: string) => (isDecreasing ? minus(first, second) : minus(second, first));
  const [number, swapped] = ["10x + y", "10y + x"];
  return {
    story: `Добуток цифр двоцифрового числа дорівнює ${p}. Якщо поміняти цифри місцями, число ${isDecreasing ? "зменшиться" : "збільшиться"} на ${d}.`,
    question: "Знайди це число",
    unknowns: "x — цифра десятків, y — цифра одиниць",
    equations: [`xy = ${p}`, inOrder(number, swapped)],
    values: [x, y],
    answer: 10 * x + y,
    traps: [[10 * y + x, "Перевір, яке з двох чисел більше"], [p, "Це добуток цифр"]],
    wrongSystems: [
      [`xy = ${p}`, inOrder("x + y", "y + x")],
      [`xy = ${p}`, inOrder(swapped, number)],
      [`x + y = ${p}`, inOrder(number, swapped)],
    ],
    solution: [
      `Друге рівняння: $${isDecreasing ? "9x − 9y" : "9y − 9x"} = ${d}$, тобто $x − y = ${num(x - y)}$`,
      ...bySubstitution(1, -1, x - y, PRODUCT, p),
      `Цифри $x = ${x}$, $y = ${y}$, число ${10 * x + y}`,
    ],
  };
}

/* ---------- геометрія ---------- */

export function rectangle(): ModelProblem {
  const [x, y] = descending(3, 18);
  const [perimeter, area] = [2 * (x + y), x * y];
  const isPlot = chance(0.5);
  return {
    story: isPlot
      ? `Прямокутну ділянку площею ${area} м² обнесли огорожею завдовжки ${perimeter} м.`
      : `Периметр прямокутника ${perimeter} см, а його площа ${area} см².`,
    question: `Знайди сторони (у ${isPlot ? "метрах" : "сантиметрах"})`,
    unknowns: "x і y — сторони прямокутника",
    equations: [`2(x + y) = ${perimeter}`, `xy = ${area}`],
    values: [x, y],
    answer: [x, y],
    wrongSystems: [
      [`x + y = ${perimeter}`, `xy = ${area}`],
      [`2(x + y) = ${area}`, `xy = ${perimeter}`],
      [`2(x + y) = ${perimeter}`, `2xy = ${area}`],
    ],
    solution: [`$x + y = ${x + y}$`, ...bySubstitution(1, 1, x + y, PRODUCT, area)],
  };
}
const TRIANGLES = [
  [3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17], [12, 16, 20], [15, 20, 25], [10, 24, 26], [20, 21, 29],
] as const;
export function diagonal(): ModelProblem {
  const [y, x, c] = pick(TRIANGLES);
  const perimeter = 2 * (x + y);
  return {
    story: `Діагональ прямокутника ${c} см, а його периметр ${perimeter} см.`,
    question: "Знайди сторони (у сантиметрах)",
    unknowns: "x і y — сторони прямокутника",
    equations: [`2(x + y) = ${perimeter}`, `x² + y² = ${c * c}`],
    values: [x, y],
    answer: [x, y],
    wrongSystems: [
      [`2(x + y) = ${perimeter}`, `x² + y² = ${c}`],
      [`x + y = ${perimeter}`, `x² + y² = ${c * c}`],
      [`2(x + y) = ${perimeter}`, `x + y = ${c}`],
    ],
    solution: [`$x + y = ${x + y}$`, ...bySubstitution(1, 1, x + y, CIRCLE, c * c)],
  };
}
export function rightTriangle(): ModelProblem {
  const [y, x, c] = pick(TRIANGLES);
  const d = x - y;
  return {
    story: `Гіпотенуза прямокутного трикутника ${c} см, а один із катетів на ${d} см довший за другий.`,
    question: "Знайди катети (у сантиметрах)",
    unknowns: "x — довший катет, y — коротший",
    equations: [`x − y = ${d}`, `x² + y² = ${c * c}`],
    values: [x, y],
    answer: [x, y],
    wrongSystems: [
      [`x − y = ${d}`, `x² + y² = ${c}`],
      [`x − y = ${d}`, `x² − y² = ${c * c}`],
      [`x + y = ${d}`, `x² + y² = ${c * c}`],
    ],
    solution: bySubstitution(1, -1, d, CIRCLE, c * c),
  };
}

/* ---------- рух ---------- */

export function crossroads(): Problem {
  const [y, x, c] = pick(TRIANGLES.slice(0, 7));
  const d = x - y;
  return {
    story: `З перехрестя одночасно виїхали два велосипедисти: один на північ, другий на схід. Через годину відстань між ними була ${c} км. Швидкість першого на ${d} км/год більша.`,
    question: "Знайди швидкість першого (у км/год)",
    unknowns: "x км/год — швидкість першого, y км/год — другого",
    equations: [`x − y = ${d}`, `x² + y² = ${c * c}`],
    values: [x, y],
    answer: x,
    traps: [[y, "Це швидкість другого велосипедиста"]],
    solution: [
      `Напрямки перпендикулярні, тому за теоремою Піфагора $x² + y² = ${c}²$`,
      ...bySubstitution(1, -1, d, CIRCLE, c * c),
    ],
  };
}
export function boatOnRiver(): ModelProblem {
  const [x, y, a, b] = [randomInt(8, 24), randomInt(1, 4), randomInt(2, 4), randomInt(2, 5)];
  const [down, up] = [a * (x + y), b * (x - y)];
  return {
    story: `Човен пройшов ${down} км за течією за ${a} год і ${up} км проти течії за ${b} год.`,
    question: "Знайди власну швидкість човна (у км/год)",
    unknowns: "x км/год — власна швидкість човна, y км/год — швидкість течії",
    equations: [`${a}(x + y) = ${down}`, `${b}(x − y) = ${up}`],
    values: [x, y],
    answer: x,
    traps: [[y, "Це швидкість течії"], [x + y, "Це швидкість за течією"]],
    wrongSystems: [
      [`${a}(x − y) = ${down}`, `${b}(x + y) = ${up}`],
      [`${a}x + y = ${down}`, `${b}x − y = ${up}`],
      [`${b}(x + y) = ${down}`, `${a}(x − y) = ${up}`],
    ],
    solution: [`$x + y = ${x + y}$, $x − y = ${x - y}$`, `Додаємо: $2x = ${2 * x}$, $x = ${x}$, $y = ${y}$`],
  };
}

interface Trip {
  distance: number;
  slow: number;
  fast: number;
  /** Різниця часу в півгодинах */
  halfHours: number;
}
const range = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const TRIPS: Trip[] = range(8, 20).flatMap((slow) =>
  range(slow + 1, slow + 8).flatMap((fast) =>
    range(12, 80)
      .map((distance) => ({ distance, slow, fast, halfHours: (2 * distance * (fast - slow)) / (fast * slow) }))
      .filter(({ distance, halfHours }) => [1, 2, 4].includes(halfHours) && distance > slow),
  ),
);
/** Різниця часу як число в рівнянні і як слова в умові */
const delay = (halfHours: number) =>
  halfHours === 1 ? { value: "1/2", words: "30 хв" } : { value: num(halfHours / 2), words: `${halfHours / 2} год` };
/** Рівняння відстань/y − відстань/(y + d) = різниця часу */
const tripSolution = ({ distance, slow, fast, halfHours }: Trip) => {
  const d = fast - slow;
  return [
    `$x = y + ${d}$, тому $${distance}/y − ${distance}/(y + ${d}) = ${delay(halfHours).value}$`,
    ...solveQuadratic(halfHours, halfHours * d, -2 * distance * d, "y").solution,
  ];
};

export function twoCyclists(): ModelProblem {
  const trip = pick(TRIPS);
  const { distance, slow, fast, halfHours } = trip;
  const d = fast - slow;
  const { value, words } = delay(halfHours);
  const inverse = `${distance}/y − ${distance}/x = ${value}`;
  return {
    story: `Два велосипедисти одночасно виїхали з міста в село, відстань до якого ${distance} км. Швидкість першого на ${d} км/год більша, тому він приїхав на ${words} раніше.`,
    question: "Знайди швидкість першого (у км/год)",
    unknowns: "x км/год — швидкість першого, y км/год — другого",
    equations: [`x − y = ${d}`, inverse],
    values: [fast, slow],
    answer: fast,
    traps: [[slow, "Це швидкість другого велосипедиста"]],
    wrongSystems: [
      [`x − y = ${d}`, `${distance}/x − ${distance}/y = ${value}`],
      [`x − y = ${d}`, `${distance}x − ${distance}y = ${value}`],
      [`y − x = ${d}`, inverse],
    ],
    solution: [...tripSolution(trip), `Швидкість додатна: $y = ${slow}$, $x = ${fast}$`],
  };
}
export function busAndCar(): Problem {
  const trip = until((): Trip | null => {
    const { distance, slow, fast, halfHours } = pick(TRIPS);
    const k = pick([2, 3, 4, 5]);
    return slow * k < 30 || fast * k > 90 ? null : { distance: distance * k, slow: slow * k, fast: fast * k, halfHours };
  });
  const { distance, slow, fast, halfHours } = trip;
  const d = fast - slow;
  const { value, words } = delay(halfHours);
  return {
    story: `Автобус і автомобіль одночасно виїхали з одного міста в інше, відстань між якими ${distance} км. Автомобіль їхав на ${d} км/год швидше і прибув на ${words} раніше.`,
    question: "Знайди швидкість автобуса (у км/год)",
    unknowns: "x км/год — швидкість автомобіля, y км/год — автобуса",
    equations: [`x − y = ${d}`, `${distance}/y − ${distance}/x = ${value}`],
    values: [fast, slow],
    answer: slow,
    traps: [[fast, "Це швидкість автомобіля"]],
    solution: [...tripSolution(trip), `Швидкість додатна: $y = ${slow}$`],
  };
}

/* ---------- робота, місця, гроші ---------- */

export function rowsInHall(): ModelProblem {
  const y = randomInt(8, 20);
  const d = randomInt(2, 8);
  const x = y + d;
  const places = x * y;
  return {
    story: `У залі ${places} місць, у всіх рядах місць порівну. Рядів на ${d} менше, ніж місць у ряду.`,
    question: "Скільки рядів у залі?",
    unknowns: "x — кількість місць у ряду, y — кількість рядів",
    equations: [`x − y = ${d}`, `xy = ${places}`],
    values: [x, y],
    answer: y,
    traps: [[x, "Це кількість місць у ряду"]],
    wrongSystems: [
      [`y − x = ${d}`, `xy = ${places}`],
      [`x − y = ${d}`, `x + y = ${places}`],
      [`x + y = ${d}`, `xy = ${places}`],
    ],
    solution: bySubstitution(1, -1, d, PRODUCT, places),
  };
}

/** Час першого, час другого, час разом — цілі числа */
const JOINT_WORK = range(3, 24).flatMap((x) =>
  range(x + 1, 36)
    .map((y) => [x, y, (x * y) / (x + y)] as const)
    .filter(([, , together]) => Number.isInteger(together)),
);
export function jointWork(): ModelProblem {
  const [x, y, together] = pick(JOINT_WORK);
  const d = y - x;
  const HOURS = { unit: "год", inUnits: "у годинах" };
  const DAYS = { unit: "дн.", inUnits: "у днях" };
  const { both, first, action, second, unit, inUnits } = pick([
    { both: "Два майстри, працюючи разом, виконують замовлення", first: "Перший майстер", action: "виконає його", second: "другий", ...HOURS },
    { both: "Дві труби, відкриті разом, наповнюють басейн", first: "Перша труба", action: "наповнить його", second: "друга", ...HOURS },
    { both: "Дві бригади разом ремонтують дорогу", first: "Перша бригада", action: "відремонтує її", second: "друга", ...DAYS },
  ]);
  const alone = `${first} ${first === "Перший майстер" ? "сам" : "сама"} ${action} на ${d} ${unit} швидше, ніж ${second}.`;
  const [sum, difference] = [`1/x + 1/y = 1/${together}`, `y − x = ${d}`];
  return {
    story: `${both} за ${together} ${unit.replace(".", "")}. ${alone}`,
    question: `За який час (${inUnits}) упорається ${first.toLowerCase()}?`,
    unknowns: `x ${unit} — час першого виконавця, y ${unit} — другого`,
    equations: [sum, difference],
    values: [x, y],
    answer: x,
    traps: [[y, "Це час другого виконавця"]],
    wrongSystems: [[`x + y = ${together}`, difference], [`1/x + 1/y = ${together}`, difference], [sum, `x − y = ${d}`]],
    solution: [
      "Уся робота — 1, за одиницю часу виконують $1/x$ і $1/y$",
      `$y = x + ${d}$, тому $1/x + 1/(x + ${d}) = 1/${together}$`,
      ...solveQuadratic(1, d - 2 * together, -d * together).solution,
      `Час додатний: $x = ${x}$`,
    ],
  };
}

export function notebooksAndPens(): ModelProblem {
  const [x, y, [a, b], [c, d]] = until(() => {
    const prices = [randomInt(8, 30), randomInt(5, 25)] as const;
    const first = pick([[2, 3], [3, 2], [4, 1], [1, 4], [3, 4]] as const);
    const second = pick([[1, 1], [2, 1], [1, 2], [5, 2]] as const);
    return first[0] * second[1] === first[1] * second[0] || prices[0] === prices[1] ? null : ([...prices, first, second] as const);
  });
  const [s, t] = [a * x + b * y, c * x + d * y];
  const D = a * d - b * c;
  const system = (first: [number, number], total1: number, second: [number, number], total2: number): System => [
    `${linearText(...first)} = ${total1}`,
    `${linearText(...second)} = ${total2}`,
  ];
  const scaling = `Перше множимо на ${d}, друге на ${b}: $${linearText(a * d, b * d)} = ${s * d}$ і $${linearText(c * b, d * b)} = ${t * b}$`;
  return {
    story: `Зошити коштують однаково, ручки теж. За набір «${a} зош. і ${b} руч.» заплатили ${s} грн, а за набір «${c} зош. і ${d} руч.» — ${t} грн.`,
    question: "Скільки гривень коштує один зошит?",
    unknowns: "x грн — ціна зошита, y грн — ціна ручки",
    equations: system([a, b], s, [c, d], t),
    values: [x, y],
    answer: x,
    traps: [[y, "Це ціна ручки"]],
    wrongSystems: [system([b, a], s, [d, c], t), system([a, c], s, [b, d], t), system([a, b], t, [c, d], s)],
    solution: [
      ...(b !== 1 || d !== 1 ? [scaling] : []),
      `Віднімаємо: $${linearText(D, 0)} = ${num(D * x)}$, $x = ${x}$, $y = ${y}$`,
    ],
  };
}

interface Purchase {
  total: number;
  price: number;
  count: number;
  discount: number;
  extra: number;
}
const PURCHASES: Purchase[] = range(3, 20).flatMap((count) =>
  range(1, 6).flatMap((extra) =>
    range(20, 150, 5)
      .map((price) => ({ total: price * count, price, count, extra, discount: price - (price * count) / (count + extra) }))
      .filter(({ price, discount }) => Number.isInteger(discount) && price - discount >= 15 && discount <= 40),
  ),
);
export function cheaperPurchase(): Problem {
  const { total, price, count, discount: d, extra: n } = pick(PURCHASES);
  const goods = pick(["однакових книжок", "однакових м'ячів", "однакових наборів фарб"]);
  const difference = `${times(n, "x")} − ${times(d, "y")}`;
  return {
    story: `За ${total} грн купили кілька ${goods}. Якби одна штука коштувала на ${d} грн менше, за ті самі гроші купили б на ${n} шт. більше.`,
    question: "Скільки штук купили?",
    unknowns: "x грн — ціна однієї штуки, y — кількість",
    equations: [`xy = ${total}`, `(x − ${d})(y + ${n}) = ${total}`],
    values: [price, count],
    answer: count,
    traps: [[price, "Це ціна однієї штуки"], [count + n, "Стільки купили б за меншою ціною"]],
    solution: [
      `Розкриваємо дужки: $xy + ${difference} − ${n * d} = ${total}$, тому $${difference} = ${n * d}$`,
      `Підставляємо $x = ${total}/y$ і множимо на y:`,
      ...solveQuadratic(d, n * d, -n * total, "y").solution,
      `Кількість додатна: $y = ${count}$, $x = ${price}$`,
    ],
  };
}
