import { Formula } from "../../components/Formula";
import { numerator, plainMixed, type Mixed } from "../core/fractions";
import {
  addSteps, MINUS, multiplySteps, noteLines, realTraps, trap, trapFor, type AddSign, type MultiplySign, type Steps, type Trap,
} from "../core/fractionSteps";
import { fractionTask, type FractionDraft } from "../core/fractionTask";
import { gcd } from "../core/numbers";
import { chance, pick, randomInt, until } from "../core/random";
import {
  fromQuotient, improperMarkup, isLess, isMixed, markup, minus, natural, over, plus, randomMixed, randomProper, reciprocalMarkup, times,
} from "../core/rational";
import { line, note, type SolutionLine } from "../core/solution";
import type { Level, Task, Trainer } from "../core/types";

type Sign = AddSign | MultiplySign;

const calculate = (a: Mixed, sign: Sign, b: Mixed): Mixed => ({ "+": plus, [MINUS]: minus, "·": times, ":": over })[sign](a, b);
/** Незручно великі числа не даємо. */
const isTooBig = (x: Mixed) => x.d > 60 || numerator(x) > 720;
const join = (xs: Mixed[], signs: Sign[]) => xs.map((x, i) => (i ? ` ${signs[i - 1]} ` : "") + markup(x)).join("");
const anyFraction = (max: number, min = 2) => randomProper(randomInt(min, max));

type ExpressionDraft = Pick<FractionDraft, "question" | "hint" | "solution" | "start"> & {
  answer: Mixed;
  traps: Trap[];
};

const LEADS = {
  multiply: "Скорочуй до множення. Відповідь — нескоротний дріб або мішане число",
  divide: "Ділене помнож на число, обернене до дільника",
  expression: "Визнач порядок дій. Відповідь скороти",
};

const calculationTask = ({ answer, traps, ...draft }: ExpressionDraft, lead: keyof typeof LEADS) =>
  fractionTask({
    ...draft,
    prompt: lead === "expression" ? "Знайди значення виразу" : "Обчисли",
    lead: LEADS[lead],
    expected: { top: numerator(answer), bottom: answer.d },
    traps: realTraps(traps, answer),
    record: `${draft.question} = ${markup(answer)}`,
  });

function equationTask(question: string, x: Mixed, hint: string, solution: SolutionLine[], traps: Trap[]): Task {
  return fractionTask({
    prompt: "Розв’яжи рівняння",
    lead: "Знайди $x$. Відповідь скороти",
    question,
    prefix: "$x$ =",
    expected: { top: numerator(x), bottom: x.d },
    traps: realTraps(traps, x),
    solution,
    hint,
    record: `${question};\u00a0 $x$ = ${markup(x)}`,
  });
}

/* ---------- множення і ділення ---------- */

function multiplicationTraps(a: Mixed, b: Mixed): Trap[] {
  const traps: Trap[] = [];
  if (isMixed(a) || isMixed(b)) {
    // перемножили окремо цілі й дробові частини
    const top = a.n * b.n || (a.n ? a.n * numerator(b) : b.n * numerator(a));
    const bottom = (a.n ? a.d : 1) * (b.n ? b.d : 1);
    const whole = isMixed(a) && isMixed(b) ? a.w * b.w : a.w + b.w;
    traps.push(trap(whole * bottom + top, bottom, "Мішане число спершу перетвори на неправильний дріб, а потім множ"));
  }
  const onlyTop = "На натуральне число множать лише чисельник, знаменник не змінюється";
  if (b.d === 1 && !a.w) traps.push(trap(a.n, a.d, onlyTop));
  if (a.d === 1 && !b.w) traps.push(trap(b.n, b.d, onlyTop));
  return traps;
}

const divisionTraps = (a: Mixed, b: Mixed): Trap[] => [
  trapFor(times(a, b), "Ділення замінюємо множенням на число, обернене до дільника"),
  trapFor(over(b, a), "Перевертаємо дільник (друге число), а не ділене"),
];

