import { Formula } from "../../components/Formula";
import { numerator } from "../core/fractions";
import { addSteps, MINUS, noteLines, type AddSign } from "../core/fractionSteps";
import type { FractionDraft } from "../core/fractionTask";
import { lcm, relation, type Relation } from "../core/numbers";
import { NumberLine } from "../core/NumberLine";
import { plural } from "../core/plural";
import { chance, pick, randomInt } from "../core/random";
import { fromImproper, markup as mixedMarkup, randomDenominators, randomNumerator, type DenominatorKind } from "../core/rational";
import * as Q from "../core/signed";
import { rational, type Rational } from "../core/signed";
import { expressionTask, signedTask, trapAt } from "../core/signedSteps";
import { line, note, type SolutionLine } from "../core/solution";
import type { Level, Task, Trainer } from "../core/types";
import { right, wrongSeeSolution } from "../core/verdict";

const UNITS = ["одиницю", "одиниці", "одиниць"] as const;
const PARTS = ["частину", "частини", "частин"] as const;

const { markup, bracketed, integer, randomInteger } = Q;
const zero = rational(0);
/** Дріб зі знаком sign, знаменником до maxDenominator і цілою частиною до maxWhole. */
function randomFraction(maxDenominator: number, maxWhole: number, sign: 1 | -1): Rational {
  const d = randomInt(2, maxDenominator);
  const n = randomNumerator(d);
  return rational(sign * (randomInt(0, maxWhole) * d + n), d);
}
const anyKind = () => pick<DenominatorKind>(["multiple", "coprime", "common"]);

/* ---------- координатна пряма ---------- */

const NEGATIVE_LEAD = "Від’ємне число пиши зі знаком «−»";
const wordsTask = (draft: Omit<FractionDraft, "prompt" | "expected"> & { expected: Rational }) =>
  signedTask({ prompt: "Координатна пряма", layout: "story", ...draft });

/** Знайти координату точки на малюнку. */
function readPointTask(level: Level): Task {
  let parts = 1;
  let marks: number;
  if (level === 1) {
    marks = Q.randomNonZero(-9, 6);
  } else {
    parts = pick([2, 3, 4, 5]);
    do marks = randomInt(level === 2 ? -3 * parts : -6 * parts, 2 * parts);
    while (marks % parts === 0);
  }
  const c = rational(marks, parts);
  const value = Q.valueOf(c);
  const from = Math.min(Math.floor(value), 0) - randomInt(1, 2);
  const right1 = Math.max(Math.ceil(value), 1);
  let to = right1 + randomInt(1, 2);
  if ((to - from) * parts > 32) to = right1 + 1;
  const name = pick(["A", "B", "C", "M", "K", "D"]);

  const count = Math.abs(marks);
  const side = marks < 0 ? "лівіше" : "правіше";
  const where =
    parts === 1
      ? `Одиничний відрізок — від 0 до 1. Точка ${name} лежить на ${plural(count, UNITS)} ${side} від нуля`
      : `Одиничний відрізок поділено на ${parts} рівних частин, кожна — {1/${parts}}. Точка ${name} лежить на ${plural(count, PARTS)} ${side} від нуля`;
  const point = `${name}(${markup(c)})`;
  const improper = `${marks < 0 ? MINUS : ""}{${count}/${parts}}`;
  const needsConversion = parts > 1 && (count > parts || c.bottom !== parts);
  return signedTask({
    prompt: `Яку координату має точка ${name}?`,
    lead: NEGATIVE_LEAD,
    question: "",
    picture: <NumberLine from={from} to={to} parts={parts} point={{ value, name }} />,
    expected: c,
    traps: marks < 0 ? [trapAt(Q.abs(c), "Точка лежить лівіше від нуля — її координата від’ємна")] : [],
    solution: [
      note(where + (marks < 0 ? ". Числа ліворуч від нуля від’ємні" : "")),
      line(needsConversion ? `${improper} = ${markup(c)};\u00a0 ${point}` : point),
    ],
    hint:
      parts === 1
        ? "Порахуй, на скільки одиниць точка віддалена від нуля і в який бік"
        : `Одна поділка — це {1/${parts}}. Порахуй поділки від нуля`,
    record: point,
  });
}

