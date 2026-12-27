import { FactorColumns } from "../core/Factors";
import { fractionsToMarkup } from "../core/fractions";
import { gcd as gcdOfTwo, groupDigits as N, joinProduct, lcm as lcmOfTwo, primeFactors } from "../core/numbers";
import { chance, pick, randomInt } from "../core/random";
import { frac } from "../core/rational";
import { line, note, type SolutionLine } from "../core/solution";
import type { Level, Task, Trainer, Verdict } from "../core/types";
import { right, wrong } from "../core/verdict";

const gcd = (ns: number[]) => ns.reduce(gcdOfTwo);
const lcm = (ns: number[]) => ns.reduce(lcmOfTwo);
const digitSum = (n: number) => [...String(n)].reduce((sum, digit) => sum + Number(digit), 0);
const product = (factors: number[]) => (factors.length ? joinProduct(factors) : "1");
const highlight = (text: string | number) => `**${text}**`;

/** Випадковий порядок. */
const shuffle = <T,>(items: T[]): T[] =>
  items.map((item) => ({ key: Math.random(), item })).sort((a, b) => a.key - b.key).map(({ item }) => item);

/** Скільки разів трапляється кожен простий множник. */
type Powers = Map<number, number>;
function powersOf(n: number): Powers {
  const powers: Powers = new Map();
  for (const p of primeFactors(n)) powers.set(p, (powers.get(p) ?? 0) + 1);
  return powers;
}
/** 2 · 2 · 3 → 2² · 3 */
const powersText = (powers: Powers) =>
  [...powers]
    .filter(([, k]) => k)
    .sort(([a], [b]) => a - b)
    .map(([p, k]) => (k > 1 ? `${p}^${k}` : `${p}`))
    .join(" · ") || "1";

/** Забирає множник із набору; false, якщо його там уже немає. */
function take(powers: Powers, p: number): boolean {
  const left = powers.get(p) ?? 0;
  powers.set(p, left - 1);
  return left > 0;
}

/* ---------- завдання ---------- */

type Trap = [answer: number, message: string];

interface Draft {
  prompt: string;
  question: string;
  hint: string;
  solution: SolutionLine[];
  answer: number;
  traps?: Trap[];
  /** Пояснення, якщо помилка не з traps */
  diagnose?: (answer: number) => string | undefined;
  lead?: string;
  layout?: Task["layout"];
  prefix?: string;
  suffix?: string;
  /** Умова в історії, якщо вона не така, як question */
  recordQuestion?: string;
}

const seeSolution = (reason = "Не зовсім") => wrong(`${reason}. Подивись розв’язок і натисни Enter / Далі`);

function record(question: string, answer: string): string {
  const short = question.length > 70 ? `${question.slice(0, 68)}…` : question;
  return `${short} → ${answer}`;
}

function numberTask(draft: Draft): Task {
  const { answer, traps = [], question, layout, prompt } = draft;
  return {
    prompt,
    question,
    layout,
    lead: draft.lead ?? "",
    hint: draft.hint,
    solution: draft.solution,
    record: record((draft.recordQuestion ?? question) || prompt, N(answer)),
    answer: {
      type: "integer",
      prefix: draft.prefix ?? (layout === "story" ? "" : "="),
      suffix: draft.suffix ?? "",
      placeholder: "число",
      maxDigits: 7,
      check(value): Verdict {
        if (value === answer) return right;
        return seeSolution(traps.find(([trap]) => trap === value)?.[1] ?? draft.diagnose?.(value));
      },
    },
  };
}

function choiceTask(draft: Pick<Draft, "prompt" | "question" | "hint" | "solution">, choices: [string, string], correct: 0 | 1): Task {
  return {
    ...draft,
    lead: "Обери правильну відповідь",
    record: record(draft.question, choices[correct]),
    answer: {
      type: "choice",
      options: choices.map((key, i) => ({ key, shortcuts: String(i + 1) })),
      wide: true,
      placeholder: "обери відповідь",
      display: (key) => key,
      check: (key) => (key === choices[correct] ? right : seeSolution()),
    },
  };
}

/* ---------- ознаки подільності ---------- */

const RULES: Record<number, string> = {
  2: "остання цифра парна (0, 2, 4, 6, 8)",
  5: "остання цифра 0 або 5",
  10: "остання цифра 0",
  3: "сума цифр ділиться на 3",
  9: "сума цифр ділиться на 9",
  4: "число, записане двома останніми цифрами, ділиться на 4",
  25: "дві останні цифри 00, 25, 50 або 75",
};
/** Складені дільники — добутки взаємно простих. */
const COPRIME_PARTS: Record<number, [number, number]> = {
  6: [2, 3], 15: [3, 5], 18: [2, 9], 45: [5, 9], 12: [3, 4], 36: [4, 9],
};

