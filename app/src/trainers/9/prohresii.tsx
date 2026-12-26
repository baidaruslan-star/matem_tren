import { evaluate, inBrackets, num, parse, plus, productWith, signOf, sumOf, times } from "../core/expression";
import { choice, number, numbers, sectionTrainer, type Draft, type Section, type Trap } from "../core/expressionTask";
import { Jumps } from "../core/Jumps";
import { signKeys } from "../core/keypads";
import { ERASE, OK } from "../core/input";
import { plural, type Forms } from "../core/plural";
import { formulaAnswer } from "../core/pointAnswer";
import { chance, pick, randomInt, randomNonZero, shuffle, until } from "../core/random";
import { arithmetic, exact, exactInBrackets, geometric, seriesText, sum } from "../core/sequences";

/* ---------- спільне ---------- */

const TIMES: Forms = ["раз", "рази", "разів"];
const PLACES: Forms = ["місце", "місця", "місць"];
const PAGES: Forms = ["сторінку", "сторінки", "сторінок"];

const trap = (value: number, message: string): Trap => [exact(value), message];
const one = (value: number, ...traps: Trap[]) => number(exact(value), { traps });
const several = (values: number[]) => numbers(values.map(exact), { placeholder: "число або числа через ;" });
/** kn + b */
const linear = (k: number, b: number) => plus(times(k, "n"), b);
const valueAt = (formula: string, n: number) => evaluate(parse(formula), { n })!;
const power = (exponent: number) => [...String(exponent)].map((digit) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(digit)]).join("");

const FORMULA = {
  arithmeticTerm: "$a_n = a_1 + d(n − 1)$",
  arithmeticSum: "$S_n = (a_1 + a_n)/2·n$",
  arithmeticSumByStep: "$S_n = (2a_1 + d(n − 1))/2·n$",
  geometricTerm: "$b_n = b_1·q^{n − 1}$",
  geometricSum: "$S_n = (b_1(q^{n} − 1))/(q − 1)$",
  endlessSum: "$S = b_1/(1 − q)$",
};
const ARITHMETIC = "Арифметична прогресія $(a_n)$. ";
const GEOMETRIC = "Геометрична прогресія $(b_n)$. ";

/* ---------- прогресії ---------- */

interface Progression {
  first: number;
  /** Різниця d або знаменник q */
  step: number;
}
const randomDifference = () => pick([-9, -7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8, 9]);
const randomArithmetic = (min: number, max: number): Progression => ({ first: randomNonZero(min, max), step: randomDifference() });
/** Геометрична прогресія, у якій count перших членів — зручні числа */
const randomGeometric = (count: number, ratios = [2, 3, -2, -3, 1 / 2, 1 / 3, -1 / 2, 5, 4]): Progression =>
  until(() => {
    const step = pick(ratios);
    const scale = Math.abs(step) < 1 ? Math.round(1 / Math.abs(step)) ** randomInt(1, count - 1) : 1;
    const first = randomNonZero(-6, 6) * scale;
    const last = first * step ** (count - 1);
    return Math.abs(first) > 800 || Math.abs(last) > 3000 || exact(last).length > 6 ? null : { first, step };
  });
const arithmeticTerm = ({ first, step }: Progression, n: number) => first + step * (n - 1);
const geometricTerm = ({ first, step }: Progression, n: number) => first * step ** (n - 1);
const arithmeticSum = ({ first, step }: Progression, n: number) => sum(arithmetic(first, step, n));
const geometricSum = ({ first, step }: Progression, n: number) => sum(geometric(first, step, n));

/** Обчислення за формулами: "a₅ = 2 + 3·4 = 14" */
const findArithmeticTerm = (p: Progression, n: number) =>
  `$a_${n} = ${exact(p.first)} + ${exactInBrackets(p.step)}·${n - 1} = ${exact(arithmeticTerm(p, n))}$`;
const findGeometricTerm = (p: Progression, n: number) =>
  `$b_${n} = ${exact(p.first)}·${exactInBrackets(p.step)}${power(n - 1)} = ${exact(geometricTerm(p, n))}$`;
const findSumByEnds = (first: number, last: number, n: number) =>
  `$S_${n} = (${exact(first)} + ${exactInBrackets(last)})/2·${n} = ${exact(((first + last) / 2) * n)}$`;
const findGeometricSum = (p: Progression, n: number) =>
  `$S_${n} = (${exact(p.first)}·(${exactInBrackets(p.step)}${power(n)} − 1))/(${exact(p.step)} − 1) = ${exact(geometricSum(p, n))}$`;
const firstAndDifference = ({ first, step }: Progression) => `$a_1 = ${num(first)}$, $d = ${num(step)}$`;
const firstAndRatio = ({ first, step }: Progression) => `$b_1 = ${num(first)}$, $q = ${exact(step)}$`;

const addition = (d: number) => `${signOf(d)}$${exact(Math.abs(d))}$`;
const multiplication = (q: number) => `·$${exactInBrackets(q)}$`;

const ADDED_TOO_MUCH = "Різницю додаємо n − 1 раз, а не n";
const FORGOT_HALF = "Не забудь поділити на 2";

/* ---------- послідовності ---------- */

const BY_FORMULA = (n: number) => `Послідовність задано формулою n-го члена. Знайди $a_${n}$`;
const RECURRENT = (n: number) => `Послідовність задано рекурентно. Знайди $a_${n}$`;

function termOfLinear(): Draft {
  const [k, b, n] = [randomNonZero(-6, 7), randomNonZero(-9, 9), randomInt(2, 10)];
  return {
    prompt: BY_FORMULA(n),
    question: `$a_n = ${linear(k, b)}$`,
    hint: `Підстав n = ${n}`,
    solution: [`$a_${n} = ${plus(productWith(k, n), b)} = ${num(k * n + b)}$`],
    answer: one(k * n + b),
  };
}
function continueSequence(): Draft {
  const kind = randomInt(0, 3);
  const [first, d] = [randomNonZero(-9, 12), randomDifference()];
  const { terms, rule } =
    kind === 1
      ? {
          terms: geometric(randomNonZero(-4, 5), pick([2, 3, -2]), 6),
          rule: "Кожний наступний член отримуємо множенням на одне й те саме число",
        }
      : kind === 2
        ? { terms: arithmetic(randomInt(1, 4), 1, 6).map((x) => x * x), rule: "Це квадрати послідовних натуральних чисел" }
        : { terms: arithmetic(first, d, 6), rule: "Кожний наступний член отримуємо додаванням одного й того самого числа" };
  return {
    prompt: "Знайди закономірність і запиши наступний член послідовності",
    question: seriesText(terms.slice(0, 5)),
    hint: "Порівняй сусідні члени: різниця, частка чи, може, квадрати чисел?",
    solution: [rule, `Наступний член: $${num(terms[5]!)}$`],
    answer: one(terms[5]!),
  };
}
function termByNumber(): Draft {
  const terms = shuffle(arithmetic(-9, 1, 30)).slice(0, 6);
  const i = randomInt(2, 6);
  const term = terms[i - 1]!;
  return {
    prompt: `Дано послідовність $(a_n)$. Знайди $a_${i}$`,
    question: seriesText(terms),
    hint: `$a_${i}$ — це член, який стоїть на місці з номером ${i}`,
    solution: [`Член із номером ${i} дорівнює $${num(term)}$`],
    answer: one(term),
  };
}

