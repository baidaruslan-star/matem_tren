import { Formula } from "../../components/Formula";
import { plainToMarkup } from "../core/decimalTask";
import { compareMixed, fractionsToMarkup, numerator, plainMixed, type Mixed } from "../core/fractions";
import { chance, pick, randomInt } from "../core/random";
import { line, note, type SolutionLine } from "../core/solution";
import type { FieldValues, Level, Task, Trainer, Verdict } from "../core/types";
import { retry, right, wrongSeeSolution } from "../core/verdict";

const MINUS = "−";
type Sign = "+" | typeof MINUS;

const mixed = (w: number, n: number, d: number): Mixed => ({ w, n, d });
const fraction = (n: number, d: number) => mixed(0, n, d);
/** Неправильний дріб top/d → мішане число. */
const fromImproper = (top: number, d: number) => mixed(Math.floor(top / d), top % d, d);
const properFraction = (d: number) => fraction(randomInt(1, d - 1), d);
const randomMixed = (d: number, min: number, max: number) => mixed(randomInt(min, max), randomInt(1, d - 1), d);

const calculate = (a: Mixed, sign: Sign, b: Mixed) =>
  fromImproper(sign === "+" ? numerator(a) + numerator(b) : numerator(a) - numerator(b), a.d);

const fr = (top: number | string, d: number) => `{${top}/${d}}`;
const markup = (x: Mixed) => (x.n || x.w ? (x.n ? `${x.w || ""}${fr(x.n, x.d)}` : `${x.w}`) : "0");
/** Мішане число з цілою частиною, яка може дорівнювати нулю: 0 цілих не пишемо. */
const borrowed = (w: number, n: number, d: number) => `${w ? `${w} ` : ""}${n}/${d}`;

/* ---------- розв'язання дії з двома числами ---------- */

interface Steps {
  /** Ланцюжок "a + b = … = результат" */
  chain: string;
  why: string;
  result: Mixed;
}

function solve(a: Mixed, sign: Sign, b: Mixed): Steps {
  const { d } = a;
  const result = calculate(a, sign, b);
  const start = `${markup(a)} ${sign} ${markup(b)}`;

  if (!a.w && !b.w && a.n && b.n) {
    const top = sign === "+" ? a.n + b.n : a.n - b.n;
    const why = `Чисельники ${sign === "+" ? "додаємо" : "віднімаємо"}, знаменник лишається той самий`;
    const chain = `${start} = ${fr(`${a.n} ${sign} ${b.n}`, d)} = ${fr(top, d)}`;
    return top >= d
      ? { chain: `${chain} = ${markup(result)}`, why: `${why}. Вийшов неправильний дріб — виділяємо цілу частину`, result }
      : { chain, why, result };
  }
  return sign === "+" ? solveSum(start, a, b, result) : solveDifference(start, a, b, result);
}

function solveSum(start: string, a: Mixed, b: Mixed, result: Mixed): Steps {
  const { d } = a;
  const w = a.w + b.w;
  const n = a.n + b.n;
  const twoWholes = a.w > 0 && b.w > 0;
  const twoFractions = a.n > 0 && b.n > 0;
  const steps = [start];
  if (twoWholes || twoFractions || !a.w) {
    steps.push(`${twoWholes ? `(${a.w} + ${b.w})` : w} + ${twoFractions ? `(${fr(a.n, d)} + ${fr(b.n, d)})` : fr(n, d)}`);
  }
  if (!twoFractions || n < d) steps.push(`${w}${fr(n, d)}`);
  else if (n === d) steps.push(`${w} + ${fr(n, d)}`, `${w} + 1`, `${w + 1}`);
  else steps.push(`${w} + ${fr(n, d)}`, `${w} + 1${fr(n - d, d)}`, `${w + 1}${fr(n - d, d)}`);
  const why =
    n >= d
      ? "Додаємо окремо цілі й дробові частини. Дробова частина вийшла неправильним дробом — виділяємо з неї цілу частину"
      : "Додаємо окремо цілі частини і окремо дробові частини";
  return { chain: steps.join(" = "), why, result };
}

