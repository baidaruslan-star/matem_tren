import { Formula } from "../../components/Formula";
import { compareMixed, numerator, type Mixed } from "../core/fractions";
import { multiplySteps, noteLines, realTraps, trap, trapFor, type Trap } from "../core/fractionSteps";
import { fractionTask } from "../core/fractionTask";
import { gcd, groupDigits } from "../core/numbers";
import { chance, pick, randomInt } from "../core/random";
import {
  frac, fromQuotient, isMixed, isNatural, markup, natural, over, plus, randomMixed, randomProper, times,
} from "../core/rational";
import { line, note, type SolutionLine } from "../core/solution";
import { keepTogether, storyTask } from "../core/storyTask";
import type { Level, Task, Trainer } from "../core/types";
import { right, wrongSeeSolution } from "../core/verdict";

const toExpected = (x: Mixed) => ({ top: numerator(x), bottom: x.d });

/* ---------- відношення ---------- */

function ratioTask(question: string, answer: Mixed, start: "w" | "n", solution: SolutionLine[], hint: string, traps: Trap[], record: string): Task {
  return fractionTask({
    prompt: "Відношення",
    lead: "Відповідь — нескоротний дріб або натуральне число",
    question: keepTogether(question),
    layout: "story",
    form: "reduced",
    start,
    expected: toExpected(answer),
    traps: realTraps(traps, answer),
    solution,
    hint,
    record: `${record} = ${markup(answer)}`,
  });
}

/** Відношення, у скільки разів більше чи яка частина. */
type Wording = "ratio" | "times" | "part";

function numberRatio(a: number, b: number, wording: Wording): Task {
  const answer = fromQuotient(a, b);
  const g = gcd(a, b);
  const { question, why } = {
    ratio: {
      question: `Знайди відношення числа ${a} до числа ${b}`,
      why: `Відношення ${a} до ${b} — це частка ${a} : ${b}. Записуємо її дробом і скорочуємо на НСД(${a}, ${b}) = ${g}`,
    },
    times: {
      question: `У скільки разів ${a} більше, ніж ${b}?`,
      why: "Щоб дізнатися, у скільки разів одне число більше за інше, ділимо більше на менше",
    },
    part: {
      question: `Яку частину число ${a} становить від числа ${b}?`,
      why: "Щоб дізнатися, яку частину одне число становить від іншого, ділимо перше на друге",
    },
  }[wording];
  const reduced = answer.d === 1 ? `${numerator(answer)}` : frac(a / g, b / g);
  const steps = [`${a} : ${b}`, frac(a, b)];
  if (g > 1) steps.push(frac(`${a} : ${g}`, `${b} : ${g}`), reduced);
  else if (answer.d === 1) steps.push(reduced);
  return ratioTask(
    question,
    answer,
    wording === "times" ? "w" : "n",
    [note(why), line(steps.join(" = "))],
    wording === "times" ? `Поділи ${a} на ${b}` : `Поділи ${a} на ${b} і скороти дріб`,
    [trap(b, a, "Відношення першого числа до другого — це перше число, поділене на друге, а не навпаки")],
    `${a} : ${b}`,
  );
}

function fractionRatio(a: Mixed, b: Mixed): Task {
  const { chain, notes, result } = multiplySteps([a, b], [":"]);
  const question = `${markup(a)} : ${markup(b)}`;
  return fractionTask({
    prompt: "Знайди відношення",
    lead: "Відношення — це частка: ділимо перше число на друге",
    question,
    form: "reduced",
    start: "n",
    expected: toExpected(result),
    traps: realTraps(
      [
        trapFor(times(a, b), "Відношення — це частка: ділене множимо на число, обернене до дільника"),
        trapFor(over(b, a), "Ділене не перевертаємо — множимо його на число, обернене до дільника (другого числа)"),
      ],
      result,
    ),
    solution: [...noteLines(notes), line(chain)],
    hint: "Поділи перше число на друге: помнож на число, обернене до другого",
    record: `${question} = ${markup(result)}`,
  });
}

const UNITS: [small: string, large: string, ratio: number, rule: string][] = [
  ["см", "м", 100, "1 м = 100 см"],
  ["г", "кг", 1000, "1 кг = 1000 г"],
  ["хв", "год", 60, "1 год = 60 хв"],
  ["мм", "см", 10, "1 см = 10 мм"],
  ["с", "хв", 60, "1 хв = 60 с"],
  ["дм", "м", 10, "1 м = 10 дм"],
  ["кг", "ц", 100, "1 ц = 100 кг"],
];

