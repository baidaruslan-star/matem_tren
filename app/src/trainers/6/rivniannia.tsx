import { Formula } from "../../components/Formula";
import {
  bracket, constant, convenientRoot, equationMarkup, equationTraps, fractionTerm, isNumber, numberMarkup, rootOf, solutionLines,
  termsMarkup, xTerm, type Bracket, type Equation, type Monomial, type Term,
} from "../core/linear";
import { gcd, lcm } from "../core/numbers";
import { plural } from "../core/plural";
import { chance, pick, randomInt, shuffle, until } from "../core/random";
import * as Q from "../core/signed";
import { rational, randomNonZero } from "../core/signed";
import { signedTask, trapAt } from "../core/signedSteps";
import { line, note, type SolutionLine } from "../core/solution";
import { storyTask } from "../core/storyTask";
import type { ChoiceAnswer, Level, Task, Trainer } from "../core/types";
import { right, wrongSeeSolution } from "../core/verdict";

/** Доданок-число; нуль не пишемо. */
const optional = (n: number, denominator = 1) => (n ? [constant(n, denominator)] : []);
/** Права частина c·x + d */
const linear = (c: number, d: number): Monomial[] => [xTerm(c), ...optional(d)];

/* ---------- рівняння з одним коренем ---------- */

function equationTask(equation: Equation, solution = solutionLines(equation), traps = equationTraps(equation)): Task {
  const root = rootOf(equation);
  if (!isNumber(root)) throw new Error("Рівняння не має єдиного кореня");
  const question = equationMarkup(equation);
  const hasBrackets = [...equation.left, ...equation.right].some((t) => "terms" in t);
  return signedTask({
    prompt: "Розв’яжи рівняння",
    lead: "Доданки з $x$ — уліво, числа — управо, змінюючи знаки",
    question,
    prefix: "$x$ =",
    maxDigits: 6,
    expected: root,
    traps,
    solution,
    hint: hasBrackets
      ? "Розкрий дужки, потім перенеси доданки з $x$ уліво, а числа — управо"
      : "Доданки з $x$ — уліво, числа — управо, змінюючи знаки",
    record: `${question};\u00a0 $x$ = ${numberMarkup(root, equation)}`,
  });
}

/** Пропорція: top1(…)/bottom1 = top2(…)/bottom2 */
function proportionTask(a: Bracket, b: Bracket, decimal: boolean): Task {
  const [fa, fb] = [a.fraction!, b.fraction!];
  const equation: Equation = { left: [a], right: [b], decimal };
  const multiplied: Equation = {
    left: [bracket(fa.top * fb.bottom, a.terms)],
    right: [bracket(fb.top * fa.bottom, b.terms)],
    decimal,
  };
  const product = (top: number, bottom: number, terms: Term[]) =>
    `${top === 1 ? "" : `${top} · `}${bottom}(${termsMarkup(terms, { decimal })})`;

  const traps = equationTraps(equation);
  const notCrossed = rootOf({ left: [bracket(fa.top * fa.bottom, a.terms)], right: [bracket(fb.top * fb.bottom, b.terms)] });
  if (isNumber(notCrossed) && !traps.some((t) => Q.isEqual(t, notCrossed))) {
    traps.unshift(trapAt(notCrossed, "За основною властивістю пропорції чисельник одного дробу множать на знаменник іншого"));
  }
  return equationTask(
    equation,
    [
      note("Використовуємо основну властивість пропорції: добуток крайніх членів дорівнює добутку середніх"),
      line(`${product(fa.top, fb.bottom, a.terms)} = ${product(fb.top, fa.bottom, b.terms)}`),
      line(equationMarkup(multiplied)),
      ...solutionLines(multiplied),
    ],
    traps,
  );
}

/* ---------- вибір відповіді ---------- */

function choice(options: string[], correct: string, mistake: string, display = (key: string) => key): ChoiceAnswer {
  return {
    type: "choice",
    options: options.map((key) => ({ key })),
    wide: true,
    placeholder: "обери відповідь",
    display,
    check: (key) => (key === correct ? right : wrongSeeSolution(mistake)),
  };
}

const NO_ROOTS = "Коренів немає";

/** Рівняння відносно |x|; null, якщо |x| незручний. */
function modulusTask(): Task | null {
  const small = () => randomNonZero(-5, 6);
  let equation: Equation;
  if (chance(0.6)) {
    const [a, c] = [small(), small()];
    if (a === c || Math.abs(a - c) > 4) return null;
    const [y, b] = [randomNonZero(-12, 12), randomNonZero(-20, 20)];
    equation = { left: linear(a, b), right: linear(c, (a - c) * y + b) };
  } else {
    const [m, b, c] = [randomNonZero(2, 5), randomNonZero(-6, 6), randomNonZero(-4, 6)];
    if (m === c) return null;
    const y = randomNonZero(-12, 12);
    equation = { left: [bracket(m, linear(1, b))], right: linear(c, m * (y + b) - c * y) };
  }
  const modulus = convenientRoot(equation, 1, 15);
  if (!modulus?.top) return null;

  const n = Math.abs(modulus.top);
  const isPositive = modulus.top > 0;
  const twoRoots = `−${n} і ${n}`;
  const answer = isPositive ? twoRoots : NO_ROOTS;
  const question = equationMarkup(equation, "|$x$|");
  return {
    prompt: "Розв’яжи рівняння",
    lead: "Розв’яжи рівняння відносно |$x$|, потім знайди $x$ і обери відповідь",
    question,
    hint: "Розв’яжи рівняння відносно |$x$|, як відносно невідомого, а потім знайди $x$",
    solution: [
      ...solutionLines(equation, "|$x$|"),
      note(
        isPositive
          ? `Модуль дорівнює ${n} у двох чисел: $x$ = ${n} або $x$ = −${n}`
          : `Модуль числа не може бути від’ємним, тому рівність |$x$| = −${n} неможлива: рівняння не має коренів`,
      ),
    ],
    record: `${question};\u00a0 ${answer}`,
    answer: choice(
      [`${n}`, twoRoots, NO_ROOTS],
      answer,
      isPositive
        ? `Рівняння |$x$| = ${n} має два корені: ${n} і −${n}`
        : `|$x$| = −${n}: модуль не буває від’ємним, тому коренів немає`,
      (key) => (key === NO_ROOTS ? key : `$x$ = ${key}`),
    ),
  };
}