function solveDifference(start: string, a: Mixed, b: Mixed, result: Mixed): Steps {
  const { d } = a;
  const steps = [start];
  let top = a;
  let why = "Віднімаємо окремо цілі частини і окремо дробові частини";
  if (a.n < b.n) {
    // позичаємо 1 цілу
    top = mixed(a.w - 1, a.n + d, d);
    steps.push(`${markup(top)} ${MINUS} ${markup(b)}`);
    why = a.n
      ? `Дробова частина зменшуваного менша, тому беремо 1 цілу: ${plainMixed(a)} = ${borrowed(top.w, top.n, d)}`
      : `Записуємо ціле число як мішане: ${a.w} = ${borrowed(top.w, d, d)}`;
  }
  if (!top.w && !b.w) {
    steps.push(fr(`${top.n} ${MINUS} ${b.n}`, d), fr(top.n - b.n, d));
  } else {
    const wholes = b.w ? `(${top.w} ${MINUS} ${b.w})` : `${top.w}`;
    const fractions = b.n ? `(${fr(top.n, d)} ${MINUS} ${fr(b.n, d)})` : top.n ? fr(top.n, d) : "";
    steps.push(wholes + (fractions && ` + ${fractions}`), markup(result));
  }
  return { chain: steps.join(" = "), why, result };
}

/* ---------- перевірка ---------- */

/** Типова помилка: неправильна відповідь (чисельник над спільним знаменником) і пояснення. */
type Trap = [top: number, message: string];

function trapsFor(a: Mixed, sign: Sign, b: Mixed): Trap[] {
  const { d } = a;
  const traps: Trap[] = [];
  if (sign === "+") {
    const sum = numerator(a) + numerator(b);
    if (a.n + b.n >= d && (a.w || b.w)) {
      traps.push([sum - d, "Не забудь додати до цілих ту 1 цілу, яку виділили з дробової частини"]);
    }
  } else if (a.n < b.n) {
    const wholes = (a.w - b.w) * d;
    traps.push([
      numerator(a) - numerator(b) + d,
      "Ти позичив 1 цілу — тож цілу частину зменшуваного треба зменшити на 1",
    ]);
    if (a.n) {
      traps.push([
        wholes + b.n - a.n,
        "Від меншої дробової частини не можна відняти більшу, переставляти їх не можна. Позич 1 цілу",
      ]);
    } else if (wholes > 0) {
      traps.push([wholes + b.n, `Ціле число спершу запиши мішаним: ${a.w} = ${borrowed(a.w - 1, d, d)}`]);
    }
  }
  const correct = numerator(calculate(a, sign, b));
  return traps.filter(([top]) => top !== correct);
}

export function checkMixed(expected: Mixed, traps: Trap[], values: FieldValues): Verdict {
  const hasFraction = values.n !== "" || values.d !== "";
  if (!values.w && !hasFraction) return retry("Впиши відповідь");
  if (hasFraction && (!values.n || !values.d)) {
    return retry("Заповни і чисельник, і знаменник", values.n ? "d" : "n");
  }
  const answer = mixed(Number(values.w), Number(values.n), hasFraction ? Number(values.d) : 1);
  if (!answer.d) return retry("Знаменник не може дорівнювати нулю");
  if (compareMixed(answer, expected) === 0) {
    if (answer.n < answer.d || !answer.n) return right;
    return retry(
      answer.w
        ? "Значення правильне, але дробова частина має бути правильним дробом. Виділи з неї цілу частину"
        : "Значення правильне, але це неправильний дріб. Виділи цілу частину",
      "w",
    );
  }
  if (hasFraction && answer.d === 2 * expected.d) {
    return wrongSeeSolution("Знаменники не додають і не віднімають — знаменник лишається той самий");
  }
  const trap = traps.find(([top]) => compareMixed(answer, fraction(top, expected.d)) === 0);
  return wrongSeeSolution(trap && fractionsToMarkup(trap[1]));
}

/* ---------- завдання ---------- */

type Mode = "fr" | "mx" | "wh";

interface Draft {
  question: string;
  expected: Mixed;
  explanation: string;
  hint: string;
  solution: SolutionLine[];
  traps: Trap[];
  equation?: boolean;
}

