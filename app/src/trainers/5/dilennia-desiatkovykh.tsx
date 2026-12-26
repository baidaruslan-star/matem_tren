import { DivisionCorner, longDivision } from "../core/ColumnMath";
import { differsByComma, digitsText, divide, multiply, padPlaces, places, powerOfTen, randomDecimal, shift, withoutComma } from "../core/decimals";
import { decimalTask, plainToMarkup, type DecimalDraft } from "../core/decimalTask";
import { chance, pick, randomInt } from "../core/random";
import { aside, line, note, type SolutionLine } from "../core/solution";
import type { Level, Trainer } from "../core/types";

type Draft = DecimalDraft & { lead: string };
const COMMA_LEAD = "Куди і на скільки цифр переноситься кома?";
const EQUATION_LEAD = "Який компонент невідомий?";

/* ---------- ділення на 10, 100 і на 0,1; 0,01 ---------- */

/** Перенесення коми при діленні на 10^m: пояснення і запис. */
function explainShift(a: string, m: number) {
  const n = Math.abs(m);
  const [whole, fraction = ""] = a.split(",") as [string, string?];
  let padded = "";
  if (m < 0 && fraction.length < n) padded = padPlaces(a, n);
  if (m > 0 && whole.length <= n) padded = whole.padStart(n + 1, "0") + (fraction && `,${fraction}`);
  return {
    text:
      (m > 0
        ? `Ділимо на ${powerOfTen(m)} — переносимо кому на ${digitsText(n)} ліворуч`
        : `Ділимо на ${powerOfTen(m)} — це те саме, що множимо на ${powerOfTen(-m)}: кому переносимо на ${digitsText(n)} праворуч`) +
      (padded && "; цифр не вистачає — дописуємо нулі"),
    steps: `${padded && `${a} = ${padded} → `}${shift(a, -m)}`,
  };
}

const diagnoseShift = (a: string, m: number) => (answer: string) => {
  if (m && answer === shift(a, m)) {
    return "Не той напрямок: при діленні на 10, 100, 1000 кома переноситься ліворуч, а при діленні на 0,1; 0,01; 0,001 — праворуч";
  }
  return differsByComma(answer, shift(a, -m), 5)
    ? "Перенеси кому на стільки цифр, скільки нулів у 10, 100, 1000 (або скільки знаків після коми в 0,1; 0,01; 0,001)"
    : undefined;
};

function shiftDraft(a: string, m: number): Draft {
  const power = powerOfTen(m);
  const question = `${a} : ${power}`;
  const { text, steps } = explainShift(a, m);
  const expected = shift(a, -m);
  return {
    prompt: "Обчисли",
    question,
    lead: COMMA_LEAD,
    expected,
    explanation: text,
    solution: [line(steps), line(`${question} = ${expected}`)],
    hint: `На ${power} — кому ${m > 0 ? "ліворуч" : "праворуч"} на ${digitsText(Math.abs(m))}`,
    diagnose: diagnoseShift(a, m),
  };
}

/** Ділене не може бути нулем: у «0 : ? = 0» підходить будь-який дільник. */
function nonZeroDecimal(max: number, decimals: number): string {
  const n = randomDecimal(0, max, decimals);
  return withoutComma(n) ? n : nonZeroDecimal(max, decimals);
}

function powersDraft(level: Level): Draft {
  if (level === 1) {
    const m = randomInt(1, 3);
    return shiftDraft(randomDecimal(10 ** m, 10 ** (m + 1) - 1, randomInt(0, 2)), m);
  }
  if (level === 2) {
    const m = randomInt(1, 3);
    return shiftDraft(randomDecimal(0, 30, randomInt(m, 3)), -m);
  }
  if (level === 3) {
    if (chance(0.5)) {
      const m = randomInt(2, 3);
      return shiftDraft(nonZeroDecimal(9 * 10 ** (m - 2) + 9, randomInt(0, 2)), m);
    }
    const m = randomInt(1, 3);
    return shiftDraft(nonZeroDecimal(30, randomInt(0, m - 1)), -m);
  }
  const type = randomInt(0, 2);
  if (type === 0) return shiftAndMultiplyDraft();
  if (type === 1) {
    const m = pick([1, 2, 3, -1, -2, -3]);
    const a = nonZeroDecimal(m > 0 ? 999 : 30, randomInt(0, 2));
    return places(shift(a, -m)) > 5 ? powersDraft(level) : missingDivisorDraft(a, m);
  }
  const m = pick([1, 2, 3, -1, -2]);
  const quotient = randomDecimal(0, m > 0 ? 30 : 999, randomInt(1, 3));
  const x = shift(quotient, m);
  if (places(x) > 5) return powersDraft(level);
  const power = powerOfTen(m);
  return {
    ...unknownDividend(x, power, quotient),
    solution: [line(`x = ${quotient} · ${power} = ${x}`), note(`Перевірка: ${x} : ${power} = ${quotient}`)],
    diagnose: diagnoseEquation(x, shift(quotient, -m), DIVIDEND_RULE),
  };
}

