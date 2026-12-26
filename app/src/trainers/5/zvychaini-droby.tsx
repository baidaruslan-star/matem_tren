import { Formula } from "../../components/Formula";
import { compareMixed, fractionsToMarkup, numerator, plainMixed, type Mixed } from "../core/fractions";
import { chance, pick, randomInt } from "../core/random";
import type { ChoiceAnswer, FieldValues, Level, Task, Trainer, Verdict } from "../core/types";

const right: Verdict = { result: "right" };
const retry = (message: string, focus?: "w" | "n" | "d"): Verdict => ({ result: "retry", message, focus });
const wrong = (message: string): Verdict => ({ result: "wrong", message });

const sign = (a: number, b: number) => (a < b ? "<" : a > b ? ">" : "=");
const markup = (x: Mixed) => fractionsToMarkup(plainMixed(x));
const fraction = (n: number, d: number): Mixed => ({ w: 0, n, d });

/** Число від min до max, що не дорівнює other. */
function otherInt(min: number, max: number, other: number): number {
  let value: number;
  do value = randomInt(min, max);
  while (value === other);
  return value;
}

/* ---------- порівняння ---------- */

interface Pair {
  a: Mixed;
  b: Mixed;
  why: string;
  hint: string;
}

const swapSometimes = (pair: Pair): Pair => (chance(0.5) ? { ...pair, a: pair.b, b: pair.a } : pair);

const PAIRS: Record<Level, () => Pair> = {
  1() {
    const d = randomInt(3, 12);
    const a = randomInt(1, d + 3);
    const b = otherInt(1, d + 3, a);
    return {
      a: fraction(a, d),
      b: fraction(b, d),
      why: `Знаменники однакові, тому більший той дріб, у якого більший чисельник: ${a} ${sign(a, b)} ${b}`,
      hint: "Однакові знаменники — порівнюй чисельники",
    };
  },

  2() {
    if (chance(0.55)) {
      const a = randomInt(1, 9);
      const d1 = randomInt(a + 1, a + 10);
      const d2 = otherInt(a + 1, a + 10, d1);
      return {
        a: fraction(a, d1),
        b: fraction(a, d2),
        why: `Чисельники однакові, тому більший той дріб, у якого менший знаменник (частки більші): ${d1} ${sign(d2, d1)} ${d2}`,
        hint: "Однакові чисельники — більший дріб з меншим знаменником",
      };
    }
    const d = randomInt(2, 12);
    const a = randomInt(Math.max(1, d - 4), d + 4);
    return {
      a: fraction(a, d),
      b: { w: 1, n: 0, d: 1 },
      why:
        a < d ? "Чисельник менший за знаменник — дріб правильний, він менший від 1"
        : a > d ? "Чисельник більший за знаменник — дріб неправильний, він більший від 1"
        : "Чисельник дорівнює знаменнику — дріб дорівнює 1",
      hint: "Правильний дріб менший від 1, неправильний — більший або дорівнює 1",
    };
  },

  3() {
    const d = randomInt(3, 10);
    if (chance(0.5)) {
      const w1 = randomInt(1, 6);
      const w2 = chance(0.5) ? w1 : randomInt(1, 6);
      const n1 = randomInt(1, d - 1);
      let n2 = randomInt(1, d - 1);
      if (w1 === w2 && n1 === n2) n2 = (n1 % (d - 1)) + 1;
      return swapSometimes({
        a: { w: w1, n: n1, d },
        b: { w: w2, n: n2, d },
        why:
          w1 !== w2
            ? `Цілі частини різні: ${w1} ${sign(w1, w2)} ${w2}, тому і числа так само`
            : `Цілі частини однакові, порівнюємо дробові: ${n1}/${d} ${sign(n1, n2)} ${n2}/${d}`,
        hint: "Спершу порівняй цілі частини, а якщо вони рівні — дробові",
      });
    }
    const x = { w: randomInt(1, 6), n: randomInt(1, d - 1), d };
    const top = numerator(x);
    const m = top + pick([-2, -1, 0, 0, 1, 2]);
    return swapSometimes({
      a: x,
      b: fraction(m, d),
      why: `Перетвори мішане число в неправильний дріб: ${plainMixed(x)} = ${top}/${d}. Далі порівнюй чисельники: ${top} ${sign(top, m)} ${m}`,
      hint: "Перетвори мішане число в неправильний дріб",
    });
  },

  4() {
    const type = randomInt(0, 2);
    if (type === 0) {
      const d = randomInt(2, 6);
      const k = randomInt(2, 4);
      const a = randomInt(1, d * 2);
      const b = Math.max(1, a * k + pick([-1, 0, 0, 1]));
      return swapSometimes({
        a: fraction(a, d),
        b: fraction(b, d * k),
        why: `Зведи до спільного знаменника ${d * k}: ${a}/${d} = ${a * k}/${d * k}. Порівнюй ${a * k}/${d * k} і ${b}/${d * k}`,
        hint: `Помнож чисельник і знаменник ${a}/${d} на ${k}`,
      });
    }
    if (type === 1) {
      const d = randomInt(3, 9);
      const k = randomInt(2, 3);
      const x = { w: randomInt(1, 4), n: randomInt(1, d - 1), d };
      const top = numerator(x);
      const m = top * k + pick([-1, 0, 1]);
      return swapSometimes({
        a: x,
        b: fraction(m, d * k),
        why: `${plainMixed(x)} = ${top}/${d} = ${top * k}/${d * k}. Порівнюй ${top * k}/${d * k} і ${m}/${d * k}`,
        hint: "Перетвори мішане число в неправильний дріб і зведи до спільного знаменника",
      });
    }
    const n = randomInt(2, 9);
    const d1 = randomInt(n + 1, n + 8);
    const d2 = otherInt(n + 1, n + 8, d1);
    const w = randomInt(1, 3);
    return swapSometimes({
      a: { w, n, d: d1 },
      b: { w, n, d: d2 },
      why: "Цілі частини рівні. Дробові частини мають однакові чисельники, тож більша та, у якої менший знаменник",
      hint: "Порівняй цілі частини, потім дробові",
    });
  },
};