function rootCountTask(equation: Equation): Task {
  const root = rootOf(equation);
  const [answer, mistake] = isNumber(root)
    ? ["Один", "Після зведення подібних коефіцієнт при $x$ не дорівнює 0 — корінь один"]
    : root === "none"
      ? ["Жодного", "Після зведення подібних виходить 0 · $x$ = число, відмінне від нуля: коренів немає"]
      : ["Безліч", "Після зведення подібних виходить 0 · $x$ = 0: коренів безліч"];
  const question = equationMarkup(equation);
  return {
    prompt: "Скільки коренів має рівняння?",
    lead: "Скільки коренів має рівняння? Обери відповідь",
    question,
    hint: "Зведи подібні доданки і подивись на коефіцієнт при $x$",
    solution: solutionLines(equation),
    record: `${question} — ${answer!.toLowerCase()}`,
    answer: choice(["Один", "Жодного", "Безліч"], answer!, mistake!),
  };
}

function randomRootCount(): Task | null {
  const kind = pick(["none", "any", "one"]);
  const [a1, a2, c1] = [randomNonZero(-6, 9), randomNonZero(-6, 9), randomNonZero(-6, 9)];
  const [b1, b2] = [randomNonZero(-20, 20), randomNonZero(-20, 20)];
  let c2 = a1 + a2 - c1;
  if (kind === "one") c2 += randomNonZero(-3, 3);
  const difference = kind === "none" ? randomNonZero(-9, 9) : 0;
  const rightSide = shuffle([xTerm(c1), ...(c2 ? [xTerm(c2)] : []), ...optional(b1 + difference), constant(b2)]);
  return rootCountTask({ left: shuffle([xTerm(a1), constant(b1), xTerm(a2)]), right: rightSide });
}

/* ---------- випадкові рівняння ---------- */

const linearEquation = (level: Level) =>
  until((): Task | null => {
    const r = Math.random();
    switch (level) {
      case 1: {
        const [a, x] = [randomNonZero(-9, 9), randomNonZero(-10, 10)];
        if (Math.abs(a) < 2) return null;
        const b = randomNonZero(-20, 20);
        const left = [xTerm(a), constant(b)];
        return equationTask({ left: r < 0.5 ? left : left.reverse(), right: [constant(a * x + b)] });
      }
      case 2: {
        const x = randomNonZero(-9, 9);
        const inAnyOrder = (terms: Monomial[]) => (terms.length < 2 || chance(0.5) ? terms : terms.reverse());
        if (r < 0.6) {
          const [a, c] = [randomNonZero(-9, 12), randomNonZero(-9, 12)];
          if (a === c) return null;
          const b = randomNonZero(-25, 25);
          return equationTask({ left: inAnyOrder(linear(a, b)), right: inAnyOrder(linear(c, (a - c) * x + b)) });
        }
        const [a, b1, b2] = [randomNonZero(-6, 12), randomNonZero(-15, 15), randomNonZero(-15, 15)];
        const c = randomNonZero(-6, 9);
        if (a === c) return null;
        return equationTask({
          left: shuffle([xTerm(a), constant(b1), constant(b2)]),
          right: linear(c, (a - c) * x + b1 + b2),
        });
      }
      case 3: {
        // коефіцієнти в десятих
        const x = randomNonZero(-6, 6);
        const tenths = (a: number, b: number) => [xTerm(a, 10), constant(b, 10)];
        if (r < 0.6) {
          const [a, c] = [randomNonZero(-20, 20), randomNonZero(-20, 20)];
          if (a === c || a % 10 === 0 || c % 10 === 0) return null;
          const b = randomNonZero(-50, 50);
          const d = (a - c) * x + b;
          return d ? equationTask({ left: tenths(a, b), right: tenths(c, d), decimal: true }) : null;
        }
        const [a, b] = [randomNonZero(-9, 9), randomNonZero(-30, 30)];
        const c = a * x + b;
        if (Math.abs(a) < 2 || b % 10 === 0 || c % 10 === 0) return null;
        return equationTask({ left: tenths(a, b), right: [constant(c, 10)], decimal: true });
      }
      case 4: {
        if (r < 0.35) return randomRootCount();
        if (r < 0.65) return until(modulusTask);
        const [a, c] = [randomNonZero(-9, 9), randomNonZero(-9, 9)];
        const [b, d] = [randomNonZero(-20, 20), randomNonZero(-20, 20)];
        if (a === c) return null;
        const equation = { left: linear(a, b), right: linear(c, d) };
        const root = convenientRoot(equation, 9, 400);
        return root && !Q.isWhole(root) ? equationTask(equation) : null;
      }
    }
  });