/** Ділення на 10^m і множення на 10^n в одному виразі. */
function shiftAndMultiplyDraft(): Draft {
  for (;;) {
    const a = nonZeroDecimal(999, randomInt(0, 3));
    const m = randomInt(1, 3);
    const n = randomInt(1, 3);
    if (m === n) continue;
    const divideFirst = chance(0.5);
    const division = { sign: ":", power: powerOfTen(m), shift: -m, side: `ліворуч на ${digitsText(m)}` };
    const product = { sign: "·", power: powerOfTen(n), shift: n, side: `праворуч на ${digitsText(n)}` };
    const [first, second] = divideFirst ? [division, product] : [product, division];
    const b = shift(a, first.shift);
    const expected = shift(b, second.shift);
    if (places(b) > 5 || places(expected) > 5) continue;
    return {
      prompt: "Обчисли",
      question: `${a} ${first.sign} ${first.power} ${second.sign} ${second.power}`,
      lead: COMMA_LEAD,
      expected,
      explanation: "Дії виконуємо по порядку",
      solution: [
        line(`1) ${a} ${first.sign} ${first.power} = ${b} `, aside(`(кома ${first.side})`)),
        line(`2) ${b} ${second.sign} ${second.power} = ${expected} `, aside(`(кома ${second.side})`)),
      ],
      hint: "Множення на 10, 100 — кома праворуч, ділення — ліворуч",
      diagnose: diagnoseShift(a, m - n),
    };
  }
}

function missingDivisorDraft(a: string, m: number): Draft {
  const expected = powerOfTen(m);
  const quotient = shift(a, -m);
  const question = `${a} : ? = ${quotient}`;
  return {
    prompt: "Знайди пропущений дільник",
    question,
    lead: COMMA_LEAD,
    prefix: "? =",
    expected,
    record: question.replace("?", expected),
    explanation:
      `Кома в числі ${a} перенеслася на ${digitsText(Math.abs(m))} ${m > 0 ? "ліворуч" : "праворуч"} — ` +
      `отже, ділили на ${expected}`,
    solution: [line(`${a} : ${expected} = ${quotient}`)],
    hint: "На скільки цифр і в який бік перенеслася кома?",
    diagnose: (answer) =>
      differsByComma(answer, expected, 5) ? "Порахуй, на скільки цифр і в який бік перенеслася кома" : undefined,
  };
}

/* ---------- ділення двох чисел ---------- */

