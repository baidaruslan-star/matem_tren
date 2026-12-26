import { ProductColumn } from "../core/ColumnMath";
import { differsByComma, digitsText, multiply, padPlaces, places, powerOfTen, randomDecimal, shift, withoutComma } from "../core/decimals";
import { decimalTask, plainToMarkup, type DecimalDraft } from "../core/decimalTask";
import { chance, pick, randomInt } from "../core/random";
import { aside, line, note, type SolutionLine } from "../core/solution";
import type { Level, Trainer } from "../core/types";

/** Випадково міняє множники місцями. */
const swapSometimes = (a: string, b: string): [string, string] => (chance(0.2) ? [b, a] : [a, b]);

/** «Куди переноситься кома» або інша підказка під полем. */
type Draft = DecimalDraft & { lead: string };
const COMMA_LEAD = "Куди і на скільки цифр переноситься кома?";
const PLACES_LEAD = "Скільки цифр відділити комою?";

/* ---------- множення на 10, 100 і на 0,1; 0,01 ---------- */

/** Перенесення коми при множенні на 10^m: пояснення і запис. */
function explainShift(a: string, m: number) {
  const n = Math.abs(m);
  const [whole, fraction = ""] = a.split(",") as [string, string?];
  let padded = "";
  if (m > 0 && fraction.length < n) padded = padPlaces(a, n);
  if (m < 0 && whole.length <= n) padded = whole.padStart(n + 1, "0") + (fraction && `,${fraction}`);
  const side = m > 0 ? "праворуч" : "ліворуч";
  return {
    text:
      `Множимо на ${powerOfTen(m)} — переносимо кому на ${digitsText(n)} ${side}` +
      (padded && `; цифр не вистачає — дописуємо нулі ${side}`),
    steps: `${padded && `${a} = ${padded} → `}${shift(a, m)}`,
  };
}

const diagnoseShift = (a: string, m: number) => (answer: string) => {
  if (m && answer === shift(a, -m)) {
    return "Не той напрямок: при множенні на 10, 100, 1000 кома переноситься праворуч, а на 0,1; 0,01; 0,001 — ліворуч";
  }
  return differsByComma(answer, shift(a, m), 5)
    ? "Перенеси кому на стільки цифр, скільки нулів у множнику 10, 100, 1000 (або скільки знаків після коми в 0,1; 0,01; 0,001)"
    : undefined;
};

function shiftDraft(a: string, m: number): Draft {
  const power = powerOfTen(m);
  const question = chance(0.25) && m > 0 ? `${power} · ${a}` : `${a} · ${power}`;
  const { text, steps } = explainShift(a, m);
  const expected = shift(a, m);
  return {
    prompt: "Обчисли",
    question,
    lead: COMMA_LEAD,
    expected,
    explanation: text,
    solution: [line(steps), line(`${question} = ${expected}`)],
    hint: `На ${power} — кому ${m > 0 ? "праворуч" : "ліворуч"} на ${digitsText(Math.abs(m))}`,
    diagnose: diagnoseShift(a, m),
  };
}

function powersDraft(level: Level): Draft {
  if (level === 1) {
    const m = randomInt(1, 3);
    const k = randomInt(m, 3);
    return shiftDraft(randomDecimal(0, m === 3 ? 9 : 60, k), m);
  }
  if (level === 2) {
    const m = randomInt(1, 3);
    return shiftDraft(randomDecimal(10 ** (m - 1), 10 ** (m + 1) - 1, randomInt(0, 2)), -m);
  }
  if (level === 3) {
    if (chance(0.5)) {
      const m = randomInt(2, 3);
      return shiftDraft(randomDecimal(0, 30, randomInt(1, m - 1)), m);
    }
    const m = randomInt(1, 3);
    return shiftDraft(randomDecimal(0, m === 1 ? 0 : 9, randomInt(1, 3)), -m);
  }
  const type = randomInt(0, 2);
  if (type === 0) return twoShiftsDraft();
  const m = pick([1, 2, 3, -1, -2, -3]);
  const a = randomDecimal(0, type === 1 ? (m > 0 ? 50 : 999) : m > 0 ? 20 : 999, randomInt(1, 3));
  const result = shift(a, m);
  if (places(result) > 5) return powersDraft(level);
  return type === 1 ? missingFactorDraft(a, m, result) : shiftEquationDraft(a, m, result);
}

