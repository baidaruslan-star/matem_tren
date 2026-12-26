import { Formula } from "../../components/Formula";
import { compareMixed, fractionsToMarkup, numerator, type Mixed } from "../core/fractions";
import { addSteps, explainCommonDenominator, MINUS, noteLines, realTraps, trap, trapFor, type AddSign } from "../core/fractionSteps";
import { fractionTask } from "../core/fractionTask";
import { gcd, joinProduct, lcm, primeFactors, relation, type Relation } from "../core/numbers";
import { chance, pick, randomInt } from "../core/random";
import {
  frac, fromImproper, fromQuotient, isEqual, isLess, markup, minus, mixed, plus, proper, randomDenominators, randomMixed,
  randomNumerator, randomProper, valueOf, type DenominatorKind,
} from "../core/rational";
import { line, note, type SolutionLine } from "../core/solution";
import type { Level, Task, Trainer } from "../core/types";
import { right, wrongSeeSolution } from "../core/verdict";

/* ---------- скорочення ---------- */

const reduceTask = (question: string, answer: Mixed, solution: SolutionLine[], hint: string, fallback: string) =>
  fractionTask({
    prompt: "Скороти дріб",
    lead: "Скорочуй до кінця — щоб дріб уже не можна було скоротити",
    question,
    fields: ["n", "d"],
    expected: { top: answer.n, bottom: answer.d },
    solution,
    hint,
    fallback,
    record: `${question} = ${markup(answer)}`,
  });

/** Скоротити p/q; factorize — знайти НСД розкладом на прості множники. */
function reduceFraction(p: number, q: number, factorize: boolean): Task {
  const g = gcd(p, q);
  const answer = proper(p / g, q / g);
  let why = `НСД(${p}, ${q}) = ${g}`;
  if (factorize) {
    const common = primeFactors(g);
    why =
      `${p} = ${joinProduct(primeFactors(p))}, ${q} = ${joinProduct(primeFactors(q))}. ` +
      `НСД(${p}, ${q}) = ${common.length > 1 ? `${joinProduct(common)} = ` : ""}${g}`;
  }
  return reduceTask(
    frac(p, q),
    answer,
    [
      note(why),
      note("Ділимо чисельник і знаменник на їхній НСД"),
      line(`${frac(p, q)} = ${frac(`${p} : ${g}`, `${q} : ${g}`)} = ${markup(answer)}`),
    ],
    `Знайди НСД(${p}, ${q}) і поділи на нього чисельник і знаменник`,
    "Чисельник і знаменник ділимо на одне й те саме число — їхній НСД",
  );
}

const PRODUCT_FACTORS = [4, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 22, 24, 25, 26, 27, 28, 30, 33, 35, 36, 39, 42, 45];

/** Скоротити добутки, не перемножуючи: (n1 · n2)/(d1 · d2). */
function reduceProducts(): Task {
  const factorCount = (a: number, b: number) => primeFactors(a).length + primeFactors(b).length;
  for (;;) {
    const [n1, n2, d1, d2] = [pick(PRODUCT_FACTORS), pick(PRODUCT_FACTORS), pick(PRODUCT_FACTORS), pick(PRODUCT_FACTORS)];
    const [top, bottom] = [n1 * n2, d1 * d2];
    const g = gcd(top, bottom);
    if (top >= bottom || g < 6 || bottom / g > 40 || bottom / g < 2) continue;
    if (factorCount(n1, n2) > 6 || factorCount(d1, d2) > 6) continue;

    const tops = [...primeFactors(n1), ...primeFactors(n2)];
    const bottoms = [...primeFactors(d1), ...primeFactors(d2)];
    const cancelledBottoms = new Set<number>();
    const topsMarkup = tops.map((p) => {
      const i = bottoms.findIndex((q, j) => q === p && !cancelledBottoms.has(j));
      if (i < 0) return `${p}`;
      cancelledBottoms.add(i);
      return `⟨${p}⟩`;
    });
    const bottomsMarkup = bottoms.map((q, i) => (cancelledBottoms.has(i) ? `⟨${q}⟩` : `${q}`));
    const question = frac(`${n1} · ${n2}`, `${d1} · ${d2}`);
    const answer = proper(top / g, bottom / g);
    return reduceTask(
      question,
      answer,
      [
        note("Не перемножуючи, розкладаємо кожен множник на прості множники і скорочуємо однакові в чисельнику і знаменнику"),
        line(`${question} = ${frac(joinProduct(topsMarkup), joinProduct(bottomsMarkup))} = ${markup(answer)}`),
      ],
      "Розклади кожен множник на прості множники і скороти однакові. Перемножувати не треба",
      "Скорочуй однакові прості множники в чисельнику і знаменнику — і так до кінця",
    );
  }
}