function termOfQuadratic(): Draft {
  const [c, n] = [randomNonZero(-9, 9), randomInt(2, 9)];
  const size = Math.abs(c);
  const formula = pick([plus("n²", c), `${num(c)} − n²`, `n² ${signOf(c)} ${times(size, "n")}`, plus("2n²", c)]);
  const value = valueAt(formula, n);
  return {
    prompt: BY_FORMULA(n),
    question: `$a_n = ${formula}$`,
    hint: `Підстав n = ${n}. Спочатку степінь`,
    solution: [`$${n}² = ${n * n}$, тому $a_${n} = ${num(value)}$`],
    answer: one(value),
  };
}
function termWithAlternatingSign(): Draft {
  const [n, k, b] = [randomInt(2, 9), randomInt(1, 4), randomInt(1, 6)];
  const sign = n % 2 ? -1 : 1;
  const value = sign * (k * n + b);
  return {
    prompt: BY_FORMULA(n),
    question: `$a_n = (−1)^{n}·(${linear(k, b)})$`,
    hint: "(−1) у парному степені дорівнює 1, у непарному −1",
    solution: [`$(−1)${power(n)} = ${num(sign)}$`, `$a_${n} = ${num(value)}$`],
    answer: one(value, trap(-value, "Перевір знак: степінь парний чи непарний?")),
  };
}
function termOfFraction(): Draft {
  const [n, b] = [randomInt(2, 9), randomInt(1, 6)];
  const formula = pick([`n/(n + ${b})`, `(n + ${b})/n`, `(2n − 1)/(n + ${b})`]);
  const value = valueAt(formula, n);
  const substituted = formula.replaceAll("2n", `2·${n}`).replaceAll("n", String(n));
  return {
    prompt: BY_FORMULA(n),
    question: `$a_n = ${formula}$`,
    hint: `Підстав n = ${n} і скороти дріб`,
    solution: [`$a_${n} = ${substituted} = ${exact(value)}$`],
    answer: one(value),
  };
}
function recurrentTerm(): Draft {
  const [p, r, first, n] = [pick([2, 3, -1, -2]), randomNonZero(-6, 6), randomNonZero(-5, 5), randomInt(3, 4)];
  const terms = [first];
  while (terms.length < n) terms.push(terms.at(-1)! * p + r);
  return {
    prompt: RECURRENT(n),
    question: `$a_1 = ${num(first)}$, $a_{n+1} = ${plus(times(p, "a_n"), r)}$`,
    hint: "Обчислюй члени по черзі: спочатку другий, потім третій",
    solution: terms.slice(1).map((term, i) => `$a_${i + 2} = ${plus(productWith(p, terms[i]!), r)} = ${num(term)}$`),
    answer: one(terms.at(-1)!),
  };
}

const FORMULAS = [
  "n²", "n² + 1", "n² − 1", "2^{n}", "1/n", "(−1)^{n}·n", "n³", "2n − 1", "n/(n + 1)", "3n", "3^{n}", "(n + 1)²", "1/n²",
  "(−1)^{n}", "1/(2n)", "2n + 1", "2^{n} − 1",
];
function chooseFormula(): Draft {
  const formula = pick(FORMULAS);
  const terms = (source: string, count: number) => arithmetic(1, 1, count).map((n) => valueAt(source, n));
  const five = (source: string) => seriesText(terms(source, 5));
  const others = shuffle(FORMULAS.filter((other) => five(other) !== five(formula))).slice(0, 3);
  const asOption = (source: string) => `$a_n = ${source}$`;
  return {
    prompt: "Обери формулу n-го члена послідовності",
    question: five(formula),
    hint: "Підстав n = 1, 2, 3 у кожну формулу",
    solution: [`$a_n = ${formula}$: при n = 1, 2, 3 маємо ${seriesText(terms(formula, 3), "")}`],
    answer: choice(shuffle([formula, ...others]).map(asOption), asOption(formula)),
  };
}
const askNumber = (value: number) => `Який номер має член послідовності, що дорівнює ${num(value)}?`;
function numberInQuadratic(): Draft {
  const { b, c, n } = until(() => {
    const task = { b: randomNonZero(-8, 8), c: randomNonZero(-9, 9), n: randomInt(3, 12) };
    return -task.b - task.n > 0 ? null : task;
  });
  const value = n * n + b * n + c;
  const formula = plus(`n² ${signOf(b)} ${times(Math.abs(b), "n")}`, c);
  return {
    prompt: askNumber(value),
    question: `$a_n = ${formula}$`,
    hint: "Склади рівняння і вибери натуральний корінь",
    solution: [
      `$${formula} = ${num(value)}$`,
      `Корені: $${num(-b - n)}$ і $${n}$. Номер — натуральне число, тому $n = ${n}$`,
    ],
    answer: one(n),
  };
}
function numberInLinear(): Draft {
  const [k, b, n] = [pick([3, 4, 5, 6, 7, -3, -4, -5]), randomNonZero(-20, 20), randomInt(8, 40)];
  const value = num(k * n + b);
  return {
    prompt: askNumber(k * n + b),
    question: `$a_n = ${linear(k, b)}$`,
    hint: "Прирівняй формулу до цього числа",
    solution: [`$${linear(k, b)} = ${value}$`, `$${times(k, "n")} = ${num(k * n)}$, $n = ${n}$`],
    answer: one(n),
  };
}

function countNegative(): Draft {
  const p = randomInt(1, 5);
  const q = p + randomInt(3, 9);
  const formula = `n² − ${p + q}n + ${p * q}`;
  const count = q - p - 1;
  return {
    prompt: "Скільки від'ємних членів має послідовність?",
    question: `$a_n = ${formula}$`,
    hint: "Розв'яжи нерівність і порахуй натуральні розв'язки",
    solution: [`$${formula} < 0$, коли $${p} < n < ${q}$`, `Натуральні n від ${p + 1} до ${q - 1}: їх ${count}`],
    answer: one(count),
  };
}
function smallestTerm(): Draft {
  const [m, c] = [randomInt(2, 9), randomInt(-9, 30)];
  const value = c - m * m;
  return {
    prompt: "Знайди найменший член послідовності",
    question: `$a_n = ${plus(`n² − ${2 * m}n`, c)}$`,
    hint: "Графік відповідної функції — парабола. Де її вершина?",
    solution: [`Вершина при $n = ${m}$`, `$a_${m} = ${num(value)}$`],
    answer: one(value, trap(m, "Це номер найменшого члена, а не сам член")),
  };
}
function countBelow(): Draft {
  const [k, b, limit] = [randomInt(3, 9), randomNonZero(-15, 15), randomInt(40, 150)];
  const bound = (limit - b) / k;
  const count = Math.ceil(bound) - 1;
  return {
    prompt: `Скільки членів послідовності менші від ${limit}?`,
    question: `$a_n = ${linear(k, b)}$`,
    hint: "Розв'яжи нерівність відносно n",
    solution: [`$${linear(k, b)} < ${limit}$`, `$n < ${exact(bound)}$, найбільше натуральне n дорівнює ${count}`],
    answer: one(count),
  };
}
function recurrentByTwo(): Draft {
  const [a, b, n, s] = [randomNonZero(-4, 5), randomNonZero(-4, 5), randomInt(5, 7), pick([1, -1])];
  const terms = [a, b];
  while (terms.length < n) terms.push(terms.at(-1)! + s * terms.at(-2)!);
  return {
    prompt: RECURRENT(n),
    question: `$a_1 = ${num(a)}$, $a_2 = ${num(b)}$, $a_{n+2} = a_{n+1} ${signOf(s)} a_n$`,
    hint: "Кожний член обчислюємо за двома попередніми",
    solution: [`Члени по черзі: ${seriesText(terms, "")}`],
    answer: one(terms.at(-1)!),
  };
}

/* ---------- арифметична прогресія ---------- */