function explainDivisibility(n: number, d: number): string {
  const text = String(n);
  const not = (divisible: boolean) => (divisible ? "" : "не ");
  switch (d) {
    case 2: case 5: case 10:
      return `Остання цифра ${text.at(-1)}. На ${d} діляться числа, у яких ${RULES[d]}`;
    case 3: case 9: {
      const sum = digitSum(n);
      return `Сума цифр: ${[...text].join(" + ")} = ${sum}; ${sum} ${not(sum % d === 0)}ділиться на ${d}`;
    }
    case 4: {
      const ending = Number(text.slice(-2));
      return `Дві останні цифри утворюють число ${ending}; ${ending} ${not(ending % 4 === 0)}ділиться на 4`;
    }
    case 25:
      return `Дві останні цифри — ${text.slice(-2)}. На 25 діляться числа, у яких ${RULES[25]}`;
  }
  const [a, b] = COPRIME_PARTS[d]!;
  return (
    `${d} = ${a} · ${b}, а ${a} і ${b} — взаємно прості. Число ділиться на ${d}, якщо ділиться і на ${a}, і на ${b}. ` +
    `${explainDivisibility(n, a)}. ${explainDivisibility(n, b)}`
  );
}

function divisibilityTask(n: number, d: number): Task {
  const divides = n % d === 0;
  return choiceTask(
    {
      prompt: "Не виконуючи ділення, визнач",
      question: `Чи ділиться число ${N(n)} на ${d}?`,
      solution: [note(explainDivisibility(n, d)), line(`${N(n)} ${divides ? "ділиться" : "не ділиться"} на ${d}`)],
      hint: RULES[d] ? `Ознака: ${RULES[d]}` : "Перевір подільність на обидва множники",
    },
    ["Так, ділиться", "Ні, не ділиться"],
    divides ? 0 : 1,
  );
}

function randomNumber(digits: number, d: number, divides: boolean): number {
  for (;;) {
    const n = randomInt(10 ** (digits - 1), 10 ** digits - 1);
    if ((n % d === 0) === divides) return n;
  }
}

/** Цифра замість зірочки. */
function starTask(level: 3 | 4): Task {
  const d = pick(level === 3 ? [3, 9, 3, 9, 6] : [3, 9, 6, 18]);
  const length = level === 3 ? randomInt(3, 4) : randomInt(4, 5);
  const needsEven = d % 2 === 0;
  // Парність уже забезпечує остання цифра, тож лишається сума цифр.
  const base = needsEven ? d / 2 : d;
  for (;;) {
    const digits = [...String(randomInt(10 ** (length - 1), 10 ** length - 1))];
    const position = randomInt(1, length - 1);
    if (needsEven && position === length - 1) continue;
    const withDigit = (digit: number | string) => digits.map((c, i) => (i === position ? digit : c)).join("");
    const suitable = Array.from({ length: 10 }, (_, c) => c).filter((c) => Number(withDigit(c)) % d === 0);
    const smallest = suitable[0];
    if (smallest === undefined) continue;

    const explanation = note(
      `Сума відомих цифр: ${digitSum(Number(withDigit(0)))}. ` +
        (needsEven ? `Число вже парне (остання цифра ${digits.at(-1)}), тож потрібна подільність на ${base}; ` : "") +
        `отже, сума ${digitSum(Number(withDigit(0)))} + * має ділитися на ${base}`,
    );
    const suitableLine = line(`Підходять цифри: ${suitable.join(", ")}`);
    const common = { question: withDigit("[*]"), recordQuestion: withDigit("*") };
    const hint = `Сума цифр має ділитися на ${base}`;
    if (level === 4 && chance(0.5)) {
      return numberTask({
        ...common,
        prompt: `Скільки існує цифр, які можна поставити замість зірочки, щоб число ділилося на ${d}?`,
        answer: suitable.length,
        prefix: "цифр:",
        solution: [explanation, suitableLine, line(`Усього: ${suitable.length}`)],
        hint: hint + (needsEven ? " (і число має бути парним)" : ""),
        traps: suitable.length > 1 ? [[smallest, "Це найменша цифра, а треба порахувати всі цифри, що підходять"]] : [],
      });
    }
    return numberTask({
      ...common,
      prompt: `Яку найменшу цифру можна поставити замість зірочки, щоб число ділилося на ${d}?`,
      answer: smallest,
      prefix: "* =",
      solution: [explanation, suitableLine, line(`Найменша — ${smallest}: ${N(Number(withDigit(smallest)))}`)],
      hint,
      diagnose: (value) => (suitable.includes(value) ? "Ця цифра підходить, але є менша" : undefined),
    });
  }
}