/** Звести a/b до нового знаменника або чисельника: a/b = ?/(b·k) або a/b = (a·k)/? */
function expandTask(a: number, b: number, k: number, missing: "n" | "d"): Task {
  const [top, bottom] = [a * k, b * k];
  const isTop = missing === "n";
  const [part, other] = isTop ? ["Знаменник", "чисельник"] : ["Чисельник", "знаменник"];
  const [from, to] = isTop ? [b, bottom] : [a, top];
  const sameNumber = "Чисельник і знаменник множать на одне й те саме число, а не додають до них";
  const forgot = `${part} збільшився в ${k} рази — у стільки ж разів треба збільшити і ${other}`;
  const traps = isTop
    ? [trap(a + bottom - b, bottom, sameNumber), trap(a, bottom, forgot)]
    : [trap(top, b + top - a, sameNumber), trap(top, b, forgot)];
  return fractionTask({
    prompt: "Заміни знак ? числом",
    lead: "Знайди додатковий множник",
    question: `${frac(a, b)} = ${isTop ? frac("[?]", bottom) : frac(top, "[?]")}`,
    fields: [missing],
    preset: isTop ? { d: `${bottom}` } : { n: `${top}` },
    form: "any",
    expected: { top, bottom },
    solution: [
      note(`${part} ${from} збільшився до ${to}: ${isTop ? "додатковий множник" : "множник"} ${to} : ${from} = ${k}`),
      note(`${isTop ? "Чисельник" : "Знаменник"} множимо на те саме число`),
      line(`${frac(a, b)} = ${frac(`${a} · ${k}`, `${b} · ${k}`)} = ${frac(top, bottom)}`),
    ],
    hint: `Знайди, у скільки разів збільшився ${part.toLowerCase()}: ${to} : ${from}`,
    traps: realTraps(traps, proper(top, bottom)),
    fallback: isTop
      ? "Знайди додатковий множник і помнож на нього чисельник"
      : "Знайди, у скільки разів збільшився чисельник, і помнож на це число знаменник",
    record: `${frac(a, b)} = ${frac(top, bottom)}`,
  });
}

function reductionTask(level: Level): Task {
  const base = (maxDenominator: number): [number, number] => {
    const d = randomInt(2, maxDenominator);
    return [randomNumerator(d), d];
  };
  /** Нескоротний дріб, помножений на k; знаменник від min до max. */
  const reduce = (maxDenominator: number, chooseFactor: () => number, min: number, max: number, factorize = false) => {
    for (;;) {
      const [a, b] = base(maxDenominator);
      const k = chooseFactor();
      if (b * k >= min && b * k <= max) return reduceFraction(a * k, b * k, factorize);
    }
  };
  switch (level) {
    case 1: {
      if (chance(0.6)) return reduce(10, () => randomInt(2, 5), 6, 50);
      const [a, b] = base(8);
      return expandTask(a, b, randomInt(2, 6), "n");
    }
    case 2:
      if (chance(0.6)) return reduce(12, () => pick([4, 6, 8, 9, 10, 12]), 20, 144);
      for (;;) {
        const [a, b] = base(12);
        const k = randomInt(2, 8);
        if (b * k <= 60) return expandTask(a, b, k, chance(0.7) ? "n" : "d");
      }
    case 3:
      if (chance(0.65)) return reduce(15, () => pick([12, 14, 15, 16, 18, 20, 21, 24, 25, 28]), 40, 300, true);
      for (;;) {
        const [a, b] = base(15);
        const k = randomInt(3, 12);
        if (b >= 4 && b * k <= 150) return expandTask(a, b, k, chance(0.5) ? "n" : "d");
      }
    case 4:
      if (chance(0.6)) return reduceProducts();
      for (;;) {
        const [a, b] = base(20);
        const k = pick([24, 28, 30, 32, 36, 42, 45, 48]);
        if (b >= 3 && b * k <= 600) return reduceFraction(a * k, b * k, true);
      }
  }
}