function unitRatio(): Task {
  for (;;) {
    const [small, large, k, rule] = pick(UNITS);
    const b = randomInt(1, 5);
    const a = randomInt(2, b * k * 2);
    const converted = b * k;
    const ratio = fromQuotient(a, converted);
    if (a % k === 0 || ratio.d > 40 || ratio.d === 1 || numerator(ratio) > 40) continue;

    const smallFirst = chance(0.5);
    const order = <T,>(x: T, y: T): [T, T] => (smallFirst ? [x, y] : [y, x]);
    const [first, second] = order(`${a} ${small}`, `${b} ${large}`);
    const [p, q] = order(a, converted);
    const g = gcd(p, q);
    const steps = [`${p} : ${q}`, frac(p, q)];
    if (g > 1) steps.push(q === g ? `${p / g}` : frac(p / g, q / g));
    return ratioTask(
      `Знайди відношення ${first} до ${second}`,
      fromQuotient(p, q),
      "n",
      [note(`Виражаємо величини в однакових одиницях: ${rule}, тому ${b} ${large} = ${converted} ${small}`), line(steps.join(" = "))],
      `Переведи ${large} у ${small}: ${rule}`,
      [
        trap(...order(a, b), "Спершу вирази обидві величини в однакових одиницях"),
        trap(q, p, "Відношення першої величини до другої — це перша, поділена на другу"),
      ],
      `${first} : ${second}`,
    );
  }
}

const randomFraction = (maxDenominator: number) => randomProper(randomInt(2, maxDenominator));

function randomRatio(level: Level): Task {
  const r = Math.random();
  /** Два різні взаємно прості числа. */
  const base = (max: number): [number, number] => {
    for (;;) {
      const [p, q] = [randomInt(1, max), randomInt(1, max)];
      if (p !== q && gcd(p, q) === 1) return [p, q];
    }
  };
  const part = (max: number, minFactor: number, maxFactor: number) => {
    for (;;) {
      const [p, q] = base(max);
      if (p >= q) continue;
      const k = randomInt(minFactor, maxFactor);
      return numberRatio(p * k, q * k, "part");
    }
  };
  if (level === 1) {
    if (r < 0.4) {
      const [p, q] = base(6);
      const k = randomInt(2, 9);
      return numberRatio(p * k, q * k, "ratio");
    }
    if (r >= 0.7) return part(9, 2, 8);
    const b = randomInt(2, 12);
    return numberRatio(b * randomInt(2, 9), b, "times");
  }
  if (level === 2) {
    if (r >= 0.6) return part(15, 3, 12);
    for (;;) {
      const [p, q] = base(12);
      const k = randomInt(4, 15);
      if (p * k <= 200 && q * k <= 200) return numberRatio(p * k, q * k, "ratio");
    }
  }
  if (level === 4 && r < 0.6) return unitRatio();
  const simple = () => (chance(0.25) ? natural(randomInt(2, 9)) : randomFraction(12));
  for (;;) {
    const a = level === 3 ? simple() : chance(0.6) ? randomMixed(randomInt(2, 9), 1, 3) : randomFraction(12);
    const b = level === 3 ? simple() : randomMixed(randomInt(2, 9), 1, 4);
    if (level === 3 && ((isNatural(a) && isNatural(b)) || compareMixed(a, b) === 0)) continue;
    const ratio = over(a, b);
    if (ratio.d <= 40 && numerator(ratio) <= 60) return fractionRatio(a, b);
  }
}

/* ---------- пропорції ---------- */

/** Члени пропорції a : b = c : d */
type Terms = [Mixed, Mixed, Mixed, Mixed];

const proportionMarkup = ([a, b, c, d]: string[], asFractions: boolean) =>
  asFractions ? `${frac(a!, b!)} = ${frac(c!, d!)}` : `${a} : ${b} = ${c} : ${d}`;

const PROPERTY = "добуток крайніх членів дорівнює добутку середніх";

