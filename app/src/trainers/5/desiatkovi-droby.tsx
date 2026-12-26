import { Formula } from "../../components/Formula";
import { SumColumn } from "../core/ColumnMath";
import { add, compare, differsByComma, fromScaled, padPlaces, places, randomDecimal, subtract, withoutComma } from "../core/decimals";
import { decimalTask, plainToMarkup, type DecimalDraft } from "../core/decimalTask";
import { chance, pick, randomInt } from "../core/random";
import { line, type SolutionLine } from "../core/solution";
import type { Level, Task, Trainer } from "../core/types";
import { right, wrongSeeSolution } from "../core/verdict";

const wholeOf = (t: string) => t.split(",")[0]!;
const fractionOf = (t: string) => t.split(",")[1] ?? "";

/* ---------- числа словами ---------- */

// жіночий рід: одна, дві
const UNITS = ["", "одна", "дві", "три", "чотири", "п’ять", "шість", "сім", "вісім", "дев’ять"];
const TEENS = [
  "десять", "одинадцять", "дванадцять", "тринадцять", "чотирнадцять",
  "п’ятнадцять", "шістнадцять", "сімнадцять", "вісімнадцять", "дев’ятнадцять",
];
const TENS = ["", "", "двадцять", "тридцять", "сорок", "п’ятдесят", "шістдесят", "сімдесят", "вісімдесят", "дев’яносто"];
const HUNDREDS = ["", "сто", "двісті", "триста", "чотириста", "п’ятсот", "шістсот", "сімсот", "вісімсот", "дев’ятсот"];

/** Число до 999 словами. */
function words(n: number): string {
  if (!n) return "нуль";
  const tens = Math.floor((n % 100) / 10);
  const units = n % 10;
  const small = tens === 1 ? [TEENS[units]] : [TENS[tens], UNITS[units]];
  return [HUNDREDS[Math.floor(n / 100)], ...small].filter(Boolean).join(" ");
}

/** Назви дробової частини за кількістю цифр після коми. */
const PARTS: Record<number, [one: string, many: string]> = {
  1: ["десята", "десятих"],
  2: ["сота", "сотих"],
  3: ["тисячна", "тисячних"],
};
const endsWithOne = (n: number) => n % 10 === 1 && n % 100 !== 11;

export function decimalInWords(t: string): string {
  const whole = Number(wholeOf(t));
  const fraction = Number(fractionOf(t));
  const [one, many] = PARTS[places(t)]!;
  return `${words(whole)} ${endsWithOne(whole) ? "ціла" : "цілих"} ${words(fraction)} ${endsWithOne(fraction) ? one : many}`;
}

/* ---------- запис десяткового дробу ---------- */

const digitCount = (k: number) => (k === 1 ? "одна цифра" : `${k} цифри`);
const digitCountAccusative = (k: number) => (k === 1 ? "одну цифру" : `${k} цифри`);

/** k — скільки цифр має бути після коми. */
const diagnosePlaces = (expected: string) => (answer: string) =>
  differsByComma(answer, expected, 2)
    ? "Перевір кількість цифр після коми: їх стільки, скільки нулів у знаменнику"
    : undefined;

type FractionKind = "proper" | "mixed" | "improper";

function fractionDraft(k: number, kind: FractionKind): DecimalDraft {
  const d = 10 ** k;
  let n: number;
  let w = 0;
  if (kind === "improper") {
    n = randomInt(d + 1, d * 30);
    if (n % 10 === 0) n++;
  } else {
    n = randomInt(1, d - 1);
    if (k > 1 && chance(0.4)) n = randomInt(1, d / 10 - 1); // після коми будуть нулі
    if (n % 10 === 0) n++;
    if (kind === "mixed") w = randomInt(1, 30);
  }
  const expected = fromScaled(w * d + n, k);
  const question = w ? `${w} ${n}/${d}` : `${n}/${d}`;
  const needZeros = kind !== "improper" && String(n).length < k;
  return {
    prompt: "Запиши у вигляді десяткового дробу",
    question,
    expected,
    explanation:
      `У знаменнику ${k} ${k === 1 ? "нуль" : "нулі"} — після коми має бути ${digitCount(k)}` +
      (needZeros ? "; бракує цифр — допишемо нулі після коми" : ""),
    solution: [line(`${question} = ${expected}`)],
    hint: "Скільки нулів у знаменнику — стільки цифр після коми",
    diagnose: diagnosePlaces(expected),
  };
}