function productTask(xs: Mixed[], signs: MultiplySign[], lead: "multiply" | "divide"): Task {
  const { chain, notes, result } = multiplySteps(xs, signs);
  const hasMixed = xs.some(isMixed);
  const [a, b, c] = xs as [Mixed, Mixed, Mixed?];
  let hint = hasMixed
    ? "Мішані числа запиши неправильними дробами, потім множ"
    : "Перемнож чисельники і знаменники, але спершу скороти";
  if (signs.includes(":")) {
    hint =
      "Ділене помнож на число, обернене до дільника" +
      (hasMixed ? ". Мішані числа спершу запиши неправильними дробами" : "");
  }
  return calculationTask(
    {
      question: join(xs, signs),
      start: hasMixed ? "w" : "n",
      answer: result,
      traps: c ? [] : signs[0] === "·" ? multiplicationTraps(a, b) : divisionTraps(a, b),
      solution: [...noteLines(notes), line(chain)],
      hint,
    },
    lead,
  );
}

function powerTask(x: Mixed, k: 2 | 3): Task {
  const question = `(${markup(x)})^${k}`;
  const { chain, notes, result } = multiplySteps(Array(k).fill(x), Array(k - 1).fill("·"));
  const top = numerator(x);
  const traps = [
    trap(top * k, x.d, "Піднести до степеня — це помножити число саме на себе, а не на показник"),
    trap(top ** k, x.d, "До степеня підносимо і чисельник, і знаменник"),
  ];
  if (isMixed(x)) {
    traps.push(trap(x.w ** k * x.d ** k + x.n ** k, x.d ** k, "Мішане число спершу перетвори на неправильний дріб"));
  }
  return calculationTask(
    {
      question,
      start: "n",
      answer: result,
      traps,
      solution: [note("Степінь — це добуток однакових множників"), ...noteLines(notes), line(`${question} = ${chain}`)],
      hint: `Помнож число саме на себе ${k === 2 ? "двічі" : "тричі"}: ${k} множники`,
    },
    "multiply",
  );
}

function reciprocalTask(x: Mixed): Task {
  const answer = fromQuotient(x.d, numerator(x));
  const top = numerator(x);
  const swap = "Міняємо місцями чисельник і знаменник";
  const traps = [trap(top, x.d, "Обернене число — це дріб, у якого чисельник і знаменник помінялися місцями")];
  let why = swap;
  if (isMixed(x)) {
    traps.push(trap(x.w * x.n + x.d, x.n, "Мішане число спершу запиши неправильним дробом, а потім переверни"));
    why = `Записуємо мішане число неправильним дробом: ${plainMixed(x)} = ${top}/${x.d}. ${swap}`;
  } else if (x.d === 1) {
    why = `Натуральне число ${top} = ${top}/1. ${swap}`;
  }
  const reciprocal = reciprocalMarkup(x);
  return fractionTask({
    prompt: "Запиши число, обернене до даного",
    lead: "Поміняй місцями чисельник і знаменник",
    question: markup(x),
    form: "reduced",
    start: "n",
    expected: { top: numerator(answer), bottom: answer.d },
    traps: realTraps(traps, answer),
    solution: [
      ...noteLines([why]),
      line(`${markup(x)}${isMixed(x) ? ` = ${improperMarkup(x)}` : ""} → ${reciprocal}${isMixed(answer) ? ` = ${markup(answer)}` : ""}`),
      note("Перевірка: добуток взаємно обернених чисел дорівнює 1"),
      line(`${improperMarkup(x)} · ${reciprocal} = 1`),
    ],
    hint: "Два числа взаємно обернені, якщо їхній добуток дорівнює 1",
    record: `обернене до ${markup(x)}: ${reciprocal}`,
  });
}

/* ---------- рівняння ---------- */

const FACTOR_RULE = "Щоб знайти невідомий множник, добуток ділять на відомий множник";
type EquationKind = "x·B" | "B·x" | "x:B" | "A:x";