function findDifference(): Draft {
  const { first, step: d } = randomArithmetic(-20, 30);
  const terms = arithmetic(first, d, 4);
  return {
    prompt: "Знайди різницю арифметичної прогресії",
    question: seriesText(terms),
    hint: "Від другого члена відніми перший",
    solution: [`$d = ${num(first + d)} − ${inBrackets(first)} = ${num(d)}$`, <Jumps terms={terms} step={addition(d)} />],
    answer: one(d, trap(-d, "Віднімаємо від наступного члена попередній")),
  };
}
function nextArithmetic(): Draft {
  const { first, step: d } = randomArithmetic(-20, 30);
  const terms = arithmetic(first, d, 5);
  const [fourth, fifth] = [terms[3]!, terms[4]!];
  return {
    prompt: "Знайди наступний член арифметичної прогресії",
    question: seriesText(terms.slice(0, 4)),
    hint: "Спочатку знайди різницю d",
    solution: [`$d = ${num(d)}$`, `$${num(fourth)} + ${inBrackets(d)} = ${num(fifth)}$`, <Jumps terms={terms} step={addition(d)} />],
    answer: one(fifth),
  };
}
function nearArithmeticTerm(): Draft {
  const progression = randomArithmetic(-9, 15);
  const { first, step: d } = progression;
  const n = randomInt(3, 6);
  return {
    prompt: `${ARITHMETIC}Знайди $a_${n}$`,
    question: firstAndDifference(progression),
    hint: `Додай d до першого члена ${plural(n - 1, TIMES)}`,
    solution: [
      FORMULA.arithmeticTerm,
      findArithmeticTerm(progression, n),
      <Jumps terms={arithmetic(first, d, n)} step={addition(d)} isEndless={false} />,
    ],
    answer: one(arithmeticTerm(progression, n), trap(first + d * n, ADDED_TOO_MUCH)),
  };
}
const squares = () => arithmetic(randomInt(1, 5), 1, 4).map((x) => x * x);
/** Псує останній член */
const spoilLast = (terms: number[], shifts: number[]) => [...terms.slice(0, -1), terms.at(-1)! + pick(shifts)];
function recognizeArithmetic(): Draft {
  const { first, step } = randomArithmetic(-9, 12);
  const progression = arithmetic(first, step, 4);
  const others = [
    geometric(randomNonZero(-3, 4), pick([2, 3, -2]), 4),
    squares(),
    spoilLast(arithmetic(randomNonZero(-9, 12), randomDifference(), 4), [1, -1, 2]),
  ];
  return {
    prompt: "Яка послідовність є арифметичною прогресією?",
    question: "Обери одну",
    record: "яка послідовність арифметична",
    hint: "Різниця сусідніх членів має бути однаковою",
    solution: [`У послідовності ${seriesText(progression)} кожний наступний член відрізняється від попереднього на $${num(step)}$`],
    answer: choice(shuffle([progression, ...others]).map((terms) => seriesText(terms)), seriesText(progression)),
  };
}

function farArithmeticTerm(): Draft {
  const progression = randomArithmetic(-20, 30);
  const { first, step: d } = progression;
  const n = randomInt(9, 31);
  return {
    prompt: `${ARITHMETIC}Знайди $a_${n}$`,
    question: firstAndDifference(progression),
    hint: FORMULA.arithmeticTerm,
    solution: [FORMULA.arithmeticTerm, findArithmeticTerm(progression, n)],
    answer: one(arithmeticTerm(progression, n), trap(first + d * n, "Різницю множимо на n − 1, а не на n")),
  };
}
function firstArithmeticTerm(): Draft {
  const progression = randomArithmetic(-20, 30);
  const { first, step: d } = progression;
  const n = randomInt(6, 21);
  const value = num(arithmeticTerm(progression, n));
  return {
    prompt: `${ARITHMETIC}Знайди $a_1$`,
    question: `$a_${n} = ${value}$, $d = ${num(d)}$`,
    hint: "Вирази $a_1$ з формули n-го члена",
    solution: [`$a_1 = a_${n} − d·${n - 1}$`, `$a_1 = ${value} − ${inBrackets(d)}·${n - 1} = ${num(first)}$`],
    answer: one(first),
  };
}
function sumByEnds(): Draft {
  const progression = randomArithmetic(-15, 20);
  const { first } = progression;
  const n = randomInt(6, 20);
  const last = arithmeticTerm(progression, n);
  return {
    prompt: `${ARITHMETIC}Знайди суму перших ${n} членів`,
    question: `$a_1 = ${num(first)}$, $a_${n} = ${num(last)}$`,
    hint: FORMULA.arithmeticSum,
    solution: [FORMULA.arithmeticSum, findSumByEnds(first, last, n)],
    answer: one(arithmeticSum(progression, n), trap((first + last) * n, FORGOT_HALF)),
  };
}
function writeArithmeticFormula(): Draft {
  const progression = randomArithmetic(-15, 20);
  const { first, step: d } = progression;
  const formula = linear(d, first - d);
  return {
    prompt: "Запиши формулу n-го члена арифметичної прогресії",
    question: seriesText(arithmetic(first, d, 4)),
    hint: FORMULA.arithmeticTerm,
    solution: [firstAndDifference(progression), `$a_n = ${plus(num(first), d)}(n − 1) = ${formula}$`],
    answer: formulaAnswer(
      formula,
      [[linear(d, first), "Перевір при n = 1: має вийти перший член"], [linear(first, d), "Коефіцієнт при n — це різниця d"]],
      { letter: "n", placeholder: "формула з n" },
    ),
  };
}

function byTwoTerms(): Draft {
  const progression = randomArithmetic(-20, 30);
  const { first, step: d } = progression;
  const m = randomInt(3, 8);
  const n = m + randomInt(3, 9);
  const asksDifference = chance(0.5);
  const [p, q] = [arithmeticTerm(progression, m), arithmeticTerm(progression, n)];
  return {
    prompt: `${ARITHMETIC}Знайди ${asksDifference ? "різницю d" : "$a_1$"}`,
    question: `$a_${m} = ${num(p)}$, $a_${n} = ${num(q)}$`,
    hint: `Від $a_${m}$ до $a_${n}$ різницю додали ${plural(n - m, TIMES)}`,
    solution: [
      `$d = (${num(q)} − ${inBrackets(p)})/(${n} − ${m}) = ${num(d)}$`,
      ...(asksDifference ? [] : [`$a_1 = ${num(p)} − ${inBrackets(d)}·${m - 1} = ${num(first)}$`]),
    ],
    answer: one(asksDifference ? d : first),
  };
}
function numberInArithmetic(): Draft {
  const progression = randomArithmetic(-20, 30);
  const { first, step: d } = progression;
  const n = randomInt(9, 40);
  const value = num(arithmeticTerm(progression, n));
  return {
    prompt: `Який номер має член арифметичної прогресії, що дорівнює ${value}?`,
    question: seriesText(arithmetic(first, d, 3)),
    hint: "Підстав у формулу n-го члена і знайди n",
    solution: [
      firstAndDifference(progression),
      `$${num(first)} + ${inBrackets(d)}(n − 1) = ${value}$`,
      `$n − 1 = ${n - 1}$, $n = ${n}$`,
    ],
    answer: one(n, trap(n - 1, "Це n − 1, додай одиницю")),
  };
}
function sumOfArithmetic(): Draft {
  const progression = randomArithmetic(-15, 20);
  const { first, step: d } = progression;
  const n = randomInt(8, 25);
  const last = arithmeticTerm(progression, n);
  return {
    prompt: `Знайди суму перших ${n} членів арифметичної прогресії`,
    question: seriesText(arithmetic(first, d, 3)),
    hint: FORMULA.arithmeticSumByStep,
    solution: [firstAndDifference(progression), findArithmeticTerm(progression, n), findSumByEnds(first, last, n)],
    answer: one(arithmeticSum(progression, n), trap((first + last) * n, FORGOT_HALF)),
  };
}
function middleArithmeticTerm(): Draft {
  const progression = randomArithmetic(-20, 30);
  const m = randomInt(3, 15);
  const [before, middle, after] = [m - 1, m, m + 1].map((n) => arithmeticTerm(progression, n)) as [number, number, number];
  return {
    prompt: `${ARITHMETIC}Знайди $a_${m}$`,
    question: `$a_${m - 1} = ${num(before)}$, $a_${m + 1} = ${num(after)}$`,
    hint: "Кожний член — середнє арифметичне сусідніх",
    solution: [`$a_${m} = (${num(before)} + ${inBrackets(after)})/2 = ${num(middle)}$`],
    answer: one(middle),
  };
}