interface Unknown {
  isExtreme: boolean;
  /** Відомі члени з іншої пари */
  p: Mixed;
  q: Mixed;
  /** Відомий член з тієї самої пари, що й невідомий */
  pair: Mixed;
  value: Mixed;
}
function findUnknown(terms: Terms, index: number): Unknown {
  const isExtreme = index === 0 || index === 3;
  const [p, q] = isExtreme ? [terms[1], terms[2]] : [terms[0], terms[3]];
  const pair = terms[3 - index]!;
  return { isExtreme, p, q, pair, value: over(times(p, q), pair) };
}

/** x = p · q / pair, для натуральних чисел — дробом зі скороченням. */
function unknownChain({ p, q, pair, value }: Unknown): string {
  if (![p, q, pair].every(isNatural)) return multiplySteps([p, q, pair], ["·", ":"]).chain;
  const [a, b, c] = [p.w, q.w, pair.w];
  const steps = [frac(`${a} · ${b}`, c)];
  const g1 = gcd(a, c);
  const g2 = gcd(b, c / g1);
  if (g1 > 1 || gcd(b, c) > 1) steps.push(frac(`${a / g1} · ${b / g2}`, c / g1 / g2));
  return [...steps, markup(value)].join(" = ");
}

function unknownTermTask(terms: Terms, index: number, asFractions: boolean): Task {
  const unknown = findUnknown(terms, index);
  const { isExtreme, p, q, pair, value } = unknown;
  const question = proportionMarkup(terms.map((x, i) => (i === index ? "$x$" : markup(x))), asFractions);
  const product = isExtreme ? `$x$ · ${markup(pair)}` : `${markup(pair)} · $x$`;
  const mistake = "Добуток крайніх членів дорівнює добутку середніх. Перевір, які члени крайні, а які середні";
  return fractionTask({
    prompt: "Знайди невідомий член пропорції",
    lead: "Добуток крайніх членів дорівнює добутку середніх",
    question,
    prefix: "$x$ =",
    expected: toExpected(value),
    traps: realTraps([trapFor(over(times(pair, p), q), mistake), trapFor(over(times(pair, q), p), mistake)], value),
    solution: [
      note(`${asFractions ? "Пропорцію a/b = c/d можна записати як a : b = c : d. " : ""}Основна властивість пропорції: ${PROPERTY}`),
      line(`${product} = ${markup(p)} · ${markup(q)}`),
      note(
        isExtreme
          ? "Невідомий крайній член дорівнює добутку середніх членів, поділеному на відомий крайній член"
          : "Невідомий середній член дорівнює добутку крайніх членів, поділеному на відомий середній член",
      ),
      line(`$x$ = ${unknownChain(unknown)}`),
    ],
    hint: `Скористайся основною властивістю пропорції: ${PROPERTY}`,
    record: `${question};\u00a0 $x$ = ${markup(value)}`,
  });
}

function checkProportionTask(terms: Terms, asFractions: boolean): Task {
  const extremes = times(terms[0], terms[3]);
  const means = times(terms[1], terms[2]);
  const isTrue = compareMixed(extremes, means) === 0;
  const [a, b, c, d] = terms.map(markup) as [string, string, string, string];
  const question = proportionMarkup([a, b, c, d], asFractions);
  return {
    prompt: "Чи правильна пропорція?",
    lead: "Обери: так чи ні",
    question,
    hint: "Порівняй добуток крайніх членів із добутком середніх",
    solution: [
      note("Перевіряємо основну властивість: порівнюємо добуток крайніх і добуток середніх членів"),
      line(`${a} · ${d} = ${markup(extremes)};\u00a0 ${b} · ${c} = ${markup(means)}`),
      note(isTrue ? "Добутки рівні — пропорція правильна" : "Добутки різні — пропорція неправильна"),
    ],
    record: `${question} — ${isTrue ? "так" : "ні"}`,
    answer: {
      type: "choice",
      options: [
        { key: "Так", shortcuts: "тТyY+" },
        { key: "Ні", shortcuts: "нНnN-" },
      ],
      wide: true,
      placeholder: "так чи ні?",
      display: (key) => key,
      check: (key) =>
        (key === "Так") === isTrue
          ? right
          : wrongSeeSolution(
              isTrue
                ? "Добутки крайніх і середніх членів рівні — пропорція правильна"
                : "Добуток крайніх членів не дорівнює добутку середніх — пропорція неправильна",
            ),
    },
  };
}

/** Переставляє члени так, щоб пропорція лишилася правильною. */
function rearrange([a, b, c, d]: Terms): Terms {
  const variants: Terms[] = [[a, b, c, d], [c, d, a, b], [b, a, d, c], [a, c, b, d]];
  return variants[randomInt(0, 3)]!;
}