function oneStepEquation(kind: EquationKind, x: Mixed, b: Mixed): Task {
  const [p, q] = [times(x, b), over(x, b)];
  const B = markup(b);
  const make = (question: string, rule: string, a: Mixed, sign: MultiplySign, mistake: Mixed) => {
    const { chain, notes } = multiplySteps([a, b], [sign]);
    return equationTask(question, x, rule, [note(rule), ...noteLines(notes), line(`$x$ = ${chain}`)], [trapFor(mistake, rule)]);
  };
  switch (kind) {
    case "x·B":
      return make(`$x$ · ${B} = ${markup(p)}`, FACTOR_RULE, p, ":", times(p, b));
    case "B·x":
      return make(`${B} · $x$ = ${markup(p)}`, FACTOR_RULE, p, ":", times(p, b));
    case "x:B":
      return make(`$x$ : ${B} = ${markup(q)}`, "Щоб знайти невідоме ділене, частку множать на дільник", q, "·", over(q, b));
    case "A:x":
      return make(`${markup(p)} : $x$ = ${B}`, "Щоб знайти невідомий дільник, ділене ділять на частку", p, ":", times(p, b));
  }
}

/** x · b ± c = d */
function twoStepEquation(x: Mixed, b: Mixed, sign: AddSign, c: Mixed): Task {
  const d = calculate(times(x, b), sign, c);
  const inverse = sign === "+" ? MINUS : "+";
  const first = addSteps(d, inverse, c);
  const second = multiplySteps([first.result, b], [":"]);
  const [B, C] = [markup(b), markup(c)];
  const mistake = calculate(d, sign, c);
  return equationTask(
    `$x$ · ${B} ${sign} ${C} = ${markup(d)}`,
    x,
    `Спершу знайди, чому дорівнює $x$ · ${B}`,
    [
      note(sign === "+" ? "Невідомий доданок: від суми віднімаємо відомий доданок" : "Невідоме зменшуване: до різниці додаємо від’ємник"),
      ...noteLines(first.notes),
      line(`$x$ · ${B} = ${first.chain}`),
      note(FACTOR_RULE),
      ...noteLines(second.notes),
      line(`$x$ = ${second.chain}`),
    ],
    [trapFor(over(mistake, b), `Щоб знайти $x$ · ${B}, ${sign === "+" ? "від суми віднімають" : "до різниці додають"} ${C}`)],
  );
}

/* ---------- вирази ---------- */

/** a · b + c;  a + b · c;  (a + b) · c;  a · b + c · d */
type Shape = "productFirst" | "productSecond" | "brackets" | "twoProducts";

/** null, якщо якась проміжна дія дає нуль або незручні числа. */
function expressionTask(shape: Shape, xs: Mixed[], signs: Sign[]): Task | null {
  const [a, b, c, d] = xs as [Mixed, Mixed, Mixed, Mixed];
  const [s1, s2, s3] = signs as [Sign, Sign, Sign];
  const steps: Steps[] = [];
  const act = (x: Mixed, sign: Sign, y: Mixed) => {
    const step = sign === "·" || sign === ":" ? multiplySteps([x, y], [sign]) : addSteps(x, sign, y);
    steps.push(step);
    return step.result;
  };

  let question = join(xs, signs);
  let answer: Mixed;
  const traps: Trap[] = [];
  switch (shape) {
    case "productFirst":
      answer = act(act(a, s1, b), s2, c);
      break;
    case "productSecond":
      answer = act(a, s1, act(b, s2, c));
      if (s1 === "+" || isLess(b, a)) {
        traps.push(trapFor(calculate(calculate(a, s1, b), s2, c), "Спершу виконують множення і ділення, а потім додавання і віднімання"));
      }
      break;
    case "brackets":
      question = `(${markup(a)} ${s1} ${markup(b)}) ${s2} ${markup(c)}`;
      answer = act(act(a, s1, b), s2, c);
      if (s1 === "+" || !isLess(a, calculate(b, s2, c))) {
        traps.push(trapFor(calculate(a, s1, calculate(b, s2, c)), "Спершу виконують дію в дужках"));
      }
      break;
    case "twoProducts":
      answer = act(act(a, s1, b), s2, act(c, s3, d));
      break;
  }
  if (answer.d > 60 || steps.some(({ result }) => numerator(result) <= 0 || isTooBig(result))) return null;
  const order = shape === "brackets" ? "спершу дія в дужках" : "спершу множення і ділення, потім додавання і віднімання";
  return calculationTask(
    {
      question,
      start: "n",
      answer,
      traps,
      solution: [note(`Порядок дій: ${order}`), ...steps.flatMap(({ notes, chain }, i) => [...noteLines(notes), line(`${i + 1}) ${chain}`)])],
      hint: shape === "brackets" ? "Спершу виконай дію в дужках" : "Спершу множення і ділення, потім додавання і віднімання",
    },
    "expression",
  );
}