function extremeMultipleTask(): Task {
  const [a, b] = pick<[number, number]>([[3, 5], [2, 9], [9, 5], [4, 3], [2, 5], [3, 10], [25, 3], [4, 9]]);
  const m = lcm([a, b]);
  const digits = pick([3, 4]);
  const largest = chance(0.4);
  const limit = largest ? 10 ** digits - 1 : 10 ** (digits - 1);
  const times = largest ? Math.floor(limit / m) : Math.ceil(limit / m);
  const [size, extreme] = [digits === 3 ? "трицифрове" : "чотирицифрове", largest ? "найбільше" : "найменше"];
  const Extreme = largest ? "Найбільше" : "Найменше";
  return numberTask({
    prompt: `Знайди ${extreme} ${size} число, яке ділиться і на ${a}, і на ${b}`,
    question: "",
    answer: times * m,
    solution: [
      note(`Число має ділитися на ${a} і на ${b}, тобто на НСК(${a}; ${b}) = ${m}`),
      line(`${Extreme} ${size} число — ${N(limit)}; ${N(limit)} : ${m} = ${Math.floor(limit / m)} (ост. ${limit % m})`),
      line(`Шукане число: ${times} · ${m} = ${N(times * m)}`),
    ],
    hint: `Число має ділитися на ${m}`,
  });
}

const PRIMES = [
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89, 97, 101, 103, 107, 109, 113,
];
const COMPOSITES = [9, 15, 21, 27, 33, 39, 49, 51, 57, 63, 69, 77, 81, 87, 91, 93, 99, 111, 117, 119, 121, 133];

function primeTask(): Task {
  const isPrime = chance(0.45);
  const n = pick(isPrime ? PRIMES : COMPOSITES);
  const factors = primeFactors(n);
  return choiceTask(
    {
      prompt: "Просте чи складене число?",
      question: N(n),
      solution: [
        note("Просте число має лише два дільники: 1 і саме себе. Складене — більше двох дільників"),
        line(
          isPrime
            ? `${n} ділиться лише на 1 і на ${n} — просте`
            : `${n} = ${product(factors)} — ділиться на ${factors[0]}, отже складене`,
        ),
      ],
      hint: "Спробуй поділити на 2, 3, 5, 7, 11",
    },
    ["Просте", "Складене"],
    isPrime ? 0 : 1,
  );
}

function signTask(level: Level): Task {
  const t = Math.random();
  if (level === 1) {
    const d = pick([2, 5, 10]);
    return divisibilityTask(randomNumber(randomInt(3, 4), d, chance(0.5)), d);
  }
  if (level === 2) {
    if (t < 0.25) return primeTask();
    const d = pick([3, 9]);
    const divides = chance(0.5);
    let n = randomNumber(randomInt(3, 5), d, divides);
    if (d === 9 && !divides && chance(0.5)) {
      // ділиться на 3, але не на 9
      n = randomNumber(4, 3, true);
      if (n % 9 === 0) n += 3;
    }
    return divisibilityTask(n, d);
  }
  if (level === 3) {
    if (t < 0.5) return starTask(3);
    if (t >= 0.75) return primeTask();
    const d = pick([4, 25, 6, 15]);
    return divisibilityTask(randomNumber(randomInt(4, 5), d, chance(0.5)), d);
  }
  if (t < 0.45) return starTask(4);
  if (t < 0.7) return extremeMultipleTask();
  const d = pick([18, 45, 12, 36]);
  const divides = chance(0.5);
  let n = randomNumber(randomInt(4, 5), d, divides);
  if (!divides && chance(0.6)) {
    // ділиться лише на один із множників
    const part = d === 12 ? 3 : 9;
    n = randomNumber(4, part, true);
    if (n % d === 0) n += part;
  }
  return divisibilityTask(n, d);
}

/* ---------- НСД і НСК ---------- */

const columns = (ns: number[]) => line(<FactorColumns numbers={ns} />);
const list = (ns: number[]) => ns.map(N).join("; ");

function commonPowers(ns: number[]): Powers {
  const [first, ...rest] = ns.map(powersOf);
  return new Map([...first!].map(([p, k]) => [p, Math.min(k, ...rest.map((powers) => powers.get(p) ?? 0))]));
}