/* ---------- порівняння ---------- */

/** За чим порівнюємо: за цілими частинами, знаменниками, чисельниками чи спільним знаменником. */
type Method = "wholes" | "sameDenominators" | "sameNumerators" | "commonDenominator";

interface Comparison {
  method: Method;
  /** Дробові частини */
  a: Mixed;
  b: Mixed;
  hadImproper: boolean;
  sameWholes: boolean;
  answer: Relation;
}

function diagnoseComparison({ method, a, b, hadImproper, sameWholes, answer }: Comparison, chosen: string): string {
  if (method === "wholes") {
    return hadImproper
      ? "Неправильний дріб спершу перетвори на мішане число і порівняй цілі частини"
      : "Спершу порівнюй цілі частини: більше те число, у якого ціла частина більша";
  }
  if (hadImproper) {
    return (
      "Неправильний дріб спершу перетвори на мішане число. " +
      (method === "commonDenominator"
        ? "Дробові частини порівнюй після зведення до спільного знаменника"
        : "Потім порівняй дробові частини")
    );
  }
  const reason = () => {
    if (method === "sameDenominators") return "Знаменники однакові: більший той дріб, у якого чисельник більший";
    if (method === "sameNumerators") return "Чисельники однакові: більший той дріб, у якого знаменник менший — його частки більші";
    if (answer === "=") return "Зведи дроби до спільного знаменника — вийдуть однакові дроби";
    if (chosen === relation(a.n, b.n)) {
      return "Чисельники можна порівнювати лише при однакових знаменниках. Спершу зведи дроби до спільного знаменника";
    }
    if (chosen === relation(a.d, b.d)) return "Лише за знаменниками порівнювати не можна. Зведи дроби до спільного знаменника";
    return "Зведи дроби до спільного знаменника і порівняй чисельники";
  };
  return (sameWholes ? "Цілі частини однакові. " : "") + reason();
}

function comparisonTask(first: Mixed, second: Mixed): Task {
  const answer = relation(compareMixed(first, second), 0);
  const toMixed = (x: Mixed) => (!x.w && x.n >= x.d ? fromImproper(x.n, x.d) : x);
  const [m1, m2] = [toMixed(first), toMixed(second)];
  const hadImproper = m1 !== first || m2 !== second;
  const [a, b] = [proper(m1.n, m1.d), proper(m2.n, m2.d)];
  const solution: SolutionLine[] = [];
  if (hadImproper) {
    solution.push(note("Неправильний дріб перетворюємо на мішане число"));
    if (m1 !== first) solution.push(line(`${markup(first)} = ${markup(m1)}`));
    if (m2 !== second) solution.push(line(`${markup(second)} = ${markup(m2)}`));
  }

  let method: Method;
  let hint: string;
  if (m1.w !== m2.w) {
    method = "wholes";
    hint = "Спершу порівняй цілі частини";
    solution.push(note(`Цілі частини різні: ${m1.w} ${relation(m1.w, m2.w)} ${m2.w}. Більше те число, у якого ціла частина більша`));
  } else {
    if (m1.w) solution.push(note("Цілі частини однакові — порівнюємо дробові частини"));
    if (a.d === b.d) {
      method = "sameDenominators";
      hint = "Знаменники однакові — порівняй чисельники";
      solution.push(
        note("Знаменники однакові — більший той дріб, у якого більший чисельник"),
        line(`${markup(a)} ${relation(a.n, b.n)} ${markup(b)}`),
      );
    } else if (a.n === b.n) {
      method = "sameNumerators";
      hint = "Чисельники однакові — порівняй знаменники";
      solution.push(
        note("Чисельники однакові — більший той дріб, у якого менший знаменник: частки більші"),
        line(`${markup(a)} ${relation(b.d, a.d)} ${markup(b)}`),
      );
    } else {
      method = "commonDenominator";
      const common = lcm(a.d, b.d);
      const [topA, topB] = [(a.n * common) / a.d, (b.n * common) / b.d];
      hint = `Зведи дроби до спільного знаменника НСК(${Math.min(a.d, b.d)}, ${Math.max(a.d, b.d)}) = ${common}`;
      const expanded = [
        common > a.d && `${markup(a)} = ${frac(topA, common)}`,
        common > b.d && `${markup(b)} = ${frac(topB, common)}`,
      ].filter(Boolean);
      solution.push(
        note(`Зводимо дроби до спільного знаменника. ${explainCommonDenominator([a.d, b.d], common)}`),
        line(expanded.join(";\u00a0 ")),
        line(`${frac(topA, common)} ${relation(topA, topB)} ${frac(topB, common)}`),
      );
    }
    if (hadImproper) hint = "Перетвори неправильний дріб на мішане число, а далі порівнюй";
  }
  const write = (sign: string) => `${markup(first)} ${sign} ${markup(second)}`;
  solution.push(note("Отже,"), line(write(answer)));

  const comparison: Comparison = { method, a, b, hadImproper, sameWholes: m1.w > 0 && m1.w === m2.w, answer };
  return {
    prompt: "Порівняй",
    question: write("[?]"),
    lead: "Яке число більше? Обери знак",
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
      check: (key) => (key === answer ? right : wrongSeeSolution(diagnoseComparison(comparison, key))),
    },
  };
}