function twoShiftsDraft(): Draft {
  for (;;) {
    const a = randomDecimal(0, 99, randomInt(1, 3));
    const up = randomInt(1, 3);
    const down = -randomInt(1, 3);
    if (up + down === 0) continue;
    const [m1, m2] = chance(0.5) ? [up, down] : [down, up];
    const b = shift(a, m1);
    const expected = shift(b, m2);
    if (places(b) > 5 || places(expected) > 5) continue;
    const why = (x: string, m: number) => aside(` (${explainShift(x, m).text.toLowerCase()})`);
    return {
      prompt: "Обчисли",
      question: `${a} · ${powerOfTen(m1)} · ${powerOfTen(m2)}`,
      lead: COMMA_LEAD,
      expected,
      explanation: "Виконуємо множення по порядку",
      solution: [
        line(`1) ${a} · ${powerOfTen(m1)} = ${b}`, why(a, m1)),
        line(`2) ${b} · ${powerOfTen(m2)} = ${expected}`, why(b, m2)),
      ],
      hint: "Множ по порядку: на 10, 100… кома праворуч, на 0,1; 0,01… — ліворуч",
      diagnose: diagnoseShift(a, m1 + m2),
    };
  }
}

function missingFactorDraft(a: string, m: number, result: string): Draft {
  const expected = powerOfTen(m);
  const question = `${a} · ? = ${result}`;
  return {
    prompt: "Знайди пропущений множник",
    question,
    lead: COMMA_LEAD,
    prefix: "? =",
    expected,
    record: question.replace("?", expected),
    explanation:
      `Кома в числі ${a} перенеслася на ${digitsText(Math.abs(m))} ${m > 0 ? "праворуч" : "ліворуч"} — ` +
      `отже, число помножили на ${expected}`,
    solution: [line(`${a} · ${expected} = ${result}`)],
    hint: "На скільки цифр і в який бік перенеслася кома?",
    diagnose: (answer) =>
      differsByComma(answer, expected, 5) ? "Порахуй, на скільки цифр і в який бік перенеслася кома" : undefined,
  };
}

function shiftEquationDraft(x: string, m: number, result: string): Draft {
  const question = `x · ${powerOfTen(m)} = ${result}`;
  return {
    prompt: "Розв’яжи рівняння",
    question,
    lead: COMMA_LEAD,
    prefix: "x =",
    expected: x,
    record: `${question};  x = ${x}`,
    explanation:
      `Після множення на ${powerOfTen(m)} кома перенеслася ${m > 0 ? "праворуч" : "ліворуч"} на ${digitsText(Math.abs(m))}. ` +
      `Щоб знайти x, перенесемо кому в числі ${result} назад — ${m > 0 ? "ліворуч" : "праворуч"}`,
    solution: [line(`x = ${x}`), line(`Перевірка: ${x} · ${powerOfTen(m)} = ${result}`)],
    hint: "Перенеси кому в обернений бік",
    diagnose: (answer) =>
      differsByComma(answer, x, 5)
        ? "Перенеси кому в обернений бік: якщо множили на 100, кома перенеслася праворуч на 2 цифри"
        : undefined,
  };
}

/* ---------- множення двох чисел ---------- */

function productLines(a: string, b: string): SolutionLine[] {
  const k = places(a) + places(b);
  const result = multiply(a, b);
  const full = padPlaces(result, k);
  const lines = [line(<ProductColumn a={a} b={b} />)];
  if (full !== result) lines.push(line(`${full} = ${result} `, aside("(нулі в кінці дробової частини відкидаємо)")));
  return lines;
}

function explainProduct(a: string, b: string): string {
  const [ka, kb] = [places(a), places(b)];
  const k = ka + kb;
  const product = withoutComma(a) * withoutComma(b);
  return (
    `Множимо, не зважаючи на ${ka && kb ? "коми" : "кому"}: ${withoutComma(a)} · ${withoutComma(b)} = ${product}. ` +
    (ka && kb
      ? `Після коми в множниках разом ${ka} + ${kb} = ${k} ${k < 5 ? "цифри" : "цифр"}`
      : `У десятковому дробі ${digitsText(k)} після коми`) +
    ` — відділяємо комою ${digitsText(k)} справа` +
    (String(product).length <= k ? "; цифр не вистачає — пишемо нулі зліва" : "")
  );
}

const CHECK_BOTH = "Перевір кому: відділи справа стільки цифр, скільки їх після коми в обох множниках разом";
const CHECK_ONE = "Перевір кому: відділи справа стільки цифр, скільки їх після коми в десятковому дробі";
const diagnoseComma = (expected: string, message: string) => (answer: string) =>
  differsByComma(answer, expected, 5) ? message : undefined;

function productDraft([a, b]: [string, string], natural = false): Draft {
  const expected = multiply(a, b);
  return {
    prompt: "Обчисли",
    question: `${a} · ${b}`,
    lead: PLACES_LEAD,
    expected,
    explanation: explainProduct(a, b),
    solution: productLines(a, b),
    hint: natural
      ? "Перемнож, не зважаючи на кому, і відділи справа стільки цифр, скільки їх після коми в дробі"
      : "Перемнож, не зважаючи на коми; після коми в результаті — стільки цифр, скільки в обох множниках разом",
    diagnose: diagnoseComma(expected, places(a) && places(b) ? CHECK_BOTH : CHECK_ONE),
  };
}