function wordsDraft(k: number, level: Level): DecimalDraft {
  const value = randomDecimal(0, level < 3 ? 20 : 120, k);
  const whole = wholeOf(value);
  const fraction = `${Number(fractionOf(value))}/${10 ** k}`;
  const part = PARTS[k]![1];
  return {
    prompt: "Запиши числом",
    question: decimalInWords(value),
    layout: "words",
    expected: value,
    explanation: `Ціла частина пишеться до коми, дробова — після коми; «${part}» означає ${digitCountAccusative(k)} після коми`,
    solution: [line(`${decimalInWords(value)} = ${whole === "0" ? fraction : `${whole} ${fraction}`} = ${value}`)],
    hint: `${part} — ${digitCount(k)} після коми`,
    diagnose: diagnosePlaces(value),
  };
}

const MEASURES: [big: string, small: string, zeros: number][] = [
  ["м", "см", 2], ["м", "дм", 1], ["м", "мм", 3], ["кг", "г", 3],
  ["т", "кг", 3], ["км", "м", 3], ["грн", "коп.", 2], ["дм", "см", 1],
];

function measureDraft(allowed: (zeros: number) => boolean, alwaysTwoUnits = false): DecimalDraft {
  const [big, small, k] = pick(MEASURES.filter(([, , zeros]) => allowed(zeros)));
  const ratio = 10 ** k;
  const a = alwaysTwoUnits || chance(0.6) ? randomInt(1, 25) : 0;
  const b = randomInt(1, ratio - 1);
  const expected = fromScaled(a * ratio + b, k);
  const quantity = `${a ? `${a} ${big} ` : ""}${b} ${small}`;
  const question = `${quantity} = ? ${big}`;
  return {
    prompt: "Вирази в більших одиницях",
    question,
    expected,
    suffix: big,
    record: question.replace("?", expected),
    explanation: `1 ${big} = ${ratio} ${small}, тому 1 ${small} = 1/${ratio} ${big}`,
    solution: [line(`${quantity} = ${a ? `${a} ` : ""}${b}/${ratio} ${big} = ${expected} ${big}`)],
    hint: `1 ${small} = ${fromScaled(1, k)} ${big}`,
    diagnose: diagnosePlaces(expected),
  };
}

function writeDraft(level: Level): DecimalDraft {
  const t = Math.random();
  const properOrMixed = (): FractionKind => (chance(0.5) ? "mixed" : "proper");
  switch (level) {
    case 1:
      if (t < 0.45) return fractionDraft(1, properOrMixed());
      return t < 0.8 ? wordsDraft(1, level) : fractionDraft(1, "mixed");
    case 2:
      if (t < 0.5) return fractionDraft(2, properOrMixed());
      return t < 0.8 ? wordsDraft(2, level) : measureDraft((zeros) => zeros <= 2);
    case 3:
      if (t < 0.4) return fractionDraft(3, properOrMixed());
      return t < 0.65 ? wordsDraft(pick([2, 3]), level) : measureDraft(() => true);
    case 4:
      if (t < 0.35) return fractionDraft(pick([2, 3]), "improper");
      return t < 0.6 ? wordsDraft(3, level) : measureDraft((zeros) => zeros === 3, true);
  }
}

/* ---------- порівняння ---------- */