function sumByTwoTerms(): Draft {
  const progression = randomArithmetic(-15, 20);
  const { first, step: d } = progression;
  const m = randomInt(2, 5);
  const [n, k] = [m + randomInt(3, 7), randomInt(10, 24)];
  const [p, q, last] = [m, n, k].map((i) => arithmeticTerm(progression, i)) as [number, number, number];
  return {
    prompt: `${ARITHMETIC}Знайди суму перших ${k} членів`,
    question: `$a_${m} = ${num(p)}$, $a_${n} = ${num(q)}$`,
    hint: "Спочатку знайди d і перший член",
    solution: [
      `$d = (${num(q)} − ${inBrackets(p)})/(${n} − ${m}) = ${num(d)}$, $a_1 = ${num(first)}$`,
      findArithmeticTerm(progression, k),
      findSumByEnds(first, last, k),
    ],
    answer: one(arithmeticSum(progression, k)),
  };
}
function countBySign(): Draft {
  const s = pick([1, -1]);
  const [first, d] = [s * randomInt(20, 60), -s * randomInt(2, 7)];
  const count = Math.ceil(Math.abs(first / d));
  const condition = `$a_n ${s > 0 ? ">" : "<"} 0$`;
  return {
    prompt: `Скільки ${s > 0 ? "додатних" : "від'ємних"} членів має арифметична прогресія?`,
    question: seriesText(arithmetic(first, d, 3)),
    hint: `Розв'яжи нерівність ${condition}`,
    solution: [
      `$a_n = ${plus(num(first), d)}(n − 1)$`,
      `${condition}, якщо $n < ${exact(1 - first / d)}$. Таких членів ${count}`,
    ],
    answer: one(count),
  };
}
function sumOfMultiples(): Draft {
  const [k, limit] = [randomInt(3, 12), pick([100, 150, 200])];
  const n = Math.floor(limit / k);
  const last = k * n;
  return {
    prompt: "Знайди суму",
    question: `усіх натуральних чисел, кратних ${k}, які не більші за ${limit}`,
    record: `сума чисел, кратних ${k}, до ${limit}`,
    layout: "words",
    hint: "Ці числа утворюють арифметичну прогресію. Скільки їх?",
    solution: [
      `Прогресія: $a_1 = ${k}$, $d = ${k}$, останній член ${last}`,
      `$n = ${last}/${k} = ${n}$`,
      findSumByEnds(k, last, n),
    ],
    answer: one(arithmeticSum({ first: k, step: k }, n)),
  };
}
const expressionsText = (expressions: string[]) => expressions.map((e) => `$${e}$`).join("; ");
function arithmeticWithUnknown(): Draft {
  const { x, factors, constants } = until(() => {
    const [root, d, start] = [randomNonZero(-6, 8), randomNonZero(-6, 7), randomInt(-9, 12)];
    const k = [randomInt(1, 3), randomInt(1, 4), randomInt(1, 5)] as const;
    // інакше x зникає з рівняння
    if (2 * k[1] === k[0] + k[2]) return null;
    return { x: root, factors: k, constants: arithmetic(start, d, 3).map((term, i) => term - k[i]! * root) };
  });
  const [first, middle, last] = factors.map((k, i) => plus(times(k), constants[i]!));
  const coefficient = 2 * factors[1] - factors[0] - factors[2];
  const free = constants[0]! + constants[2]! - 2 * constants[1]!;
  return {
    prompt: "При якому x ці числа є послідовними членами арифметичної прогресії?",
    question: expressionsText([first!, middle!, last!]),
    hint: "Подвоєний середній член дорівнює сумі крайніх",
    solution: [
      `$2(${middle}) = (${first}) + (${last})$`,
      `$${times(coefficient)} = ${num(free)}$, $x = ${num(x)}$`,
    ],
    answer: one(x),
  };
}
function countBySum(): Draft {
  const { progression, n } = until(() => {
    const candidate = { first: randomNonZero(-12, 14), step: pick([2, 3, 4, 5, 6, -2, -4]) };
    const count = randomInt(5, 16);
    const other = -(2 * candidate.first - candidate.step) / candidate.step - count;
    return other > 0 && Number.isInteger(other) ? null : { progression: candidate, n: count };
  });
  const { first, step: d } = progression;
  const total = arithmeticSum(progression, n);
  return {
    prompt: `${ARITHMETIC}Скільки перших членів треба взяти, щоб їхня сума дорівнювала ${num(total)}?`,
    question: firstAndDifference(progression),
    hint: FORMULA.arithmeticSumByStep,
    solution: [
      `$(${num(2 * first)} + ${inBrackets(d)}(n − 1))/2·n = ${num(total)}$`,
      `$${sumOf([d, "n²"], [2 * first - d, "n"], [-2 * total, ""])} = 0$`,
      `Натуральний корінь: $n = ${n}$`,
    ],
    answer: one(n),
  };
}
function termBySumFormula(): Draft {
  const [p, r, n] = [pick([1, 2, 3]), randomNonZero(-6, 8), randomInt(4, 12)];
  const total = (k: number) => p * k * k + r * k;
  const [S, before] = [total(n), total(n - 1)];
  return {
    prompt: `Суму перших n членів прогресії задано формулою. Знайди $a_${n}$`,
    question: `$S_n = ${sumOf([p, "n²"], [r, "n"])}$`,
    hint: `$a_${n} = S_${n} − S_${n - 1}$`,
    solution: [
      `$S_${n} = ${num(S)}$, $S_${n - 1} = ${num(before)}$`,
      `$a_${n} = ${num(S)} − ${inBrackets(before)} = ${num(S - before)}$`,
    ],
    answer: one(S - before),
  };
}

/* ---------- геометрична прогресія ---------- */

const ONE_LESS = "Степінь на одиницю менший за номер члена";

function findRatio(): Draft {
  const { first, step: q } = randomGeometric(4);
  const terms = geometric(first, q, 4);
  return {
    prompt: "Знайди знаменник геометричної прогресії",
    question: seriesText(terms),
    hint: "Поділи другий член на перший",
    solution: [
      `$q = ${exact(terms[1]!)}$ : $${exactInBrackets(first)} = ${exact(q)}$`,
      <Jumps terms={terms} step={multiplication(q)} />,
    ],
    answer: one(q, trap(1 / q, "Ділимо наступний член на попередній")),
  };
}
function nextGeometric(): Draft {
  const { first, step: q } = randomGeometric(5);
  const terms = geometric(first, q, 5);
  const [fourth, fifth] = [terms[3]!, terms[4]!];
  return {
    prompt: "Знайди наступний член геометричної прогресії",
    question: seriesText(terms.slice(0, 4)),
    hint: "Спочатку знайди знаменник q",
    solution: [
      `$q = ${exact(q)}$`,
      `$${exact(fourth)}·${exactInBrackets(q)} = ${exact(fifth)}$`,
      <Jumps terms={terms} step={multiplication(q)} />,
    ],
    answer: one(fifth),
  };
}
function nearGeometricTerm(): Draft {
  const n = randomInt(3, 5);
  const progression = randomGeometric(n);
  const { first, step: q } = progression;
  return {
    prompt: `${GEOMETRIC}Знайди $b_${n}$`,
    question: firstAndRatio(progression),
    hint: `Помнож перший член на q ${plural(n - 1, TIMES)}`,
    solution: [
      FORMULA.geometricTerm,
      findGeometricTerm(progression, n),
      <Jumps terms={geometric(first, q, n)} step={multiplication(q)} isEndless={false} />,
    ],
    answer: one(geometricTerm(progression, n), trap(first * q ** n, ONE_LESS)),
  };
}
function recognizeGeometric(): Draft {
  const [first, q] = [randomNonZero(-4, 5), pick([2, 3, -2, -3])];
  const progression = geometric(first, q, 4);
  const others = [
    arithmetic(randomNonZero(-9, 12), randomDifference(), 4),
    squares(),
    spoilLast(geometric(randomInt(1, 4), pick([2, 3]), 4), [2, -2, 4]),
  ];
  return {
    prompt: "Яка послідовність є геометричною прогресією?",
    question: "Обери одну",
    record: "яка послідовність геометрична",
    hint: "Частка сусідніх членів має бути однаковою",
    solution: [`У послідовності ${seriesText(progression)} кожний наступний член дорівнює попередньому, помноженому на $${num(q)}$`],
    answer: choice(shuffle([progression, ...others]).map((terms) => seriesText(terms)), seriesText(progression)),
  };
}