function gcdSolution(ns: number[]): SolutionLine[] {
  const g = gcd(ns);
  const common = commonPowers(ns);
  const markCommon = (n: number) => {
    const left = new Map(common);
    return line(`${N(n)} = ${joinProduct(primeFactors(n).map((p) => (take(left, p) ? highlight(p) : p)))}`);
  };
  return [
    note("Розкладемо числа на прості множники і перемножимо спільні (виділені)"),
    columns(ns),
    ...ns.map(markCommon),
    line(g === 1 ? "Спільних простих множників немає: НСД = 1" : `НСД(${list(ns)}) = ${product(primeFactors(g))} = ${N(g)}`),
  ];
}

function lcmSolution(ns: number[]): SolutionLine[] {
  const result = lcm(ns);
  if (ns.length > 2) {
    return [
      note("Розкладемо числа на прості множники. Кожен простий множник беремо в найбільшому степені, у якому він трапляється"),
      columns(ns),
      ...ns.map((n) => line(`${N(n)} = ${powersText(powersOf(n))}`)),
      line(`НСК = ${powersText(powersOf(result))} = ${N(result)}`),
    ];
  }
  const [large, small] = [...ns].sort((x, y) => y - x) as [number, number];
  const left = powersOf(large);
  const missing: number[] = [];
  const marked = primeFactors(small).map((p) => {
    if (take(left, p)) return p;
    missing.push(p);
    return highlight(p);
  });
  return [
    note("Розкладемо числа на прості множники. До розкладу більшого числа допишемо множники меншого, яких бракує (виділені)"),
    columns(ns),
    line(`${N(large)} = ${product(primeFactors(large))}`),
    line(`${N(small)} = ${joinProduct(marked)}`),
    line(
      missing.length
        ? `НСК(${list(ns)}) = ${product(primeFactors(large))} · ${highlight(product(missing))} = ${N(result)}`
        : `${N(large)} ділиться на ${N(small)}, тому НСК = ${N(large)}`,
    ),
  ];
}

function gcdTask(ns: number[], changes: Partial<Draft> = {}): Task {
  return numberTask({
    prompt: "Знайди найбільший спільний дільник",
    question: `НСД(${list(ns)})`,
    lead: "НСД — найбільший спільний дільник",
    answer: gcd(ns),
    solution: gcdSolution(ns),
    hint: "Розклади числа на прості множники і перемнож спільні",
    traps: [[lcm(ns), "Це НСК — найменше спільне кратне. А НСД — найбільше число, на яке діляться всі числа"]],
    diagnose(value) {
      if (!value) return undefined;
      const other = ns.find((n) => n % value);
      return other === undefined
        ? `${N(value)} — спільний дільник, але не найбільший`
        : `${N(other)} не ділиться на ${N(value)} — це не спільний дільник`;
    },
    ...changes,
  });
}

function lcmTask(ns: number[], changes: Partial<Draft> = {}): Task {
  return numberTask({
    prompt: "Знайди найменше спільне кратне",
    question: `НСК(${list(ns)})`,
    lead: "НСК — найменше спільне кратне",
    answer: lcm(ns),
    solution: lcmSolution(ns),
    hint: "До розкладу більшого числа допиши множники меншого, яких бракує",
    traps: [[gcd(ns), "Це НСД — найбільший спільний дільник. А НСК — найменше число, яке ділиться на всі числа"]],
    diagnose(value) {
      if (!value) return undefined;
      const other = ns.find((n) => value % n);
      return other === undefined
        ? `${N(value)} — спільне кратне, але не найменше`
        : `${N(value)} не ділиться на ${N(other)} — це не спільне кратне`;
    },
    ...changes,
  });
}

/** k різних чисел від min до max, НСД яких дорівнює 1. */
function randomCoprime(k: number, min: number, max: number): number[] {
  for (;;) {
    const ns = Array.from({ length: k }, () => randomInt(min, max));
    if (new Set(ns).size === k && gcd(ns) === 1) return ns;
  }
}
const scaled = (g: number, ns: number[]) => ns.map((n) => n * g);