const PAIRS: Record<Level, () => [string, string]> = {
  1() {
    const k = pick([1, 2]);
    const w = randomInt(0, 9);
    const a = randomDecimal(w, w, k);
    const b = chance(0.3) ? randomDecimal(w + 1, w + 1, k) : randomDecimal(w, w, k);
    return [a, a === b ? randomDecimal(w + 1, w + 3, k) : b];
  },
  2() {
    const w = randomInt(0, 9);
    const type = randomInt(0, 2);
    if (type === 2) {
      const digit = randomInt(1, 9);
      return [`${w},0${digit}`, `${w},${digit}`];
    }
    const a = randomDecimal(w, w, 1);
    return [a, type === 0 ? randomDecimal(w, w, 2) : `${a}0`];
  },
  3() {
    const w = randomInt(0, 20);
    const type = randomInt(0, 2);
    if (type === 0) {
      const a = randomDecimal(w, w, 3);
      return [a, a.slice(0, -2) + randomInt(1, 9)];
    }
    if (type === 1) {
      const a = randomDecimal(w, w, 2);
      return [a, `${a}0`];
    }
    return [randomDecimal(w, w, 1), `${w},${randomInt(0, 9)}${randomInt(0, 9)}${randomInt(1, 9)}`];
  },
  4() {
    const type = randomInt(0, 3);
    const w = randomInt(0, 30);
    if (type === 0) return [`${w},999`, String(w + 1)];
    if (type === 1) {
      const digit = randomInt(1, 9);
      return [`${w},0${digit}`, `${w},00${digit}`];
    }
    if (type === 2) {
      const a = randomDecimal(w, w, 2);
      return [a, `${a}00`];
    }
    const a = `${w},${randomInt(1, 9)}0${randomInt(1, 9)}`;
    return [a, `${a.slice(0, -1)}9${randomInt(1, 9)}`];
  },
};

const PLACE_NAMES = ["десяті", "соті", "тисячні", "десятитисячні"];
const signOf = (difference: number) => (difference < 0 ? "<" : difference > 0 ? ">" : "=");

function explainComparison(a: string, b: string): string {
  const [wa, wb] = [wholeOf(a), wholeOf(b)];
  if (wa !== wb) return `Цілі частини різні: ${wa} ${signOf(Number(wa) - Number(wb))} ${wb}, тому ${a} ${signOf(compare(a, b))} ${b}`;
  const k = Math.max(places(a), places(b));
  const [pa, pb] = [padPlaces(a, k), padPlaces(b, k)];
  const start =
    "Цілі частини однакові." +
    (places(a) === places(b) ? "" : ` Допишемо нулі, щоб знаків після коми було порівну: ${pa} і ${pb}.`);
  const [fa, fb] = [fractionOf(pa), fractionOf(pb)];
  const i = [...fa].findIndex((digit, j) => digit !== fb[j]);
  if (i < 0) {
    return `${start} Усі розряди однакові — числа рівні: нулі в кінці десяткового дробу не змінюють його значення`;
  }
  return (
    `${start} Порівнюємо порозрядно: перший різний розряд — ${PLACE_NAMES[i]}: ` +
    `${fa[i]} ${signOf(Number(fa[i]) - Number(fb[i]))} ${fb[i]}`
  );
}

function compareTask(level: Level): Task {
  let [a, b] = PAIRS[level]();
  if (chance(0.5)) [a, b] = [b, a];
  const expected = signOf(compare(a, b));
  const sameWholes = wholeOf(a) === wholeOf(b);
  return {
    prompt: "Порівняй",
    question: `${a} [?] ${b}`,
    lead: "Яке число більше?",
    hint: "Спершу порівняй цілі частини, потім порозрядно: десяті, соті, тисячні. Можна дописати нулі в кінці",
    explanation: explainComparison(a, b),
    solution: [line(`${a} ${expected} ${b}`)],
    record: `${a} ${expected} ${b}`,
    answer: {
      type: "choice",
      options: [
        { key: "<", name: "менше" },
        { key: "=", name: "дорівнює" },
        { key: ">", name: "більше" },
      ],
      placeholder: "обери знак: <, = або >",
      display: (key) => `${a} ${key} ${b}`,
      check(key) {
        if (key === expected) return right;
        return wrongSeeSolution(
          sameWholes && places(a) !== places(b)
            ? "Не порівнюй дробові частини як цілі числа: допиши нулі, щоб знаків після коми було порівну"
            : undefined,
        );
      },
    },
  };
}

/* ---------- додавання і віднімання ---------- */

type Sign = "+" | "−";
const calculate = (a: string, sign: Sign, b: string) => (sign === "+" ? add(a, b) : subtract(a, b));

function columnLine(a: string, sign: Sign, b: string): SolutionLine {
  const result = calculate(a, sign, b);
  const padded = padPlaces(result, Math.max(places(a), places(b)));
  const column = <SumColumn a={a} sign={sign} b={b} result={result} />;
  return padded === result ? line(column) : line(column, ` \u00a0${padded} = ${result}`);
}