function distanceTask(level: Level): Task {
  let a: Rational;
  let b: Rational;
  if (level <= 2) {
    a = randomInteger(-12, 10);
    do b = randomInteger(-12, 12);
    while (Q.isEqual(a, b));
  } else {
    a = randomFraction(6, 3, -1);
    b = chance(0.5) ? randomFraction(6, 3, 1) : randomInteger(-4, 5);
    if (Q.isEqual(a, b)) b = Q.add(b, rational(1));
  }
  const distance = Q.abs(Q.subtract(a, b));
  const [first, second] = Q.inAnyOrder(a, b);
  const [ma, mb] = [Q.abs(a), Q.abs(b)];
  const bothSides = Q.isNegative(a) !== Q.isNegative(b);
  const points = [`A(${markup(first)})`, `B(${markup(second)})`];
  return wordsTask({
    lead: "Відстань не буває від’ємною",
    question: `Знайди відстань між точками ${points.join(" і ")} на координатній прямій.`,
    expected: distance,
    traps: bothSides
      ? [trapAt(Q.abs(Q.subtract(ma, mb)), "Точки лежать по різні боки від нуля: відстань — це сума їхніх модулів")]
      : [trapAt(Q.add(ma, mb), "Точки лежать по один бік від нуля: від більшого модуля відніми менший")],
    solution: [
      note(
        bothSides
          ? `Точки лежать по різні боки від нуля, тому відстань дорівнює сумі модулів: ${markup(Q.abs(first))} + ${markup(Q.abs(second))}`
          : "Точки лежать по один бік від нуля, тому від більшого модуля віднімаємо менший",
      ),
      line(`AB = |${markup(first)} ${MINUS} ${bracketed(second)}| = ${markup(distance)}`),
    ],
    hint: "Відстань між точками a і b дорівнює |a − b|",
    record: `${points.join(", ")}: AB = ${markup(distance)}`,
  });
}

const MOVE_LEAD = "Ліворуч — менші числа, праворуч — більші";

function moveTask(): Task {
  const a = randomInteger(-9, 9);
  const n = randomInt(2, 12);
  const left = chance(0.5);
  const [lower, higher] = [Q.subtract(a, rational(n)), Q.add(a, rational(n))];
  const [answer, opposite] = left ? [lower, higher] : [higher, lower];
  const equality = `${markup(a)} ${left ? MINUS : "+"} ${n} = ${markup(answer)}`;
  return wordsTask({
    lead: MOVE_LEAD,
    question: `Яке число лежить на координатній прямій на ${plural(n, UNITS)} ${left ? "лівіше" : "правіше"} від числа ${markup(a)}?`,
    expected: answer,
    traps: [
      trapAt(
        opposite,
        left ? "Ліворуч — у бік менших чисел: від числа віднімаємо" : "Праворуч — у бік більших чисел: до числа додаємо",
      ),
    ],
    solution: [note(left ? "Рух ліворуч зменшує число" : "Рух праворуч збільшує число"), line(equality)],
    hint: left ? "Ліворуч — менші числа" : "Праворуч — більші числа",
    record: equality,
  });
}

function twoMovesTask(): Task {
  const start = randomInteger(-8, 8);
  const [toRight, toLeft] = [randomInt(3, 9), randomInt(5, 15)];
  const middle = Q.add(start, rational(toRight));
  const answer = Q.subtract(middle, rational(toLeft));
  return wordsTask({
    lead: MOVE_LEAD,
    question:
      `Точка A(${markup(start)}) перемістилася на ${plural(toRight, UNITS)} праворуч, а потім на ${plural(toLeft, UNITS)} ліворуч. ` +
      "Яка координата нового положення точки?",
    expected: answer,
    traps: [trapAt(Q.add(start, rational(toLeft - toRight)), "Праворуч — додаємо, ліворуч — віднімаємо")],
    solution: [
      note("Рух праворуч збільшує координату, ліворуч — зменшує"),
      line(`${markup(start)} + ${toRight} = ${markup(middle)};\u00a0 ${markup(middle)} ${MINUS} ${toLeft} = ${markup(answer)}`),
    ],
    hint: "Праворуч — додаємо, ліворуч — віднімаємо",
    record: `A(${markup(answer)})`,
  });
}