function randomComparison(level: Level): Task {
  const inAnyOrder = (a: Mixed, b: Mixed) => (chance(0.5) ? comparisonTask(a, b) : comparisonTask(b, a));
  /** Повторює, доки числа не стануть різними. */
  const different = (make: () => [Mixed, Mixed] | null) => {
    for (;;) {
      const pair = make();
      if (pair && !isEqual(...pair)) return inAnyOrder(...pair);
    }
  };
  const sameDenominators = () =>
    ((d) => different(() => [proper(randomNumerator(d), d), proper(randomNumerator(d), d)]))(randomInt(5, 15));
  const sameNumerators = (maxTop: number, maxBottom: number) => {
    const n = randomInt(1, maxTop);
    for (;;) {
      const [d1, d2] = [randomInt(n + 1, maxBottom), randomInt(n + 1, maxBottom)];
      if (d1 !== d2 && gcd(n, d1) === 1 && gcd(n, d2) === 1) return inAnyOrder(proper(n, d1), proper(n, d2));
    }
  };
  const byKind = (kind: DenominatorKind, max: number, maxCommon?: number) =>
    different(() => {
      const [d1, d2] = randomDenominators(kind, max, maxCommon);
      return [randomProper(d1), randomProper(d2)];
    });
  const expanded = (x: Mixed, k: number) => proper(x.n * k, x.d * k);
  const equalToReduced = () => {
    const x = randomProper(randomInt(2, 6));
    return inAnyOrder(x, expanded(x, randomInt(2, 4)));
  };
  const equalNotReduced = () => {
    const x = randomProper(randomInt(2, 6));
    for (;;) {
      const [k1, k2] = [randomInt(2, 6), randomInt(2, 6)];
      if (k1 !== k2 && x.d * Math.max(k1, k2) <= 40) return inAnyOrder(expanded(x, k1), expanded(x, k2));
    }
  };

  const r = Math.random();
  switch (level) {
    case 1:
      return r < 0.35 ? sameDenominators() : r < 0.7 ? sameNumerators(4, 12) : byKind("multiple", 12);
    case 2:
      if (r < 0.5) return byKind("coprime", 9, 56);
      return r < 0.65 ? sameNumerators(6, 15) : r < 0.8 ? equalToReduced() : byKind("multiple", 15, 30);
    case 3:
      if (r < 0.55) return byKind("common", 18, 72);
      return r < 0.75 ? equalNotReduced() : r < 0.9 ? sameNumerators(9, 20) : byKind("coprime", 12, 99);
    case 4:
      if (r < 0.35) {
        return different(() => {
          const w = randomInt(1, 9);
          const [d1, d2] = randomDenominators(pick(["common", "coprime"]), 12, 60);
          return [mixed(w, randomNumerator(d1), d1), mixed(w, randomNumerator(d2), d2)];
        });
      }
      if (r < 0.6) {
        // неправильний дріб і мішане число з такою самою цілою частиною
        return different(() => {
          const d1 = randomInt(3, 9);
          const x = randomMixed(d1, 1, 5);
          const d2 = randomInt(2, 10);
          return d2 === d1 ? null : [proper(numerator(x), d1), mixed(x.w, randomNumerator(d2), d2)];
        });
      }
      if (r < 0.8) {
        // дробам бракує до одиниці однієї частки: 7/8 і 9/10
        return different(() => {
          const [n, m] = [randomInt(4, 15), randomInt(4, 15)];
          return [proper(n, n + 1), proper(m, m + 1)];
        });
      }
      for (;;) {
        // менша ціла частина, але більша дробова
        const w = randomInt(1, 8);
        const [d1, d2] = [randomInt(3, 12), randomInt(3, 12)];
        const a = mixed(w, randomNumerator(d1), d1);
        const b = mixed(w + 1, randomNumerator(d2), d2);
        if (a.n * d2 > b.n * d1) return inAnyOrder(a, b);
      }
  }
}

