import type { ReactElement } from "react";
import { Formula } from "../../components/Formula";
import { shuffledIndexes } from "../../lib/shuffle";
import { add, compare, differsByComma, divide, multiply, normalize, places, shift, subtract } from "../core/decimals";
import { decimalTask, plainToMarkup, type DecimalDraft } from "../core/decimalTask";
import { percentOf, percentToDecimal, randomBase, storyDraft, storyFields } from "../core/percent";
import { plural } from "../core/plural";
import { pick, randomInt } from "../core/random";
import { line, note } from "../core/solution";
import type { Level, Trainer } from "../core/types";

const cells = (n: number) => plural(n, ["клітинку", "клітинки", "клітинок"]);
const pages = (n: string) => plural(n, ["сторінку", "сторінки", "сторінок"]);
const pupils = (n: string) => plural(n, ["учень", "учні", "учнів"]);

type Draft = DecimalDraft & { lead: string };
const IDEA_LEAD = "1% — це сота частина";
const FIND_LEAD = "Запиши відсотки десятковим дробом";
const STORY_LEAD = "Що треба знайти? Від якого числа беремо відсотки?";

const CHECK_COMMA = "Перевір, де стоїть кома";
/** Доповнює пояснення помилок загальною порадою про кому. */
const orComma = (expected: string, diagnose?: DecimalDraft["diagnose"], message = CHECK_COMMA) => (answer: string) =>
  diagnose?.(answer) ?? (differsByComma(answer, expected, 4) ? message : undefined);

/* ---------- поняття про відсоток ---------- */

function Grid({ columns, filled }: { columns: number; filled: boolean[] }): ReactElement {
  const label = `Фігура з ${filled.length} клітинок, зафарбовано ${filled.filter(Boolean).length}`;
  return (
    <div className="grid" style={{ gridTemplateColumns: `repeat(${columns},1fr)` }} role="img" aria-label={label}>
      {filled.map((on, i) => <i className={on ? "on" : undefined} key={i} />)}
    </div>
  );
}

function gridDraft(level: Level): Draft {
  const simple = level === 1;
  const [columns, rows] = simple ? [10, 10] : pick<[number, number]>([[5, 4], [5, 5], [5, 2], [10, 5], [4, 5]]);
  const total = columns * rows;
  const count = simple ? randomInt(3, 97) : randomInt(1, total - 1);
  const each = divide("100", String(total))!;
  const expected = multiply(String(count), each);
  const order = simple ? null : shuffledIndexes(total);
  const filled = Array.from({ length: total }, (_, i) => (order ? order[i]! : i) < count);
  return {
    prompt: `Скільки відсотків ${simple ? "квадрата" : "прямокутника"} зафарбовано?`,
    question: `${simple ? "Квадрат" : "Прямокутник"} поділено на ${total} рівних клітинок`,
    layout: "picture",
    picture: <Grid columns={columns} filled={filled} />,
    lead: "Ціла фігура — це 100%",
    prefix: "",
    suffix: "%",
    expected,
    record: `зафарбовано ${cells(count)} ${simple ? "зі" : "із"} ${total} → ${expected}%`,
    explanation: simple
      ? "Уся фігура — 100%, кожна клітинка — 1 сота частина, тобто 1%"
      : `Уся фігура — 100%. Клітинок ${total}, тому одна клітинка — 100% : ${total} = ${each}%`,
    solution: [line(`Зафарбовано ${cells(count)}: ${simple ? `${count}/100` : `${count} · ${each}%`} = ${expected}%`)],
    hint: simple ? "Одна клітинка зі 100 — це 1%" : `Одна клітинка — це 100% : ${total}`,
    diagnose: orComma(expected),
  };
}

function percentToDecimalDraft(p: string | number): Draft {
  const expected = percentToDecimal(p);
  return {
    prompt: "Запиши відсотки десятковим дробом",
    question: `${p}% = ?`,
    lead: IDEA_LEAD,
    expected,
    record: `${p}% = ${expected}`,
    explanation:
      "1% = 1/100 = 0,01. Щоб записати відсотки десятковим дробом, ділимо число відсотків на 100 — переносимо кому на 2 цифри ліворуч",
    solution: [line(`${p}% = ${p} : 100 = ${expected}`)],
    hint: "Поділи на 100: кома ліворуч на 2 цифри",
    diagnose: orComma(expected, undefined, `${p}% = ${p}/100: ділимо на 100 — кома переноситься на 2 цифри ліворуч`),
  };
}