function farGeometricTerm(): Draft {
  const n = randomInt(5, 8);
  const progression = randomGeometric(n, [2, -2, 3, -3, 1 / 2, -1 / 2, 1 / 3, 10]);
  const value = geometricTerm(progression, n);
  return {
    prompt: `${GEOMETRIC}Знайди $b_${n}$`,
    question: firstAndRatio(progression),
    hint: FORMULA.geometricTerm,
    solution: [FORMULA.geometricTerm, findGeometricTerm(progression, n)],
    answer: one(
      value,
      trap(value * progression.step, ONE_LESS),
      trap(-value, "Перевір знак: степінь парний чи непарний?"),
    ),
  };
}
function firstGeometricTerm(): Draft {
  const n = randomInt(3, 6);
  const progression = randomGeometric(n);
  const { first, step: q } = progression;
  const value = exact(geometricTerm(progression, n));
  const qPower = `q${power(n - 1)}`;
  return {
    prompt: `${GEOMETRIC}Знайди $b_1$`,
    question: `$b_${n} = ${value}$, $q = ${exact(q)}$`,
    hint: `$b_1 = b_${n}/${qPower}$`,
    solution: [
      `$${qPower} = ${exact(q ** (n - 1))}$`,
      `$b_1 = ${value}$ : $${exactInBrackets(q ** (n - 1))} = ${exact(first)}$`,
    ],
    answer: one(first),
  };
}
const sumOfGeometric = (progression: Progression, n: number, ...traps: Trap[]): Draft => ({
  prompt: `${GEOMETRIC}Знайди суму перших ${n} членів`,
  question: firstAndRatio(progression),
  hint: FORMULA.geometricSum,
  solution: [FORMULA.geometricSum, findGeometricSum(progression, n)],
  answer: one(geometricSum(progression, n), ...traps),
});
function sumOfWholeGeometric(): Draft {
  const { progression, n } = until(() => {
    const [candidate, count] = [{ first: randomInt(1, 6), step: pick([2, 3, -2, 4, 5]) }, randomInt(3, 6)];
    return Math.abs(geometricTerm(candidate, count + 1)) > 9000 ? null : { progression: candidate, n: count };
  });
  return sumOfGeometric(progression, n, trap(geometricTerm(progression, n), "Це останній член, а потрібна сума"));
}
function chooseGeometricFormula(): Draft {
  const b = randomInt(2, 9);
  const q = until(() => {
    const value = pick([2, 3, 4, 5, -2, -3]);
    return value === b ? null : value;
  });
  const formula = `${b}·${inBrackets(q)}^{n − 1}`;
  const others = [`${b}·${inBrackets(q)}^{n}`, linear(q * b - b, 2 * b - q * b), `${num(q)}·${b}^{n − 1}`];
  const asOption = (source: string) => `$b_n = ${source}$`;
  return {
    prompt: "Обери формулу n-го члена геометричної прогресії",
    question: seriesText(geometric(b, q, 4)),
    hint: FORMULA.geometricTerm,
    solution: [`$b_1 = ${b}$, $q = ${num(q)}$`, asOption(formula)],
    answer: choice(shuffle([formula, ...others]).map(asOption), asOption(formula)),
  };
}

function ratioByTwoTerms(): Draft {
  const [m, distance] = [randomInt(1, 4), randomInt(2, 3)];
  const n = m + distance;
  const progression = randomGeometric(n, [2, 3, -2, -3, 1 / 2, 5, -1 / 2]);
  const { step: q } = progression;
  const [p, v] = [exact(geometricTerm(progression, m)), exact(geometricTerm(progression, n))];
  const qPower = `q${power(distance)}`;
  const size = Math.abs(q);
  const hasTwo = distance === 2;
  return {
    prompt: `${GEOMETRIC}${hasTwo ? "Знайди всі можливі значення q" : "Знайди q"}`,
    question: `$b_${m} = ${p}$, $b_${n} = ${v}$`,
    hint: `$b_${n} = b_${m}·${qPower}$`,
    solution: [
      `$${qPower} = ${v}$ : $${exactInBrackets(geometricTerm(progression, m))} = ${exact(q ** distance)}$`,
      hasTwo ? `$q = ${exact(size)}$ або $q = ${exact(-size)}$` : `$q = ${exact(q)}$`,
    ],
    answer: hasTwo ? several([-size, size]) : one(q),
  };
}
function sumWithFractions(): Draft {
  const n = randomInt(4, 6);
  return sumOfGeometric(randomGeometric(n, [1 / 2, -2, -3, 1 / 3, -1 / 2]), n);
}
function middleGeometricTerm(): Draft {
  const q = pick([2, 3, 4, 3 / 2, 1 / 2]);
  const before = randomInt(1, 6) * (Number.isInteger(q) ? 1 : 4);
  const [middle, after] = [before * q, before * q * q];
  const m = randomInt(2, 9);
  const isPositive = chance(0.4);
  return {
    prompt: `${GEOMETRIC}${isPositive ? "Усі члени додатні. Знайди" : "Знайди всі можливі значення"} $b_${m}$`,
    question: `$b_${m - 1} = ${exact(before)}$, $b_${m + 1} = ${exact(after)}$`,
    hint: "Квадрат члена дорівнює добутку сусідніх",
    solution: [
      `$b_${m}² = ${exact(before)}·${exact(after)} = ${exact(before * after)}$`,
      `$b_${m} = ${exact(middle)}$${isPositive ? "" : ` або $b_${m} = ${exact(-middle)}$`}`,
    ],
    answer: isPositive ? one(middle) : several([-middle, middle]),
  };
}
function numberInGeometric(): Draft {
  const { progression, n } = until(() => {
    const [count, first, step] = [randomInt(5, 9), pick([1, 2, 3, 5]), pick([2, 3, -2])];
    const candidate = { first, step };
    return Math.abs(geometricTerm(candidate, count)) > 4000 ? null : { progression: candidate, n: count };
  });
  const { first, step: q } = progression;
  const value = geometricTerm(progression, n);
  return {
    prompt: `Який номер має член геометричної прогресії, що дорівнює ${num(value)}?`,
    question: seriesText(geometric(first, q, 3)),
    hint: "Поділи число на $b_1$ і запиши як степінь q",
    solution: [
      `$${num(value)} = ${first}·${inBrackets(q)}^{n − 1}$`,
      `$${inBrackets(q)}^{n − 1} = ${num(value / first)} = ${inBrackets(q)}${power(n - 1)}$, $n = ${n}$`,
    ],
    answer: one(n, trap(n - 1, "Це показник степеня n − 1, додай одиницю")),
  };
}