const equationWithBrackets = (level: Level) =>
  until((): Task | null => {
    const r = Math.random();
    const ifConvenient = (equation: Equation, maxBottom = 30, maxTop = 600) =>
      convenientRoot(equation, maxBottom, maxTop) && equationTask(equation);
    switch (level) {
      case 1: {
        const [m, b] = [randomNonZero(-9, 9), randomNonZero(-12, 12)];
        if (Math.abs(m) < 2) return null;
        const left = [bracket(m, linear(1, b))];
        return equationTask({ left, right: [constant(r < 0.4 ? 0 : m * (randomNonZero(-10, 10) + b))] });
      }
      case 2: {
        const [x, m] = [randomNonZero(-9, 9), randomNonZero(-7, 7)];
        const [b, c] = [randomNonZero(-10, 10), randomNonZero(-8, 9)];
        if (Math.abs(m) < 2) return null;
        if (r < 0.5) {
          if (m === c) return null;
          return equationTask({ left: [bracket(m, linear(1, b))], right: linear(c, m * (x + b) - c * x) });
        }
        if (-m === c) return null;
        return equationTask({ left: [bracket(m, [constant(b), xTerm(-1)])], right: linear(c, m * (b - x) - c * x) });
      }
      case 3: {
        const x = randomNonZero(-8, 8);
        if (r < 0.4) {
          const [m1, m2, b] = [randomNonZero(-9, 9), randomNonZero(-9, 9), randomNonZero(-9, 9)];
          if (Math.abs(m1) < 2 || Math.abs(m2) < 2 || m1 === m2) return null;
          const d = (m1 * (x + b) - m2 * x) / m2;
          if (!Number.isInteger(d) || !d) return null;
          return equationTask({ left: [bracket(m1, linear(1, b))], right: [bracket(m2, linear(1, d))] });
        }
        if (r < 0.7) {
          const [m, p, q] = [randomNonZero(2, 5), randomNonZero(-5, 5), randomNonZero(-9, 9)];
          const [rest, s] = [randomNonZero(-9, 9), randomNonZero(-9, 12)];
          if (m * p === s) return null;
          return equationTask({
            left: [bracket(m, linear(p, q)), constant(rest)],
            right: linear(s, m * (p * x + q) + rest - s * x),
          });
        }
        const [q1, q2] = [pick([2, 3, 4, 5, 6, 7, 8, 9]), pick([2, 3, 4, 6, 9, 12, 18])];
        const [p1, p2] = [randomNonZero(1, q1 - 1), randomNonZero(1, q2 - 1)];
        if (p1 * q2 === p2 * q1) return null;
        const root = lcm(q1, q2) * randomNonZero(-3, 3);
        const b = randomNonZero(-9, 9);
        const d = Q.add(rational((p1 * q2 - p2 * q1) * root, q1 * q2), rational(b));
        if (!d.top) return null;
        return ifConvenient({ left: [xTerm(p1, q1), constant(b)], right: [xTerm(p2, q2), constant(d.top)] });
      }
      case 4:
        if (r < 0.2) {
          const [d1, d2] = [pick([2, 3, 5, 7]), pick([4, 6, 14, 9])];
          const m1 = rational(randomInt(1, d1 - 1), d1);
          const m2 = rational(randomInt(1, Math.min(5, d2 - 1)), d2);
          const p = randomNonZero(1, 5);
          const left = [bracket(m1, linear(p, randomNonZero(-9, 9)))];
          return ifConvenient({ left, right: [bracket(m2, linear(1, randomNonZero(-9, 9)))] }, 12, 200);
        }
        if (r < 0.4) return decimalBrackets();
        if (r < 0.55) {
          const q = pick([3, 6, 9]);
          const p = randomNonZero(1, q - 1);
          const left = linear(1, randomNonZero(-9, 9));
          const equation = { left, right: [xTerm(p, q), constant(randomNonZero(1, 17), 18)] };
          return gcd(p, q) > 1 ? null : ifConvenient(equation, 18, 300);
        }
        return randomProportion();
    }
  });

/** 0,5(2x − 3) = 1,2(x + 4) */
function decimalBrackets(): Task | null {
  const [m1, m2] = [randomNonZero(2, 25), randomNonZero(2, 25)];
  const [p1, p2] = [randomNonZero(1, 5), randomNonZero(1, 5)];
  const [q1, q2] = [randomNonZero(-9, 9), randomNonZero(-9, 9)];
  if (m1 % 10 === 0 || m2 % 10 === 0) return null;
  const equation: Equation = {
    left: [bracket(rational(m1, 10), linear(p1, q1))],
    right: [bracket(rational(m2, 10), linear(p2, q2))],
    decimal: true,
  };
  const root = rootOf(equation);
  const isConvenient = isNumber(root) && Q.isDecimal(root) && root.bottom <= 10 && Math.abs(Q.valueOf(root)) <= 30;
  return isConvenient ? equationTask(equation) : null;
}