/** Пояснення і кроки ділення a : b (b — натуральне число або десятковий дріб). */
function explainDivision(a: string, b: string): { explanation: string; solution: SolutionLine[] } {
  const kb = places(b);
  const dividend = shift(a, kb);
  const divisor = withoutComma(b);
  const { padded, quotient } = longDivision(kb ? dividend : a, divisor);
  const dividendText = kb ? dividend : a;
  const whole = Number(dividendText.split(",")[0]);

  const remarks = [
    kb
      ? `Ділимо ${dividend} на натуральне число ${divisor}`
      : "Ділимо, як натуральні числа; кому в частці ставимо, щойно закінчилося ділення цілої частини",
  ];
  if (whole < divisor && places(quotient)) remarks.push(`ціла частина ${whole} менша від ${divisor} — у частці 0 цілих`);
  if (padded !== dividendText) {
    const zeros = places(padded) - places(dividendText);
    remarks.push(`допишемо ${zeros === 1 ? "нуль" : "нулі"} в кінці діленого: ${dividendText} = ${padded}`);
  }
  if (/[1-9]0+[1-9]/.test(quotient.replace(",", "")) || (/,0/.test(quotient) && whole >= divisor)) {
    remarks.push("коли неповне ділене менше від дільника, у частці пишемо 0");
  }
  const calculation = [
    line(<DivisionCorner dividend={dividendText} divisor={divisor} />),
    line(`${a} : ${b} = ${divide(a, b)}`),
  ];
  if (!kb) return { explanation: remarks.join("; "), solution: calculation };
  return {
    explanation:
      `Дільник ${b} — десятковий дріб. Переносимо кому в діленому і дільнику праворуч на ${digitsText(kb)} ` +
      `(стільки цифр після коми в дільнику)${places(a) < kb ? "; цифр не вистачає — дописуємо нулі" : ""}`,
    solution: [line(`${a} : ${b} = ${dividend} : ${divisor}`), note(remarks.join("; ")), ...calculation],
  };
}

const withoutLeadingZeros = (t: string) => t.replace(",", "").replace(/^0+/, "");

/** Чи пропустив учень нуль у частці: 1,4 замість 1,04. */
function missedZero(answer: string, expected: string): boolean {
  const digits = expected.replace(",", "");
  return [...digits].some(
    (digit, i) =>
      i > 0 && digit === "0" && withoutLeadingZeros(answer) === withoutLeadingZeros(digits.slice(0, i) + digits.slice(i + 1)),
  );
}

function divisionDraft(a: string, b: string): Draft {
  const natural = !places(b);
  const expected = divide(a, b)!;
  return {
    prompt: "Обчисли",
    question: `${a} : ${b}`,
    lead: "",
    expected,
    ...explainDivision(a, b),
    hint: natural
      ? "Ділимо, як натуральні числа; кому ставимо, коли закінчилося ділення цілої частини"
      : `Перенеси кому в діленому і дільнику праворуч на ${digitsText(places(b))}`,
    diagnose(answer) {
      if (differsByComma(answer, expected, 5)) {
        return natural
          ? "Перевір кому: в частці її ставимо, щойно закінчилося ділення цілої частини"
          : `Перевір кому: в діленому і дільнику її переносимо праворуч на однакову кількість цифр — ${digitsText(places(b))}`;
      }
      return missedZero(answer, expected)
        ? "Не пропусти нуль у частці: якщо неповне ділене менше від дільника, у частці пишемо 0"
        : undefined;
    },
  };
}

/** Ділення, складене від готової частки. */
const fromQuotient = (quotient: string, divisor: number) =>
  divisionDraft(multiply(quotient, String(divisor)), String(divisor));

/* ---------- рівняння ---------- */

const FACTOR_RULE = "Невідомий множник: добуток ділимо на відомий множник";
const DIVIDEND_RULE = "Невідоме ділене: частку множимо на дільник";
const DIVISOR_RULE = "Невідомий дільник: ділене ділимо на частку";

/** mistake — відповідь, коли обрали не ту дію. */
const diagnoseEquation = (x: string, mistake: string | null, rule: string) => (answer: string) => {
  if (answer === mistake) return rule;
  return differsByComma(answer, x, 5) ? "Перевір кому в частці" : undefined;
};

function equation(question: string, x: string, rule: string, hint: string): Draft {
  return {
    prompt: "Розв’яжи рівняння",
    question,
    lead: EQUATION_LEAD,
    prefix: "x =",
    expected: x,
    record: `${question};  x = ${x}`,
    explanation: rule,
    solution: [],
    hint,
  };
}

const unknownDividend = (x: string, divisor: string, quotient: string) =>
  equation(`x : ${divisor} = ${quotient}`, x, DIVIDEND_RULE, "Невідоме ділене = частка · дільник");

/** Корінь знаходимо діленням a : b. */
function solvedByDivision(draft: Draft, a: string, b: string, check: string): Draft {
  const { explanation, solution } = explainDivision(a, b);
  return {
    ...draft,
    solution: [line(`x = ${a} : ${b}`), note(explanation), ...solution, note(`Перевірка: ${check}`)],
    diagnose: diagnoseEquation(draft.expected, multiply(a, b), draft.explanation),
  };
}