/* ---------- випадкові завдання ---------- */

/** Чи можна скоротити до множення. */
function canCancel(xs: Mixed[], signs: Sign[]): boolean {
  const isInverted = (i: number) => i > 0 && signs[i - 1] === ":";
  const tops = xs.map((x, i) => (isInverted(i) ? x.d : numerator(x)));
  const bottoms = xs.map((x, i) => (isInverted(i) ? numerator(x) : x.d));
  return tops.some((a) => bottoms.some((b) => gcd(a, b) > 1));
}
const inAnyOrder = (a: Mixed, b: Mixed) => (chance(0.5) ? [a, b] : [b, a]);

function tryProduct(xs: Mixed[], signs: MultiplySign[], lead: "multiply" | "divide", mustCancel = true): Task | null {
  if (mustCancel && !canCancel(xs, signs)) return null;
  const result = xs.reduce((a, x, i) => calculate(a, signs[i - 1]!, x));
  return isTooBig(result) ? null : productTask(xs, signs, lead);
}

const randomMultiplication = (level: Level) =>
  until(() => {
    const r = Math.random();
    const multiply = (xs: Mixed[], mustCancel?: boolean) => tryProduct(xs, ["·"], "multiply", mustCancel);
    const anyMixed = (max: number) => randomMixed(randomInt(2, 9), 1, max);
    switch (level) {
      case 1:
        if (r < 0.5) return multiply(inAnyOrder(anyFraction(10), natural(randomInt(2, 9))), false);
        return multiply([anyFraction(9), anyFraction(9)], false);
      case 2:
        if (r < 0.4) return multiply(inAnyOrder(anyFraction(15, 4), natural(randomInt(2, 20))));
        return multiply([anyFraction(15), anyFraction(15)]);
      case 3:
        if (r < 0.35) return multiply(inAnyOrder(anyMixed(5), anyFraction(12)));
        if (r < 0.7) return multiply([anyMixed(4), anyMixed(4)]);
        return multiply(inAnyOrder(anyMixed(6), natural(randomInt(2, 12))));
      case 4: {
        if (r < 0.45) {
          const xs = [0, 1, 2].map(() => (chance(0.35) ? randomMixed(randomInt(2, 8), 1, 3) : anyFraction(15)));
          const task = tryProduct(xs, ["·", "·"], "multiply");
          const isWhole = xs.reduce(times).d === 1;
          return task && isWhole && chance(0.5) ? null : task;
        }
        if (r >= 0.7) return multiply([anyMixed(9), anyMixed(9)]);
        const x = chance(0.6) ? anyFraction(12) : randomMixed(randomInt(2, 5), 1, 2);
        const k = x.d <= 5 && !x.w && chance(0.4) ? 3 : 2;
        const square = times(x, x);
        return isTooBig(k === 3 ? times(square, x) : square) ? null : powerTask(x, k);
      }
    }
  });