function integersBetweenTask(): Task {
  for (;;) {
    const a = randomFraction(6, 5, -1);
    const b = chance(0.6) ? randomFraction(6, 4, 1) : randomFraction(6, 1, -1);
    const first = Math.floor(Q.valueOf(a)) + 1;
    const last = Math.ceil(Q.valueOf(b)) - 1;
    const count = last - first + 1;
    if (Q.compare(a, b) >= 0 || count < 1) continue;
    const list = Array.from({ length: count }, (_, i) => integer(first + i)).join(", ");
    const forgotZero = rational(Math.abs(last) + Math.abs(first));
    return wordsTask({
      lead: "Не забудь про нуль",
      question: `Скільки цілих чисел розташовано на координатній прямій між числами ${markup(a)} і ${markup(b)}?`,
      expected: rational(count),
      traps: [
        trapAt(rational(count + 1), "Порахуй ще раз: випиши всі цілі числа між даними"),
        trapAt(forgotZero, "Не забудь число 0 — воно теж ціле"),
      ],
      solution: [
        note(`Найменше ціле число праворуч від ${markup(a)}: ${integer(first)}; найбільше ціле ліворуч від ${markup(b)}: ${integer(last)}`),
        line(`${list} — усього ${count}`),
      ],
      hint: "Знайди найменше і найбільше цілі числа між даними і не пропусти 0",
      record: `між ${markup(a)} і ${markup(b)}: ${count}`,
    });
  }
}

function midpointTask(): Task {
  for (;;) {
    const [a, b] = [randomInteger(-15, 5), randomInteger(-5, 15)];
    if (Q.isEqual(a, b)) continue;
    const sum = Q.add(a, b);
    const middle = Q.divide(sum, rational(2));
    return wordsTask({
      lead: "Число може бути від’ємним або дробовим",
      question: `Знайди координату середини відрізка AB, якщо A(${markup(a)}) і B(${markup(b)}).`,
      expected: middle,
      traps: [trapAt(Q.abs(Q.subtract(a, b)), "Це довжина відрізка. Середина — це півсума координат кінців")],
      solution: [
        note("Координата середини відрізка дорівнює півсумі координат його кінців"),
        line(`{${markup(a)} + ${bracketed(b)}/2} = {${markup(sum)}/2} = ${markup(middle)}`),
      ],
      hint: "Середина відрізка — півсума координат його кінців",
      record: `середина: ${markup(middle)}`,
    });
  }
}

function neighboursTask(): Task {
  const a = randomFraction(8, 6, -1);
  const lower = Math.floor(Q.valueOf(a));
  const inequality = `${integer(lower)} < ${markup(a)} < ${integer(lower + 1)}`;
  return wordsTask({
    lead: NEGATIVE_LEAD,
    question: `Між якими двома сусідніми цілими числами лежить число ${markup(a)}? Запиши менше з них.`,
    expected: rational(lower),
    traps: [trapAt(rational(lower + 1), "Це більше з двох чисел. Для від’ємних чисел менше те, що далі від нуля")],
    solution: [note(`${markup(a)} лежить між ${integer(lower)} і ${integer(lower + 1)}`), line(inequality)],
    hint: "Для від’ємного числа менше сусіднє ціле — далі від нуля",
    record: inequality,
  });
}

function lineTask(level: Level): Task {
  const r = Math.random();
  switch (level) {
    case 1: return r < 0.5 ? readPointTask(1) : r < 0.75 ? distanceTask(1) : moveTask();
    case 2: return r < 0.55 ? readPointTask(2) : r < 0.8 ? distanceTask(2) : moveTask();
    case 3: return r < 0.45 ? readPointTask(3) : r < 0.75 ? distanceTask(3) : neighboursTask();
    case 4: return r < 0.4 ? integersBetweenTask() : r < 0.6 ? midpointTask() : r < 0.8 ? twoMovesTask() : distanceTask(4);
  }
}

/* ---------- модуль і протилежні числа ---------- */

const calculateTask = (draft: Omit<Parameters<typeof expressionTask>[0], "prompt" | "lead">) =>
  expressionTask({ prompt: "Обчисли", lead: "Модуль — відстань від нуля до числа", ...draft });