function expression(xs: Mixed[], signs: Sign[], hint?: string): Draft {
  const { d } = xs[0]!;
  const [a, b, c] = xs as [Mixed, Mixed, Mixed?];
  const question = xs.map((x, i) => (i ? `${signs[i - 1]} ` : "") + plainMixed(x)).join(" ");

  // Лише дроби: записуємо все одним дробом.
  if (xs.every((x) => !x.w) && (c || xs.some((x) => x.n >= d))) {
    const tops = xs.map((x, i) => (i ? `${signs[i - 1]} ` : "") + x.n).join(" ");
    const top = xs.reduce((sum, x, i) => (signs[i - 1] === MINUS ? sum - x.n : sum + x.n), 0);
    const expected = fromImproper(top, d);
    const chain = xs.map((x, i) => (i ? `${signs[i - 1]} ` : "") + fr(x.n, d)).join(" ");
    return {
      question,
      expected,
      explanation:
        "Чисельники додаємо і віднімаємо по порядку, знаменник лишається той самий" +
        (top >= d ? ". Неправильний дріб перетворюємо на мішане число" : ""),
      solution: [line(`${chain} = ${fr(tops, d)} = ${fr(top, d)}${top >= d ? ` = ${markup(expected)}` : ""}`)],
      hint: hint ?? `Чисельник: ${tops}, знаменник ${d}`,
      traps: [],
    };
  }

  const first = solve(a, signs[0]!, b);
  if (!c) {
    return {
      question,
      expected: first.result,
      explanation: first.why,
      solution: [line(first.chain)],
      hint: hint ?? first.why,
      traps: trapsFor(a, signs[0]!, b),
    };
  }
  const second = solve(first.result, signs[1]!, c);
  return {
    question,
    expected: second.result,
    explanation: "Виконуємо дії по порядку",
    solution: [line(`1) ${first.chain}`), note(fractionsToMarkup(second.why)), line(`2) ${second.chain}`)],
    hint: hint ?? "Виконуй дії по порядку, зліва направо",
    traps: [],
  };
}

type EquationKind = "x+B" | "B+x" | "x-B" | "A-x";
const EQUATIONS: EquationKind[] = ["x+B", "B+x", "x-B", "A-x"];

/** Рівняння складаємо від готових чисел: для "x − b = c" перше число є різницею c, в інших випадках коренем. */
function equation(kind: EquationKind, x: Mixed, b: Mixed): Draft {
  const make = (question: string, expected: Mixed, rule: string, steps: Steps, mistake: number): Draft => ({
    question,
    expected,
    explanation: rule,
    hint: rule,
    solution: [line(`$x$ = ${steps.chain}`)],
    traps: mistake > 0 ? [[mistake, rule]] : [],
    equation: true,
  });
  const sum = calculate(x, "+", b);
  switch (kind) {
    case "x+B":
    case "B+x":
      return make(
        kind === "x+B" ? `x + ${plainMixed(b)} = ${plainMixed(sum)}` : `${plainMixed(b)} + x = ${plainMixed(sum)}`,
        x,
        "Щоб знайти невідомий доданок, від суми віднімають відомий доданок",
        solve(sum, MINUS, b),
        numerator(sum) + numerator(b),
      );
    case "x-B":
      return make(
        `x ${MINUS} ${plainMixed(b)} = ${plainMixed(x)}`,
        sum,
        "Щоб знайти невідоме зменшуване, до різниці додають від’ємник",
        solve(x, "+", b),
        numerator(x) - numerator(b),
      );
    case "A-x":
      return make(
        `${plainMixed(sum)} ${MINUS} x = ${plainMixed(b)}`,
        x,
        "Щоб знайти невідомий від’ємник, від зменшуваного віднімають різницю",
        solve(sum, MINUS, b),
        numerator(sum) + numerator(b),
      );
  }
}

/** Різниця правильних дробів: зменшуване більше. */
function properDifference(d: number): Draft {
  const a = randomInt(2, d - 1);
  return expression([fraction(a, d), fraction(randomInt(1, a - 1), d)], [MINUS]);
}

function fractionsDraft(level: Level): Draft {
  if (level === 1) {
    const d = randomInt(3, 12);
    if (!chance(0.5)) return properDifference(d);
    const a = randomInt(1, d - 2);
    return expression([fraction(a, d), fraction(randomInt(1, d - 1 - a), d)], ["+"]);
  }
  if (level === 2) {
    const d = randomInt(4, 15);
    if (!chance(0.65)) return properDifference(d);
    // сума не менша від 1
    const a = randomInt(1, d - 1);
    return expression([fraction(a, d), fraction(randomInt(Math.max(1, d - a), d - 1), d)], ["+"]);
  }
  if (level === 3) {
    const d = randomInt(5, 20);
    if (chance(0.5)) {
      const a = randomInt(1, d - 1);
      const b = randomInt(1, d - 1);
      const c = randomInt(1, Math.min(d - 1, a + b - 1));
      return expression([fraction(a, d), fraction(b, d), fraction(c, d)], ["+", MINUS]);
    }
    const xs = [fraction(randomInt(d + 1, 3 * d), d), fraction(randomInt(1, d - 1), d)];
    return expression(xs, [chance(0.5) ? "+" : MINUS]);
  }
  const d = randomInt(6, 20);
  if (chance(0.5)) {
    const x = properFraction(d);
    const b = properFraction(d);
    return equation(pick(EQUATIONS), x, b);
  }
  const a = randomInt(d + 1, 3 * d);
  const b = randomInt(d + 1, 2 * d);
  const c = randomInt(1, Math.min(a + b - 1, 2 * d));
  return expression([fraction(a, d), fraction(b, d), fraction(c, d)], ["+", MINUS]);
}