const randomDivision = (level: Level) =>
  until(() => {
    const r = Math.random();
    const divide = (xs: Mixed[], mustCancel?: boolean) => tryProduct(xs, [":"], "divide", mustCancel);
    switch (level) {
      case 1:
        if (r < 0.4) return reciprocalTask(chance(0.7) ? anyFraction(12) : natural(randomInt(2, 15)));
        return divide([anyFraction(9), anyFraction(9)], false);
      case 2:
        if (r < 0.35) return divide([anyFraction(15), natural(randomInt(2, 10))], chance(0.5));
        if (r < 0.6) return divide([natural(randomInt(2, 12)), anyFraction(10)], false);
        return divide([anyFraction(15), anyFraction(15)]);
      case 3: {
        const type = randomInt(1, 5);
        const anyMixed = () => randomMixed(randomInt(2, 9), 1, 5);
        if (type === 1) return divide([anyMixed(), anyMixed()]);
        if (type === 2) return divide([anyMixed(), anyFraction(12)]);
        if (type === 3) return divide([anyFraction(12), anyMixed()]);
        if (type === 4) return divide([natural(randomInt(2, 15)), anyMixed()]);
        return divide([anyMixed(), natural(randomInt(2, 10))]);
      }
      case 4: {
        if (r < 0.2) return reciprocalTask(randomMixed(randomInt(2, 12), 1, 9));
        if (r < 0.6) {
          const x = chance(0.5) ? anyFraction(12) : randomMixed(randomInt(2, 9), 1, 4);
          const b = chance(0.6) ? anyFraction(12) : randomMixed(randomInt(2, 7), 1, 3);
          const kind = pick<EquationKind>(["x·B", "B·x", "x:B", "A:x"]);
          const known = kind === "x:B" ? over(x, b) : times(x, b);
          return isTooBig(known) || isTooBig(x) ? null : oneStepEquation(kind, x, b);
        }
        const xs = [0, 1, 2].map(() => (chance(0.3) ? randomMixed(randomInt(2, 6), 1, 3) : anyFraction(15)));
        return tryProduct(xs, pick<MultiplySign[]>([[":", "·"], ["·", ":"]]), "divide");
      }
    }
  });

const randomExpression = (level: Level) =>
  until(() => {
    const r = Math.random();
    const addSign = () => pick<AddSign>(["+", MINUS]);
    const multiplySign = () => pick<MultiplySign>(["·", ":"]);
    /** Чи можна від a відняти b (для суми — завжди). */
    const canApply = (a: Mixed, sign: AddSign, b: Mixed) => sign === "+" || isLess(b, a);
    if (level === 1) {
      const [a, b, c] = [anyFraction(9), anyFraction(9), anyFraction(9)];
      const sign = addSign();
      if (r < 0.5) return canApply(times(a, b), sign, c) ? expressionTask("productFirst", [a, b, c], ["·", sign]) : null;
      return canApply(a, sign, times(b, c)) ? expressionTask("productSecond", [a, b, c], [sign, "·"]) : null;
    }
    if (level === 2) {
      const [a, b, c] = [anyFraction(10), anyFraction(10), anyFraction(10)];
      const [s1, s2] = [addSign(), multiplySign()];
      if (r < 0.6) return canApply(a, s1, b) && a.d !== b.d ? expressionTask("brackets", [a, b, c], [s1, s2]) : null;
      return canApply(a, s1, calculate(b, s2, c)) ? expressionTask("productSecond", [a, b, c], [s1, s2]) : null;
    }
    if (level === 3) {
      const xs: [Mixed, Mixed, Mixed] = [anyFraction(12), anyFraction(12), anyFraction(12)];
      const position = randomInt(0, 2);
      xs[position] = randomMixed(randomInt(2, 8), 1, 4);
      if (chance(0.3)) xs[2] = natural(randomInt(2, 9));
      const [a, b, c] = xs;
      const [sign, m] = [addSign(), multiplySign()];
      switch (randomInt(1, 3)) {
        case 1: return canApply(calculate(a, m, b), sign, c) ? expressionTask("productFirst", xs, [m, sign]) : null;
        case 2: return canApply(a, sign, calculate(b, m, c)) ? expressionTask("productSecond", xs, [sign, m]) : null;
        default: return canApply(a, sign, b) ? expressionTask("brackets", xs, [sign, m]) : null;
      }
    }
    if (r < 0.5) {
      const xs = [0, 1, 2, 3].map(() => (chance(0.3) ? randomMixed(randomInt(2, 6), 1, 3) : anyFraction(12))) as [Mixed, Mixed, Mixed, Mixed];
      const [m1, m2, sign] = [multiplySign(), multiplySign(), addSign()];
      if (!canApply(calculate(xs[0], m1, xs[1]), sign, calculate(xs[2], m2, xs[3]))) return null;
      return expressionTask("twoProducts", xs, [m1, sign, m2]);
    }
    const x = chance(0.5) ? anyFraction(9) : randomMixed(randomInt(2, 6), 1, 3);
    const b = anyFraction(9);
    const c = chance(0.6) ? anyFraction(9) : randomMixed(randomInt(2, 6), 1, 2);
    const sign = addSign();
    if (!canApply(times(x, b), sign, c)) return null;
    return isTooBig(calculate(times(x, b), sign, c)) ? null : twoStepEquation(x, b, sign, c);
  });

