import { num, plus, ratio, signOf, times } from "../core/expression";
import { choice, number, numbers, sectionTrainer, type Draft, type Section, type Trap } from "../core/expressionTask";
import {
  ALL, editInterval, end, FLIPPED, inequalityText, integersIn, INTERVAL_KEYBOARD, intersect, interval, intervalText,
  isAll, randomSign, ray, type End, type Interval, type Sign,
} from "../core/interval";
import { intervalAnswer } from "../core/intervalAnswer";
import { IntervalLine } from "../core/IntervalLine";
import { symbolKeys, withoutPowers } from "../core/keypads";
import { gcd, lcm, relation } from "../core/numbers";
import { chance, pick, randomInt, randomNonZero, until } from "../core/random";

/* ---------- числові нерівності ---------- */

const RELATIONS = ["<", "=", ">"];
const STRICT = ["<", ">"];
const COMPARE_NUMBERS = "Порівняй числа";
const COMPARE_FOR_ANY_X = "Порівняй вирази для будь-якого x";

function compareIntegers(): Draft {
  const a = -randomInt(1, 20);
  const b = until(() => {
    const n = pick([-randomInt(1, 20), randomInt(0, 9)]);
    return n === a ? null : n;
  });
  const [x, y] = chance(0.5) ? [a, b] : [b, a];
  const sign = relation(x, y);
  return {
    prompt: COMPARE_NUMBERS,
    question: `$${num(x)}$ … $${num(y)}$`,
    hint: "На числовій прямій більше число лежить праворуч",
    solution: [`$${num(x)} ${sign} ${num(y)}$`],
    answer: choice(RELATIONS, sign),
  };
}
function compareByDifference(): Draft {
  const d = pick([-1, 1]) * randomInt(1, 12);
  const sign = relation(d, 0);
  return {
    prompt: "Порівняй a і b, якщо відома їхня різниця",
    question: `$a − b = ${num(d)}$`,
    hint: "Якщо різниця додатна, перше число більше",
    solution: [`$a − b ${sign} 0$, тому $a ${sign} b$`],
    answer: choice(STRICT, sign),
  };
}
function compareLikeFractions(): Draft {
  const q = randomInt(3, 12);
  const [a, b] = until(() => {
    const [first, second] = [randomInt(1, q - 1), randomInt(1, q - 1)];
    return first === second ? null : [first, second];
  }) as [number, number];
  const minus = pick(["", "−"]);
  const sign = minus ? relation(b, a) : relation(a, b);
  const [first, second] = [`${minus}${a}/${q}`, `${minus}${b}/${q}`];
  return {
    prompt: COMPARE_NUMBERS,
    question: `$${first}$ … $${second}$`,
    hint: "Знаменники однакові. Зверни увагу на знаки",
    solution: [`$${first} ${sign} ${second}$`],
    answer: choice(RELATIONS, sign),
  };
}

function compareFractions(): Draft {
  const { a, b, c, d } = until(() => {
    const top1 = randomInt(1, 8);
    const bottom1 = randomInt(top1 + 1, 11);
    const top2 = randomInt(1, 8);
    const bottom2 = randomInt(top2 + 1, 11);
    const isGood = bottom1 !== bottom2 && gcd(top1, bottom1) === 1 && gcd(top2, bottom2) === 1;
    return isGood ? { a: top1, b: bottom1, c: top2, d: bottom2 } : null;
  });
  const minus = pick(["", "−"]);
  const common = lcm(b, d);
  const [x, y] = [(a * common) / b, (c * common) / d];
  const sign = minus ? relation(y, x) : relation(x, y);
  const [first, second] = [`${minus}${a}/${b}`, `${minus}${c}/${d}`];
  return {
    prompt: COMPARE_NUMBERS,
    question: `$${first}$ … $${second}$`,
    hint: "Зведи дроби до спільного знаменника",
    solution: [
      `$${first} = ${minus}${x}/${common}$, $${second} = ${minus}${y}/${common}$`,
      `$${first} ${sign} ${second}$`,
    ],
    answer: choice(RELATIONS, sign),
  };
}
function compareWithDecimal(): Draft {
  const [a, b] = pick([[1, 4], [3, 4], [2, 5], [3, 5], [1, 8], [5, 8], [7, 8], [1, 2], [3, 20]] as const);
  const decimal = Number((a / b + pick([0, 0.1, -0.05, 0.02, -0.1])).toFixed(3));
  const sign = relation(a / b, decimal);
  return {
    prompt: COMPARE_NUMBERS,
    question: `$${a}/${b}$ … $${num(decimal)}$`,
    hint: "Запиши дріб десятковим",
    solution: [`$${a}/${b} = ${num(a / b)}$`, `$${num(a / b)} ${sign} ${num(decimal)}$`],
    answer: choice(RELATIONS, sign),
  };
}
function compareByEquality(): Draft {
  const d = randomNonZero(-9, 9);
  const sign = relation(d, 0);
  return {
    prompt: "Порівняй a і b",
    question: `$a = ${plus("b", d)}$`,
    hint: "Знайди різницю a − b",
    solution: [`$a − b = ${num(d)}$, тому $a ${sign} b$`],
    answer: choice(STRICT, sign),
  };
}