function randomProportion(level: Level): Task {
  const r = Math.random();
  const integerTerms = (max: number, maxFactor: number): Terms => {
    for (;;) {
      const [a, b] = [randomInt(1, max), randomInt(1, max)];
      if (a === b) continue;
      const k = randomInt(2, maxFactor);
      return [natural(a), natural(b), natural(a * k), natural(b * k)];
    }
  };
  if (level === 1) {
    if (r < 0.3) {
      const terms = rearrange(integerTerms(9, 6));
      if (chance(0.5)) terms[3] = natural(terms[3].w + pick([-1, 1]));
      if (terms[3].w < 1) terms[3] = natural(2);
      return checkProportionTask(terms, false);
    }
    for (;;) {
      const terms = rearrange(integerTerms(9, 6));
      if (terms.every((x) => x.w <= 60)) return unknownTermTask(terms, randomInt(0, 3), false);
    }
  }
  if (level === 2 && r < 0.25) {
    const terms = rearrange(integerTerms(15, 8));
    if (chance(0.5)) {
      const i = randomInt(0, 3);
      terms[i] = natural(terms[i]!.w + 1);
    }
    return checkProportionTask(terms, chance(0.5));
  }

  const term = (): Mixed => {
    if (level === 2) return natural(randomInt(2, 30));
    const v = Math.random();
    if (v < 0.3) return natural(randomInt(2, 12));
    return v < 0.7 || level === 3 ? randomFraction(10) : randomMixed(randomInt(2, 8), 1, 4);
  };
  if (level === 3 && r < 0.2) {
    const [a, b] = [term(), term()];
    const k = pick([natural(2), natural(3), randomFraction(5)]);
    const terms: Terms = [a, b, times(a, k), times(b, k)];
    if (chance(0.5)) terms[3] = plus(terms[3], randomFraction(5));
    return checkProportionTask(rearrange(terms), false);
  }
  const [maxDenominator, maxTop] = level === 2 ? [12, 200] : [40, 300];
  for (;;) {
    const terms: Terms = [term(), term(), term(), term()];
    const index = randomInt(0, 3);
    const known = terms.filter((_, i) => i !== index);
    if (level === 3 && known.every(isNatural)) continue;
    if (level === 4 && !known.some(isMixed)) continue;
    const asFractions = level === 2 && chance(0.5);
    const { value } = findUnknown(terms, index);
    if (value.d <= maxDenominator && numerator(value) <= maxTop) return unknownTermTask(terms, index, asFractions);
  }
}

/* ---------- задачі ---------- */

interface Story {
  text: string;
  answer: number;
  unit: string;
  why: string;
  lines: string[];
  traps: [answer: number, message: string][];
  hint: string;
}
const story = ({ why, lines, ...draft }: Story): Task =>
  storyTask({
    ...draft,
    lead: "Склади пропорцію або знайди одну частину",
    solution: [note(why), ...lines.map((l) => line(l))],
  });

/** Задача про прямо пропорційні величини: a одиниць — a·u, b одиниць — ? */
interface DirectPlot {
  text: (a: number, b: number, total: number) => string;
  unit: string;
  /** Одиниці двох величин у скороченому записі */
  units: [string, string];
  /** «у скільки разів більше …, у стільки ж разів більше …» */
  names: [string, string];
  perOne: [min: number, max: number];
}
const DIRECT: DirectPlot[] = [
  {
    text: (a, b, total) => `${a} кг ${pick(["яблук", "груш", "цукерок", "черешень", "печива"])} коштують ${total} грн. Скільки коштують ${b} кг?`,
    unit: "грн",
    units: ["кг", "грн"],
    names: ["кілограмів", "вартість"],
    perOne: [15, 90],
  },
  {
    text: (a, b, total) => `За ${a} год автомобіль проїхав ${total} км. Яку відстань він проїде за ${b} год з тією самою швидкістю?`,
    unit: "км",
    units: ["год", "км"],
    names: ["годин", "відстань"],
    perOne: [40, 90],
  },
  {
    text: (a, b, total) => `Принтер за ${a} хв друкує ${total} сторінок. Скільки сторінок він надрукує за ${b} хв?`,
    unit: "стор.",
    units: ["хв", "стор."],
    names: ["хвилин", "сторінок"],
    perOne: [8, 30],
  },
  {
    text: (a, b, total) => `Для ${a} однакових пиріжків потрібно ${total} г борошна. Скільки грамів борошна потрібно для ${b} таких пиріжків?`,
    unit: "г",
    units: ["шт.", "г"],
    names: ["пиріжків", "борошна"],
    perOne: [20, 60],
  },
];