function geometricWithUnknown(): Draft {
  const q = pick([2, 3, -2, 3 / 2, 1 / 2, -1 / 2]);
  const first = randomNonZero(-5, 6) * (Number.isInteger(q) ? 1 : 4);
  const x = randomNonZero(-9, 9);
  const [a, b, c] = geometric(first, q, 3).map((term) => term - x) as [number, number, number];
  const [left, middle, right] = [a, b, c].map((n) => plus("x", n));
  const square = b ? `(${middle})²` : "x²";
  const product = `${a ? `(${left})` : "x"}${c ? `(${right})` : "·x"}`;
  return {
    prompt: "При якому x ці числа є послідовними членами геометричної прогресії?",
    question: expressionsText([left!, middle!, right!]),
    hint: "Квадрат середнього члена дорівнює добутку крайніх",
    solution: [`$${square} = ${product}$`, `$${times(2 * b - a - c)} = ${num(a * c - b * b)}$, $x = ${num(x)}$`],
    answer: one(x),
  };
}
function endlessSum(): Draft {
  const q = pick([1 / 2, -1 / 2, 1 / 3, -1 / 3, 2 / 3, 3 / 4, 1 / 4, 1 / 5]);
  const first = pick([1, 2, 3, 4, 6, 8, 9, 10, 12, 18]);
  return {
    prompt: "Знайди суму нескінченної геометричної прогресії",
    question: seriesText(geometric(first, q, 3)),
    hint: `${FORMULA.endlessSum}, якщо $−1 < q < 1$`,
    solution: [
      firstAndRatio({ first, step: q }),
      `$S = ${first}/(1 − ${q < 0 ? exactInBrackets(q) : exact(q)}) = ${exact(first / (1 - q))}$`,
    ],
    answer: one(first / (1 - q)),
  };
}
function periodicFraction(): Draft {
  const { hasTwoDigits, value } = until(() => {
    const isLong = chance(0.5);
    const digits = isLong ? randomInt(1, 98) : randomInt(1, 8);
    return isLong && digits % 11 === 0 ? null : { hasTwoDigits: isLong, value: digits };
  });
  const period = String(value).padStart(hasTwoDigits ? 2 : 1, "0");
  const base = hasTwoDigits ? 100 : 10;
  const fraction = `${value}/${base - 1}`;
  const reduced = exact(value / (base - 1));
  return {
    prompt: "Запиши періодичний дріб звичайним дробом",
    question: `0,(${period})`,
    hint: "Це сума нескінченної геометричної прогресії",
    solution: [
      `0,(${period}) = $${value}/${base} + ${value}/${base ** 2}$ + …`,
      `$q = 1/${base}$, $S = ${value}/${base}$ : $(1 − 1/${base}) = ${fraction}${reduced === fraction ? "" : ` = ${reduced}`}$`,
    ],
    answer: one(value / (base - 1)),
  };
}
function countByGeometricSum(): Draft {
  const { progression, n } = until(() => {
    const [first, step, count] = [pick([1, 2, 3, 4, 5]), pick([2, 3, -2]), randomInt(4, 8)];
    const candidate = { first, step };
    return Math.abs(geometricSum(candidate, count)) > 4000 ? null : { progression: candidate, n: count };
  });
  const { first, step: q } = progression;
  const total = num(geometricSum(progression, n));
  return {
    prompt: `${GEOMETRIC}Скільки перших членів треба взяти, щоб їхня сума дорівнювала ${total}?`,
    question: firstAndRatio(progression),
    hint: FORMULA.geometricSum,
    solution: [
      `$(${first}·(${inBrackets(q)}^{n} − 1))/(${num(q)} − 1) = ${total}$`,
      `$${inBrackets(q)}^{n} = ${num(q ** n)}$, $n = ${n}$`,
    ],
    answer: one(n),
  };
}
function insertTwoNumbers(): Draft {
  const q = pick([2, 3, -2, -3, 4, 1 / 2, 5]);
  const first = randomNonZero(-5, 6) * (q === 0.5 ? 8 : 1);
  const terms = geometric(first, q, 4);
  const [a, b, c, d] = terms.map(num);
  return {
    prompt: `Встав між числами $${a}$ і $${d}$ два числа так, щоб утворилася геометрична прогресія`,
    question: `$${a}$; ?; ?; $${d}$`,
    hint: "$b_4 = b_1·q³$",
    solution: [
      `$q³ = ${d}$ : $${inBrackets(first)} = ${exact(q ** 3)}$, $q = ${exact(q)}$`,
      `Числа: $${b}$ і $${c}$`,
      <Jumps terms={terms} step={multiplication(q)} isEndless={false} />,
    ],
    answer: several([terms[1]!, terms[2]!]),
  };
}

/* ---------- прикладні задачі ---------- */

/** Умова стоїть на місці питання, а саме питання — над нею */
const story = (question: string, prompt: string, rest: Omit<Draft, "prompt" | "question" | "layout">): Draft => ({
  prompt,
  question,
  layout: "story",
  ...rest,
});
const theatre = (first: number, d: number) =>
  `У першому ряду амфітеатру ${plural(first, PLACES)}, а в кожному наступному на ${d} більше, ніж у попередньому.`;
const IT_IS_ARITHMETIC = ({ first, step }: Progression) => `Арифметична прогресія: $a_1 = ${first}$, $d = ${step}$`;

function seatsInRow(): Draft {
  const p = { first: randomInt(12, 30), step: randomInt(1, 4) };
  const n = randomInt(5, 14);
  return story(theatre(p.first, p.step), `Скільки місць у ${n}-му ряду?`, {
    hint: FORMULA.arithmeticTerm,
    solution: [IT_IS_ARITHMETIC(p), findArithmeticTerm(p, n)],
    answer: one(arithmeticTerm(p, n), trap(arithmeticTerm(p, n + 1), ADDED_TOO_MUCH)),
  });
}
function bacteria(): Draft {
  const [start, q, hours] = [pick([50, 100, 200, 300, 500]), pick([2, 2, 3]), randomInt(3, 5)];
  const count = start * q ** hours;
  return story(`У колонії ${start} бактерій. Щогодини їх стає у ${q} рази більше.`, `Скільки бактерій буде через ${hours} год?`, {
    hint: "Це геометрична прогресія. Скільки разів відбудеться множення?",
    solution: [`За ${hours} год кількість ${plural(hours, TIMES)} множиться на ${q}`, `$${start}·${q}${power(hours)} = ${count}$`],
    answer: one(count, trap(count / q, `Через ${hours} год множення відбудеться ${plural(hours, TIMES)}, а не ${hours - 1}`)),
  });
}
function weeklySavings(): Draft {
  const p = { first: 5 * randomInt(4, 20), step: 5 * randomInt(1, 6) };
  const n = randomInt(5, 12);
  return story(
    `Першого тижня Соломія відклала ${p.first} грн, а кожного наступного відкладала на ${p.step} грн більше, ніж попереднього.`,
    `Скільки гривень вона відклала за ${n}-й тиждень?`,
    {
      hint: FORMULA.arithmeticTerm,
      solution: [IT_IS_ARITHMETIC(p), findArithmeticTerm(p, n)],
      answer: one(arithmeticTerm(p, n), trap(arithmeticTerm(p, n + 1), ADDED_TOO_MUCH)),
    },
  );
}

/** Знаходить останній член, а потім суму */
const sumSteps = (p: Progression, n: number) => [findArithmeticTerm(p, n), findSumByEnds(p.first, arithmeticTerm(p, n), n)];
const totalAnswer = (p: Progression, n: number, message: string) => one(arithmeticSum(p, n), trap(arithmeticTerm(p, n), message));