function compareSquareWithProduct(): Draft {
  const k = randomNonZero(-7, 7);
  const c = pick([0, 0, randomNonZero(-5, 5), k * k]);
  const sign = relation(k * k, c);
  const linear = `x² ${signOf(k)} ${2 * Math.abs(k)}x`;
  return {
    prompt: COMPARE_FOR_ANY_X,
    question: `$(${plus("x", k)})²$ … $${plus(`x(${plus("x", 2 * k)})`, c)}$`,
    hint: "Знайди різницю виразів і визнач її знак",
    solution: [
      `$(${plus("x", k)})² = ${linear} + ${k * k}$, а другий вираз $${plus(linear, c)}$`,
      `Різниця дорівнює $${num(k * k - c)}$, тому знак ${sign}`,
    ],
    answer: choice(RELATIONS, sign),
  };
}
function compareProducts(): Draft {
  const { a, b, c, d } = until(() => {
    const [first, second, third] = [randomNonZero(-6, 6), randomNonZero(-6, 6), randomNonZero(-6, 6)];
    const fourth = first + second - third;
    return !fourth || fourth === first || fourth === second ? null : { a: first, b: second, c: third, d: fourth };
  });
  const sum = a + b;
  const start = `x²${sum ? ` ${signOf(sum)} ${times(Math.abs(sum))}` : ""}`;
  const brackets = (p: number, q: number) => `(${plus("x", p)})(${plus("x", q)})`;
  return {
    prompt: COMPARE_FOR_ANY_X,
    question: `$${brackets(a, b)}$ … $${brackets(c, d)}$`,
    hint: "Розкрий дужки і знайди різницю",
    solution: [
      `Перший: $${plus(start, a * b)}$, другий: $${plus(start, c * d)}$`,
      `Різниця дорівнює $${num(a * b - c * d)}$`,
    ],
    answer: choice(RELATIONS, relation(a * b, c * d)),
  };
}

function signForAllValues(): Draft {
  const [k, m, kind] = [randomInt(1, 9), randomInt(1, 9), randomInt(0, 4)];
  const square = k * k;
  const variants: [question: string, sign: Sign, hint: string, solution: string[]][] = [
    [
      `$a² + ${square}$ … $${2 * k}a$`, "≥", "Перенеси все ліворуч і виділи квадрат",
      [`Різниця: $a² − ${2 * k}a + ${square} = (a − ${k})² ≥ 0$`, `Рівність буде при $a = ${k}$, тому знак ≥`],
    ],
    [
      `$x² + ${2 * k}x + ${square + m}$ … $0$`, ">", "Виділи квадрат двочлена",
      [`$(x + ${k})² + ${m} ≥ ${m}$`, "Вираз завжди додатний, тому знак >"],
    ],
    [
      `$${2 * k}x − x²$ … $${square}$`, "≤", "Знайди різницю лівої і правої частин",
      [`Різниця: $−(x − ${k})² ≤ 0$`, `Рівність буде при $x = ${k}$, тому знак ≤`],
    ],
    [
      "$(a + b)²$ … $4ab$", "≥", "Знайди різницю і згорни її в квадрат",
      ["Різниця: $a² − 2ab + b² = (a − b)² ≥ 0$", "Рівність буде при $a = b$, тому знак ≥"],
    ],
    [
      `$−x² + ${2 * k}x$ … $${square + m}$`, "<", "Знайди різницю і виділи квадрат",
      [`Різниця: $−(x − ${k})² − ${m}$`, "Вона завжди від'ємна, тому знак <"],
    ],
  ];
  const [question, sign, hint, solution] = variants[kind]!;
  return {
    prompt: "Який знак робить нерівність правильною для всіх значень змінних? Обери найточніший",
    question,
    hint,
    solution,
    answer: choice([">", "≥", "<", "≤"], sign),
  };
}

/* ---------- властивості нерівностей ---------- */

const randomStrict = () => pick<Sign>(["<", ">"]);
const known = (sign: Sign) => `Відомо, що a ${sign} b. Порівняй`;
/** Знак після множення на k */
const afterMultiplying = (sign: Sign, k: number) => (k < 0 ? FLIPPED[sign] : sign);