function absoluteValueTask(a: Rational): Task {
  const answer = Q.abs(a);
  const question = `|${markup(a)}|`;
  let why = a.top ? "Модуль додатного числа дорівнює самому числу" : "Модуль нуля дорівнює нулю";
  if (Q.isNegative(a)) why = "Модуль від’ємного числа дорівнює протилежному числу";
  return calculateTask({
    question,
    expected: answer,
    traps: Q.isNegative(a) ? [trapAt(a, "Модуль — це відстань від нуля, він не буває від’ємним")] : [],
    solution: [note(why), line(`${question} = ${markup(answer)}`)],
    hint: "Модуль — відстань від нуля до числа",
  });
}

const OPPOSITE = { prompt: "Протилежні числа і модуль", lead: "Знак «−» — кнопка на клавіатурі", layout: "story" } as const;

function oppositeTask(a: Rational): Task {
  const answer = Q.negate(a);
  return signedTask({
    ...OPPOSITE,
    question: `Запиши число, протилежне до числа ${markup(a)}.`,
    expected: answer,
    traps: [trapAt(a, "Протилежне число має інший знак")],
    solution: [note("Протилежні числа відрізняються лише знаком"), line(`${MINUS}(${markup(a)}) = ${markup(answer)}`)],
    hint: "Зміни знак числа",
    record: `протилежне до ${markup(a)}: ${markup(answer)}`,
  });
}

function doubleMinusTask(): Task {
  const a = randomInteger(2, 20);
  const question = `−(−${a.top})`;
  return calculateTask({
    question,
    expected: a,
    traps: [trapAt(Q.negate(a), "Мінус перед дужками означає число, протилежне до числа в дужках")],
    solution: [note("Число, протилежне до від’ємного, — додатне"), line(`${question} = ${a.top}`)],
    hint: "Знайди число, протилежне до числа в дужках",
  });
}

function twoAbsoluteValuesTask(): Task {
  const [a, b] = [randomInteger(-30, -2), randomInteger(-20, 20)];
  const sign: AddSign = chance(0.5) ? "+" : MINUS;
  const apply = sign === "+" ? Q.add : Q.subtract;
  const answer = apply(Q.abs(a), Q.abs(b));
  const question = `|${markup(a)}| ${sign} |${markup(b)}|`;
  return calculateTask({
    question,
    expected: answer,
    traps: [trapAt(apply(a, b), "Спершу знайди модулі чисел: модуль не буває від’ємним")],
    solution: [
      note("Спершу знаходимо модулі, потім виконуємо дію"),
      line(`${question} = ${Math.abs(a.top)} ${sign} ${Math.abs(b.top)} = ${markup(answer)}`),
    ],
    hint: "Обчисли кожен модуль",
  });
}

function quotientOfAbsoluteValuesTask(): Task {
  const [b, quotient] = [randomInt(2, 9), randomInt(2, 9)];
  const question = `|−${b * quotient}| : |−${b}|`;
  return calculateTask({
    question,
    expected: rational(quotient),
    solution: [note("Спершу знаходимо модулі, потім ділимо"), line(`${question} = ${b * quotient} : ${b} = ${quotient}`)],
    hint: "Обчисли кожен модуль",
  });
}

function minusAbsoluteValueTask(): Task {
  const a = randomInteger(2, 30);
  const n = a.top;
  return calculateTask({
    question: `−|−${n}|`,
    expected: Q.negate(a),
    traps: [trapAt(a, `Спершу модуль: |−${n}| = ${n}, а мінус перед ним дає −${n}`)],
    solution: [note("Спершу обчислюємо модуль, потім беремо протилежне число"), line(`−|−${n}| = −${n}`)],
    hint: "Спершу обчисли модуль",
  });
}

function fractionAbsoluteValuesTask(): Task {
  const [d1, d2] = randomDenominators(anyKind(), 10, 36);
  const a = rational(-(randomInt(0, 2) * d1 + randomNumerator(d1)), d1);
  const b = rational(-randomNumerator(d2), d2);
  const [ma, mb] = [Q.absMixed(a), Q.absMixed(b)];
  const { chain, notes, result } = addSteps(ma, "+", mb);
  const question = `|${markup(a)}| + |${markup(b)}|`;
  return calculateTask({
    question,
    expected: rational(numerator(result), result.d),
    traps: [trapAt(Q.add(a, b), `Модуль не буває від’ємним: |${markup(a)}| = ${markup(Q.abs(a))}`)],
    solution: [
      note("Модулі від’ємних чисел — протилежні їм числа"),
      line(`${question} = ${mixedMarkup(ma)} + ${mixedMarkup(mb)}`),
      ...noteLines(notes),
      line(chain),
    ],
    hint: "Обчисли модулі, а потім додай дроби",
  });
}