function compareTask(level: Level): Task {
  const { a, b, why, hint } = PAIRS[level]();
  const expected = sign(compareMixed(a, b), 0);
  const answer: ChoiceAnswer = {
    type: "choice",
    options: [
      { key: "<", name: "менше" },
      { key: "=", name: "дорівнює" },
      { key: ">", name: "більше" },
    ],
    placeholder: "обери знак: <, = або >",
    display: (key) => `${markup(a)} ${key} ${markup(b)}`,
    check: (key) => (key === expected ? right : wrong("Не зовсім. Подивись пояснення і натисни Enter / ОК")),
  };
  return {
    prompt: "Порівняй",
    question: `${markup(a)} [?] ${markup(b)}`,
    lead: "Яке число більше?",
    hint: fractionsToMarkup(hint),
    explanation: fractionsToMarkup(why),
    solution: `${markup(a)} ${expected} ${markup(b)}`,
    record: `${plainMixed(a)} ? ${plainMixed(b)}`,
    answer,
  };
}

/* ---------- перетворення ---------- */

/** Межі знаменника й цілої частини. */
const RANGES: Record<Level, [dMin: number, dMax: number, wMin: number, wMax: number]> = {
  1: [2, 5, 1, 3],
  2: [3, 9, 2, 9],
  3: [7, 15, 5, 15],
  4: [10, 25, 10, 30],
};

const SEE_SOLUTION = "Не зовсім. Подивись розв’язок і натисни Enter / ОК";
const ZERO_DENOMINATOR = "Знаменник не може дорівнювати нулю";

export function checkToMixed(expected: Mixed, values: FieldValues): Verdict {
  if (!values.w) return retry("Впиши цілу частину", "w");
  const [w, n, d] = [Number(values.w), Number(values.n), Number(values.d)];
  if (expected.n === 0 && (!(values.n || values.d) || n === 0)) return w === expected.w ? right : wrong(SEE_SOLUTION);
  if (!values.n || !values.d) {
    return retry("Заповни чисельник і знаменник дробової частини", values.n ? "d" : "n");
  }
  if (!d) return retry(ZERO_DENOMINATOR);
  if (compareMixed({ w, n, d }, expected) === 0) {
    if (n >= d) {
      return retry("Значення правильне, але дробова частина має бути правильним дробом: чисельник менший за знаменник");
    }
    if (d !== expected.d) return retry("Значення правильне, але знаменник має лишитися тим самим");
    return right;
  }
  if (w !== expected.w) return wrong("Ціла частина — це неповна частка від ділення чисельника на знаменник");
  if (n !== expected.n) return wrong("Ціла частина правильна, перевір остачу — вона стає чисельником");
  return wrong("Знаменник дробової частини такий самий, як у неправильного дробу");
}

function toMixedTask(level: Level): Task {
  const [dMin, dMax, wMin, wMax] = RANGES[level];
  const d = randomInt(dMin, dMax);
  const w = randomInt(wMin, wMax);
  const n = level === 4 && chance(0.2) ? 0 : randomInt(1, d - 1);
  const expected = { w, n, d };
  const top = numerator(expected);
  return {
    prompt: "Виділи цілу частину",
    question: `{${top}/${d}}`,
    lead: "Поділи чисельник на знаменник з остачею",
    hint: `${top} : ${d} = ? (остача ?)`,
    explanation:
      "Поділи чисельник на знаменник з остачею: неповна частка — ціла частина, остача — чисельник дробової частини, знаменник той самий",
    solution: `${top} : ${d} = ${w} (ост. ${n}), тому {${top}/${d}} = ${markup(expected)}`,
    record: `${top}/${d}`,
    answer: {
      type: "fraction",
      fields: ["w", "n", "d"],
      maxDigits: 4,
      check: (values) => checkToMixed(expected, values),
    },
  };
}