function decimalToPercentDraft(d: string): Draft {
  const expected = shift(d, 2);
  return {
    prompt: "Запиши у відсотках",
    question: `${d} = ?%`,
    lead: IDEA_LEAD,
    suffix: "%",
    expected,
    record: `${d} = ${expected}%`,
    explanation: "Щоб записати число у відсотках, множимо його на 100 — переносимо кому на 2 цифри праворуч",
    solution: [line(`${d} = ${d} · 100% = ${expected}%`)],
    hint: "Помнож на 100: кома праворуч на 2 цифри",
    diagnose: orComma(expected, undefined, "Щоб записати число у відсотках, множимо його на 100: кома праворуч на 2 цифри"),
  };
}

function fractionToPercentDraft(n: number, d: number, w = 0): Draft {
  const top = w * d + n;
  const quotient = divide(String(top), String(d))!;
  const expected = shift(quotient, 2);
  const number = w ? `${w} ${n}/${d}` : `${n}/${d}`;
  const start = w ? `${number} = ` : "";
  const hundredths = 100 % d === 0;
  return {
    prompt: "Запиши у відсотках",
    question: `${number} = ?%`,
    lead: IDEA_LEAD,
    suffix: "%",
    expected,
    record: `${number} = ${expected}%`,
    explanation: hundredths
      ? `Зведемо дріб до знаменника 100: чисельник і знаменник помножимо на ${100 / d}`
      : "Поділимо чисельник на знаменник, а потім помножимо на 100%",
    solution: [
      line(
        hundredths
          ? `${start}${top}/${d} = ${(top * 100) / d}/100 = ${expected}%`
          : `${w ? `${start}${top}/${d} = ` : ""}${top} : ${d} = ${quotient} = ${expected}%`,
      ),
    ],
    hint: "Зведи дріб до знаменника 100 або поділи чисельник на знаменник",
    diagnose: orComma(expected),
  };
}