function directStory(): Task {
  const plot = pick(DIRECT);
  for (;;) {
    const [a, b, perOne] = [randomInt(2, 9), randomInt(2, 12), randomInt(...plot.perOne)];
    if (a === b) continue;
    const [total, answer] = [a * perOne, b * perOne];
    const [u1, u2] = plot.units;
    return story({
      text: plot.text(a, b, total),
      answer,
      unit: plot.unit,
      why: `Величини прямо пропорційні: у скільки разів більше ${plot.names[0]}, у стільки ж разів більше ${plot.names[1]}. Складаємо пропорцію`,
      lines: [
        `${a} ${u1} — ${total} ${u2}`,
        `${b} ${u1} — $x$ ${u2}`,
        `${a} : ${b} = ${total} : $x$`,
        `$x$ = ${frac(`${b} · ${total}`, a)} = ${answer}`,
      ],
      traps: [[(a * total) / b, "Величини прямо пропорційні: одна збільшується — і друга збільшується в стільки ж разів"]],
      hint: "Склади пропорцію: відношення однієї величини дорівнює відношенню другої",
    });
  }
}

interface InversePlot {
  text: (n1: number, t1: number, n2: number) => string;
  unit: string;
  names: [string, string];
  numbers: () => [n1: number, n2: number, t1: number];
}
const inversePeople = (): [number, number, number] => [randomInt(2, 12), randomInt(2, 12), randomInt(2, 30)];
const INVERSE: InversePlot[] = [
  {
    text: (n1, t1, n2) =>
      `${n1} робітників виконують роботу за ${t1} днів. За скільки днів виконають цю роботу ${n2} робітників, працюючи з такою самою продуктивністю?`,
    unit: "дн.",
    names: ["кількість робітників", "кількість днів"],
    numbers: inversePeople,
  },
  {
    text: (n1, t1, n2) =>
      `Зі швидкістю ${n1} км/год автомобіль проходить шлях за ${t1} год. За скільки годин він пройде цей шлях зі швидкістю ${n2} км/год?`,
    unit: "год",
    names: ["швидкість", "час"],
    numbers: () => [randomInt(4, 9) * 10, randomInt(4, 9) * 10, randomInt(2, 9)],
  },
  {
    text: (n1, t1, n2) =>
      `${n1} однакових насосів викачують воду з басейну за ${t1} год. За скільки годин викачають воду ${n2} таких насосів?`,
    unit: "год",
    names: ["кількість насосів", "кількість годин"],
    numbers: inversePeople,
  },
  {
    text: (n1, t1, n2) =>
      `На деяку суму грошей купили ${t1} зошитів по ${n1} грн. Скільки зошитів по ${n2} грн можна купити на ці гроші?`,
    unit: "шт.",
    names: ["ціна", "кількість зошитів"],
    numbers: () => [randomInt(4, 30), randomInt(4, 30), randomInt(2, 24)],
  },
];

function inverseStory(): Task {
  const plot = INVERSE[randomInt(0, 3)]!;
  for (;;) {
    const [n1, n2, t1] = plot.numbers();
    const answer = (n1 * t1) / n2;
    if (n1 === n2 || !Number.isInteger(answer) || answer < 2 || answer > 120) continue;
    return story({
      text: plot.text(n1, t1, n2),
      answer,
      unit: plot.unit,
      why:
        `Величини обернено пропорційні: ${plot.names[0]} збільшується в кілька разів — ${plot.names[1]} зменшується в стільки ж разів. ` +
        "Відношення першої величини дорівнює оберненому відношенню другої",
      lines: [`${n1} : ${n2} = $x$ : ${t1}`, `$x$ = ${frac(`${n1} · ${t1}`, n2)} = ${answer}`],
      traps: [[(n2 * t1) / n1, "Величини обернено пропорційні: одна збільшується — інша зменшується в стільки ж разів"]],
      hint: "Визнач, прямо чи обернено пропорційні величини",
    });
  }
}