/** Числа задано розкладом на прості множники. */
function factoredTask(kind: "НСД" | "НСК"): Task {
  const primes = [2, 3, 5, 7];
  const randomPowers = (): Powers => new Map(primes.map((p) => [p, randomInt(0, p < 5 ? 3 : 1)]));
  const value = (powers: Powers) => [...powers].reduce((n, [p, k]) => n * p ** k, 1);
  for (;;) {
    const [pa, pb] = [randomPowers(), randomPowers()];
    const [a, b] = [value(pa), value(pb)];
    if (a === b || a < 20 || b < 20 || a > 3000 || b > 3000) continue;
    const isGcd = kind === "НСД";
    const choose = isGcd ? Math.min : Math.max;
    const powers: Powers = new Map(primes.map((p) => [p, choose(pa.get(p)!, pb.get(p)!)]));
    return (isGcd ? gcdTask : lcmTask)([a, b], {
      prompt: `Числа a і b розкладено на прості множники. Знайди ${kind}(a; b)`,
      question: `$a$ = ${powersText(pa)}; \u00a0 $b$ = ${powersText(pb)}`,
      recordQuestion: `${kind}(${a}; ${b})`,
      solution: [
        note(isGcd ? "Беремо спільні прості множники в найменшому степені" : "Беремо всі прості множники в найбільшому степені"),
        line(`${kind}(a; b) = ${powersText(powers)} = ${N(value(powers))}`),
      ],
    });
  }
}

function coprimeTask([a, b]: number[]): Task {
  const g = gcd([a!, b!]);
  return choiceTask(
    {
      prompt: "Чи є числа взаємно простими?",
      question: `${a} і ${b}`,
      solution: [
        ...gcdSolution([a!, b!]),
        line(g === 1 ? "НСД = 1 — числа взаємно прості" : `НСД = ${g} ≠ 1 — числа не взаємно прості`),
      ],
      hint: "Взаємно прості числа мають НСД = 1",
    },
    ["Так, взаємно прості", "Ні, не взаємно прості"],
    g === 1 ? 0 : 1,
  );
}

function randomGcdTask(level: Level): Task {
  const t = Math.random();
  if (level === 1) {
    if (t < 0.4) {
      const b = randomInt(2, 12);
      const a = b * randomInt(2, 6);
      return gcdTask(shuffle([a, b]));
    }
    return gcdTask(scaled(randomInt(2, 9), randomCoprime(2, 2, 7)));
  }
  if (level === 2) {
    for (;;) {
      const ns = scaled(randomInt(2, 18), randomCoprime(2, 2, 9));
      if (ns.every((n) => n < 100)) return gcdTask(ns);
    }
  }
  if (level === 3) {
    if (t < 0.3) return coprimeTask(chance(0.5) ? randomCoprime(2, 10, 60) : scaled(randomInt(2, 6), randomCoprime(2, 3, 12)));
    if (t < 0.7) {
      for (;;) {
        const ns = scaled(randomInt(2, 12), randomCoprime(3, 2, 12));
        if (ns.every((n) => n < 200)) return gcdTask(ns);
      }
    }
    for (;;) {
      const ns = scaled(randomInt(6, 40), randomCoprime(2, 2, 15));
      if (ns.every((n) => n < 1000) && ns[0]! > 99) return gcdTask(ns);
    }
  }
  if (t < 0.4) return factoredTask("НСД");
  if (t < 0.7) {
    for (;;) {
      const g = randomInt(4, 30);
      const [m, n] = randomCoprime(2, 2, 12) as [number, number];
      if (m >= n || g * n >= 500) continue;
      const [a, b] = [g * m, g * n];
      return gcdTask([a, b], {
        prompt: "На яке найбільше число можна скоротити дріб?",
        question: frac(a, b),
        recordQuestion: `${a}/${b}`,
        solution: [...gcdSolution([a, b]), line(`Скорочуємо на ${g}: ${frac(a, b)} = ${frac(m, n)}`)],
      });
    }
  }
  for (;;) {
    const ns = scaled(randomInt(10, 99), randomCoprime(3, 2, 15));
    if (ns.every((n) => n < 1500)) return gcdTask(ns);
  }
}

/** Випадковий чисельник нескоротного дробу зі знаменником d. */
const randomTop = (d: number) => pick(Array.from({ length: d }, (_, n) => n).filter((n) => n && gcd([n, d]) === 1));