function mixedDraft(level: Level): Draft {
  const d = randomInt(3, level < 3 ? 10 : 16);
  if (level === 1) {
    if (chance(0.5)) {
      const n1 = randomInt(1, d - 2);
      const n2 = randomInt(1, d - 1 - n1);
      const a = mixed(randomInt(1, 6), n1, d);
      return expression([a, mixed(chance(0.7) ? randomInt(1, 5) : 0, n2, d)], ["+"]);
    }
    const n1 = randomInt(2, d - 1);
    const n2 = randomInt(1, n1 - 1);
    const w = randomInt(2, 9);
    return expression([mixed(w, n1, d), mixed(randomInt(1, w - 1), n2, d)], [MINUS]);
  }
  if (level === 2) {
    if (chance(0.6)) {
      // дробові частини разом дають не менше від 1
      const n1 = randomInt(1, d - 1);
      const n2 = randomInt(d - n1, d - 1);
      const a = mixed(randomInt(1, 8), n1, d);
      return expression([a, mixed(chance(0.75) ? randomInt(1, 6) : 0, n2, d)], ["+"]);
    }
    const n1 = randomInt(2, d - 1);
    const n2 = randomInt(1, n1 - 1);
    const w = randomInt(2, 12);
    return expression([mixed(w, n1, d), mixed(chance(0.5) ? randomInt(1, w - 1) : 0, n2, d)], [MINUS]);
  }
  if (level === 3) {
    if (chance(0.7)) {
      // треба позичити 1 цілу
      const n1 = randomInt(1, d - 2);
      const n2 = randomInt(n1 + 1, d - 1);
      const w = randomInt(2, 12);
      return expression([mixed(w, n1, d), mixed(chance(0.7) ? randomInt(1, w - 1) : 0, n2, d)], [MINUS]);
    }
    const n1 = randomInt(2, d - 1);
    const n2 = randomInt(d - n1 + 1, d - 1);
    return expression([mixed(randomInt(2, 12), n1, d), mixed(randomInt(1, 9), n2, d)], ["+"]);
  }
  if (chance(0.5)) {
    const kind = pick(EQUATIONS);
    const x = randomMixed(d, 1, 9);
    return equation(kind, x, randomMixed(d, 1, 9));
  }
  for (;;) {
    const a = randomMixed(d, 3, 12);
    const b = randomMixed(d, 1, 8);
    const c = randomMixed(d, 1, 8);
    const signs = pick<[Sign, Sign]>([["+", MINUS], [MINUS, "+"], [MINUS, MINUS]]);
    const first = calculate(a, signs[0], b);
    if (numerator(first) <= 0 || numerator(calculate(first, signs[1], c)) <= 0) continue;
    // Хоча б раз треба позичити або виділити 1 цілу.
    if (signs[0] === MINUS && a.n >= b.n && (signs[1] === "+" || first.n >= c.n)) continue;
    return expression([a, b, c], signs);
  }
}

function wholeDraft(level: Level): Draft {
  const d = randomInt(3, level < 3 ? 10 : 16);
  const whole = (w: number) => mixed(w, 0, d);
  if (level === 1) {
    if (chance(0.6)) return expression([whole(1), properFraction(d)], [MINUS]);
    const w = whole(randomInt(1, 9));
    const b = properFraction(d);
    return expression(chance(0.5) ? [w, b] : [b, w], ["+"], "Ціле число і дріб разом — це мішане число");
  }
  if (level === 2) {
    if (chance(0.6)) return expression([whole(randomInt(2, 10)), properFraction(d)], [MINUS]);
    const a = randomInt(1, d - 2);
    return expression([whole(1), fraction(a, d), fraction(randomInt(1, d - 1 - a), d)], [MINUS, MINUS]);
  }
  if (level === 3) {
    if (chance(0.6)) {
      const w = randomInt(3, 15);
      return expression([whole(w), randomMixed(d, 1, w - 1)], [MINUS]);
    }
    const n = randomInt(1, d - 1);
    const a = mixed(randomInt(1, 9), n, d);
    return expression([a, mixed(randomInt(1, 9), d - n, d)], ["+"], "Дробові частини разом дають 1 цілу");
  }
  if (chance(0.5)) {
    // відповідь або дані — цілі числа
    const kind = pick<EquationKind>(["x+B", "B+x", "A-x"]);
    const x = randomMixed(d, 1, 8);
    return equation(kind, x, mixed(randomInt(1, 8), d - x.n, d));
  }
  for (;;) {
    const w = randomInt(6, 20);
    const b = randomMixed(d, 1, 6);
    const c = chance(0.5) ? randomMixed(d, 1, 6) : properFraction(d);
    if (numerator(b) + numerator(c) < w * d) return expression([whole(w), b, c], [MINUS, MINUS]);
  }
}