function addNumber(): Draft {
  const [sign, k] = [randomStrict(), randomNonZero(-12, 12)];
  const [first, second] = [plus("a", k), plus("b", k)];
  return {
    prompt: known(sign),
    question: `$${first}$ … $${second}$`,
    hint: "До обох частин додали те саме число",
    solution: [
      "Якщо до обох частин додати одне й те саме число, знак не змінюється",
      `$${first} ${sign} ${second}$`,
    ],
    answer: choice(STRICT, sign),
  };
}
function multiplyByPositive(): Draft {
  const [sign, k] = [randomStrict(), randomInt(2, 12)];
  const [first, second] = chance(0.5) ? [`${k}a`, `${k}b`] : [`a/${k}`, `b/${k}`];
  return {
    prompt: known(sign),
    question: `$${first}$ … $${second}$`,
    hint: "Множимо чи ділимо на додатне число?",
    solution: ["При множенні або діленні на додатне число знак не змінюється", `$${first} ${sign} ${second}$`],
    answer: choice(STRICT, sign),
  };
}

function multiplyByNegative(): Draft {
  const [sign, k] = [randomStrict(), randomInt(1, 9)];
  const isProduct = chance(0.6) || k === 1;
  const [first, second] = isProduct ? [times(-k, "a"), times(-k, "b")] : [`−a/${k}`, `−b/${k}`];
  const answer = FLIPPED[sign];
  return {
    prompt: known(sign),
    question: `$${first}$ … $${second}$`,
    hint: "Множимо на від'ємне число",
    solution: [
      "При множенні або діленні на від'ємне число знак змінюється на протилежний",
      `$${first} ${answer} ${second}$`,
    ],
    answer: choice(STRICT, answer),
  };
}
function multiplyAndAdd(): Draft {
  const [sign, k, b] = [randomStrict(), pick([-5, -4, -3, -2, 2, 3, 4, 5]), randomNonZero(-9, 9)];
  const answer = afterMultiplying(sign, k);
  const [first, second] = [times(k, "a"), times(k, "b")];
  return {
    prompt: known(sign),
    question: `$${plus(first, b)}$ … $${plus(second, b)}$`,
    hint: "Спочатку множення, потім додавання",
    solution: [`$${first} ${answer} ${second}$`, `$${plus(first, b)} ${answer} ${plus(second, b)}$`],
    answer: choice(STRICT, answer),
  };
}
function divideBoth(): Draft {
  const [sign, k] = [randomStrict(), pick([-6, -5, -3, -2, 2, 4, 7])];
  const answer = afterMultiplying(sign, k);
  return {
    prompt: "Порівняй a і b, якщо відомо, що",
    question: `$${times(k, "a")} ${sign} ${times(k, "b")}$`,
    hint: `Поділи обидві частини на ${num(k)}`,
    solution: [`Ділимо на ${num(k)}: знак ${k < 0 ? "змінюється" : "не змінюється"}`, `$a ${answer} b$`],
    answer: choice(STRICT, answer),
  };
}

interface Estimate {
  question: string;
  low: string;
  high: string;
  hint: string;
  solution: string[];
  traps?: Trap[];
}
const estimate = ({ question, low, high, hint, solution, traps }: Estimate): Draft => ({
  prompt: "Оціни значення виразу: запиши нижню і верхню межі через ;",
  question,
  layout: "words",
  hint,
  solution,
  answer: numbers([low, high], { traps, placeholder: "межі через ;" }),
});

function estimateLinear(): Draft {
  const p = randomInt(-5, 5);
  const q = p + randomInt(1, 5);
  const [k, m] = [pick([-5, -4, -3, -2, 2, 3, 4, 5]), pick([0, randomNonZero(-9, 9)])];
  const [low, high] = [Math.min(k * p, k * q), Math.max(k * p, k * q)];
  const expression = plus(times(k, "a"), m);
  return estimate({
    question: `$${expression}$, якщо $${num(p)} < a < ${num(q)}$`,
    low: num(low + m),
    high: num(high + m),
    hint: k < 0
      ? "Множення на від'ємне число міняє межі місцями"
      : "Помнож усі частини подвійної нерівності, потім додай число",
    solution: [
      `$${num(low)} < ${times(k, "a")} < ${num(high)}$`,
      ...(m ? [`$${num(low + m)} < ${expression} < ${num(high + m)}$`] : []),
    ],
    traps: m ? [[num(low), "Не забудь додати число до обох меж"]] : [],
  });
}
function estimateDifference(): Draft {
  const p = randomInt(-6, 6);
  const q = p + randomInt(1, 6);
  const m = randomNonZero(-9, 9);
  return estimate({
    question: `$${num(m)} − a$, якщо $${num(p)} < a < ${num(q)}$`,
    low: num(m - q),
    high: num(m - p),
    hint: "Спочатку оціни −a",
    solution: [`$${num(-q)} < −a < ${num(-p)}$`, `$${num(m - q)} < ${num(m)} − a < ${num(m - p)}$`],
    traps: [[num(m + p), "Перевір знак: перед a стоїть мінус"]],
  });
}