/** Три множники, два з яких дають зручний добуток: 0,25 · 3,7 · 4. */
function convenientDraft(pairs: [string, string][], other: string): Draft {
  const [x, y] = pick(pairs);
  const product = multiply(x, y);
  const order = pick([[x, other, y], [y, other, x], [other, x, y].sort(() => Math.random() - 0.5)]);
  // Частіше ставимо зручну пару не поруч.
  if (order[1] !== other && chance(0.7)) return convenientDraft(pairs, other);
  const question = order.join(" · ");
  const expected = multiply(other, product);
  const m = [-2, -1, 1, 2].find((power) => powerOfTen(power) === product);
  return {
    prompt: "Обчисли зручним способом",
    question,
    lead: "Пошукай зручну пару множників",
    expected,
    explanation: `Переставимо множники так, щоб спершу перемножити зручну пару: ${x} · ${y} = ${product}`,
    solution: [
      line(`${question} = (${x} · ${y}) · ${other} = ${product} · ${other} = ${expected}`),
      ...(m ? [note(explainShift(other, m).text)] : []),
    ],
    hint: `Знайди два множники, добуток яких дорівнює ${product === "1" ? "1" : "1, 10 або 0,1"}`,
    diagnose: diagnoseComma(expected, CHECK_BOTH),
  };
}

function naturalDraft(level: Level): Draft {
  if (level === 1) return productDraft(swapSometimes(randomDecimal(0, 9, 1), String(randomInt(2, 9))), true);
  if (level === 2) {
    const a = chance(0.6) ? randomDecimal(0, 30, 2) : randomDecimal(10, 99, 1);
    return productDraft(swapSometimes(a, String(randomInt(3, 9))), true);
  }
  if (level === 3) {
    if (!chance(0.4)) {
      const a = randomDecimal(0, 30, randomInt(1, 3));
      return productDraft(swapSometimes(a, String(randomInt(12, 99))), true);
    }
    // у добутку з'являються зайві нулі
    const [fraction, n] = pick<[string, number]>([
      ["125", 8], ["375", 8], ["625", 8], ["875", 8], ["25", 4], ["75", 4], ["5", randomInt(1, 4) * 2],
      ["2", 5], ["4", 5], ["6", 5], ["8", 5], ["04", 25], ["08", 25], ["12", 25], ["05", 20], ["35", 20], ["45", 20],
    ]);
    return productDraft(swapSometimes(`${randomInt(0, 9)},${fraction}`, String(n)), true);
  }
  if (chance(0.5)) return productDraft(swapSometimes(randomDecimal(0, 99, 3), String(randomInt(13, 99))), true);
  return convenientDraft(
    [["4", "0,25"], ["8", "0,125"], ["2", "0,5"], ["5", "0,2"], ["4", "2,5"], ["8", "1,25"], ["20", "0,05"], ["25", "0,04"], ["50", "0,02"]],
    randomDecimal(0, 40, randomInt(1, 2)),
  );
}

function powerDraft(): Draft {
  const n = chance(0.65) ? 2 : 3;
  const base =
    n === 2
      ? pick([`0,${randomInt(1, 9)}`, `1,${randomInt(1, 9)}`, `0,0${randomInt(1, 9)}`, "1,5", "2,5", "0,12", "0,15", "0,25"])
      : pick([`0,${randomInt(1, 5)}`, "1,1", "1,2", "0,1", "1,5"]);
  const power = `${base}${n === 2 ? "²" : "³"}`;
  const expanded = Array(n).fill(base).join(" · ");
  const k = places(base) * n;
  const solution: SolutionLine[] = [];
  let expected = base;
  for (let i = 1; i < n; i++) {
    const next = multiply(expected, base);
    if (withoutComma(base) > 9 || withoutComma(expected) > 9) solution.push(...productLines(expected, base));
    solution.push(line(`${n === 3 ? `${i}) ` : ""}${expected} · ${base} = ${next}`));
    expected = next;
  }
  return {
    prompt: "Обчисли",
    question: power,
    lead: PLACES_LEAD,
    expected,
    explanation:
      `Степінь — це добуток однакових множників: ${power} = ${expanded}. ` +
      `Після коми в результаті ${k} ${k < 5 ? "цифри" : "цифр"}`,
    solution,
    hint: `${power} = ${expanded}`,
    diagnose: (answer) =>
      answer === multiply(base, String(n))
        ? `Степінь — це не множення на показник: ${power} = ${expanded}`
        : diagnoseComma(expected, CHECK_BOTH)(answer),
  };
}