const DRAFTS: Record<Mode, (level: Level) => Draft> = { fr: fractionsDraft, mx: mixedDraft, wh: wholeDraft };

function toTask(mode: Mode, draft: Draft): Task {
  const { question, expected, traps } = draft;
  const answer = plainMixed(expected);
  return {
    prompt: draft.equation ? "Розв’яжи рівняння" : "Обчисли",
    question: plainToMarkup(question),
    lead: draft.equation
      ? "Знайди $x$ і запиши його мішаним числом або дробом"
      : mode === "fr"
        ? "Якщо вийде неправильний дріб — виділи цілу частину"
        : "Цілу частину пиши ліворуч, дріб — праворуч",
    hint: fractionsToMarkup(draft.hint),
    explanation: fractionsToMarkup(draft.explanation),
    solution: draft.solution,
    record: draft.equation ? `${question};  x = ${answer}` : `${question} = ${answer}`,
    answer: {
      type: "fraction",
      prefix: draft.equation ? "$x$ =" : "=",
      fields: ["w", "n", "d"],
      start: mode === "fr" && !draft.equation ? "n" : "w",
      maxDigits: 4,
      check: (values) => checkMixed(expected, traps, values),
    },
  };
}

/* ---------- тренажер ---------- */

const trainer: Trainer = {
  storageKey: "dodavannia-v1",
  grade: 5,
  subject: "математика",
  title: "Додавання і віднімання дробів",
  intro:
    "Дроби з однаковими знаменниками і дії з мішаними числами. Відповідь записуй мішаним числом: ціла частина ліворуч, " +
    "дріб праворуч. Між клітинками переходь стрілками, пробілом або «/», Enter — перевірити.",
  modes: [
    { id: "fr", label: "Дроби" },
    { id: "mx", label: "Мішані числа" },
    { id: "wh", label: "Ціле число і дріб" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "fr",
  examples: {
    1: "{2/7} + {3/7}, 2{1/5} + 3{2/5}, 1 − {3/8}",
    2: "{5/9} + {7/9}, 3{4/7} + 2{5/7}, 6 − {2/5}",
    3: "5{2/9} − 1{7/9}, {17/6} − {5/6}, 8 − 3{4/7}",
    4: "$x$ − 2{3/8} = 1{7/8}, 7{4/9} − 2{7/9} + 1{5/9}, 12 − 3{5/6} − 2{4/6}",
  },
  rules: (
    <>
      <div className="f">Дроби з однаковими знаменниками: <b>чисельники додають (віднімають)</b>, знаменник лишається той самий.</div>
      <div className="f">Мішані числа: окремо <b>цілі частини</b> і окремо <b>дробові частини</b>.</div>
      <div className="f">Дробова частина вийшла неправильним дробом — <b>виділи цілу частину</b> і додай до цілих.</div>
      <div className="f">Дробова частина зменшуваного менша — <b>позич 1 цілу</b>: 1 = <Formula>{"{n/n}"}</Formula>.</div>
      <p className="note">
        <Formula>
          {"Наприклад, {5/9} + {7/9} = {12/9} = 1{3/9}; 5{2/9} − 1{7/9} = 4{11/9} − 1{7/9} = 3{4/9}; " +
            "3 − {2/5} = 2{5/5} − {2/5} = 2{3/5}."}
        </Formula>
      </p>
    </>
  ),
  generate(level, mode) {
    const id = (mode === "all" ? pick(["fr", "mx", "wh"]) : mode) as Mode;
    return toTask(id, DRAFTS[id](level));
  },
  recordToMarkup: plainToMarkup,
};

export default trainer;