function estimateTwoLetters(): Draft {
  const p = randomInt(1, 8);
  const q = p + randomInt(1, 4);
  const r = randomInt(1, 8);
  const s = r + randomInt(1, 4);
  const [k, kind] = [pick([1, 1, 2, 3]), randomInt(0, 3)];
  const given = `якщо $${p} < a < ${q}$, $${r} < b < ${s}$`;
  const ka = times(k, "a");
  switch (kind) {
    case 0:
      return estimate({
        question: `$${ka} + b$, ${given}`,
        low: num(k * p + r),
        high: num(k * q + s),
        hint: "Почленно додай нерівності",
        solution: [
          ...(k > 1 ? [`$${k * p} < ${ka} < ${k * q}$`] : []),
          `$${k * p + r} < ${ka} + b < ${k * q + s}$`,
        ],
      });
    case 1:
      return estimate({
        question: `$${ka} − b$, ${given}`,
        low: num(k * p - s),
        high: num(k * q - r),
        hint: "Оціни −b, а потім додай нерівності",
        solution: [`$−${s} < −b < −${r}$`, `$${num(k * p - s)} < ${ka} − b < ${num(k * q - r)}$`],
        traps: [[num(k * p - r), "Нерівності не віднімають почленно: спочатку оціни −b"]],
      });
    case 2:
      return estimate({
        question: `$ab$, ${given}`,
        low: num(p * r),
        high: num(q * s),
        hint: "Нерівності з додатними частинами можна почленно перемножити",
        solution: [`$${p}·${r} < ab < ${q}·${s}$`, `$${p * r} < ab < ${q * s}$`],
      });
    default:
      return estimate({
        question: `$a/b$, ${given}`,
        low: ratio(p, s),
        high: ratio(q, r),
        hint: "Найменше значення дробу: найменший чисельник і найбільший знаменник",
        solution: [`$1/${s} < 1/b < 1/${r}$`, `$${ratio(p, s)} < a/b < ${ratio(q, r)}$`],
        traps: [[ratio(p, r), "Нерівності не ділять почленно: спочатку оціни $1/b$"]],
      });
  }
}

/* ---------- лінійні нерівності ---------- */

const SIGN_CHANGES = "Ділимо на від'ємне число, тому знак нерівності змінюється";

interface Inequality {
  text: string;
  /** null — розв'язків немає */
  solution: Interval | null;
  steps: string[];
}

/** kx sign c */
function solveSimple(k: number, c: number, sign: Sign): Pick<Inequality, "steps"> & { solution: Interval } {
  const bound = end(c, k);
  const finalSign = afterMultiplying(sign, k);
  return {
    solution: ray(finalSign, bound),
    steps: [
      ...(k !== 1 ? [`$${times(k)} ${sign} ${num(c)}$`] : []),
      ...(k < 0 ? [SIGN_CHANGES] : []),
      `$x ${finalSign} ${bound.text}$`,
    ],
  };
}

/* Випадкові нерівності; r — межа проміжку */
type Generator = (r: number) => Inequality & { solution: Interval };