function seatsInTheatre(): Draft {
  const p = { first: randomInt(12, 30), step: randomInt(1, 4) };
  const n = randomInt(8, 20);
  return story(`${theatre(p.first, p.step)} Усього ${plural(n, ["ряд", "ряди", "рядів"])}.`, "Скільки місць в амфітеатрі?", {
    hint: "Знайди кількість місць в останньому ряду, а потім суму",
    solution: [`$a_1 = ${p.first}$, $d = ${p.step}$, $n = ${n}$`, ...sumSteps(p, n)],
    answer: totalAnswer(p, n, "Це місця лише в останньому ряду"),
  });
}
function pagesInBook(): Draft {
  const p = { first: randomInt(10, 25), step: randomInt(2, 6) };
  const n = randomInt(6, 14);
  return story(
    `Першого дня Максим прочитав ${plural(p.first, PAGES)}, а кожного наступного дня читав на ${p.step} більше, ніж попереднього. Книжку він прочитав за ${n} днів.`,
    "Скільки сторінок у книжці?",
    {
      hint: "Знайди суму арифметичної прогресії",
      solution: sumSteps(p, n),
      answer: totalAnswer(p, n, "Це сторінки лише за останній день"),
    },
  );
}
function freeFall(): Draft {
  const p = { first: 4.9, step: 9.8 };
  const n = randomInt(4, 10);
  const asksTotal = chance(0.5);
  const [last, total] = [num(arithmeticTerm(p, n)), num(arithmeticSum(p, n))];
  return story(
    "Тіло, яке вільно падає, за першу секунду пролітає 4,9 м, а за кожну наступну на 9,8 м більше.",
    asksTotal ? `Скільки метрів воно пролетить за ${n} с?` : `Скільки метрів воно пролетить за ${n}-ту секунду?`,
    {
      hint: asksTotal ? "Знайди суму арифметичної прогресії" : FORMULA.arithmeticTerm,
      solution: [
        "$a_1 = 4,9$, $d = 9,8$",
        `$a_${n} = 4,9 + 9,8·${n - 1} = ${last}$`,
        ...(asksTotal ? [`$S_${n} = (4,9 + ${last})/2·${n} = ${total}$`] : []),
      ],
      answer: number(asksTotal ? total : last),
    },
  );
}
function spreadingNews(): Draft {
  const n = randomInt(5, 9);
  return story(
    "Учень розповів новину двом друзям. Кожен із них за годину розповів її ще двом, які її не знали, і так щогодини.",
    `Скільки людей дізнається новину на ${n}-му кроці? (На першому кроці — 2)`,
    {
      hint: FORMULA.geometricTerm,
      solution: ["Геометрична прогресія: $b_1 = 2$, $q = 2$", findGeometricTerm({ first: 2, step: 2 }, n)],
      answer: one(2 ** n),
    },
  );
}

/** Щороку сума змінюється на percent відсотків */
function yearly(start: number, percent: number, years: number) {
  const factor = 1 + percent / 100;
  const value = num(start * factor ** years);
  return {
    factor: num(factor),
    value,
    solution: [
      `Геометрична прогресія зі знаменником $q = 1 ${signOf(percent)} ${Math.abs(percent)}/100 = ${num(factor)}$`,
      `$${start}·${num(factor)}${power(years)} = ${value}$`,
    ],
    /** Якщо щороку брати відсоток від початкової суми */
    simple: num(start * (1 + (years * percent) / 100)),
  };
}
function deposit(): Draft {
  const [start, percent, years] = [1000 * pick([10, 20, 30, 40, 50]), pick([5, 10, 20]), randomInt(2, 3)];
  const { factor, value, solution, simple } = yearly(start, percent, years);
  return story(
    `На депозит поклали ${start} грн під ${percent} % річних. Відсотки щороку додають до вкладу.`,
    `Скільки гривень буде на рахунку через ${years} роки?`,
    {
      hint: `Щороку сума множиться на ${factor}`,
      solution,
      answer: number(value, { traps: [[simple, "Відсотки нараховують і на вже додані відсотки"]] }),
    },
  );
}
function well(): Draft {
  const p = { first: 50 * randomInt(4, 10), step: 50 * randomInt(1, 4) };
  const n = randomInt(6, 15);
  return story(
    `За перший метр глибини криниці майстрові платять ${p.first} грн, а за кожний наступний на ${p.step} грн більше, ніж за попередній.`,
    `Скільки гривень коштує криниця завглибшки ${n} м?`,
    { hint: FORMULA.arithmeticSumByStep, solution: sumSteps(p, n), answer: totalAnswer(p, n, "Це плата лише за останній метр") },
  );
}
function anglesOfTriangle(): Draft {
  const smallest = randomInt(10, 55);
  return story(
    `Градусні міри кутів трикутника утворюють арифметичну прогресію. Найменший кут дорівнює ${smallest}°.`,
    "Знайди найбільший кут (у градусах)",
    {
      hint: "Середній кут — середнє арифметичне двох інших. Чому дорівнює сума всіх трьох?",
      solution: [
        "Сума трьох членів дорівнює потроєному середньому, тому середній кут $180/3 = 60$",
        `$60 + (60 − ${smallest}) = ${120 - smallest}$`,
      ],
      answer: one(120 - smallest),
    },
  );
}
function halfLife(): Draft {
  const DAYS: Forms = ["добу", "доби", "діб"];
  const [period, count] = [pick([2, 3, 5, 8]), randomInt(3, 6)];
  const left = pick([1, 2, 3, 5]);
  const start = 2 ** count * left;
  const time = period * count;
  return story(
    `Період піврозпаду речовини ${plural(period, DAYS)}: за цей час її маса зменшується вдвічі. Початкова маса ${start} г.`,
    `Скільки грамів залишиться через ${plural(time, DAYS)}?`,
    {
      hint: "Скільки періодів піврозпаду мине?",
      solution: [`$${time}/${period} = ${count}$ — стільки разів маса зменшиться вдвічі`, `$${start}·(1/2)${power(count)} = ${left}$`],
      answer: one(left),
    },
  );
}
function depreciation(): Draft {
  const [start, percent, years] = [1000 * pick([100, 200, 400, 500]), pick([10, 20]), randomInt(2, 3)];
  const { factor, value, solution, simple } = yearly(start, -percent, years);
  return story(
    `Вартість обладнання щороку зменшується на ${percent} %. Зараз воно коштує ${start} грн.`,
    `Скільки гривень воно коштуватиме через ${years} роки?`,
    {
      hint: `Щороку вартість множиться на ${factor}`,
      solution,
      answer: number(value, { traps: [[simple, "Відсоток щороку беруть від нової вартості"]] }),
    },
  );
}