function ideaDraft(level: Level): Draft {
  const t = Math.random();
  switch (level) {
    case 1:
      return t < 0.45 ? gridDraft(1) : percentToDecimalDraft(randomInt(11, 99));
    case 2:
      if (t < 0.25) return gridDraft(2);
      if (t < 0.6) return decimalToPercentDraft(pick([`0,${randomInt(10, 99)}`, `0,${randomInt(1, 9)}`, `0,0${randomInt(1, 9)}`]));
      return percentToDecimalDraft(pick([randomInt(1, 9), 100, randomInt(10, 99)]));
    case 3:
      if (t < 0.45) {
        const [n, d] = pick<[number, number]>([
          [1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [9, 10],
          [1, 20], [3, 20], [7, 20], [11, 20], [1, 25], [4, 25], [7, 25], [1, 50], [9, 50], [13, 50],
        ]);
        return fractionToPercentDraft(n, d);
      }
      if (t < 0.75) {
        return percentToDecimalDraft(pick([randomInt(101, 250), randomInt(1, 9) * 100, randomInt(1, 9) * 10 + 5]));
      }
      return decimalToPercentDraft(
        pick([`${randomInt(1, 3)},${randomInt(1, 9)}`, `${randomInt(1, 3)},${randomInt(10, 99)}`, "1", "2"]),
      );
    case 4:
      if (t < 0.3) {
        const [n, d] = pick<[number, number]>([[1, 8], [3, 8], [5, 8], [7, 8], [1, 40], [3, 40], [1, 16]]);
        return fractionToPercentDraft(n, d);
      }
      if (t < 0.5) {
        const [w, n, d] = pick<[number, number, number]>([
          [1, 1, 4], [1, 1, 2], [2, 1, 5], [1, 3, 4], [1, 1, 20], [3, 1, 2], [1, 7, 10],
        ]);
        return fractionToPercentDraft(n, d, w);
      }
      if (t < 0.75) {
        return percentToDecimalDraft(pick([`${randomInt(1, 9)},${randomInt(1, 9)}`, `${randomInt(10, 99)},5`, `0,${randomInt(1, 9)}`]));
      }
      return decimalToPercentDraft(
        normalize(pick([`0,${randomInt(100, 999)}`, `0,00${randomInt(1, 9)}`, `0,0${randomInt(10, 99)}`])),
      );
  }
}

/* ---------- відсоток від числа ---------- */

/** Помилки в задачі «p% від n». */
const diagnosePercentOf = (n: string, p: string | number) => {
  const d = percentToDecimal(p);
  return (answer: string): string | undefined => {
    if (answer === multiply(n, String(p))) return `Не забудь: ${p}% = ${d}, тобто треба множити на ${d}, а не на ${p}`;
    if (differsByComma(answer, multiply(n, d), 4)) return `Перевір кому: ${p}% = ${d}`;
    if (answer === divide(n, String(p))) return `Відсоток від числа знаходять множенням: ${n} · ${d}`;
    return undefined;
  };
};

/** Відсотки, які легко знайти усно. */
function quickWay(n: string, p: string | number, result: string): string | null {
  switch (Number(p)) {
    case 50: return `50% — це половина: ${n} : 2 = ${result}`;
    case 25: return `25% — це чверть: ${n} : 4 = ${result}`;
    case 10: return `10% — це десята частина: ${n} : 10 = ${result}`;
    case 20: return `20% — це п’ята частина: ${n} : 5 = ${result}`;
    case 100: return `100% — усе число: ${result}`;
    default: return null;
  }
}

function percentOfDraft(n: string, p: string | number): Draft {
  const d = percentToDecimal(p);
  const expected = percentOf(n, p);
  const one = shift(n, -2);
  const quick = quickWay(n, p, expected);
  return {
    prompt: "Знайди відсоток від числа",
    question: `${p}% від ${n}`,
    lead: FIND_LEAD,
    expected,
    explanation: "Запишемо відсотки десятковим дробом і помножимо на нього число",
    solution: [
      line(`${p}% = ${d}; \u00a0${n} · ${d} = ${expected}`),
      note(`Інакше: 1% від ${n} — це ${n} : 100 = ${one}; ${p}% — це ${one} · ${p} = ${expected}`),
      ...(quick ? [note(quick)] : []),
    ],
    hint: `${p}% = ${d}. Помнож число на ${d}`,
    diagnose: diagnosePercentOf(n, p),
  };
}

function findDraft(level: Level): Draft {
  if (level === 1) {
    const p = pick([10, 50, 25, 1, 20, 100] as const);
    const step = { 10: 10, 50: 2, 25: 4, 1: 100, 20: 5, 100: 1 }[p];
    return percentOfDraft(String(step * randomInt(2, p === 1 ? 9 : 40)), p);
  }
  if (level === 2) {
    for (;;) {
      const p = pick([30, 40, 60, 70, 80, 90, 15, 5, 2, 3, 75, 35, 45]);
      const n = randomBase(p, 10, 600);
      if (n && (Number(n) % 10 === 0 || p < 10)) return percentOfDraft(n, p);
    }
  }
  const type = randomInt(0, 2);
  if (level === 3) {
    if (type === 0) {
      for (;;) {
        const p = randomInt(2, 99);
        const n = randomBase(p, 10, 300, 2);
        if (n && places(percentOf(n, p)) > 0) return percentOfDraft(n, p);
      }
    }
    if (type === 1) {
      const p = pick([110, 120, 125, 150, 200, 250, 300]);
      return percentOfDraft(randomBase(p, 4, 200, 1)!, p);
    }
    const p = randomInt(5, 95);
    return percentOfDraft(pick(["8,4", "2,5", "4,8", "12,6", "0,6", "3,2", "7,5", "1,8", "16,4"]), p);
  }
  if (type === 0) {
    const p = pick(["12,5", "0,5", "2,5", "7,5", "1,5", "0,2", "37,5", "0,1"]);
    for (;;) {
      const n = String(randomInt(4, 80) * pick([4, 8, 10, 20]));
      if (places(percentOf(n, p)) <= 2) return percentOfDraft(n, p);
    }
  }
  return type === 1 ? percentOfPercentDraft() : differenceDraft();
}

function percentOfPercentDraft(): Draft {
  for (;;) {
    const n = String(randomInt(1, 20) * 100);
    const p = pick([10, 20, 25, 40, 50, 60, 30]);
    const q = pick([10, 20, 25, 50, 5]);
    const part = percentOf(n, p);
    const expected = percentOf(part, q);
    if (places(expected) > 2) continue;
    return {
      prompt: "Обчисли",
      question: `${q}% від ${p}% від ${n}`,
      lead: IDEA_LEAD,
      expected,
      explanation: `Спершу знайдемо ${p}% від ${n}, потім — ${q}% від результату`,
      solution: [
        line(`1) ${n} · ${percentToDecimal(p)} = ${part}`),
        line(`2) ${part} · ${percentToDecimal(q)} = ${expected}`),
      ],
      hint: `Спершу знайди ${p}% від ${n}`,
      diagnose: orComma(expected),
    };
  }
}

function differenceDraft(): Draft {
  for (;;) {
    const a = String(randomInt(2, 30) * 10);
    const b = String(randomInt(2, 30) * 10);
    const p = randomInt(1, 9) * 5;
    const q = randomInt(1, 9) * 5;
    const x = percentOf(a, p);
    const y = percentOf(b, q);
    const expected = subtract(x, y);
    if (compare(x, y) <= 0 || places(expected) > 2) continue;
    const question = `${p}% від ${a} більше, ніж ${q}% від ${b}, на ?`;
    return {
      prompt: "На скільки більше?",
      question,
      lead: IDEA_LEAD,
      expected,
      record: question.replace("?", expected),
      explanation: "Знайдемо обидва числа і віднімемо",
      solution: [
        line(`1) ${p}% від ${a}: ${a} · ${percentToDecimal(p)} = ${x}`),
        line(`2) ${q}% від ${b}: ${b} · ${percentToDecimal(q)} = ${y}`),
        line(`3) ${x} − ${y} = ${expected}`),
      ],
      hint: "Знайди обидва відсотки, потім віднімай",
      diagnose: orComma(expected),
    };
  }
}

/* ---------- задачі ---------- */

interface Template {
  text: (n: string, p: number) => string;
  unit: string;
  range: [min: number, max: number];
  /** Можливі відсотки, якщо вони не залежать від рівня */
  percents?: number[];
}

const TEMPLATES: Template[] = [
  { text: (n, p) => `У класі ${pupils(n)}, ${p}% з них — дівчата. Скільки дівчат у класі?`, unit: "", range: [20, 40] },
  { text: (n, p) => `Книжка має ${pages(n)}. Оля прочитала ${p}% книжки. Скільки сторінок прочитала Оля?`, unit: "", range: [80, 400] },
  { text: (n, p) => `У саду ростуть ${plural(n, ["дерево", "дерева", "дерев"])}, ${p}% з них — яблуні. Скільки яблунь у саду?`, unit: "", range: [40, 300] },
  {
    text: (n, p) => `Велосипед коштує ${n} грн. Під час розпродажу його ціну знизили на ${p}%. На скільки гривень знизили ціну?`,
    unit: "грн",
    range: [800, 6000],
    percents: [10, 15, 20, 25, 30, 40],
  },
  { text: (n, p) => `Туристи мали пройти ${n} км і вже пройшли ${p}% маршруту. Скільки кілометрів вони пройшли?`, unit: "км", range: [20, 120] },
  { text: (n, p) => `Площа поля ${n} га, ${p}% поля засіяли пшеницею. Скільки гектарів засіяли пшеницею?`, unit: "га", range: [40, 500] },
  {
    text: (n, p) => `Маса кавуна ${n} кг, а вода становить ${p}% його маси. Скільки кілограмів води в кавуні?`,
    unit: "кг",
    range: [4, 12],
    percents: [90, 92, 94, 95, 96],
  },
  { text: (n, p) => `У шкільній бібліотеці ${plural(n, ["книжка", "книжки", "книжок"])}, ${p}% з них — підручники. Скільки підручників у бібліотеці?`, unit: "", range: [200, 2000] },
];
const MEASURED = ["кг", "км", "га"];

function oneStepStory(level: Level): DecimalDraft {
  for (;;) {
    const { text, unit, range: [min, max], percents } = pick(TEMPLATES);
    const p = pick(
      percents ?? (level === 1 ? [10, 20, 25, 50, 30, 40, 60, 75] : [15, 35, 45, 65, 85, 12, 5, 8, 24, 36, 95, 92]),
    );
    const n = randomBase(p, min, max, level > 1 && MEASURED.includes(unit) ? 1 : 0);
    if (!n || (level === 1 && min >= 100 && Number(n) % 10)) continue;
    const d = percentToDecimal(p);
    const expected = percentOf(n, p);
    return {
      ...storyFields(text(n, p), expected, unit),
      prompt: "Розв’яжи задачу",
      explanation: `Треба знайти ${p}% від ${n}. Запишемо відсотки десятковим дробом: ${p}% = ${d}`,
      solution: [
        line(`${n} · ${d} = ${expected}${unit && ` (${unit})`}`),
        note(`Відповідь: ${expected}${unit && ` ${unit}`}`),
      ],
      hint: `Знайди ${p}% від ${n}`,
      diagnose: diagnosePercentOf(n, p),
    };
  }
}

/** Знаходить p% від цілого числа з проміжку, а далі додає до нього або віднімає. */
function twoStepStory(): DecimalDraft {
  const type = randomInt(0, 4);
  for (;;) {
    if (type === 0) {
      const p = pick([15, 25, 35, 40, 45, 60, 65, 75]);
      const n = randomBase(p, 80, 480);
      if (!n) continue;
      const read = percentOf(n, p);
      const left = subtract(n, read);
      return storyDraft({
        question: `Книжка має ${pages(n)}. Петрик прочитав ${p}% книжки. Скільки сторінок йому залишилось прочитати?`,
        expected: left,
        steps: [
          `${p}% від ${n}: ${n} · ${percentToDecimal(p)} = ${read} (стор.) — прочитав`,
          `${n} − ${read} = ${left} (стор.) — залишилось`,
        ],
        hint: "Спершу знайди, скільки прочитано",
        traps: [[read, "Це кількість прочитаних сторінок, а питають, скільки залишилось"]],
      });
    }
    if (type === 1) {
      const p = pick([10, 15, 20, 25, 30, 40, 35]);
      const n = randomBase(p, 100, 3000);
      if (!n || Number(n) % 10) continue;
      const discount = percentOf(n, p);
      const price = subtract(n, discount);
      return storyDraft({
        question: `Куртка коштувала ${n} грн. Під час розпродажу її ціну знизили на ${p}%. Скільки тепер коштує куртка?`,
        expected: price,
        unit: "грн",
        steps: [
          `${n} · ${percentToDecimal(p)} = ${discount} (грн) — знижка`,
          `${n} − ${discount} = ${price} (грн) — нова ціна`,
        ],
        hint: "Знайди знижку і відніми її від старої ціни",
        traps: [[discount, "Це знижка, а питають нову ціну"]],
      });
    }
    if (type === 2) {
      const p = pick([5, 10, 15, 20, 25, 12]);
      const n = randomBase(p, 40, 900);
      if (!n) continue;
      const rise = percentOf(n, p);
      const price = add(n, rise);
      return storyDraft({
        question: `Квиток коштував ${n} грн. Потім його ціна зросла на ${p}%. Скільки тепер коштує квиток?`,
        expected: price,
        unit: "грн",
        steps: [
          `${n} · ${percentToDecimal(p)} = ${rise} (грн) — на стільки зросла ціна`,
          `${n} + ${rise} = ${price} (грн) — нова ціна`,
        ],
        hint: "Знайди підвищення і додай його до старої ціни",
        traps: [[rise, "Це підвищення ціни, а питають нову ціну"]],
      });
    }
    if (type === 3) {
      const p = pick([5, 6, 8, 10, 12, 15]);
      const n = String(randomInt(5, 100) * 100);
      const interest = percentOf(n, p);
      const total = add(n, interest);
      return storyDraft({
        question: `Мама поклала в банк ${n} грн під ${p}% річних. Скільки грошей буде на рахунку через рік?`,
        expected: total,
        unit: "грн",
        steps: [
          `${n} · ${percentToDecimal(p)} = ${interest} (грн) — нарахує банк за рік`,
          `${n} + ${interest} = ${total} (грн) — буде на рахунку`,
        ],
        hint: "Знайди, скільки нарахує банк, і додай до вкладу",
        traps: [[interest, "Це лише нараховані відсотки, а питають, скільки буде на рахунку"]],
      });
    }
    const p = pick([40, 45, 52, 48, 55, 60]);
    const n = randomBase(p, 20, 36);
    if (!n) continue;
    const girls = percentOf(n, p);
    const boys = subtract(n, girls);
    return storyDraft({
      question: `У класі ${pupils(n)}, ${p}% з них — дівчата. Скільки хлопців у класі?`,
      expected: boys,
      steps: [`${n} · ${percentToDecimal(p)} = ${girls} — дівчат`, `${n} − ${girls} = ${boys} — хлопців`],
      hint: "Спершу знайди кількість дівчат",
      traps: [[girls, "Це кількість дівчат, а питають про хлопців"]],
    });
  }
}

function severalStepStory(): DecimalDraft {
  const type = randomInt(0, 3);
  for (;;) {
    if (type === 0) {
      const p = pick([20, 25, 30, 35, 40]);
      const q = pick([25, 30, 35, 40, 45]);
      const n = String(randomInt(2, 20) * 20);
      const [first, second] = [percentOf(n, p), percentOf(n, q)];
      if (places(first) || places(second)) continue;
      const passed = add(first, second);
      const left = subtract(n, passed);
      return storyDraft({
        question: `Туристи мали пройти ${n} км. Першого дня вони пройшли ${p}% шляху, а другого — ${q}% шляху. Скільки кілометрів їм залишилось пройти?`,
        expected: left,
        unit: "км",
        steps: [
          `${n} · ${percentToDecimal(p)} = ${first} (км) — першого дня`,
          `${n} · ${percentToDecimal(q)} = ${second} (км) — другого дня`,
          `${first} + ${second} = ${passed} (км) — за два дні`,
          `${n} − ${passed} = ${left} (км) — залишилось`,
        ],
        hint: "Знайди, скільки пройшли кожного дня",
        traps: [[passed, "Це шлях за два дні, а питають, скільки залишилось"]],
      });
    }
    if (type === 1) {
      const p = pick([20, 25, 30, 40, 50]);
      const q = pick([20, 25, 40, 50, 60]);
      const n = String(randomInt(2, 20) * 40);
      const first = percentOf(n, p);
      const rest = subtract(n, first);
      const second = percentOf(rest, q);
      if (places(first) || places(second)) continue;
      const total = add(first, second);
      return storyDraft({
        question: `У книжці ${plural(n, ["сторінка", "сторінки", "сторінок"])}. Першого дня Марійка прочитала ${p}% книжки, а другого — ${q}% решти. Скільки сторінок вона прочитала за два дні?`,
        expected: total,
        steps: [
          `${n} · ${percentToDecimal(p)} = ${first} (стор.) — першого дня`,
          `${n} − ${first} = ${rest} (стор.) — решта`,
          `${rest} · ${percentToDecimal(q)} = ${second} (стор.) — другого дня`,
          `${first} + ${second} = ${total} (стор.) — за два дні`,
        ],
        hint: "«Решта» — це сторінки, що залишились після першого дня",
        traps: [[add(first, percentOf(n, q)), `${q}% треба брати від решти, а не від усієї книжки`]],
      });
    }
    if (type === 2) {
      const p = pick([10, 20, 25, 50]);
      const n = String(randomInt(2, 40) * 100);
      const rise = percentOf(n, p);
      const raised = add(n, rise);
      const discount = percentOf(raised, p);
      const price = subtract(raised, discount);
      if (places(price) > 2) continue;
      return storyDraft({
        question: `Ціна товару ${n} грн. Спочатку її підвищили на ${p}%, а потім нову ціну знизили на ${p}%. Скільки коштує товар тепер?`,
        expected: price,
        unit: "грн",
        steps: [
          `${n} · ${percentToDecimal(p)} = ${rise} (грн) — підвищення`,
          `${n} + ${rise} = ${raised} (грн) — ціна після підвищення`,
          `${raised} · ${percentToDecimal(p)} = ${discount} (грн) — знижка`,
          `${raised} − ${discount} = ${price} (грн) — остаточна ціна`,
        ],
        hint: "Знижку рахують від нової, вже підвищеної ціни",
        traps: [[n, `Ціна не повернулась до ${n} грн: знижку ${p}% рахують від більшої ціни ${raised} грн`]],
      });
    }
    const p = pick([15, 20, 25, 30, 35, 40, 45]);
    const n = String(randomInt(2, 30) * 20);
    const copper = percentOf(n, p);
    if (places(copper)) continue;
    const zinc = subtract(n, copper);
    const difference = subtract(zinc, copper);
    return storyDraft({
      question: `Сплав масою ${n} г містить ${p}% міді, решта — цинк. На скільки грамів цинку в сплаві більше, ніж міді?`,
      expected: difference,
      unit: "г",
      steps: [
        `${n} · ${percentToDecimal(p)} = ${copper} (г) — міді`,
        `${n} − ${copper} = ${zinc} (г) — цинку`,
        `${zinc} − ${copper} = ${difference} (г) — на стільки більше`,
      ],
      hint: "Знайди масу міді, потім масу цинку",
      traps: [[zinc, "Це маса цинку, а питають, на скільки його більше, ніж міді"]],
    });
  }
}

function storyTaskDraft(level: Level): Draft {
  const draft = level <= 2 ? oneStepStory(level) : level === 3 ? twoStepStory() : severalStepStory();
  return { ...draft, lead: STORY_LEAD, diagnose: orComma(draft.expected, draft.diagnose) };
}

/* ---------- тренажер ---------- */

const DRAFTS: Record<string, (level: Level) => Draft> = { idea: ideaDraft, find: findDraft, word: storyTaskDraft };

const trainer: Trainer = {
  storageKey: "vidsotky-v1",
  grade: 5,
  subject: "математика",
  title: "Відсотки",
  intro:
    "Поняття про відсоток, знаходження відсотка від числа, задачі на відсотки. " +
    "Кому вводь кнопкою «,» або клавішею з крапкою чи комою, Enter — перевірити.",
  modes: [
    { id: "idea", label: "Поняття про відсоток" },
    { id: "find", label: "Відсоток від числа" },
    { id: "word", label: "Задачі" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "idea",
  examples: {
    1: "зафарбовано 37 клітинок зі 100; 45% = 0,45; 10% від 70; 50% від 36",
    2: "0,6 = 60%; 7% = 0,07; 30% від 120; 15% від 60",
    3: "{3/4} = 75%; 125% = 1,25; 7% від 45; 150% від 60; знижка 20% — нова ціна",
    4: "{3/8} = 37,5%; 12,5% від 64; 20% від 30% від 500; другого дня — 40% решти",
  },
  rules: (
    <>
      <div className="f"><b>Відсоток</b> — це сота частина: 1% = <Formula>{"{1/100}"}</Formula> = 0,01. Ціле — це 100%.</div>
      <div className="f">
        <Formula>
          {"Відсотки → десятковий дріб: ділимо на 100 (кома ліворуч на 2 цифри): 37% = 0,37; \u00a07% = 0,07; \u00a0120% = 1,2. " +
            "Дріб → відсотки: множимо на 100: 0,45 = 45%; \u00a0{1/4} = {25/100} = 25%."}
        </Formula>
      </div>
      <div className="f">Щоб знайти <b>відсоток від числа</b>, запиши відсотки десятковим дробом і помнож на нього число: 30% від 120 = 120 · 0,3 = 36. Або: 1% від 120 = 1,2, тоді 30% = 1,2 · 30 = 36.</div>
      <p className="note">Корисно пам’ятати: 50% — половина, 25% — чверть, 10% — десята частина, 20% — п’ята частина, 75% — три чверті. Знижка на 20% — нова ціна становить 80% старої; підвищення на 10% — 110%.</p>
    </>
  ),
  generate(level, mode) {
    const { lead, ...draft } = DRAFTS[mode === "all" ? pick(["idea", "find", "word"]) : mode]!(level);
    return decimalTask(draft, { lead, placeholder: "число", invalid: "Запиши число, наприклад 36 або 2,5" });
  },
  recordToMarkup: plainToMarkup,
};

export default trainer;