const solved: Generator = (r) => {
  const sign = randomSign();
  return { text: `x ${sign} ${num(r)}`, solution: ray(sign, end(r)), steps: [] };
};
const shifted: Generator = (r) => {
  const [b, sign] = [randomNonZero(-9, 9), randomSign()];
  return { text: `${plus("x", b)} ${sign} ${num(r + b)}`, ...solveSimple(1, r, sign) };
};
const multiplied = (r: number, k: number) => {
  const sign = randomSign();
  const { solution, steps } = solveSimple(k, k * r, sign);
  return { text: `${times(k)} ${sign} ${num(k * r)}`, solution, steps: steps.slice(1) };
};
const linearWith = (r: number, k: number) => {
  const [b, sign] = [randomNonZero(-12, 12), randomSign()];
  return { text: `${plus(times(k), b)} ${sign} ${num(k * r + b)}`, ...solveSimple(k, k * r, sign) };
};
const linear: Generator = (r) => linearWith(r, randomNonZero(-7, 7));
const xOnBothSides: Generator = (r) => {
  const [k, m] = until(() => {
    const [left, right] = [randomNonZero(-6, 8), randomNonZero(-6, 8)];
    return left === right ? null : [left, right];
  }) as [number, number];
  const [b, sign] = [randomNonZero(-12, 12), randomSign()];
  const c = (k - m) * r + b;
  const { solution, steps } = solveSimple(k - m, (k - m) * r, sign);
  return {
    text: `${plus(times(k), b)} ${sign} ${plus(times(m), c)}`,
    solution,
    steps: [`$${times(k)} ${signOf(-m)} ${times(Math.abs(m))} ${sign} ${num(c)} ${signOf(-b)} ${Math.abs(b)}$`, ...steps],
  };
};
const withBracket: Generator = (r) => {
  const [p, m] = until(() => {
    const [factor, right] = [pick([-4, -3, -2, 2, 3, 4, 5]), randomNonZero(-5, 7)];
    return factor === right ? null : [factor, right];
  }) as [number, number];
  const [a, sign] = [randomNonZero(-6, 6), randomSign()];
  const c = (p - m) * r + p * a;
  const { solution, steps } = solveSimple(p - m, (p - m) * r, sign);
  return {
    text: `${num(p)}(${plus("x", a)}) ${sign} ${plus(times(m), c)}`,
    solution,
    steps: [`$${plus(times(p), p * a)} ${sign} ${plus(times(m), c)}$`, ...steps],
  };
};
const withFractions = () =>
  until(() => {
    const [p, q] = pick([[2, 3], [3, 2], [2, 4], [4, 2], [3, 4], [4, 3], [2, 5], [5, 2], [3, 6], [6, 3]] as const);
    const common = lcm(p, q);
    const [direction, a, c, sign] = [pick([1, -1]), randomNonZero(-7, 7), randomInt(-3, 3), randomSign()];
    const [first, second] = [common / p, common / q];
    const k = first + direction * second;
    const right = c * common - direction * second * a;
    if (!k || Math.abs(right) > 40 || end(right, k).text.length > 5) return null;
    const { solution, steps } = solveSimple(k, right, sign);
    return {
      text: `x/${p} ${signOf(direction)} (${plus("x", a)})/${q} ${sign} ${num(c)}`,
      solution,
      common,
      steps: [
        `Помножимо на ${common}: $${times(first)} ${signOf(direction)} ${second === 1 ? "" : second}(${plus("x", a)}) ${sign} ${num(c * common)}$`,
        `$${plus(`${times(first)} ${signOf(direction)} ${times(second)}`, direction * second * a)} ${sign} ${num(c * common)}$`,
        ...steps,
      ],
    };
  });

const MESSAGES = {
  brackets: "Межі правильні, перевір дужки: строга нерівність — кругла, нестрога — квадратна",
  outside: "Підстав ще якесь число поза своїм проміжком",
  opposite: "Межа правильна, але напрям протилежний. Чи не ділили на від'ємне число?",
};
const answerWith = (answer: Interval | null, parts?: (Interval | null)[]) =>
  intervalAnswer({ answer, parts, messages: MESSAGES, canBeEmpty: true });

const COLLECT = "Перенеси доданки з x ліворуч, числа праворуч. Якщо ділиш на від'ємне число, зміни знак нерівності";

const inequalityTask = ({ text, solution, steps }: Inequality, hint = COLLECT, prompt = "Розв'яжи нерівність. Відповідь запиши проміжком"): Draft => ({
  prompt,
  question: `$${text}$`,
  hint,
  solution: [
    ...steps,
    ...(solution && !isAll(solution) ? [`Відповідь: ${intervalText(solution)}`] : []),
    ...(solution ? [<IntervalLine intervals={[solution]} />] : []),
  ],
  answer: answerWith(solution),
});

const solveShifted = () => inequalityTask(shifted(randomInt(-9, 9)), "Перенеси число праворуч зі зміненим знаком");
const solveMultiplied = () => inequalityTask(multiplied(randomInt(-8, 8), randomInt(2, 8)), "Поділи обидві частини на коефіцієнт при x");
const writeAsInterval = () =>
  inequalityTask(solved(randomInt(-9, 9)), "Строга нерівність — кругла дужка, нестрога — квадратна", "Запиши множину розв'язків проміжком");

const solveNegative = () => inequalityTask(multiplied(randomNonZero(-8, 8), -randomInt(1, 8)), SIGN_CHANGES);
const solveLinear = () => inequalityTask(linear(randomInt(-7, 7)));

const solveBothSides = () => inequalityTask(xOnBothSides(randomInt(-7, 7)));
const solveBracket = () => inequalityTask(withBracket(randomInt(-7, 7)), "Розкрий дужки, потім перенеси доданки");
function solveToFraction(): Draft {
  const { k, m, b, c } = until(() => {
    const t = { k: randomNonZero(-5, 8), m: randomNonZero(-5, 8), b: randomNonZero(-9, 9), c: randomNonZero(-9, 9) };
    const isWhole = t.k === t.m || (t.c - t.b) % (t.k - t.m) === 0;
    return isWhole || Math.abs(t.k - t.m) > 9 ? null : t;
  });
  const sign = randomSign();
  return inequalityTask(
    { text: `${plus(times(k), b)} ${sign} ${plus(times(m), c)}`, ...solveSimple(k - m, c - b, sign) },
    `${COLLECT}. Межа може бути дробом`,
  );
}