const MODULUS_EQUATION = "Модуль не буває від’ємним";

function modulusEquationTask(): Task {
  const a = chance(0.6) ? randomInteger(2, 20) : randomFraction(9, 4, 1);
  const smaller = chance(0.6);
  const A = markup(a);
  const [answer, other] = smaller ? [Q.negate(a), a] : [a, Q.negate(a)];
  return signedTask({
    prompt: `Знайди ${smaller ? "менший" : "більший"} корінь рівняння`,
    lead: MODULUS_EQUATION,
    question: `|$x$| = ${A}`,
    prefix: "$x$ =",
    expected: answer,
    traps: [
      trapAt(other, smaller ? `Рівняння має два корені: ${A} і −${A}. Менший — від’ємний` : "Більший із двох коренів — додатний"),
    ],
    solution: [note(`Модуль дорівнює ${A} у двох чисел: ${A} і −${A}`), line(`$x$ = ${A} або $x$ = −${A}`)],
    hint: "Яких двох чисел модуль дорівнює правій частині?",
    record: `|$x$| = ${A}: ${markup(answer)}`,
  });
}

function rootCountTask(): Task {
  const sign = pick([-1, 0, 1]);
  const a = sign ? randomInt(2, 9) : 0;
  const { rhs, count, mistake, message, why } = [
    {
      rhs: `−${a}`,
      count: 0,
      mistake: 1,
      message: "Модуль не може бути від’ємним — коренів немає",
      why: "Модуль числа не буває від’ємним, тому коренів немає",
    },
    {
      rhs: "0",
      count: 1,
      mistake: 2,
      message: "Модуль дорівнює нулю лише в числа 0",
      why: "Модуль дорівнює нулю лише в числа 0 — один корінь",
    },
    {
      rhs: `${a}`,
      count: 2,
      mistake: 1,
      message: `Модуль ${a} мають два числа: ${a} і −${a}`,
      why: `Модуль ${a} мають два числа: ${a} і −${a}`,
    },
  ][sign + 1]!;
  return signedTask({
    prompt: "Рівняння з модулем",
    lead: MODULUS_EQUATION,
    layout: "story",
    question: `Скільки коренів має рівняння |$x$| = ${rhs}?`,
    expected: rational(count),
    traps: [trapAt(rational(mistake), message)],
    solution: [note(why), line(`Коренів: ${count}`)],
    hint: "Модуль — відстань від нуля, він не буває від’ємним",
    record: `|$x$| = ${rhs}: ${count}`,
  });
}

function negativeWithModulusTask(): Task {
  const a = randomFraction(9, 4, 1);
  const A = markup(a);
  return signedTask({
    ...OPPOSITE,
    question: `Яке від’ємне число має модуль ${A}?`,
    expected: Q.negate(a),
    traps: [trapAt(a, "Потрібне від’ємне число")],
    solution: [note(`Модуль ${A} мають числа ${A} і −${A}; від’ємне з них — −${A}`), line(`|−${A}| = ${A}`)],
    hint: "Модуль — відстань від нуля, тож таких чисел два",
    record: `|−${A}| = ${A}`,
  });
}

function longExpressionTask(): Task {
  const a = randomInt(5, 30);
  const b = -randomInt(-20, -2);
  const c = randomInt(2, 15);
  const answer = rational(-a + b - c);
  return calculateTask({
    question: `−|−${a}| + |−${b}| − ${c}`,
    expected: answer,
    traps: [trapAt(rational(a + b - c), `Перед першим модулем стоїть мінус: −|−${a}| = −${a}`)],
    solution: [
      note("Спершу обчислюємо модулі, потім виконуємо дії по порядку"),
      line(`−${a} + ${b} − ${c} = ${markup(answer)}`),
    ],
    hint: "Обчисли модулі, не загуби мінус перед першим модулем",
  });
}