function unknownFactor(x: string, factor: string, factorFirst: boolean): Draft {
  const product = multiply(x, factor);
  const question = factorFirst ? `${factor} · x = ${product}` : `x · ${factor} = ${product}`;
  return solvedByDivision(
    equation(question, x, FACTOR_RULE, "Невідомий множник = добуток : відомий множник"),
    product,
    factor,
    `${x} · ${factor} = ${product}`,
  );
}

function unknownDivisor(x: string, quotient: string): Draft {
  const dividend = multiply(x, quotient);
  return solvedByDivision(
    equation(`${dividend} : x = ${quotient}`, x, DIVISOR_RULE, "Невідомий дільник = ділене : частка"),
    dividend,
    quotient,
    `${dividend} : ${x} = ${quotient}`,
  );
}

/* ---------- на натуральне число ---------- */

function naturalDraft(level: Level): Draft {
  if (level === 1) {
    // кожна цифра ділиться без остачі
    const n = randomInt(2, 4);
    const max = Math.floor(9 / n);
    const whole = randomInt(0, max);
    return fromQuotient(`${whole},${randomInt(1, max)}`, n);
  }
  if (level === 2) {
    if (chance(0.35)) {
      const n = randomInt(3, 9);
      return fromQuotient(`0,${randomInt(1, 9)}${randomInt(1, 9)}`, n);
    }
    const quotient = randomDecimal(1, 9, randomInt(1, 2));
    return fromQuotient(quotient, randomInt(3, 9));
  }
  const type = randomInt(0, 2);
  /** Ділене, у якому після коми менше цифр, ніж у частці: треба дописувати нулі. */
  const withExtraZeros = (divisors: number[], max: number, suits: (a: string, quotient: string) => boolean) => {
    for (;;) {
      const n = pick(divisors);
      const quotient = randomDecimal(0, max, randomInt(1, 3));
      const a = multiply(quotient, String(n));
      if (suits(a, quotient)) return divisionDraft(a, String(n));
    }
  };
  if (level === 3) {
    if (type === 0) {
      const quotient = `${randomInt(1, 9)},0${randomInt(1, 9)}`;
      return fromQuotient(quotient, randomInt(2, 9));
    }
    if (type === 1) return withExtraZeros([2, 4, 5, 8], 12, (a, quotient) => places(a) < places(quotient));
    const quotient = randomDecimal(0, 5, 1);
    return fromQuotient(quotient, randomInt(11, 35));
  }
  if (type === 0) {
    const quotient = randomDecimal(0, 9, 2);
    return fromQuotient(quotient, randomInt(12, 49));
  }
  if (type === 1) return withExtraZeros([8, 16, 25, 40, 32, 125, 20, 50], 20, (a) => !places(a));
  const factor = String(randomInt(3, 19));
  const x = randomDecimal(0, 9, randomInt(1, 2));
  return unknownFactor(x, factor, chance(0.5));
}

/* ---------- на десятковий дріб ---------- */

function decimalsDraft(level: Level): Draft {
  if (level === 1) {
    const divisor = `${chance(0.75) ? "0," : "0,0"}${randomInt(1, 9)}`;
    return divisionDraft(multiply(String(randomInt(2, 9)), divisor), divisor);
  }
  if (level === 2) {
    const divisor = chance(0.5) ? `0,${randomInt(2, 9)}` : randomDecimal(1, 3, 1);
    const quotient = chance(0.5) ? String(randomInt(2, 9)) : randomDecimal(0, 9, 1);
    return divisionDraft(multiply(quotient, divisor), divisor);
  }
  if (level === 3) {
    for (let attempt = 0; ; attempt++) {
      const divisor = pick(["0,25", "0,15", "0,04", "0,24", "0,35", "0,12", "0,08", "0,05", "0,45", "0,75", "1,25", "0,16"]);
      const quotient = chance(0.6) ? String(randomInt(2, 40)) : randomDecimal(0, 9, 1);
      const a = multiply(quotient, divisor);
      // бажано, щоб у діленому бракувало цифр після коми
      if (places(a) < places(divisor) || attempt > 8) return divisionDraft(a, divisor);
    }
  }
  const type = randomInt(0, 2);
  if (type === 0) {
    const divisor = randomDecimal(1, 9, 1);
    return divisionDraft(multiply(randomDecimal(0, 9, 2), divisor), divisor);
  }
  const d = chance(0.5) ? `0,${randomInt(2, 9)}` : randomDecimal(1, 5, 1);
  const x = chance(0.5) ? randomDecimal(0, 9, 1) : String(randomInt(2, 30));
  if (type === 1) return unknownFactor(x, d, chance(0.5));
  if (chance(0.5)) return unknownDivisor(x, d);
  const dividend = multiply(x, d);
  return {
    ...unknownDividend(dividend, d, x),
    solution: [line(`x = ${x} · ${d} = ${dividend}`), note(`Перевірка: ${dividend} : ${d} = ${x}`)],
    diagnose: diagnoseEquation(dividend, divide(x, d), DIVIDEND_RULE),
  };
}