function daysOfReading(): Draft {
  const p = { first: randomInt(8, 24), step: randomInt(1, 5) };
  const { first, step: d } = p;
  const n = randomInt(6, 15);
  const total = arithmeticSum(p, n);
  return story(
    `Книжка має ${plural(total, PAGES)}. Першого дня Дарина прочитала ${plural(first, PAGES)}, а кожного наступного дня читала на ${d} більше, ніж попереднього.`,
    "За скільки днів вона прочитала книжку?",
    {
      hint: `${FORMULA.arithmeticSumByStep}. Склади рівняння відносно n`,
      solution: [
        `$(2·${first} + ${times(d, "(n − 1)")})/2·n = ${total}$`,
        `$${sumOf([d, "n²"], [2 * first - d, "n"], [-2 * total, ""])} = 0$`,
        `Натуральний корінь: $n = ${n}$`,
      ],
      answer: one(n),
    },
  );
}
function sidesOfTriangle(): Draft {
  const k = randomInt(1, 9);
  const [a, b, c] = [3 * k, 4 * k, 5 * k];
  return story(
    `Сторони прямокутного трикутника утворюють арифметичну прогресію, а його периметр ${12 * k} см.`,
    "Знайди сторони (у сантиметрах)",
    {
      hint: "Познач сторони a − d, a, a + d і скористайся теоремою Піфагора",
      solution: [
        `$3a = ${12 * k}$, $a = ${b}$`,
        `$(${b} − d)² + ${b}² = (${b} + d)²$, звідси $${16 * k}d = ${16 * k * k}$, $d = ${k}$`,
        `Сторони: ${a}; ${b}; ${c}`,
      ],
      answer: several([a, b, c]),
    },
  );
}
function logs(): Draft {
  const [top, n] = [randomInt(3, 8), randomInt(8, 16)];
  const bottom = top + n - 1;
  return story(
    `Колоди складено рядами: у нижньому ряду ${bottom}, у кожному вищому на одну менше, у верхньому ${top}.`,
    "Скільки всього колод?",
    {
      hint: "Скільки рядів? Це номер останнього члена прогресії",
      solution: [`Кількість рядів: $${bottom} − ${top} + 1 = ${n}$`, findSumByEnds(bottom, top, n)],
      answer: one(
        arithmeticSum({ first: top, step: 1 }, n),
        trap(((bottom + top) / 2) * (n - 1), "Перевір кількість рядів: крайні теж рахуємо"),
      ),
    },
  );
}
function grainsOnChessboard(): Draft {
  const n = randomInt(6, 12);
  return story(
    "На першу клітинку шахівниці поклали 1 зернину, а на кожну наступну вдвічі більше, ніж на попередню.",
    `Скільки зернин лежить на перших ${n} клітинках разом?`,
    {
      hint: FORMULA.geometricSum,
      solution: ["$b_1 = 1$, $q = 2$", findGeometricSum({ first: 1, step: 2 }, n)],
      answer: one(
        2 ** n - 1,
        trap(2 ** (n - 1), "Це зернини лише на останній клітинці"),
        trap(2 ** n, "Перевір формулу: у чисельнику віднімаємо 1"),
      ),
    },
  );
}
function bouncingBall(): Draft {
  const height = pick([16, 32, 64, 81, 27, 48]);
  const q = height === 81 || height === 27 ? 1 / 3 : 1 / 2;
  const n = randomInt(3, 4);
  const bounces = geometric(height, q, n + 1).slice(1);
  const path = height + 2 * sum(bounces);
  return story(
    `М'яч упав із висоти ${height} дм. Після кожного удару він підскакує на ${q === 1 / 2 ? "половину" : "третину"} попередньої висоти.`,
    `Який шлях (у дм) він пройде до ${n + 1}-го удару об землю?`,
    {
      hint: "Після першого удару кожну висоту м'яч проходить двічі: вгору і вниз",
      solution: [
        `Висоти підскоків: ${seriesText(bounces, "")}`,
        `$${height} + 2·(${bounces.map(exact).join(" + ")}) = ${exact(path)}$`,
      ],
      answer: one(path),
    },
  );
}

/* ---------- тренажер ---------- */

const sections: Record<string, Section> = {
  seq: {
    label: "Послідовності",
    title: "Числові послідовності",
    rules: [
      "$a_n$ — член послідовності з номером n",
      "Формула n-го члена: підстав номер і отримай член",
      "Рекурентна формула виражає наступний член через попередні",
      "Номер члена — завжди натуральне число",
    ],
    examples: [
      "$a_n = 3n − 2$, знайди $a_5$",
      "$a_1 = 2$, $a_{n+1} = 3a_n − 1$",
      "формула за членами, номер члена",
      "кількість від'ємних членів, найменший член",
    ],
    tasks: {
      1: [termOfLinear, continueSequence, termByNumber],
      2: [termOfQuadratic, termWithAlternatingSign, termOfFraction, recurrentTerm],
      3: [chooseFormula, numberInQuadratic, numberInLinear],
      4: [countNegative, smallestTerm, countBelow, recurrentByTwo],
    },
  },
  ar: {
    label: "Арифметична",
    title: "Арифметична прогресія",
    rules: [
      "$a_{n+1} = a_n + d$, $d$ — різниця",
      FORMULA.arithmeticTerm,
      FORMULA.arithmeticSum,
      FORMULA.arithmeticSumByStep,
      "Кожний член — середнє арифметичне сусідніх: $a_n = (a_{n−1} + a_{n+1})/2$",
    ],
    examples: [
      "$d$, наступний член, $a_4$",
      "$a_20$, сума, формула n-го члена",
      "$d$ за двома членами, номер члена",
      "$S_n$ за двома членами, число x, сума кратних",
    ],
    tasks: {
      1: [findDifference, nextArithmetic, nearArithmeticTerm, recognizeArithmetic],
      2: [farArithmeticTerm, firstArithmeticTerm, sumByEnds, writeArithmeticFormula],
      3: [byTwoTerms, numberInArithmetic, sumOfArithmetic, middleArithmeticTerm],
      4: [sumByTwoTerms, countBySign, sumOfMultiples, arithmeticWithUnknown, countBySum, termBySumFormula],
    },
  },
  geo: {
    label: "Геометрична",
    title: "Геометрична прогресія",
    rules: [
      "$b_{n+1} = b_n·q$, $q$ — знаменник",
      FORMULA.geometricTerm,
      FORMULA.geometricSum,
      "$b_n² = b_{n−1}·b_{n+1}$",
      `Нескінченна прогресія, якщо $−1 < q < 1$: ${FORMULA.endlessSum}`,
    ],
    examples: [
      "$q$, наступний член, $b_4$",
      "$b_7$, $b_1$, сума",
      "$q$ за двома членами, номер члена",
      "нескінченна сума, $0,(36)$, число x",
    ],
    tasks: {
      1: [findRatio, nextGeometric, nearGeometricTerm, recognizeGeometric],
      2: [farGeometricTerm, firstGeometricTerm, sumOfWholeGeometric, chooseGeometricFormula],
      3: [ratioByTwoTerms, sumWithFractions, middleGeometricTerm, numberInGeometric],
      4: [geometricWithUnknown, endlessSum, periodicFraction, countByGeometricSum, insertTwoNumbers],
    },
  },
  word: {
    label: "Прикладні задачі",
    title: "Прикладні задачі",
    rules: [
      "Визнач, що змінюється: додають те саме число чи множать на те саме число",
      "Додають — арифметична, множать — геометрична",
      "Потрібен один член чи сума всіх?",
      "Збільшення на p %: множимо на $1 + p/100$",
    ],
    examples: [
      "ряди в залі, бактерії",
      "кількість місць у залі, вільне падіння",
      "депозит, криниця, піврозпад",
      "дні читання, трикутник, шахівниця",
    ],
    tasks: {
      1: [seatsInRow, bacteria, weeklySavings],
      2: [seatsInTheatre, pagesInBook, freeFall, spreadingNews],
      3: [deposit, well, anglesOfTriangle, halfLife, depreciation],
      4: [daysOfReading, sidesOfTriangle, logs, grainsOnChessboard, bouncingBall],
    },
  },
};

export default sectionTrainer(
  {
    storageKey: "progresiyi-v1",
    grade: 9,
    subject: "алгебра",
    title: "Послідовності та прогресії",
    intro:
      "Якщо чисел кілька, запиши їх через крапку з комою: −3;\u00a03. " +
      "Дріб — через /, формулу n-го члена можна не спрощувати.",
    defaultMode: "ar",
  },
  {
    keypad: {
      columns: 6,
      keys: [...signKeys("789()"), { key: ERASE }, ...signKeys("456+−/1230,;"), { key: OK, span: 6 }],
    },
    maxLength: 64,
  },
  sections,
);