function solveFractions(): Draft {
  const inequality = withFractions();
  return inequalityTask(inequality, `Помнож обидві частини на спільний знаменник ${inequality.common}`);
}
function solveDegenerate(): Draft {
  const [p, a, sign, d] = [randomInt(2, 6), randomNonZero(-6, 6), randomSign(), pick([-3, -1, 0, 2, 5])];
  const c = p * a + d;
  const isTrue = { "<": 0 < d, ">": 0 > d, "≤": 0 <= d, "≥": 0 >= d }[sign];
  return inequalityTask(
    {
      text: `${p}(${plus("x", a)}) ${sign} ${plus(`${p}x`, c)}`,
      solution: isTrue ? ALL : null,
      steps: [
        `$${plus(`${p}x`, p * a)} ${sign} ${plus(`${p}x`, c)}$`,
        `$0·x ${sign} ${num(d)}$`,
        isTrue
          ? "Нерівність правильна при будь-якому x: (−∞; +∞)"
          : "Нерівність неправильна при всіх x: розв'язків немає",
      ],
    },
    "Розкрий дужки і подивись, що станеться з доданками з x",
  );
}
function boundaryInteger(): Draft {
  const inequality = pick([
    withFractions,
    () => {
      const k = until(() => {
        const n = randomNonZero(-7, 7);
        return Math.abs(n) < 2 ? null : n;
      });
      const [b, c, sign] = [randomNonZero(-9, 9), randomNonZero(-20, 20), randomSign()];
      return { text: `${plus(times(k), b)} ${sign} ${num(c)}`, ...solveSimple(k, c - b, sign) };
    },
  ])();
  const { low, high, hasLow, hasHigh } = inequality.solution;
  const bound = (low ?? high)!;
  const isIncluded = low ? hasLow : hasHigh;
  let n = low ? Math.ceil(bound.value) : Math.floor(bound.value);
  if (n === bound.value && !isIncluded) n += low ? 1 : -1;
  const isTrapPossible = !isIncluded && Number.isInteger(bound.value);
  return {
    prompt: `Знайди ${low ? "найменший" : "найбільший"} цілий розв'язок нерівності`,
    question: `$${inequality.text}$`,
    hint: "Розв'яжи нерівність і подивись, чи входить межа у проміжок",
    solution: [
      ...inequality.steps,
      `${low ? "Найменше" : "Найбільше"} ціле число з проміжку ${intervalText(inequality.solution)}: ${num(n)}`,
      <IntervalLine intervals={[inequality.solution]} />,
    ],
    answer: number(num(n), {
      traps: isTrapPossible ? [[bound.text, "Нерівність строга, тому саме число не є розв'язком"]] : [],
    }),
  };
}

/* ---------- системи нерівностей ---------- */

type Pair = [Inequality & { solution: Interval }, Inequality & { solution: Interval }];

function systemTask([first, second]: Pair, hint = "Розв'яжи кожну нерівність окремо, а потім знайди спільну частину проміжків"): Draft & { common: Interval | null } {
  const common = intersect(first.solution, second.solution);
  const steps = ({ steps }: Inequality, name: string) =>
    steps.length ? [`${name}: ${steps.filter((s) => s !== SIGN_CHANGES).join(", ")}`] : [];
  const parts = [first.solution, second.solution];
  return {
    common,
    prompt: "Розв'яжи систему нерівностей. Відповідь запиши проміжком",
    question: `⟦$${first.text}$|$${second.text}$⟧`,
    layout: undefined,
    record: `$${first.text}$ і $${second.text}$`,
    hint,
    solution: [
      ...steps(first, "Перша"),
      ...steps(second, "Друга"),
      common ? `Спільна частина: ${intervalText(common)}` : "Спільної частини немає, тому розв'язків немає",
      <IntervalLine intervals={parts} result={common} />,
    ],
    answer: answerWith(common, parts),
  };
}

const isSameEnd = (a: End | null, b: End | null) => a?.value === b?.value;
/** Дві нерівності з різними розв'язками; empty — частка систем без розв'язків серед тих, що трапилися */
const pairOf = (makeFirst: Generator, makeSecond: Generator, empty = 0.2): Pair =>
  until<Pair>(() => {
    const [a, b] = [randomInt(-7, 7), randomInt(-7, 7)];
    if (a === b) return null;
    const [first, second] = [makeFirst(a), makeSecond(b)];
    const isSame = isSameEnd(first.solution.low, second.solution.low) && isSameEnd(first.solution.high, second.solution.high);
    if (isSame || (!intersect(first.solution, second.solution) && !chance(empty))) return null;
    return [first, second];
  });