function randomLcmTask(level: Level): Task {
  const t = Math.random();
  if (level === 1) {
    if (t < 0.35) {
      const b = randomInt(2, 12);
      const a = b * randomInt(2, 6);
      return lcmTask(shuffle([a, b]));
    }
    if (t < 0.7) return lcmTask(randomCoprime(2, 2, 10));
    return lcmTask(scaled(randomInt(2, 4), randomCoprime(2, 2, 5)));
  }
  if (level === 2) {
    for (;;) {
      const ns = scaled(randomInt(2, 12), randomCoprime(2, 2, 9));
      if (ns.every((n) => n < 100) && lcm(ns) <= 600) return lcmTask(ns);
    }
  }
  if (level === 3) {
    if (t < 0.55) {
      for (;;) {
        const ns = [randomInt(2, 15), randomInt(2, 20), randomInt(3, 30)];
        if (new Set(ns).size === 3 && lcm(ns) <= 400 && lcm(ns) > Math.max(...ns)) return lcmTask(ns);
      }
    }
    for (;;) {
      const ns = scaled(randomInt(6, 30), randomCoprime(2, 2, 9));
      if (ns.every((n) => n < 200) && lcm(ns) < 2000) return lcmTask(ns);
    }
  }
  if (t < 0.35) return factoredTask("НСК");
  if (t < 0.7) {
    for (;;) {
      const d1 = pick([4, 6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 24, 25, 28, 30, 36]);
      const d2 = pick([6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 24, 27, 30, 35, 40, 45]);
      if (d1 === d2 || (gcd([d1, d2]) === 1 && chance(0.6))) continue;
      const [a, b] = [randomTop(d1), randomTop(d2)];
      return lcmTask([d1, d2], {
        prompt: "Знайди найменший спільний знаменник дробів",
        question: `${frac(a, d1)} і ${frac(b, d2)}`,
        recordQuestion: `${a}/${d1} і ${b}/${d2}`,
        hint: "Найменший спільний знаменник — це НСК знаменників",
      });
    }
  }
  for (;;) {
    const ns = [randomInt(6, 30), randomInt(8, 40), randomInt(10, 60)];
    if (new Set(ns).size === 3 && lcm(ns) <= 2000 && lcm(ns) > Math.max(...ns) * 2) return lcmTask(ns);
  }
}

/* ---------- задачі ---------- */

function story(question: string, answer: number, suffix: string, solution: SolutionLine[], hint: string, traps: Trap[] = []): Task {
  return numberTask({ prompt: "Розв’яжи задачу", layout: "story", question, answer, suffix, solution, hint, traps });
}

function gcdStory(level: Level): Task {
  for (;;) {
    const g = level === 1 ? randomInt(2, 8) : randomInt(3, 15);
    const [m, n] = randomCoprime(2, 2, level === 1 ? 6 : 9) as [number, number];
    const [a, b] = [g * m, g * n];
    if (a > 200 || b > 200) continue;
    const type = randomInt(0, 2);
    const twoSteps = level >= 3 && chance(0.6);
    const solve = (...steps: string[]) => [...gcdSolution([a, b]), ...steps.map((s) => line(s))];
    if (type === 0) {
      const [x, y] = pick([["троянд", "тюльпанів"], ["цукерок", "яблук"], ["олівців", "зошитів"], ["ромашок", "волошок"]]) as [string, string];
      if (twoSteps) {
        return story(
          `З ${a} ${x} і ${b} ${y} склали найбільшу можливу кількість однакових букетів (наборів), використавши все. Скільки ${y} у кожному наборі?`,
          n, "",
          solve(`Кількість наборів — НСД = ${g}`, `${b} : ${g} = ${n} — ${y} в одному наборі`),
          "Спершу знайди кількість наборів — НСД",
          [[g, `${g} — це кількість наборів, а питають, скільки ${y} в одному`]],
        );
      }
      return story(
        `З ${a} ${x} і ${b} ${y} хочуть скласти однакові набори, використавши все. Яку найбільшу кількість наборів можна скласти?`,
        g, "",
        solve(`Кількість наборів має бути дільником і ${a}, і ${b}. Найбільша — НСД = ${g}`),
        "Кількість наборів — спільний дільник чисел",
        [[lcm([a, b]), "Кількість наборів має ділити обидва числа — це НСД, а не НСК"]],
      );
    }
    if (type === 1) {
      if (twoSteps) {
        return story(
          `Дві стрічки завдовжки ${a} см і ${b} см розрізали на однакові шматки найбільшої можливої довжини. Скільки всього шматків отримали?`,
          m + n, "",
          solve(`Довжина шматка — НСД = ${g} см`, `${a} : ${g} = ${m}; ${b} : ${g} = ${n}`, `${m} + ${n} = ${m + n} шматків`),
          "Спершу знайди довжину шматка — НСД",
          [[g, `${g} см — довжина шматка, а питають, скільки шматків`]],
        );
      }
      return story(
        `Дві стрічки завдовжки ${a} см і ${b} см треба розрізати на однакові шматки якомога більшої довжини без залишку. Якою буде довжина шматка?`,
        g, "см",
        solve(`Довжина шматка — найбільший спільний дільник: ${g} см`),
        "Довжина шматка має ділити обидві довжини",
        [[lcm([a, b]), "Шматок не може бути довшим за стрічку: потрібен НСД"]],
      );
    }
    if (twoSteps) {
      return story(
        `Прямокутник ${a} × ${b} клітинок розрізали на однакові квадрати найбільшого можливого розміру. Скільки квадратів отримали?`,
        m * n, "",
        solve(`Сторона квадрата — НСД = ${g}`, `(${a} : ${g}) · (${b} : ${g}) = ${m} · ${n} = ${m * n}`),
        "Спершу знайди сторону квадрата",
        [
          [g, `${g} — сторона квадрата, а питають кількість квадратів`],
          [m + n, "Квадрати лежать рядами: кількість = (кількість у ряду) · (кількість рядів)"],
        ],
      );
    }
    return story(
      `Аркуш ${a} × ${b} клітинок розрізали на однакові квадрати найбільшого можливого розміру без залишку. Скільки клітинок становить сторона квадрата?`,
      g, "",
      solve(`Сторона квадрата має ділити і ${a}, і ${b}: НСД = ${g}`),
      "Сторона квадрата — спільний дільник сторін",
      [[lcm([a, b]), "Сторона квадрата має ділити обидві сторони — це НСД"]],
    );
  }
}