/** source — мішане число з умови; null, якщо в умові ціле число. */
export function checkToImproper(expected: Mixed, source: Mixed | null, values: FieldValues): Verdict {
  if (!values.n || !values.d) return retry("Заповни чисельник і знаменник", values.n ? "d" : "n");
  const [n, d] = [Number(values.n), Number(values.d)];
  if (!d) return retry(ZERO_DENOMINATOR);
  if (d !== expected.d && n * expected.d === expected.n * d) {
    return retry(`Значення правильне, але знаменник має лишитися ${expected.d}`);
  }
  if (n === expected.n && d === expected.d) return right;
  if (source && n === source.w + source.n) return wrong("Цілу частину треба помножити на знаменник, а потім додати чисельник");
  if (source && n === source.w * source.d) return wrong("Не забудь додати чисельник дробової частини");
  if (d !== expected.d) return wrong("Знаменник лишається тим самим");
  return wrong("Перевір обчислення: ціле · знаменник + чисельник");
}

const IMPROPER_LEAD = "Чисельник = ціле · знаменник + чисельник";

function toImproperTask(level: Level): Task {
  if (level === 4 && chance(0.4)) {
    const w = randomInt(2, 15);
    const d = randomInt(2, 12);
    return {
      prompt: `Запиши число у вигляді дробу зі знаменником ${d}`,
      question: `${w} = {?/${d}}`,
      lead: IMPROPER_LEAD,
      hint: `Чисельник = ${w} · ${d}`,
      explanation: "Будь-яке натуральне число можна записати дробом з будь-яким знаменником: чисельник = число · знаменник",
      solution: `${w} = {${w}·${d}/${d}} = {${w * d}/${d}}`,
      record: `${w} = ?/${d}`,
      answer: {
        type: "fraction",
        fields: ["n", "d"],
        preset: { d: String(d) },
        maxDigits: 4,
        check: (values) => checkToImproper(fraction(w * d, d), null, values),
      },
    };
  }
  const [dMin, dMax, wMin, wMax] = RANGES[level];
  const d = randomInt(dMin, dMax);
  const source = { w: randomInt(wMin, wMax), n: randomInt(1, d - 1), d };
  const top = numerator(source);
  return {
    prompt: "Запиши у вигляді неправильного дробу",
    question: markup(source),
    lead: IMPROPER_LEAD,
    hint: `Чисельник = ${source.w} · ${d} + ${source.n}`,
    explanation: "Чисельник = ціла частина · знаменник + чисельник дробової частини, знаменник той самий",
    solution: `${markup(source)} = {${source.w}·${d} + ${source.n}/${d}} = {${top}/${d}}`,
    record: plainMixed(source),
    answer: {
      type: "fraction",
      fields: ["n", "d"],
      maxDigits: 4,
      check: (values) => checkToImproper(fraction(top, d), source, values),
    },
  };
}

/* ---------- тренажер ---------- */

const GENERATORS: Record<string, (level: Level) => Task> = {
  cmp: compareTask,
  mix2: toMixedTask,
  imp: toImproperTask,
};

const trainer: Trainer = {
  storageKey: "drobi-v1",
  grade: 5,
  subject: "математика",
  title: "Звичайні дроби",
  intro:
    "Порівняння дробів, мішані числа і неправильні дроби. Цифри вводь кнопками або з клавіатури, " +
    "між клітинками переходь стрілками, пробілом або «/», Enter — перевірити.",
  modes: [
    { id: "cmp", label: "Порівняння" },
    { id: "mix2", label: "Неправильний дріб → мішане число" },
    { id: "imp", label: "Мішане число → неправильний дріб" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "cmp",
  examples: {
    1: "{3/7} ? {5/7}, {11/4} → 2{3/4}, 1{2/3} → {5/3}",
    2: "{3/5} ? {3/8}, {7/5} ? 1, {47/6} → 7{5/6}",
    3: "2{3/5} ? {13/5}, {125/12} → 10{5/12}, 12{5/8} → {101/8}",
    4: "{5/8} ? {3/4}, 2{1/3} ? {13/6}, {365/24}, 4 = {?/7}",
  },
  rules: (
    <>
      <div className="f">Однакові знаменники: більший той дріб, у якого <b>більший чисельник</b>.</div>
      <div className="f">Однакові чисельники: більший той дріб, у якого <b>менший знаменник</b>.</div>
      <div className="f">Неправильний дріб → мішане число: <b>чисельник : знаменник</b> з остачею.</div>
      <div className="f">Мішане число → дріб: чисельник = <b>ціле · знаменник + чисельник</b>.</div>
      <p className="note">
        <Formula>
          {"Правильний дріб (чисельник менший за знаменник) завжди менший від 1. Неправильний дріб більший або дорівнює 1. " +
            "Наприклад, 47 : 6 = 7 (ост. 5), тому {47/6} = 7{5/6}, а 2{3/4} = {2·4 + 3/4} = {11/4}."}
        </Formula>
      </p>
    </>
  ),
  generate(level, mode) {
    const id = mode === "all" ? pick(["cmp", "mix2", "imp"]) : mode;
    return GENERATORS[id]!(level);
  },
  recordToMarkup: fractionsToMarkup,
};

export default trainer;