/* ---------- додавання і віднімання ---------- */

const RESULT_LEAD = "Відповідь скороти і, якщо треба, виділи цілу частину";
const toExpected = (x: Mixed) => ({ top: numerator(x), bottom: x.d });

function addTask(a: Mixed, sign: AddSign, b: Mixed): Task {
  const { chain, notes, result, traps } = addSteps(a, sign, b);
  const question = `${markup(a)} ${sign} ${markup(b)}`;
  return fractionTask({
    prompt: "Обчисли",
    lead: RESULT_LEAD,
    question,
    start: a.w || b.w ? "w" : "n",
    expected: toExpected(result),
    traps,
    solution: [...noteLines(notes), line(chain)],
    hint: fractionsToMarkup(notes.length > 1 ? notes[0]!.split(".")[0]! : notes[0]!),
    record: `${question} = ${markup(result)}`,
  });
}

/** Три дроби: спільний знаменник і дії по порядку. */
function chainTask(xs: Mixed[], signs: AddSign[]): Task {
  const denominators = xs.map((x) => x.d);
  const common = denominators.reduce(lcm);
  const join = (write: (x: Mixed) => string | number) => xs.map((x, i) => (i ? `${signs[i - 1]} ` : "") + write(x)).join(" ");
  const total = (top: (x: Mixed) => number) => xs.reduce((sum, x, i) => (signs[i - 1] === MINUS ? sum - top(x) : sum + top(x)), 0);
  const expanded = (x: Mixed) => (x.n * common) / x.d;

  const top = total(expanded);
  const result = fromQuotient(top, common);
  const g = gcd(top, common);
  const question = join(markup);
  const steps = [question, join((x) => frac(expanded(x), common)), frac(join(expanded), common), frac(top, common)];
  if (common === g) {
    steps.push(`${top / g}`);
  } else {
    if (g > 1) steps.push(frac(top / g, common / g));
    if (top > common) steps.push(markup(result));
  }
  return fractionTask({
    prompt: "Обчисли",
    lead: RESULT_LEAD,
    question,
    start: "n",
    expected: toExpected(result),
    traps: realTraps([trap(total((x) => x.n), common, "Не забудь помножити чисельники на додаткові множники")], result),
    solution: [
      ...noteLines([
        explainCommonDenominator(denominators, common),
        "Чисельники додаємо і віднімаємо по порядку, знаменник лишається той самий" +
          (g > 1 ? `. Результат скорочуємо на ${g}` : "") +
          (result.w && result.n ? ". Неправильний дріб перетворюємо на мішане число" : ""),
      ]),
      line(steps.join(" = ")),
    ],
    hint: `Спільний знаменник усіх дробів — НСК(${denominators.join(", ")}) = ${common}`,
    record: `${question} = ${markup(result)}`,
  });
}

type EquationKind = "x+B" | "B+x" | "x-B" | "A-x";