const systemOfSolved = () =>
  systemTask(pairOf(solved, solved, 0.35), "Познач обидва проміжки на числовій прямій і знайди спільну частину");
const systemOfShifted = () => systemTask(pairOf(shifted, solved, 0.25));
const systemOfLinearAndMultiplied = () =>
  systemTask(pairOf((r) => linearWith(r, randomInt(2, 6)), (r) => multiplied(r, randomInt(2, 8))));
const systemOfLinearAndShifted = () => systemTask(pairOf(linear, shifted));
const systemOfBothSides = () => systemTask(pairOf(xOnBothSides, linear));
const systemOfBracket = () => systemTask(pairOf(withBracket, linear));

function doubleInequality(): Draft {
  const [k, b] = [pick([-4, -3, -2, -1, 2, 3, 4, 5]), randomNonZero(-9, 9)];
  const p = randomInt(-6, 4);
  const q = p + randomInt(1, 6);
  const [sign1, sign2] = [pick(["<", "≤"]), pick(["<", "≤"])];
  const [left, right] = k > 0 ? [p, q] : [q, p];
  const [lowSign, highSign] = k > 0 ? [sign1, sign2] : [sign2, sign1];
  const solution = interval(p, q, lowSign === "≤", highSign === "≤");
  return {
    prompt: "Розв'яжи подвійну нерівність. Відповідь запиши проміжком",
    question: `$${num(k * left + b)} ${sign1} ${plus(times(k), b)} ${sign2} ${num(k * right + b)}$`,
    hint: "Виконуй ту саму дію з усіма трьома частинами",
    solution: [
      `$${num(k * left)} ${sign1} ${times(k)} ${sign2} ${num(k * right)}$`,
      ...(k < 0 ? [SIGN_CHANGES] : []),
      `$${inequalityText(solution)}$`,
      `Відповідь: ${intervalText(solution)}`,
      <IntervalLine intervals={[solution]} />,
    ],
    answer: answerWith(solution),
  };
}

function systemOfFractions(): Draft {
  return systemTask(
    until<Pair>(() => {
      const [first, second] = [withFractions(), withBracket(randomInt(-6, 6))];
      const [a, b] = [first.solution, second.solution];
      if ((a.low && b.low) || (a.high && b.high)) return null;
      if (!intersect(a, b) && chance(0.7)) return null;
      return isSameEnd(a.low ?? a.high, b.low ?? b.high) ? null : [first, second];
    }),
  );
}
function countIntegers(): Draft {
  const { pair, integers } = until(() => {
    const candidate = pairOf(xOnBothSides, withBracket, 0);
    const common = intersect(candidate[0].solution, candidate[1].solution);
    if (!common?.low || !common.high) return null;
    const inside = integersIn(common);
    return inside.length > 12 || inside.length < 1 ? null : { pair: candidate, integers: inside };
  });
  const { solution, ...system } = systemTask(pair);
  return {
    ...system,
    prompt: "Скільки цілих розв'язків має система?",
    hint: "Знайди проміжок і перелічи цілі числа. Перевір, чи входять кінці",
    solution: [...solution, `Цілі числа: ${integers.map(num).join("; ")}. Їх ${integers.length}`],
    answer: number(num(integers.length)),
  };
}
function domainOfRoots(): Draft {
  const a = randomInt(-6, 4);
  const b = a + randomInt(1, 8);
  const [k, m] = [randomInt(1, 4), randomInt(1, 4)];
  const [first, second] = [plus(times(k), -k * a), b === 0 ? `−${times(m)}` : `${num(m * b)} − ${times(m)}`];
  const parts = [ray("≥", end(a)), ray("≤", end(b))];
  const common = interval(a, b, true, true);
  return {
    prompt: "При яких x вираз має зміст? Відповідь запиши проміжком",
    question: `$√(${first}) + √(${second})$`,
    hint: "Обидва підкореневі вирази мають бути невід'ємними",
    solution: [
      `$${first} ≥ 0$, звідси $x ≥ ${num(a)}$`,
      `$${second} ≥ 0$, звідси $x ≤ ${num(b)}$`,
      `Спільна частина: ${intervalText(common)}`,
      <IntervalLine intervals={parts} result={common} />,
    ],
    answer: answerWith(common, parts),
  };
}

/* ---------- тренажер ---------- */