function modulusTask(level: Level): Task {
  const r = Math.random();
  switch (level) {
    case 1:
      if (r < 0.45) return absoluteValueTask(chance(0.8) ? randomInteger(-30, 30) : zero);
      return r < 0.75 ? oppositeTask(randomInteger(-25, 25)) : doubleMinusTask();
    case 2:
      if (r < 0.35) return absoluteValueTask(chooseSign(5, 0.75));
      return r < 0.6 ? oppositeTask(chooseSign(4, 0.5)) : twoAbsoluteValuesTask();
    case 3:
      return r < 0.3 ? quotientOfAbsoluteValuesTask() : r < 0.55 ? minusAbsoluteValueTask() : fractionAbsoluteValuesTask();
    case 4:
      if (r < 0.4) return modulusEquationTask();
      return r < 0.6 ? rootCountTask() : r < 0.8 ? negativeWithModulusTask() : longExpressionTask();
  }
}
function chooseSign(maxWhole: number, negativeChance: number): Rational {
  const sign = chance(negativeChance) ? -1 : 1;
  return randomFraction(9, maxWhole, sign);
}

/* ---------- порівняння ---------- */

interface Item {
  value: Rational;
  /** Запис: число, десятковий дріб або вираз */
  text: string;
  /** Обчислення виразу: "|−5| = 5" */
  equality?: string;
  isDecimal?: boolean;
}
const number = (value: Rational): Item => ({ value, text: markup(value) });
const decimalItem = (value: Rational): Item => ({ value, text: Q.decimal(value), isDecimal: true });
const computed = (value: Rational, text: string, result = markup(value)): Item => ({ value, text, equality: `${text} = ${result}` });

const compareAbs = (a: Rational, b: Rational): Relation => relation(Q.compare(Q.abs(a), Q.abs(b)), 0);

/** Порівнює модулі, зводячи їх до спільного знаменника. */
function compareAbsLine(a: Rational, b: Rational): string {
  const [x, y] = [Q.abs(a), Q.abs(b)];
  const sign = compareAbs(a, b);
  if (Q.isWhole(x) && Q.isWhole(y)) return `${markup(x)} ${sign} ${markup(y)}`;
  const common = lcm(x.bottom, y.bottom);
  const expand = (z: Rational) => mixedMarkup(fromImproper((z.top * common) / z.bottom, common));
  return [
    ...[x, y].filter((z) => z.bottom !== common).map((z) => `${markup(z)} = ${expand(z)}`),
    `${expand(x)} ${sign} ${expand(y)}`,
  ].join(";\u00a0 ");
}

type Signs = "different" | "positive" | "negative";

function comparisonTask(first: Item, second: Item): Task {
  const [a, b] = [first.value, second.value];
  const answer = relation(Q.compare(a, b), 0);
  const items = [first, second];
  const isComputed = items.some((x) => x.equality);
  const solution: SolutionLine[] = items.flatMap((x) => (x.equality ? [line(x.equality)] : []));
  const toFraction = (item: Item, other: Item) => {
    if (item.isDecimal && !other.isDecimal && !Q.isWhole(other.value)) solution.push(line(`${item.text} = ${markup(item.value)}`));
  };
  toFraction(first, second);
  toFraction(second, first);

  let signs: Signs;
  if (Math.sign(a.top) !== Math.sign(b.top)) {
    signs = "different";
    solution.push(
      note(
        a.top && b.top
          ? "Будь-яке додатне число більше за будь-яке від’ємне"
          : "Нуль більший за будь-яке від’ємне число і менший за будь-яке додатне",
      ),
    );
  } else if (Q.isNegative(a)) {
    signs = "negative";
    solution.push(note("З двох від’ємних чисел більше те, модуль якого менший"));
    if (first.isDecimal && second.isDecimal) {
      const [x, y] = [first.text.slice(1), second.text.slice(1)];
      solution.push(line(`|${first.text}| = ${x};\u00a0 |${second.text}| = ${y};\u00a0 ${x} ${compareAbs(a, b)} ${y}`));
    } else {
      solution.push(line(compareAbsLine(a, b)));
    }
  } else {
    signs = "positive";
    solution.push(note("Обидва числа додатні — порівнюємо як звичайно"), line(compareAbsLine(a, b)));
  }
  const write = (sign: string) => `${first.text} ${sign} ${second.text}`;
  solution.push(note("Отже,"), line(write(answer)));

  const diagnose = (chosen: string) => {
    if (isComputed && chosen === compareAbs(a, b) && signs !== "positive") {
      return "Спершу обчисли модулі й протилежні числа, а потім порівнюй";
    }
    if (signs === "negative") return "З двох від’ємних чисел більше те, модуль якого менший: воно ближче до нуля";
    if (signs === "different") return "Будь-яке від’ємне число менше за нуль і за будь-яке додатне число";
    return isComputed ? "Спершу обчисли значення виразів" : undefined;
  };
  let hint = isComputed ? "Спершу обчисли значення" : "Порівняй числа";
  if (signs === "negative") hint = "З двох від’ємних чисел більше те, що ближче до нуля";
  if (signs === "different") hint = "Від’ємне число менше за нуль і за будь-яке додатне";
  return {
    prompt: "Порівняй",
    lead: "Обери знак: <, = або >",
    question: write("[?]"),
    hint,
    solution,
    record: write(answer),
    answer: {
      type: "choice",
      options: [
        { key: "<", name: "менше" },
        { key: "=", name: "дорівнює" },
        { key: ">", name: "більше" },
      ],
      placeholder: "обери знак: <, = або >",
      display: write,
      check: (key) => (key === answer ? right : wrongSeeSolution(diagnose(key))),
    },
  };
}