/** Рівняння складаємо від готових чисел: для "x − b = c" перше число є різницею c, в інших випадках коренем. */
function equationTask(kind: EquationKind, x: Mixed, b: Mixed): Task {
  const sum = plus(x, b);
  const [B, S] = [markup(b), markup(sum)];
  const make = (question: string, rule: string, steps: ReturnType<typeof addSteps>, mistake: Mixed | null) =>
    fractionTask({
      prompt: "Розв’яжи рівняння",
      lead: "Знайди $x$. Відповідь скороти",
      question,
      prefix: "$x$ =",
      expected: toExpected(steps.result),
      traps: [...(mistake ? [trapFor(mistake, rule)] : []), ...steps.traps],
      solution: [note(rule), ...noteLines(steps.notes), line(`$x$ = ${steps.chain}`)],
      hint: rule,
      record: `${question};\u00a0 $x$ = ${markup(steps.result)}`,
    });
  switch (kind) {
    case "x+B":
    case "B+x":
      return make(
        kind === "x+B" ? `$x$ + ${B} = ${S}` : `${B} + $x$ = ${S}`,
        "Щоб знайти невідомий доданок, від суми віднімають відомий доданок",
        addSteps(sum, MINUS, b),
        plus(sum, b),
      );
    case "x-B":
      return make(
        `$x$ ${MINUS} ${B} = ${markup(x)}`,
        "Щоб знайти невідоме зменшуване, до різниці додають від’ємник",
        addSteps(x, "+", b),
        isLess(b, x) ? minus(x, b) : null,
      );
    case "A-x":
      return make(
        `${S} ${MINUS} $x$ = ${B}`,
        "Щоб знайти невідомий від’ємник, від зменшуваного віднімають різницю",
        addSteps(sum, MINUS, b),
        plus(sum, b),
      );
  }
}

const ANY_KIND: DenominatorKind[] = ["coprime", "common", "multiple"];

/** Віднімання мішаних чисел: у 65% випадків треба позичити 1 цілу. */
function mixedDifference(maxCommon: number, maxWhole: number): Task {
  const borrow = chance(0.65);
  for (;;) {
    const [d1, d2] = randomDenominators(pick(ANY_KIND), 12, maxCommon);
    const a = randomMixed(d1, 2, maxWhole);
    const b = chance(0.75) ? randomMixed(d2, 1, a.w - 1) : randomProper(d2);
    if (isLess(proper(a.n, a.d), proper(b.n, b.d)) === borrow && isLess(b, a)) return addTask(a, MINUS, b);
  }
}

function sumTask(level: Level): Task {
  /** Від більшого дробу менший; null, якщо вони рівні. */
  const difference = (a: Mixed, b: Mixed) => (isEqual(a, b) ? null : isLess(b, a) ? addTask(a, MINUS, b) : addTask(b, MINUS, a));
  if (level === 1) {
    for (;;) {
      const [d1, d2] = randomDenominators("multiple", 12);
      const [a, b] = [randomProper(d1), randomProper(d2)];
      const task = chance(0.5) ? (valueOf(a) + valueOf(b) < 1 ? addTask(a, "+", b) : null) : difference(a, b);
      if (task) return task;
    }
  }
  if (level === 2) {
    for (;;) {
      const kind = chance(0.45) ? "coprime" : chance(0.85) ? "common" : "multiple";
      const [d1, d2] = randomDenominators(kind, 12, 36);
      const [a, b] = [randomProper(d1), randomProper(d2)];
      const task = chance(0.55) ? addTask(a, "+", b) : difference(a, b);
      if (task) return task;
    }
  }
  if (level === 3) {
    if (!chance(0.4)) return mixedDifference(36, 9);
    const [d1, d2] = randomDenominators(pick(ANY_KIND), 12, 36);
    const a = randomMixed(d1, 1, 8);
    const b = chance(0.7) ? randomMixed(d2, 1, 6) : randomProper(d2);
    return chance(0.5) ? addTask(a, "+", b) : addTask(b, "+", a);
  }
  const r = Math.random();
  if (r < 0.35) {
    for (;;) {
      const denominators = [randomInt(2, 12), randomInt(2, 12), randomInt(2, 12)];
      if (new Set(denominators).size < 3 || denominators.reduce(lcm) > 48) continue;
      const xs = denominators.map(randomProper);
      const signs: AddSign[] = [pick(["+", MINUS]), pick(["+", MINUS])];
      const first = valueOf(xs[0]!) + (signs[0] === "+" ? 1 : -1) * valueOf(xs[1]!);
      const second = first + (signs[1] === "+" ? 1 : -1) * valueOf(xs[2]!);
      if (first > 1e-9 && second > 1e-9 && signs.includes(MINUS)) return chainTask(xs, signs);
    }
  }
  if (r < 0.8) {
    const [d1, d2] = randomDenominators(pick(ANY_KIND), 12, 36);
    const x = chance(0.5) ? randomProper(d1) : randomMixed(d1, 1, 5);
    const b = chance(0.5) ? randomProper(d2) : randomMixed(d2, 1, 5);
    return equationTask(pick(["x+B", "B+x", "x-B", "A-x"]), x, b);
  }
  return mixedDifference(60, 15);
}