function randomProportion(): Task | null {
  const decimal = chance(0.5);
  const [d1, d2] = [randomInt(2, 9), randomInt(2, 9)];
  const factor = () => (chance(0.5) ? 1 : randomInt(2, 5));
  const [m1, m2] = [factor(), factor()];
  const [p1, p2] = [randomInt(1, 5), randomInt(1, 5)];
  if (d1 === d2 || gcd(m1, d1) > 1 || gcd(m2, d2) > 1) return null;
  const unit = decimal ? pick([10, 10, 100]) : 1;
  const [q1, q2] = [randomNonZero(-9 * unit, 9 * unit), randomNonZero(-9 * unit, 9 * unit)];
  if (unit === 10 && (q1 % 10 === 0 || q2 % 10 === 0)) return null;
  const terms1 = [xTerm(p1), constant(q1, unit)];
  if (!chance(0.8)) terms1.reverse();
  const left = fractionTerm(m1, terms1, d1);
  const rightSide = fractionTerm(m2, [xTerm(p2), constant(q2, unit)], d2);
  const root = rootOf({ left: [left], right: [rightSide] });
  if (!isNumber(root) || Math.abs(Q.valueOf(root)) > 40) return null;
  const isConvenient = decimal ? Q.isDecimal(root) && root.bottom <= 10 : Q.isWhole(root);
  return isConvenient ? proportionTask(left, rightSide, decimal) : null;
}

/* ---------- задачі ---------- */

const times = (k: number) => `${k} ${k < 5 ? "рази" : "разів"}`;
const YEARS = ["рік", "роки", "років"] as const;
const years = (n: number) => plural(n, YEARS);
const yearsWord = (n: number) => years(n).split(" ")[1]!;

interface Story {
  text: string;
  /** «Нехай x — …» */
  let: string;
  equation: Equation;
  answer: number;
  unit?: string;
  /** Обчислення після розв'язання рівняння */
  extra?: string;
  traps?: [answer: number, message: string][];
}

function story({ text, let: assumption, equation, answer, unit = "", extra, traps = [] }: Story): Task {
  const solution: SolutionLine[] = [
    note(assumption),
    note("Складаємо рівняння:"),
    line(equationMarkup(equation)),
    ...solutionLines(equation),
    ...(extra ? [note(extra)] : []),
    note(`Відповідь: ${answer}${unit && ` ${unit}`}`),
  ];
  return storyTask({
    text,
    answer,
    unit,
    lead: "Познач невідоме через $x$ і склади рівняння",
    solution,
    traps: traps.filter(([value]) => Number.isInteger(value)),
    hint: "Познач шукану величину через $x$ і вирази через $x$ інші величини",
    signed: true,
  });
}

const x = xTerm(1);
/** (x + n) */
const shifted = (n: number) => bracket(1, [x, constant(n)]);
const equals = (left: Term[], rightNumber: number): Equation => ({ left, right: [constant(rightNumber)] });
const WIDTH_NEEDED = "Це довжина, а треба ширину";
const HALF = "Не забудь поділити на 2: ";

function guessedNumberStory(): Task | null {
  const [a, n, b] = [randomInt(2, 9), randomInt(3, 25), randomNonZero(-30, 40)];
  const c = a * n + b;
  if (c <= 0) return null;
  const action = b > 0 ? `додати ${b}` : `відняти від нього ${-b}`;
  return story({
    text: `Задумали число. Якщо його помножити на ${a} і до результату ${action}, то отримаємо ${c}. Яке число задумали?`,
    let: "Нехай $x$ — задумане число",
    equation: equals([xTerm(a), constant(b)], c),
    answer: n,
    traps: [[(c + b) / a, "Перевір знак: переносячи число вправо, змінюй його знак"]],
  });
}

function cutStory(): Task {
  const d = randomInt(1, 9);
  const longer = randomInt(d + 2, 30);
  const total = 2 * longer - d;
  const [thing, unit] = pick([["Трубу", "м"], ["Дошку", "м"], ["Мотузку", "м"], ["Стрічку", "дм"]]) as [string, string];
  return story({
    text: `${thing} завдовжки ${total} ${unit} розрізали на дві частини, одна з яких на ${d} ${unit} коротша від іншої. Знайди довжину довшої частини.`,
    let: `Нехай $x$ ${unit} — довжина довшої частини, тоді ($x$ − ${d}) ${unit} — довжина коротшої`,
    equation: equals([x, shifted(-d)], total),
    answer: longer,
    unit,
    traps: [
      [longer - d, "Це довжина коротшої частини, а треба довшої"],
      [total / 2, `Частини не рівні: одна на ${d} ${unit} коротша`],
    ],
  });
}

function basketsStory(): Task {
  const [d, second] = [randomInt(2, 20), randomInt(5, 40)];
  const total = 2 * second + d;
  const fruit = pick(["яблук", "груш", "горіхів", "цукерок"]);
  return story({
    text: `У двох кошиках ${total} ${fruit}. У першому на ${d} ${fruit} більше, ніж у другому. Скільки ${fruit} у другому кошику?`,
    let: `Нехай $x$ — кількість у другому кошику, тоді $x$ + ${d} — у першому`,
    equation: equals([x, shifted(d)], total),
    answer: second,
    extra: `У першому кошику: ${second} + ${d} = ${second + d}`,
    traps: [[second + d, "Це кількість у першому кошику"], [total - d, `${HALF}у кошиках $x$ і $x$ + ${d}`]],
  });
}