function diagnoseSum(a: string, sign: Sign, b: string) {
  return (answer: string): string | undefined => {
    if (places(a) !== places(b)) {
      // склав числа, вирівнявши за останньою цифрою
      const [x, y] = [withoutComma(a), withoutComma(b)];
      const misaligned = fromScaled(sign === "+" ? x + y : x - y, Math.max(places(a), places(b)));
      if (answer === misaligned) return "Пиши кому під комою, а не цифру під останньою цифрою";
    }
    if (sign === "−" && !places(a)) {
      // відняв лише цілі, а дробову частину переписав
      const copied = add(subtract(a, wholeOf(b)), `0,${fractionOf(b)}`);
      if (answer === copied) return `Допиши нулі: ${a} = ${padPlaces(a, places(b))}, і віднімай усі розряди`;
    }
    return undefined;
  };
}

function expressionDraft(xs: string[], signs: Sign[]): DecimalDraft {
  const several = signs.length > 1;
  const solution: SolutionLine[] = [];
  let result = xs[0]!;
  signs.forEach((sign, i) => {
    const b = xs[i + 1]!;
    const next = calculate(result, sign, b);
    solution.push(line(`${several ? `${i + 1}) ` : ""}${result} ${sign} ${b} = ${next}`), columnLine(result, sign, b));
    result = next;
  });
  return {
    prompt: "Обчисли",
    question: xs.map((x, i) => (i ? `${signs[i - 1]} ` : "") + x).join(" "),
    expected: result,
    explanation:
      "Пишемо числа стовпчиком: кома під комою. Дописуємо нулі, щоб знаків після коми було порівну" +
      (several ? ". Дії виконуємо по порядку" : ""),
    solution,
    hint: "Кома під комою; допиши нулі, щоб знаків після коми було порівну",
    diagnose: several ? undefined : diagnoseSum(xs[0]!, signs[0]!, xs[1]!),
  };
}

/** Рівняння складаємо від готових чисел: для "x − b = c" перше число є різницею c, в інших випадках коренем. */
function equationDraft(kind: "x+B" | "x-B" | "A-x", x: string, b: string): DecimalDraft {
  const sum = add(x, b);
  const [question, expected, rule, sign] = (
    {
      "x+B": [`x + ${b} = ${sum}`, x, "Невідомий доданок: від суми віднімаємо відомий доданок", "−"],
      "x-B": [`x − ${b} = ${x}`, sum, "Невідоме зменшуване: до різниці додаємо від’ємник", "+"],
      "A-x": [`${sum} − x = ${b}`, x, "Невідомий від’ємник: від зменшуваного віднімаємо різницю", "−"],
    } as const
  )[kind];
  return {
    prompt: "Розв’яжи рівняння",
    question,
    prefix: "x =",
    expected,
    record: `${question};  x = ${expected}`,
    explanation: rule,
    solution: [line(`x = ${expected}`), columnLine(sign === "+" ? x : sum, sign, b)],
    hint: rule,
  };
}