const ONE_PART = "Це лише одна частина. Помнож її на кількість частин";
const PARTS_HINT = "Знайди, скільки всього частин і скільки припадає на одну частину";

function triangleStory(): Task {
  for (;;) {
    const parts = [randomInt(1, 5), randomInt(2, 6), randomInt(3, 8)].sort((a, b) => a - b) as [number, number, number];
    if (new Set(parts).size < 3) continue;
    const count = parts[0] + parts[1] + parts[2];
    const one = randomInt(2, 9);
    const perimeter = count * one;
    const answer = parts[2] * one;
    return story({
      text: `Периметр трикутника дорівнює ${perimeter} см, а його сторони відносяться як ${parts.join(" : ")}. Знайди довжину найбільшої сторони.`,
      answer,
      unit: "см",
      why: `Периметр складається з ${parts.join(" + ")} = ${count} однакових частин`,
      lines: [`Одна частина: ${perimeter} : ${count} = ${one} см`, `Найбільша сторона: ${one} · ${parts[2]} = ${answer} см`],
      traps: [
        [one, ONE_PART],
        [parts[0] * one, "Потрібна найбільша сторона"],
        [perimeter / 3, `Сторони не рівні: вони відносяться як ${parts.join(" : ")}`],
      ],
      hint: PARTS_HINT,
    });
  }
}

function partsStory(): Task {
  for (;;) {
    const [p, q] = [randomInt(1, 9), randomInt(2, 9)];
    if (p === q || gcd(p, q) > 1) continue;
    const count = p + q;
    const one = randomInt(2, 15);
    const total = count * one;
    const wantsLarger = chance(0.5);
    const plot = pick(["number", "alloy", "segment"] as const);
    const isAlloy = plot === "alloy";
    const wanted = isAlloy ? p : wantsLarger ? Math.max(p, q) : Math.min(p, q);
    const answer = wanted * one;
    const { text, unit } = {
      number: {
        text: `Поділи число ${total} на дві частини у відношенні ${p} : ${q}. Знайди ${wantsLarger ? "більшу" : "меншу"} частину.`,
        unit: "",
      },
      alloy: { text: `Сплав містить мідь і олово у відношенні ${p} : ${q}. Скільки кілограмів міді в ${total} кг сплаву?`, unit: "кг" },
      segment: {
        text: `Відрізок завдовжки ${total} см поділили на дві частини, довжини яких відносяться як ${p} : ${q}. Знайди довжину ${wantsLarger ? "більшої" : "меншої"} частини.`,
        unit: "см",
      },
    }[plot];
    return story({
      text,
      answer,
      unit,
      why: `Усього частин: ${p} + ${q} = ${count}`,
      lines: [`Одна частина: ${total} : ${count} = ${one}`, `${isAlloy ? "Мідь" : "Шукана частина"}: ${one} · ${wanted} = ${answer}`],
      traps: [
        [one, ONE_PART],
        [total - answer, isAlloy ? "Це маса олова, а треба мідь" : "Це інша частина: перевір, більшу чи меншу треба знайти"],
        [total / 2, `Частини не рівні: поділ у відношенні ${p} : ${q}`],
      ],
      hint: PARTS_HINT,
    });
  }
}

function scaleStory(): Task {
  for (;;) {
    const scale = pick([100000, 200000, 250000, 500000, 1000000]);
    const kmPerCm = scale / 100000;
    const findReal = chance(0.55);
    const onMap = randomInt(2, 15);
    const real = onMap * kmPerCm;
    if (!Number.isInteger(real)) continue;
    const S = groupDigits(scale);
    if (findReal) {
      return story({
        text: `Масштаб карти 1 : ${S}. Відстань між містами на карті ${onMap} см. Яка відстань між ними на місцевості (у кілометрах)?`,
        answer: real,
        unit: "км",
        why: `Масштаб 1 : ${S} означає: 1 см на карті — ${S} см на місцевості, тобто ${kmPerCm} км (1 км = 100\u00a0000 см)`,
        lines: [`${onMap} · ${kmPerCm} = ${real} км`],
        traps: [
          [(onMap * scale) / 1000, "1 км = 100 000 см, а не 1000 см"],
          [(onMap * scale) / 100, "Відповідь треба дати в кілометрах: 1 км = 1000 м"],
          [onMap * scale, "Переведи сантиметри в кілометри: 1 км = 100 000 см"],
        ],
        hint: `1 см на карті відповідає ${kmPerCm} км на місцевості`,
      });
    }
    return story({
      text: `Відстань між селами ${real} км. Якою буде ця відстань на карті з масштабом 1 : ${S} (у сантиметрах)?`,
      answer: onMap,
      unit: "см",
      why: `1 см на карті — ${S} см = ${kmPerCm} км на місцевості`,
      lines: [`${real} : ${kmPerCm} = ${onMap} см`],
      traps: [[real * kmPerCm, "Відстань на карті менша: треба ділити, а не множити"]],
      hint: "Дізнайся, скільки кілометрів відповідає 1 см на карті",
    });
  }
}