function orangesStory(): Task {
  const [k, second] = [randomInt(2, 6), randomInt(5, 40)];
  const difference = (k - 1) * second;
  return story({
    text: `У першому ящику на ${difference} апельсинів більше, ніж у другому. Скільки апельсинів у другому ящику, якщо їх у ${times(k)} менше, ніж у першому?`,
    let: `Нехай $x$ — кількість апельсинів у другому ящику, тоді ${k}$x$ — у першому`,
    equation: equals([xTerm(k), xTerm(-1)], difference),
    answer: second,
    extra: `У першому ящику ${k} · ${second} = ${k * second}`,
    traps: [
      [k * second, "Це кількість у першому ящику"],
      [difference / k, `Різниця дорівнює ${k}$x$ − $x$ = ${k - 1}$x$`],
    ],
  });
}

function widthByPerimeterStory(): Task {
  const [k, width] = [randomInt(2, 5), randomInt(3, 20)];
  const perimeter = 2 * (k + 1) * width;
  return story({
    text: `Довжина прямокутника в ${times(k)} більша за ширину, а периметр дорівнює ${perimeter} см. Знайди ширину прямокутника.`,
    let: `Нехай $x$ см — ширина, тоді ${k}$x$ см — довжина. Периметр — подвоєна сума довжини і ширини`,
    equation: equals([bracket(2, [xTerm(k), x])], perimeter),
    answer: width,
    unit: "см",
    extra: `Довжина: ${k} · ${width} = ${k * width} см`,
    traps: [[k * width, WIDTH_NEEDED], [perimeter / (k + 1), "Периметр — це 2 · (довжина + ширина)"]],
  });
}

function widthByDifferenceStory(): Task {
  const [k, width] = [randomInt(2, 5), randomInt(5, 30)];
  const difference = (k - 1) * width;
  return story({
    text: `Довжина прямокутника в ${times(k)} більша за його ширину. Знайди ширину прямокутника, якщо його довжина на ${difference} см більша за ширину.`,
    let: `Нехай $x$ см — ширина, тоді ${k}$x$ см — довжина`,
    equation: equals([xTerm(k), xTerm(-1)], difference),
    answer: width,
    unit: "см",
    traps: [
      [k * width, WIDTH_NEEDED],
      [difference / k, `Різниця довжини і ширини: ${k}$x$ − $x$ = ${k - 1}$x$`],
    ],
  });
}

function movedApplesStory(): Task | null {
  const [k, moved] = [randomInt(3, 5), randomInt(5, 25)];
  const second = (2 * moved) / (k - 1);
  if (!Number.isInteger(second)) return null;
  return story({
    text: `У першому ящику в ${times(k)} більше яблук, ніж у другому. Коли з першого ящика до другого переклали ${moved} яблук, то яблук в обох ящиках стало порівну. Скільки яблук було в другому ящику спочатку?`,
    let: `Нехай $x$ — кількість яблук у другому ящику, тоді ${k}$x$ — у першому. Після перекладання: у першому ${k}$x$ − ${moved}, у другому $x$ + ${moved}`,
    equation: { left: linear(k, -moved), right: linear(1, moved) },
    answer: second,
    extra: `У першому ящику було ${k} · ${second} = ${k * second} яблук`,
    traps: [
      [k * second, "Це кількість у першому ящику"],
      [moved / (k - 1), `Яблука переклали в другий ящик: там їх стало $x$ + ${moved}`],
    ],
  });
}

function siblingsStory(): Task {
  const [d, sister] = [randomInt(2, 9), randomInt(5, 20)];
  const total = 2 * sister + d;
  return story({
    text: `Брат старший за сестру на ${years(d)}, а разом їм ${years(total)}. Скільки років сестрі?`,
    let: `Нехай $x$ років — вік сестри, тоді ($x$ + ${d}) років — вік брата`,
    equation: equals([x, shifted(d)], total),
    answer: sister,
    unit: yearsWord(sister),
    traps: [[sister + d, "Це вік брата"], [total - d, `${HALF}$x$ + $x$ + ${d} = 2$x$ + ${d}`]],
  });
}

function triangleStory(): Task {
  const [k, third] = [randomInt(2, 4), randomInt(2, 8)];
  const first = randomInt(Math.max(k * third - third + 1, 3), k * third + third - 1);
  return story({
    text: `Довжина однієї сторони трикутника дорівнює ${first} см, а друга сторона в ${times(k)} довша за третю. Знайди довжину третьої сторони, якщо периметр трикутника дорівнює ${first + k * third + third} см.`,
    let: `Нехай $x$ см — третя сторона, тоді ${k}$x$ см — друга`,
    equation: equals([constant(first), xTerm(k), x], first + k * third + third),
    answer: third,
    unit: "см",
    extra: `Друга сторона: ${k} · ${third} = ${k * third} см`,
    traps: [[k * third, "Це друга сторона, а треба третю"]],
  });
}