/** Від'ємний десятковий дріб із places цифрами після коми. */
function randomDecimal(max: number, places: number): Rational {
  const m = 10 ** places;
  for (;;) {
    const n = randomInt(1, max * m);
    if (n % 10) return rational(-n, m);
  }
}
/** Повторює, доки числа не стануть різними й досить близькими. */
function differentPair(make: () => [Rational, Rational], maxDifference = Infinity): [Rational, Rational] {
  for (;;) {
    const [a, b] = make();
    if (!Q.isEqual(a, b) && Math.abs(Q.valueOf(a) - Q.valueOf(b)) < maxDifference) return [a, b];
  }
}
const negativeMixed = (w: number, d: number) => rational(-(w * d + randomNumerator(d)), d);

function randomComparison(level: Level): Task {
  const inAnyOrder = (a: Item, b: Item) => comparisonTask(...Q.inAnyOrder(a, b));
  const r = Math.random();
  if (level === 1) {
    if (r < 0.45) {
      const [a, b] = differentPair(() => [randomInteger(-20, -1), randomInteger(-20, -1)]);
      return inAnyOrder(number(a), number(b));
    }
    if (r < 0.8) return inAnyOrder(number(randomInteger(-20, -1)), number(chance(0.25) ? zero : randomInteger(1, 20)));
    const [a, b] = [randomInteger(2, 12), randomInteger(-12, 12)];
    return inAnyOrder(computed(a, `|−${a.top}|`), number(b));
  }
  if (level === 2) {
    if (r < 0.4) {
      const [a, b] = differentPair(() => [randomDecimal(9, pick([1, 2])), randomDecimal(9, pick([1, 2]))], 1.5);
      return inAnyOrder(decimalItem(a), decimalItem(b));
    }
    if (r < 0.75) {
      const d = randomInt(3, 15);
      const [a, b] = differentPair(() => [rational(-randomNumerator(d), d), rational(-randomNumerator(d), d)]);
      return inAnyOrder(number(a), number(b));
    }
    return inAnyOrder(number(randomFraction(9, 3, -1)), number(chance(0.5) ? randomFraction(9, 3, 1) : zero));
  }
  if (level === 3) {
    if (r < 0.5) {
      const [a, b] = differentPair(() => {
        const [d1, d2] = randomDenominators(pick<DenominatorKind>(["coprime", "common", "multiple"]), 12, 60);
        const w = randomInt(0, 3);
        return [negativeMixed(w, d1), negativeMixed(w, d2)];
      });
      return inAnyOrder(number(a), number(b));
    }
    const a = randomInteger(2, 15);
    if (r < 0.75) return inAnyOrder(computed(Q.negate(a), `−|−${a.top}|`), number(randomInteger(-15, -2)));
    return inAnyOrder(computed(a, `−(−${a.top})`), number(Q.negate(randomFraction(9, 4, 1))));
  }
  if (r < 0.4) {
    for (;;) {
      // десятковий і звичайний дроби з однаковою цілою частиною
      const a = randomDecimal(5, pick([1, 2]));
      const f = randomFraction(pick([4, 5, 8, 10, 20]), 0, 1);
      const b = Q.subtract(rational(-Math.floor(-Q.valueOf(a))), f);
      const isSuitable = [2, 4, 5, 10, 20].includes(b.bottom) && Math.abs(Q.valueOf(a) - Q.valueOf(b)) <= 0.5;
      if (isSuitable && !Q.isEqual(a, b)) return inAnyOrder(decimalItem(a), number(b));
    }
  }
  if (r < 0.7) {
    const a = randomDecimal(4, 1);
    const [text, absolute] = [Q.decimal(a), Q.abs(a)];
    return inAnyOrder(
      decimalItem(a),
      chance(0.5) ? computed(absolute, `|${markup(a)}|`) : computed(a, `−|${text}|`, text),
    );
  }
  const [a, b] = differentPair(() => {
    const [d1, d2] = randomDenominators("common", 12, 60);
    const w = randomInt(1, 5);
    return [negativeMixed(w, d1), negativeMixed(w, d2)];
  });
  return inAnyOrder(number(a), computed(b, `−|${markup(b)}|`));
}