const PRODUCT_NOT_LEAST = "Добуток — спільне кратне, але не найменше";

function lcmStory(level: Level): Task {
  for (;;) {
    const type = randomInt(0, 2);
    const twoSteps = level >= 3 && chance(0.5);
    const solve = (ns: number[], ...steps: string[]) => [...lcmSolution(ns), ...steps.map((s) => line(s))];
    if (type === 0) {
      const a = pick(level === 1 ? [4, 5, 6, 8, 10, 12] : [6, 8, 9, 10, 12, 14, 15, 16, 18, 20, 24]);
      const b = pick(level === 1 ? [6, 8, 10, 12, 15] : [8, 9, 10, 12, 15, 18, 20, 24, 30, 36]);
      const two = lcm([a, b]);
      if (a === b || (two === a * b && level === 1)) continue;
      if (level >= 3 && !twoSteps) {
        const c = pick([10, 15, 20, 25, 30]);
        const three = lcm([a, b, c]);
        if (c === a || c === b || three > 360) continue;
        return story(
          `Три автобуси вирушають від однієї зупинки: перший — кожні ${a} хв, другий — кожні ${b} хв, третій — кожні ${c} хв. О 7:00 вони вирушили разом. Через скільки хвилин вони знову вирушать разом?`,
          three, "хв",
          solve([a, b, c], `Через ${three} хв`),
          "Шукаємо найменше число, кратне всім інтервалам",
          [[gcd([a, b, c]), "Час має ділитися на кожен інтервал — це НСК, а не НСД"]],
        );
      }
      return story(
        `Від зупинки автобуси двох маршрутів вирушають: перший — кожні ${a} хв, другий — кожні ${b} хв. О 8:00 вони вирушили разом. Через скільки хвилин вони знову вирушать одночасно?`,
        two, "хв",
        solve([a, b], `Час до наступного спільного відправлення має ділитися і на ${a}, і на ${b}: НСК = ${two} хв`),
        "Шукаємо найменше число, кратне обом інтервалам",
        [[gcd([a, b]), "Час має бути кратним обом інтервалам — це НСК, а не НСД"], [a * b, PRODUCT_NOT_LEAST]],
      );
    }
    if (type === 1) {
      const [son, father] = pick<[number, number]>([[60, 75], [50, 75], [40, 60], [45, 60], [60, 80], [50, 70], [45, 75], [40, 70]]);
      const distance = lcm([son, father]);
      if (twoSteps) {
        return story(
          `Крок тата — ${father} см, а крок сина — ${son} см. Вони одночасно вирушили з одного місця. Скільки кроків зробить син, коли вони вперше разом опиняться в одній точці з кроком, завершеним обома?`,
          distance / son, "",
          solve([son, father], `Відстань — НСК = ${distance} см`, `${distance} : ${son} = ${distance / son} кроків сина`),
          "Спершу знайди відстань — НСК",
          [[distance, `${distance} см — це відстань, а питають кількість кроків`]],
        );
      }
      return story(
        `Крок тата — ${father} см, а крок сина — ${son} см. Яку найменшу відстань (у сантиметрах) мають пройти обидва, щоб кожен зробив ціле число кроків?`,
        distance, "см",
        solve([son, father], `Відстань має ділитися і на ${son}, і на ${father}: НСК = ${distance} см`),
        "Відстань кратна довжині кожного кроку",
        [[gcd([son, father]), "Відстань має бути кратною обом крокам — це НСК"]],
      );
    }
    const [a, b] = pick<[number, number]>(
      level === 1
        ? [[4, 6], [6, 8], [6, 9], [8, 12], [4, 10], [10, 15]]
        : [[12, 18], [15, 20], [16, 24], [18, 24], [20, 30], [24, 36], [14, 21]],
    );
    const least = lcm([a, b]);
    if (level === 4 && chance(0.5)) {
      const rest = randomInt(1, Math.min(a, b) - 1);
      return story(
        `Знайди найменше натуральне число, яке при діленні на ${a} і на ${b} дає остачу ${rest}`,
        least + rest, "",
        solve([a, b], `Число на ${rest} більше за спільне кратне чисел ${a} і ${b}`, `${least} + ${rest} = ${least + rest}`),
        "Спершу знайди НСК, потім додай остачу",
        [[least, `${least} ділиться без остачі — додай остачу ${rest}`]],
      );
    }
    return story(
      `Цукерки можна порівну розділити між ${a} або між ${b} дітьми без залишку. Яка найменша можлива кількість цукерок?`,
      least, "",
      solve([a, b], `Кількість має ділитися і на ${a}, і на ${b}: НСК = ${least}`),
      "Кількість цукерок кратна і одному, і другому числу",
      [[gcd([a, b]), "Кількість має бути кратною обом числам — це НСК"], [a * b, PRODUCT_NOT_LEAST]],
    );
  }
}