function randomStory(level: Level): Task {
  const r = Math.random();
  switch (level) {
    case 1: return directStory();
    case 2: return r < 0.4 ? directStory() : inverseStory();
    case 3: return r < 0.5 ? partsStory() : r < 0.75 ? inverseStory() : directStory();
    case 4: return r < 0.4 ? scaleStory() : r < 0.7 ? triangleStory() : r < 0.85 ? partsStory() : inverseStory();
  }
}

/* ---------- тренажер ---------- */

const GENERATORS: Record<string, (level: Level) => Task> = { rel: randomRatio, prop: randomProportion, word: randomStory };

const trainer: Trainer = {
  storageKey: "proportsii-v1",
  grade: 6,
  subject: "математика",
  title: "Відношення та пропорції",
  intro:
    "Відношення чисел і величин, основна властивість пропорції, знаходження невідомого члена пропорції, задачі на пропорційні " +
    "величини, поділ у даному відношенні, масштаб. Відповідь скорочуй до кінця, мішане число пиши так: ціла частина ліворуч, " +
    "дріб праворуч. Між клітинками переходь стрілками, пробілом або «/», Enter — перевірити.",
  modes: [
    { id: "rel", label: "Відношення" },
    { id: "prop", label: "Пропорції" },
    { id: "word", label: "Задачі" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "rel",
  examples: {
    1: "відношення 12 до 18; у скільки разів 48 більше за 6; $x$ : 4 = 6 : 8; 3 кг — 84 грн, 5 кг — ? грн",
    2: "відношення 45 до 30; {$x$/12} = {5/6}; 6 робітників — 8 днів, 4 робітники — ? днів",
    3: "{2/3} : {4/5}; $x$ : {2/3} = {3/4} : {1/2}; поділ 120 у відношенні 3 : 5",
    4: "40 см : 2 м; $x$ : 1{1/2} = 2{2/3} : 4; масштаб 1 : 200 000; сторони трикутника 3 : 4 : 5",
  },
  rules: (
    <>
      <div className="f"><b>Відношення</b> двох чисел — їхня частка: <Formula>{"{a/b}"}</Formula>. Воно показує, у скільки разів одне число більше за інше або яку частину одне становить від іншого. Величини спершу виражають <b>в однакових одиницях</b>.</div>
      <div className="f"><b>Пропорція</b> — рівність двох відношень: a : b = c : d. Числа a і d — <b>крайні</b> члени, b і c — <b>середні</b>.</div>
      <div className="f"><b>Основна властивість пропорції:</b> добуток крайніх членів дорівнює добутку середніх: a · d = b · c.</div>
      <div className="f"><b>Невідомий крайній член</b> = добуток середніх : відомий крайній; <b>невідомий середній</b> = добуток крайніх : відомий середній.</div>
      <div className="f"><b>Прямо пропорційні</b> величини: одна збільшується в кілька разів — і друга збільшується в стільки ж разів. <b>Обернено пропорційні</b>: одна збільшується — інша зменшується в стільки ж разів.</div>
      <p className="note">
        <Formula>
          {"Наприклад, 12 : 18 = {12/18} = {2/3};\u00a0 $x$ : 4 = 6 : 8 → $x$ · 8 = 4 · 6, $x$ = {4 · 6/8} = 3;\u00a0 " +
            "поділ 40 у відношенні 3 : 5: усього 8 частин, одна частина 40 : 8 = 5, частини 15 і 25."}
        </Formula>
      </p>
    </>
  ),
  generate: (level, mode) => GENERATORS[mode === "all" ? pick(["rel", "prop", "word"]) : mode]!(level),
  recordToMarkup: (record) => record,
};

export default trainer;