function sumDraft(level: Level): DecimalDraft {
  const sign: Sign = chance(0.5) ? "+" : "−";
  const lastDigit = (t: string) => Number(t.at(-1));
  /** Підбирає пару, придатну для дії sign. */
  const choose = (make: () => [string, string], suits: (a: string, b: string) => boolean = () => true) => {
    for (;;) {
      const [a, b] = make();
      if (suits(a, b) && (sign === "+" || compare(a, b) > 0)) return expressionDraft([a, b], [sign]);
    }
  };
  if (level === 1) {
    // без переходу через розряд
    return choose(
      () => [randomDecimal(1, 20, 1), randomDecimal(0, 9, 1)],
      (a, b) => (sign === "+" ? lastDigit(a) + lastDigit(b) < 10 : lastDigit(a) > lastDigit(b)),
    );
  }
  if (level === 2) {
    const k = pick([1, 2]);
    return choose(() => [randomDecimal(1, 30, k), randomDecimal(0, 15, k)]);
  }
  const anyDecimal = (max: number, maxPlaces: number) =>
    randomDecimal(0, max, randomInt(1, maxPlaces));
  if (level === 3) {
    const type = randomInt(0, 2);
    if (type === 0) return choose(() => [anyDecimal(30, 3), anyDecimal(30, 3)], (a, b) => places(a) !== places(b));
    if (type === 1) {
      const a = randomInt(1, 20);
      return expressionDraft([String(a), anyDecimal(a - 1, 3)], ["−"]);
    }
    for (;;) {
      const a = anyDecimal(9, 2);
      const b = anyDecimal(30, 3);
      if (places(a) !== places(b)) return expressionDraft([b, a], ["+"]);
    }
  }
  if (chance(0.5)) {
    const x = anyDecimal(20, 3);
    const b = anyDecimal(20, 3);
    return equationDraft(pick(["x+B", "x-B", "A-x"]), x, b);
  }
  for (;;) {
    const xs = [randomDecimal(5, 40, randomInt(0, 3)), anyDecimal(15, 3), anyDecimal(15, 3)] as [string, string, string];
    const signs = pick<[Sign, Sign]>([["−", "+"], ["+", "−"], ["−", "−"]]);
    const first = calculate(xs[0], signs[0], xs[1]);
    if (compare(first, "0") > 0 && compare(calculate(first, signs[1], xs[2]), "0") > 0) return expressionDraft(xs, signs);
  }
}

/* ---------- тренажер ---------- */

const task = (draft: DecimalDraft, lead: string) =>
  decimalTask(draft, {
    lead,
    placeholder: "десятковий дріб",
    invalid: "Запиши десятковий дріб через кому, наприклад 3,25",
    minus: true,
    trimZeros: false,
  });

const GENERATORS: Record<string, (level: Level) => Task> = {
  write: (level) => task(writeDraft(level), "Скільки цифр має бути після коми?"),
  cmp: compareTask,
  add: (level) => task(sumDraft(level), "Кома під комою"),
};

const trainer: Trainer = {
  storageKey: "desiatkovi-v1",
  grade: 5,
  subject: "математика",
  title: "Десяткові дроби",
  intro:
    "Поняття десяткового дробу, порівняння, додавання і віднімання. " +
    "Кому вводь кнопкою «,» або клавішею з крапкою чи комою, Enter — перевірити.",
  modes: [
    { id: "write", label: "Запис десяткового дробу" },
    { id: "cmp", label: "Порівняння" },
    { id: "add", label: "Додавання і віднімання" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "write",
  examples: {
    1: "{7/10} = 0,7; три цілих п’ять десятих; 2,3 ? 2,7; 4,5 + 3,2",
    2: "{7/100} = 0,07; 0,5 ? 0,45; 3,7 + 4,6; 6,25 − 2,8",
    3: "{47/1000} = 0,047; 3 м 5 см = 3,05 м; 4,5 + 3,27; 7 − 2,35",
    4: "{2347/1000}; 2 км 45 м = ? км; 0,999 ? 1; $x$ − 2,35 = 4,8; 15,2 − 3,75 + 0,8",
  },
  rules: (
    <>
      <div className="f">
        Скільки нулів у знаменнику — стільки <b>цифр після коми</b>:{" "}
        <Formula>{"{7/10} = 0,7; \u00a0{7/100} = 0,07; \u00a03{25/1000} = 3,025."}</Formula>
      </div>
      <div className="f">Порівняння: спершу <b>цілі частини</b>, потім порозрядно — десяті, соті, тисячні. Нулі в кінці дробу можна дописувати і відкидати: 0,5 = 0,50.</div>
      <div className="f">Додавання і віднімання: пиши стовпчиком, <b>кому під комою</b>; допиши нулі, щоб знаків після коми було порівну.</div>
      <p className="note">Розряди після коми: десяті, соті, тисячні. Наприклад, у числі 4,365: 4 одиниці, 3 десятих, 6 сотих, 5 тисячних. 1 см = 0,01 м, 1 г = 0,001 кг, 1 коп. = 0,01 грн.</p>
    </>
  ),
  generate(level, mode) {
    return GENERATORS[mode === "all" ? pick(["write", "cmp", "add"]) : mode]!(level);
  },
  recordToMarkup: plainToMarkup,
};

export default trainer;