const sections: Record<string, Section> = {
  num: {
    label: "Числові нерівності",
    title: "Числові нерівності",
    rules: [
      "$a > b$, якщо різниця $a − b$ додатна",
      "$a < b$, якщо різниця $a − b$ від'ємна",
      "$a = b$, якщо різниця дорівнює нулю",
      "Квадрат завжди невід'ємний: $(a − b)² ≥ 0$",
    ],
    examples: ["$−7$ … $−3$, $a − b = −2$", "$5/7$ … $3/4$, $3/8$ … $0,4$", "$(x − 3)²$ … $x(x − 6)$", "$a² + 9$ … $6a$"],
    tasks: {
      1: [compareIntegers, compareByDifference, compareLikeFractions],
      2: [compareFractions, compareWithDecimal, compareByEquality],
      3: [compareSquareWithProduct, compareProducts],
      4: [signForAllValues],
    },
  },
  prop: {
    label: "Властивості",
    title: "Властивості нерівностей",
    rules: [
      "Якщо $a < b$, то $a + c < b + c$",
      "Якщо $a < b$ і $c > 0$, то $ac < bc$",
      "Якщо $a < b$ і $c < 0$, то $ac > bc$: знак змінюється",
      "Якщо $a < b$ і $c < d$, то $a + c < b + d$",
      "Для додатних чисел нерівності можна почленно перемножити",
    ],
    examples: [
      "$a < b$: порівняй $a + 5$ … $b + 5$",
      "$a < b$: порівняй $−3a$ … $−3b$",
      "оціни $2a − 1$, якщо $2 < a < 5$",
      "оціни $a − b$, $ab$, $a/b$",
    ],
    tasks: {
      1: [addNumber, multiplyByPositive],
      2: [multiplyByNegative, multiplyAndAdd, divideBoth],
      3: [estimateLinear, estimateDifference],
      4: [estimateTwoLetters],
    },
  },
  lin: {
    label: "Лінійні нерівності",
    title: "Лінійні нерівності",
    rules: [
      "Доданок переносимо в іншу частину зі зміненим знаком",
      "Ділимо на від'ємне число — знак нерівності змінюється",
      "$x > a$: проміжок (a; +∞), $x ≥ a$: [a; +∞)",
      "$x < a$: проміжок (−∞; a), $x ≤ a$: (−∞; a]",
      "Біля ∞ дужка завжди кругла",
    ],
    examples: [
      "$x + 4 < 9$, $3x ≥ −12$",
      "$−2x < 8$, $5 − 3x ≤ 11$",
      "$5x − 7 > 2x + 8$, $3(x − 2) ≤ x + 4$",
      "$x/2 − (x − 1)/3 > 2$, найменший цілий розв'язок",
    ],
    tasks: {
      1: [solveShifted, solveMultiplied, writeAsInterval],
      2: [solveNegative, solveLinear],
      3: [solveBothSides, solveBracket, solveToFraction],
      // дроби трапляються вдвічі частіше за інші завдання
      4: [solveFractions, solveFractions, solveDegenerate, boundaryInteger],
    },
  },
  sys: {
    label: "Системи",
    title: "Системи нерівностей",
    rules: [
      "Розв'яжи кожну нерівність окремо",
      "Познач проміжки на одній числовій прямій",
      "Розв'язок системи — спільна частина проміжків",
      "Якщо спільної частини немає, розв'язків немає",
      "Зафарбована точка входить у проміжок, порожня — ні",
    ],
    examples: [
      "$x > −2$ і $x ≤ 5$",
      "$3x − 1 > 5$ і $2x ≤ 14$",
      "$−3 < 2x + 1 ≤ 7$",
      "$√(2x − 6) + √(5 − x)$, кількість цілих розв'язків",
    ],
    tasks: {
      1: [systemOfSolved, systemOfShifted],
      2: [systemOfLinearAndMultiplied, systemOfLinearAndShifted],
      3: [systemOfBothSides, systemOfBracket, doubleInequality],
      4: [systemOfFractions, countIntegers, domainOfRoots],
    },
  },
};

export default sectionTrainer(
  {
    storageKey: "nerivnosti-v1",
    grade: 9,
    subject: "алгебра",
    title: "Нерівності та їх системи",
    intro:
      "Відповідь можна записати проміжком (−∞;\u00a03] або нерівністю x\u00a0≤\u00a03. " +
      "З клавіатури: ∞ — клавіша I, ≤ — «<» і «=», дріб — через /.",
    defaultMode: "lin",
  },
  {
    keypad: { columns: 6, keys: symbolKeys("789()∞456[]−123<>/0,;≤≥+", { erase: 2, enter: 4 }), keyboard: INTERVAL_KEYBOARD },
    maxLength: 30,
    edit: withoutPowers(editInterval),
  },
  sections,
);