/* ---------- тренажер ---------- */

const DRAFTS: Record<string, (level: Level) => Draft> = { pow: powersDraft, nat: naturalDraft, dec: decimalsDraft };

const trainer: Trainer = {
  storageKey: "dil-dec-v1",
  grade: 5,
  subject: "математика",
  title: "Ділення десяткових дробів",
  intro:
    "Ділення на 10, 100, 1000 і на 0,1; 0,01; 0,001, ділення на натуральне число і на десятковий дріб. " +
    "Кому вводь кнопкою «,» або клавішею з крапкою чи комою, Enter — перевірити.",
  modes: [
    { id: "pow", label: "На 10, 100 і на 0,1; 0,01" },
    { id: "nat", label: "На натуральне число" },
    { id: "dec", label: "На десятковий дріб" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "pow",
  examples: {
    1: "345,6 : 100; 8,4 : 4; 2,4 : 0,6",
    2: "3,45 : 0,01; 9,12 : 4; 2,94 : 7; 1,44 : 1,2",
    3: "4,5 : 100 = 0,045; 0,3 : 0,001; 6,24 : 6 = 1,04; 7 : 4; 3 : 0,25",
    4: "47,5 : ? = 0,475; $x$ : 100 = 2,5; 76,56 : 24; 27 : 8; 12,312 : 2,4; $x$ · 0,3 = 1,2",
  },
  rules: (
    <>
      <div className="f">Ділення на 10, 100, 1000: кому переносимо <b>ліворуч</b> на стільки цифр, скільки нулів: 345,6 : 100 = 3,456. Ділення на 0,1; 0,01; 0,001 — те саме, що множення на 10, 100, 1000: кома <b>праворуч</b>: 4,5 : 0,01 = 450.</div>
      <div className="f">Ділення на натуральне число: ділимо, як натуральні числа, і ставимо кому в частці, <b>щойно закінчилося ділення цілої частини</b>. Якщо ціла частина менша від дільника, у частці пишемо 0 цілих: 2,94 : 7 = 0,42. Остача не нуль — дописуємо нулі: 7 : 4 = 7,00 : 4 = 1,75.</div>
      <div className="f">Ділення на десятковий дріб: переносимо кому в діленому і дільнику <b>праворуч на стільки цифр, скільки їх після коми в дільнику</b>, і ділимо на натуральне число: 1,44 : 0,12 = 144 : 12 = 12.</div>
      <p className="note">Якщо неповне ділене менше від дільника, у частці пишемо 0: 6,24 : 6 = 1,04. Рівняння: невідомий множник = добуток : відомий множник; невідоме ділене = частка · дільник; невідомий дільник = ділене : частка.</p>
    </>
  ),
  generate(level, mode) {
    const id = mode === "all" ? pick(["pow", "nat", "dec"]) : mode;
    const { lead, ...draft } = DRAFTS[id]!(level);
    return decimalTask(draft, {
      lead: lead || (id === "dec" ? "Спершу зроби дільник натуральним числом" : "Де поставити кому в частці?"),
      placeholder: "десятковий дріб",
      invalid: "Запиши десятковий дріб через кому, наприклад 3,25",
    });
  },
  recordToMarkup: plainToMarkup,
};

export default trainer;