function decimalsDraft(level: Level): Draft {
  if (level === 1) {
    const a = `0,${randomInt(1, 9)}`;
    return productDraft(swapSometimes(a, `${chance(0.75) ? "0," : "0,0"}${randomInt(1, 9)}`));
  }
  if (level === 2) {
    const a = randomDecimal(1, 9, 1);
    return productDraft(swapSometimes(a, chance(0.5) ? `0,${randomInt(1, 9)}` : randomDecimal(1, 9, 1)));
  }
  /** Два випадкові дроби, у яких разом стільки цифр після коми, скільки треба. */
  const randomPair = (max: number, minPlaces: number, maxPlaces: number, suits: (k: number) => boolean) => {
    for (;;) {
      const a = randomDecimal(0, max, randomInt(minPlaces, maxPlaces));
      const b = randomDecimal(1, 9, randomInt(1, 2));
      if (suits(places(a) + places(b))) return productDraft(swapSometimes(a, b));
    }
  };
  if (level === 3) {
    if (!chance(0.4)) return randomPair(20, 1, 2, (k) => k >= 3);
    const a = pick(["0,25", "0,75", "0,5", "0,05", "0,15", "0,35", "0,45", "0,125"]);
    const b = pick(["0,04", "0,02", "0,4", "0,2", "0,08", "0,06", "0,8", "0,6"]);
    return productDraft(swapSometimes(a, b));
  }
  const t = Math.random();
  if (t < 0.35) return powerDraft();
  if (t < 0.7) {
    return convenientDraft(
      [["2,5", "0,4"], ["0,5", "0,2"], ["1,25", "0,8"], ["0,25", "0,4"], ["2,5", "0,04"], ["12,5", "0,08"], ["0,125", "0,8"], ["0,2", "0,5"], ["0,25", "0,04"]],
      randomDecimal(0, 40, randomInt(1, 2)),
    );
  }
  return randomPair(30, 2, 3, (k) => k <= 5);
}

/* ---------- тренажер ---------- */

const DRAFTS: Record<string, (level: Level) => Draft> = { pow: powersDraft, nat: naturalDraft, dec: decimalsDraft };

const trainer: Trainer = {
  storageKey: "mnozh-dec-v1",
  grade: 5,
  subject: "математика",
  title: "Множення десяткових дробів",
  intro:
    "Множення на 10, 100, 1000 і на 0,1; 0,01; 0,001, множення на натуральне число і десяткових дробів між собою. " +
    "Кому вводь кнопкою «,» або клавішею з крапкою чи комою, Enter — перевірити.",
  modes: [
    { id: "pow", label: "На 10, 100 і на 0,1; 0,01" },
    { id: "nat", label: "На натуральне число" },
    { id: "dec", label: "Дріб на дріб" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "pow",
  examples: {
    1: "3,45 · 10 = 34,5; 0,3 · 2; 0,2 · 0,3",
    2: "456,7 · 0,01; 2,45 · 6; 1,2 · 0,3; 2,5 · 1,4",
    3: "0,03 · 1000 = 30; 4,5 · 0,001; 3,07 · 25; 0,25 · 0,04",
    4: "0,0375 · 100 · 0,1; 47,5 · ? = 4750; 12,036 · 45; 1,2²; 0,25 · 3,7 · 4",
  },
  rules: (
    <>
      <div className="f">Множення на 10, 100, 1000: кому переносимо <b>праворуч</b> на стільки цифр, скільки нулів: 3,456 · 100 = 345,6. Якщо цифр не вистачає — дописуємо нулі: 0,7 · 100 = 70.</div>
      <div className="f">Множення на 0,1; 0,01; 0,001: кому переносимо <b>ліворуч</b> на 1, 2, 3 цифри: 45,6 · 0,01 = 0,456; &nbsp;3,2 · 0,001 = 0,0032.</div>
      <div className="f">Щоб помножити десяткові дроби, перемнож їх <b>як натуральні числа, не зважаючи на коми</b>, а потім відділи комою справа стільки цифр, скільки їх після коми в обох множниках разом: 1,2 · 0,03 → 12 · 3 = 36 → 0,036.</div>
      <p className="note">Стовпчиком множники пишуть, вирівнюючи <b>за останньою цифрою</b>, а не за комою. Нулі в кінці дробової частини відкидають: 14,70 = 14,7. Зручні пари: 0,25 · 4 = 1; 0,5 · 2 = 1; 0,2 · 5 = 1; 0,125 · 8 = 1; 2,5 · 0,4 = 1.</p>
    </>
  ),
  generate(level, mode) {
    const { lead, ...draft } = DRAFTS[mode === "all" ? pick(["pow", "nat", "dec"]) : mode]!(level);
    return decimalTask(draft, {
      lead,
      placeholder: "десятковий дріб",
      invalid: "Запиши десятковий дріб через кому, наприклад 3,25",
    });
  },
  recordToMarkup: plainToMarkup,
};

export default trainer;