/* ---------- тренажер ---------- */

const GENERATORS: Record<string, (level: Level) => Task> = { line: lineTask, mod: modulusTask, cmp: randomComparison };

const trainer: Trainer = {
  storageKey: "ratsionalni-v1",
  grade: 6,
  subject: "математика",
  title: "Координатна пряма. Модуль числа. Порівняння раціональних чисел",
  intro:
    "Координати точок на прямій, відстань між точками, протилежні числа, модуль числа, порівняння раціональних чисел. " +
    "Знак «−» перед числом ставить кнопка «−» (або клавіша «-»). Дріб скорочуй до кінця, мішане число пиши так: ціла частина " +
    "ліворуч, дріб праворуч. Між клітинками переходь стрілками, пробілом або «/», Enter — перевірити.",
  modes: [
    { id: "line", label: "Координатна пряма" },
    { id: "mod", label: "Модуль числа" },
    { id: "cmp", label: "Порівняння" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "line",
  examples: {
    1: "координата точки на прямій; |−12|; протилежне до −7; −8 і −3",
    2: "точка −1{2/3} на прямій; відстань між −5 і 7; |−3{2/5}|; −3,7 і −3,15",
    3: "−|−9|; |−1{1/2}| + |−{2/3}|; −2{1/3} і −2{2/7}",
    4: "скільки цілих чисел між −4{1/3} і 2{1/2}; |$x$| = 7; −1,7 і −1{3/4}",
  },
  rules: (
    <>
      <div className="f"><b>Координатна пряма</b> — пряма з початком відліку 0, одиничним відрізком і напрямом. Праворуч від 0 — додатні числа, ліворуч — від’ємні.</div>
      <div className="f"><b>Протилежні числа</b> відрізняються лише знаком: 5 і −5. Число, протилежне до −a, — це a: −(−a) = a.</div>
      <div className="f"><b>Модуль числа</b> — відстань від нуля до точки з цим числом. Модуль не буває від’ємним: |5| = 5, |−5| = 5, |0| = 0.</div>
      <div className="f"><b>Раціональні числа</b> — цілі й дробові, додатні й від’ємні.</div>
      <div className="f"><b>Порівняння:</b> на прямій більше число лежить праворуч. Додатне число більше за 0 і за будь-яке від’ємне. З двох від’ємних більше те, <b>модуль якого менший</b>.</div>
      <p className="note">
        <Formula>
          {"Наприклад, |−7| = 7, |0| = 0;\u00a0 −(−5) = 5;\u00a0 −8 < −3, бо |−8| > |−3|;\u00a0 " +
            "−{3/4} < −{2/3}, бо {9/12} > {8/12}."}
        </Formula>
      </p>
    </>
  ),
  generate: (level, mode) => GENERATORS[mode === "all" ? pick(["line", "mod", "cmp"]) : mode]!(level),
  recordToMarkup: (record) => record,
};

export default trainer;