function threeNumbersStory(): Task {
  const [a, b] = [randomInt(5, 30), randomInt(3, 15)];
  const second = randomInt(b + 5, 50);
  const total = 3 * second + a - b;
  const [first, third] = [second + a, second - b];
  return story({
    text: `Сума трьох чисел дорівнює ${total}. Перше число на ${a} більше за друге, а третє на ${b} менше від другого. Знайди перше число.`,
    let: `Нехай $x$ — друге число, тоді $x$ + ${a} — перше, $x$ − ${b} — третє`,
    equation: equals([shifted(a), x, shifted(-b)], total),
    answer: first,
    extra: `Друге число ${second}, перше: ${second} + ${a} = ${first}, третє: ${second} − ${b} = ${third}`,
    traps: [[second, "Це друге число, а треба перше"], [third, "Це третє число"]],
  });
}

function shelvesStory(): Task {
  const [d, first] = [randomInt(2, 9), randomInt(5, 25)];
  const total = 4 * first + d;
  return story({
    text: `На трьох полицях ${total} книжок. На другій полиці на ${d} книжок більше, ніж на першій, а на третій — у 2 рази більше, ніж на першій. Скільки книжок на першій полиці?`,
    let: `Нехай $x$ — кількість книжок на першій полиці, тоді $x$ + ${d} — на другій, 2$x$ — на третій`,
    equation: equals([x, shifted(d), xTerm(2)], total),
    answer: first,
    traps: [[first + d, "Це друга полиця"], [2 * first, "Це третя полиця"]],
  });
}

function consecutiveNumbersStory(): Task {
  const n = randomInt(5, 60);
  return story({
    text: `Сума трьох послідовних натуральних чисел дорівнює ${3 * n + 3}. Знайди найменше з цих чисел.`,
    let: "Нехай $x$ — найменше число, тоді $x$ + 1 і $x$ + 2 — наступні",
    equation: equals([x, shifted(1), shifted(2)], 3 * n + 3),
    answer: n,
    extra: `Числа: ${n}, ${n + 1}, ${n + 2}`,
    traps: [[n + 1, "Це середнє число"]],
  });
}

function notebooksStory(): Task | null {
  const a = randomInt(2, 4);
  const b = a * randomInt(2, 3);
  const d = randomInt(2, 12);
  const price = (a * d) / (b - a);
  if (!Number.isInteger(price)) return null;
  return story({
    text: `Блокнот дорожчий за зошит на ${d} грн. Скільки коштує один зошит, якщо за ${plural(a, ["блокнот", "блокноти", "блокнотів"])} заплатили стільки саме, скільки за ${plural(b, ["зошит", "зошити", "зошитів"])}?`,
    let: `Нехай $x$ грн — ціна зошита, тоді ($x$ + ${d}) грн — ціна блокнота`,
    equation: { left: [bracket(a, [x, constant(d)])], right: [xTerm(b)] },
    answer: price,
    unit: "грн",
    extra: `Блокнот коштує ${price} + ${d} = ${price + d} грн`,
    traps: [[price + d, "Це ціна блокнота, а треба зошита"]],
  });
}

function purchaseStory(): Task {
  const [cheap, dear, comparison, one, dearGenitive] = pick([
    ["зошити", "ручки", "Ручка дорожча за зошит", "зошит", "ручки"],
    ["пиріжки", "тістечка", "Тістечко дорожче за пиріжок", "пиріжок", "тістечка"],
  ]) as [string, string, string, string, string];
  const [a, b, d, price] = [randomInt(2, 9), randomInt(2, 6), randomInt(2, 15), randomInt(5, 30)];
  const total = a * price + b * (price + d);
  return story({
    text: `За ${a} ${cheap} і ${b} ${dear} заплатили ${total} грн. ${comparison} на ${d} грн. Скільки коштує один ${one}?`,
    let: `Нехай $x$ грн — ціна, яку шукаємо, тоді ($x$ + ${d}) грн — ціна ${dearGenitive}`,
    equation: equals([xTerm(a), bracket(b, [x, constant(d)])], total),
    answer: price,
    unit: "грн",
    traps: [[price + d, `Це ціна ${dearGenitive}`]],
  });
}

function carsStory(): Task {
  const [hours, d, slow] = [randomInt(2, 5), randomInt(1, 4) * 10, randomInt(5, 9) * 10];
  const distance = hours * (2 * slow + d);
  return story({
    text: `Із двох міст, відстань між якими ${distance} км, одночасно назустріч один одному виїхали два автомобілі. Швидкість одного на ${d} км/год більша за швидкість іншого. Вони зустрілися через ${hours} год. Знайди швидкість повільнішого автомобіля.`,
    let: `Нехай $x$ км/год — швидкість повільнішого, тоді ($x$ + ${d}) км/год — швидшого. За ${hours} год разом вони проїхали всю відстань`,
    equation: equals([bracket(hours, [x, x, constant(d)])], distance),
    answer: slow,
    unit: "км/год",
    traps: [
      [slow + d, "Це швидкість швидшого автомобіля"],
      [distance / hours / 2, `Швидкості різні: одна на ${d} км/год більша`],
    ],
  });
}