/* ---------- тренажер ---------- */

const GENERATORS: Record<string, (level: Level) => Task> = {
  sign: signTask,
  gcd: randomGcdTask,
  lcm: randomLcmTask,
  word: (level) => (chance(0.5) ? gcdStory(level) : lcmStory(level)),
};

const trainer: Trainer = {
  storageKey: "podilnist-v1",
  grade: 6,
  subject: "математика",
  title: "Подільність. НСД і НСК",
  intro:
    "Ознаки подільності, найбільший спільний дільник, найменше спільне кратне, задачі. " +
    "Відповідь вводь з клавіатури або кнопками, Enter — перевірити.",
  modes: [
    { id: "sign", label: "Ознаки подільності" },
    { id: "gcd", label: "НСД" },
    { id: "lcm", label: "НСК" },
    { id: "word", label: "Задачі" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "sign",
  examples: {
    1: "чи ділиться 4 350 на 5; НСД(12; 18); НСК(4; 6); задачі в одну дію",
    2: "ознаки на 3 і 9; прості й складені; НСД(48; 72); НСК(18; 24)",
    3: "4*72 ділиться на 9; на 4, 25, 6, 15; НСД трьох чисел; взаємно прості; задачі у дві дії",
    4: "скільки цифр підходить; найменше чотирицифрове, кратне 3 і 5; НСД за розкладом; спільний знаменник; остачі",
  },
  rules: (
    <>
      <div className="f"><b>Ознаки подільності.</b> На 2 — остання цифра парна; на 5 — остання цифра 0 або 5; на 10 — остання цифра 0. На 3 (на 9) — сума цифр ділиться на 3 (на 9). На 4 — число з двох останніх цифр ділиться на 4; на 25 — дві останні цифри 00, 25, 50 або 75.</div>
      <div className="f"><b>НСД</b> — найбільше число, на яке ділиться кожне з чисел. Розклади числа на прості множники і перемнож <b>спільні</b> множники: 84 = 2 · 2 · 3 · 7, 126 = 2 · 3 · 3 · 7, НСД = 2 · 3 · 7 = 42.</div>
      <div className="f"><b>НСК</b> — найменше число, яке ділиться на кожне з чисел. До розкладу більшого числа допиши множники меншого, яких бракує: НСК(84; 126) = 2 · 3 · 3 · 7 · 2 = 252.</div>
      <p className="note">Ознака подільності на 6: на 2 і на 3; на 15 — на 3 і на 5; на 18 — на 2 і на 9. Якщо НСД чисел дорівнює 1, вони <b>взаємно прості</b>, і тоді їхнє НСК дорівнює добутку. Завжди НСД(a; b) · НСК(a; b) = a · b.</p>
    </>
  ),
  generate: (level, mode) => GENERATORS[mode === "all" ? pick(["sign", "gcd", "lcm", "word"]) : mode]!(level),
  recordToMarkup: (text) => fractionsToMarkup(text).replaceAll("*", "[*]"),
};

export default trainer;