/* ---------- тренажер ---------- */

const GENERATORS: Record<string, (level: Level) => Task> = { red: reductionTask, cmp: randomComparison, add: sumTask };

const trainer: Trainer = {
  storageKey: "drobi6-v1",
  grade: 6,
  subject: "математика",
  title: "Скорочення, порівняння, додавання і віднімання дробів",
  intro:
    "Основна властивість дробу, скорочення, порівняння дробів і дії з дробами з різними знаменниками. " +
    "Відповідь скорочуй до кінця, мішане число пиши так: ціла частина ліворуч, дріб праворуч. " +
    "Між клітинками переходь стрілками, пробілом або «/», Enter — перевірити.",
  modes: [
    { id: "red", label: "Скорочення" },
    { id: "cmp", label: "Порівняння" },
    { id: "add", label: "Додавання і віднімання" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "red",
  examples: {
    1: "скороти {12/18}; {3/4} = {?/20}; {3/7} і {3/5}; {1/2} + {1/6}",
    2: "скороти {36/48}; {5/6} і {7/9}; {2/3} + {3/4}; {5/6} − {3/8}",
    3: "скороти {84/126}; {9/12} і {15/20}; 3{1/6} − 1{3/4}",
    4: "{14 · 15/21 · 10}; 3{5/6} і 3{7/9}; $x$ − 1{2/3} = 2{1/4}; {1/2} + {2/3} − {3/4}",
  },
  rules: (
    <>
      <div className="f"><b>Основна властивість дробу:</b> якщо чисельник і знаменник помножити або поділити на одне й те саме натуральне число, дріб не зміниться.</div>
      <div className="f"><b>Скоротити дріб</b> — поділити чисельник і знаменник на їхній спільний дільник. Щоб скоротити одразу до кінця, ділять на <b>НСД</b>.</div>
      <div className="f"><b>Порівняння:</b> при однакових знаменниках більший той дріб, у якого більший чисельник; при однакових чисельниках — у якого менший знаменник; інакше зведи дроби до <b>спільного знаменника</b>.</div>
      <div className="f"><b>Додавання і віднімання:</b> найменший спільний знаменник — НСК знаменників; чисельники домнож на <b>додаткові множники</b>, далі дій як з однаковими знаменниками і скороти результат.</div>
      <div className="f"><b>Мішані числа:</b> цілі частини окремо, дробові окремо; не вистачає дробової частини — позич 1 цілу.</div>
      <p className="note">
        <Formula>
          {"Наприклад, {18/24} = {18 : 6/24 : 6} = {3/4};\u00a0 {3/4} + {5/6} = {9/12} + {10/12} = {19/12} = 1{7/12};\u00a0 " +
            "5{1/6} − 2{3/4} = 5{2/12} − 2{9/12} = 4{14/12} − 2{9/12} = 2{5/12}."}
        </Formula>
      </p>
    </>
  ),
  generate: (level, mode) => GENERATORS[mode === "all" ? pick(["red", "cmp", "add"]) : mode]!(level),
  recordToMarkup: (record) => record,
};

export default trainer;