function motorcyclesStory(): Task | null {
  const halfHours = pick([3, 5]);
  const [d, second] = [2 * randomInt(1, 5), randomInt(15, 45)];
  const distance = ((2 * second + d) * halfHours) / 2;
  if (!Number.isInteger(distance)) return null;
  const hours = Q.decimal(rational(halfHours, 2));
  return story({
    text: `Одночасно з двох міст, відстань між якими дорівнює ${distance} км, назустріч один одному виїхали два мотоцикли і зустрілися через ${hours} год. Знайди швидкість першого мотоцикла, якщо вона на ${d} км/год більша за швидкість другого.`,
    let: `Нехай $x$ км/год — швидкість другого мотоцикла, тоді ($x$ + ${d}) км/год — першого. За ${hours} год разом вони проїхали ${distance} км`,
    equation: { ...equals([bracket(rational(halfHours, 2), [x, x, constant(d)])], distance), decimal: true },
    answer: second + d,
    unit: "км/год",
    extra: `Швидкість першого: ${second} + ${d} = ${second + d} км/год`,
    traps: [[second, "Це швидкість другого мотоцикла"]],
  });
}

function trainsStory(): Task | null {
  const slow = randomInt(6, 12) * 5;
  const fast = slow + randomInt(2, 5) * 5;
  const minutes = pick([20, 30, 40, 60, 90]);
  const distance = (minutes * fast * slow) / (60 * (fast - slow));
  if (!Number.isInteger(distance) || distance > 600) return null;
  const time = rational(minutes, 60);
  return story({
    text: `Відстань від одного міста до іншого пасажирський потяг проходить на ${minutes} хв швидше, ніж товарний. Обчисли цю відстань, якщо швидкість пасажирського потяга дорівнює ${fast} км/год, а товарного — ${slow} км/год.`,
    let: `Нехай $x$ км — відстань. Товарний потяг іде $x$ : ${slow} год, пасажирський — $x$ : ${fast} год. ${minutes} хв = ${Q.markup(time)} год`,
    equation: { left: [xTerm(1, slow), xTerm(-1, fast)], right: [constant(time.top, time.bottom)] },
    answer: distance,
    unit: "км",
    traps: [[Math.round((distance * fast) / slow), "Час товарного потяга більший: від нього віднімаємо час пасажирського"]],
  });
}

function longTriangleStory(): Task {
  const [k, second, e] = [randomInt(4, 8), randomInt(2, 6), randomInt(1, 3)];
  const first = k * second;
  const third = first - e;
  const perimeter = first + second + third;
  return story({
    text: `Перша сторона трикутника в ${times(k)} довша за другу і на ${e} см довша за третю. Знайди довжину першої сторони, якщо периметр трикутника дорівнює ${perimeter} см.`,
    let: `Нехай $x$ см — друга сторона, тоді ${k}$x$ см — перша, (${k}$x$ − ${e}) см — третя`,
    equation: equals([xTerm(k), x, bracket(1, linear(k, -e))], perimeter),
    answer: first,
    unit: "см",
    extra: `Друга сторона ${second} см, перша: ${k} · ${second} = ${first} см, третя: ${first} − ${e} = ${third} см`,
    traps: [[second, "Це друга сторона, а треба першу"], [third, "Це третя сторона"]],
  });
}

function fatherAndSonStory(): Task | null {
  const later = randomInt(2, 3);
  const now = later + randomInt(1, 3);
  const son = randomInt(3, 12);
  const n = (son * (now - later)) / (later - 1);
  if (!Number.isInteger(n) || n < 2 || n > 40) return null;
  return story({
    text: `Батько старший за сина в ${times(now)}. Через ${years(n)} він буде старшим за сина в ${later} рази. Скільки років синові зараз?`,
    let: `Нехай $x$ років — вік сина зараз, тоді ${now}$x$ — вік батька. Через ${years(n)}: син — $x$ + ${n}, батько — ${now}$x$ + ${n}`,
    equation: { left: linear(now, n), right: [bracket(later, [x, constant(n)])] },
    answer: son,
    unit: yearsWord(son),
    traps: [[now * son, "Це вік батька"], [son + n, `Це вік сина через ${years(n)}`]],
  });
}

function perimeterStory(): Task {
  const [k, width] = [randomInt(2, 5), randomInt(4, 20)];
  const length = k * width;
  const perimeter = 2 * (length + width);
  return story({
    text: `Ширина прямокутника на ${length - width} см менша від довжини. Знайди периметр прямокутника, якщо його довжина в ${times(k)} більша за ширину.`,
    let: `Нехай $x$ см — ширина, тоді ${k}$x$ см — довжина`,
    equation: equals([xTerm(k), xTerm(-1)], length - width),
    answer: perimeter,
    unit: "см",
    extra: `Ширина ${width} см, довжина ${k} · ${width} = ${length} см. Периметр: 2 · (${length} + ${width}) = ${perimeter} см`,
    traps: [
      [width, "Це ширина, а треба периметр"],
      [length, "Це довжина, а треба периметр"],
      [length + width, "Периметр — це подвоєна сума довжини і ширини"],
    ],
  });
}

function changedApplesStory(): Task | null {
  const [k, taken, added] = [randomInt(2, 4), randomInt(2, 30), randomInt(2, 30)];
  const second = (taken + added) / (k - 1);
  if (!Number.isInteger(second) || second < 3) return null;
  return story({
    text: `У першому ящику в ${times(k)} більше яблук, ніж у другому. Коли з першого ящика взяли ${taken} яблук, а в другий доклали ${added}, яблук у ящиках стало порівну. Скільки яблук було в другому ящику спочатку?`,
    let: `Нехай $x$ — кількість яблук у другому ящику, тоді ${k}$x$ — у першому. Після змін: ${k}$x$ − ${taken} і $x$ + ${added}`,
    equation: { left: linear(k, -taken), right: linear(1, added) },
    answer: second,
    traps: [[k * second, "Це перший ящик"]],
  });
}