/* ---------- тренажер ---------- */

const GENERATORS: Record<string, (level: Level) => Task> = {
  mul: randomMultiplication,
  div: randomDivision,
  expr: randomExpression,
};

const trainer: Trainer = {
  storageKey: "mnozh-dil-dr-v1",
  grade: 6,
  subject: "математика",
  title: "Множення і ділення звичайних дробів",
  intro:
    "Множення дробів і мішаних чисел, взаємно обернені числа, ділення, вирази і рівняння. " +
    "Відповідь скорочуй до кінця, мішане число пиши так: ціла частина ліворуч, дріб праворуч. " +
    "Між клітинками переходь стрілками, пробілом або «/», Enter — перевірити.",
  modes: [
    { id: "mul", label: "Множення" },
    { id: "div", label: "Ділення" },
    { id: "expr", label: "Вирази і рівняння" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "mul",
  examples: {
    1: "{3/8} · 4; {2/5} · {3/7}; обернене до {5/9}; {3/4} : {2/5}; {1/2} · {2/3} + {1/4}",
    2: "{5/12} · 8; {9/14} · {7/15}; {4/7} : 6; 5 : {10/11}; ({1/2} + {1/3}) · {3/5}",
    3: "2{1/3} · 1{5/7}; 3{3/4} : 1{1/4}; 12 : 2{2/5}; {5/6} − 1{1/4} · {2/5}",
    4: "(1{1/2})^2; {4/9} : {8/15} · 1{1/5}; $x$ : {3/4} = 2{2/3}; $x$ · {2/3} + {1/6} = {5/6}",
  },
  rules: (
    <>
      <div className="f"><b>Множення дробів:</b> чисельник множать на чисельник, знаменник — на знаменник. Скорочувати зручно <b>до множення</b>, навхрест.</div>
      <div className="f"><b>Дріб на натуральне число:</b> на число множать лише чисельник, знаменник не змінюється.</div>
      <div className="f"><b>Взаємно обернені числа</b> — їхній добуток дорівнює 1: <Formula>{"{a/b} і {b/a}"}</Formula>.</div>
      <div className="f"><b>Ділення:</b> ділене множать на число, <b>обернене до дільника</b>.</div>
      <div className="f"><b>Мішані числа</b> перед множенням і діленням записують <b>неправильними дробами</b>.</div>
      <p className="note">
        <Formula>
          {"Наприклад, {4/9} · {3/8} = {4 · 3/9 · 8} = {1 · 1/3 · 2} = {1/6};\u00a0 {5/7} · 3 = {5 · 3/7} = {15/7} = 2{1/7};\u00a0 " +
            "2{1/3} : 1{3/4} = {7/3} : {7/4} = {7/3} · {4/7} = {4/3} = 1{1/3}."}
        </Formula>
      </p>
    </>
  ),
  generate: (level, mode) => GENERATORS[mode === "all" ? pick(["mul", "div", "expr"]) : mode]!(level),
  recordToMarkup: (record) => record,
};

export default trainer;