/** Задачі рівня: до якого випадкового числа від 0 до 1 беремо кожну. */
const STORIES: Record<Level, [upTo: number, make: () => Task | null][]> = {
  1: [[0.35, guessedNumberStory], [0.7, cutStory], [1, basketsStory]],
  2: [
    [0.25, orangesStory], [0.5, widthByPerimeterStory], [0.7, widthByDifferenceStory], [0.85, movedApplesStory], [1, siblingsStory],
  ],
  3: [
    [0.2, triangleStory], [0.4, threeNumbersStory], [0.55, shelvesStory], [0.7, consecutiveNumbersStory],
    [0.85, notebooksStory], [1, purchaseStory],
  ],
  4: [
    [0.15, carsStory], [0.3, motorcyclesStory], [0.45, trainsStory], [0.6, longTriangleStory],
    [0.73, fatherAndSonStory], [0.86, perimeterStory], [1, changedApplesStory],
  ],
};

const randomStory = (level: Level) =>
  until(() => {
    const r = Math.random();
    return STORIES[level].find(([upTo]) => r < upTo)![1]();
  });

/* ---------- тренажер ---------- */

const GENERATORS: Record<string, (level: Level) => Task> = { lin: linearEquation, br: equationWithBrackets, word: randomStory };

const trainer: Trainer = {
  storageKey: "rivniannia-v1",
  grade: 6,
  subject: "математика",
  title: "Рівняння. Задачі на складання рівнянь",
  intro:
    "Рівняння з невідомим в обох частинах, рівняння з дужками, з дробовими й десятковими коефіцієнтами, пропорції, рівняння " +
    "з модулем, скільки коренів має рівняння, задачі на складання рівнянь. Знак «−» ставить кнопка «−» (або клавіша «-»). " +
    "Дробовий корінь записуй нескоротним дробом або мішаним числом: ціла частина ліворуч, дріб праворуч. Між клітинками " +
    "переходь стрілками, пробілом або «/», Enter — перевірити.",
  modes: [
    { id: "lin", label: "Рівняння" },
    { id: "br", label: "Дужки і дроби" },
    { id: "word", label: "Задачі" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "lin",
  examples: {
    1: "8 − 7$x$ = 1;\u00a0 −3$x$ − 11 = 7;\u00a0 3($x$ − 9) = 0; задачі про задумане число, розрізану трубу",
    2: "3$x$ + 5 = $x$ − 7;\u00a0 9 − 4$x$ + 5$x$ − 11 = 0;\u00a0 4($x$ − 7) = 5$x$; прямокутник, апельсини, ящики з яблуками",
    3: "0,4$x$ − 2,3 = −1,6$x$ + 0,7;\u00a0 {1/9}$x$ + 2 = {1/6}$x$;\u00a0 4($x$ + 2) = 9($x$ − 3); три числа, ціни",
    4: "{$x$ − 3/7} = {$x$ + 5/3};\u00a0 {6/7}(3$x$ − 5) = {3/14}($x$ + 2);\u00a0 2|$x$| − 3 = |$x$| + 8; скільки коренів; рух, вік, потяги",
  },
  rules: (
    <>
      <div className="f"><b>Перенесення доданків:</b> будь-який доданок можна перенести з однієї частини рівняння в іншу, змінивши його знак на протилежний. Доданки з x збирають ліворуч, числа — праворуч.</div>
      <div className="f"><b>Ділення на коефіцієнт:</b> обидві частини рівняння можна помножити або поділити на одне й те саме число, відмінне від нуля. З ax = b маємо x = b : a.</div>
      <div className="f"><b>Дужки і дроби:</b> розкриваючи дужки, множ число перед дужками на кожен доданок. Від дробових коефіцієнтів позбуваються множенням обох частин на спільний знаменник; у пропорції добуток крайніх членів дорівнює добутку середніх.</div>
      <div className="f"><b>Кількість коренів:</b> якщо після зведення подібних 0 · x = b і b ≠ 0 — коренів немає; якщо 0 · x = 0 — коренів безліч. Рівняння |x| = a має корені a і −a при a &gt; 0 і не має коренів при a &lt; 0.</div>
      <div className="f"><b>Задачі:</b> позначте невідому величину через x, виразіть через x інші величини, складіть рівняння за умовою, розв’яжіть його і дайте відповідь на запитання задачі.</div>
      <p className="note">
        <Formula>
          {"Наприклад, 5(3 − $x$) = $x$ − 9;\u00a0 15 − 5$x$ = $x$ − 9;\u00a0 −5$x$ − $x$ = −9 − 15;\u00a0 −6$x$ = −24;\u00a0 " +
            "$x$ = −24 : (−6) = 4."}
        </Formula>
      </p>
    </>
  ),
  generate: (level, mode) => GENERATORS[mode === "all" ? pick(["lin", "br", "word"]) : mode]!(level),
  recordToMarkup: (record) => record,
};

export default trainer;
