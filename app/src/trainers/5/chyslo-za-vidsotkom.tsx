import { add, differsByComma, divide, fromScaled, places, shift, subtract } from "../core/decimals";
import { decimalTask, plainToMarkup, type DecimalDraft } from "../core/decimalTask";
import { findTrap, percentOf, percentToDecimal, storyDraft, storyFields, type Trap } from "../core/percent";
import { chance, pick, randomInt } from "../core/random";
import { line, note } from "../core/solution";
import type { Level, Trainer } from "../core/types";

type Draft = DecimalDraft & { lead: string };
type Percent = string | number;
const STORY_LEAD = "Що відомо — число чи його частина? Скільки це відсотків?";

/** Число, p% якого дорівнюють part; null, якщо воно не є скінченним десятковим дробом. */
const wholeFrom = (part: string, p: Percent) => divide(part, percentToDecimal(p));

/** Форма іменника: 1 сторінка, 2 сторінки, 5 сторінок. */
function plural(count: string, [one, few, many]: [string, string, string]): string {
  const n = Number(count);
  const [last, lastTwo] = [n % 10, n % 100];
  if (last === 1 && lastTwo !== 11) return one;
  return last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14) ? few : many;
}
const pages = (n: string) => `${n} ${plural(n, ["сторінку", "сторінки", "сторінок"])}`;

const CHECK_COMMA = "Перевір, де стоїть кома";
const orComma = (expected: string, diagnose?: DecimalDraft["diagnose"]) => (answer: string) =>
  diagnose?.(answer) ?? (differsByComma(answer, expected, 4) ? CHECK_COMMA : undefined);

/* ---------- число за відсотком і відсоток від числа ---------- */

/** Помилки в задачі «p% числа дорівнюють part». */
const diagnoseWhole = (whole: string, part: string, p: Percent) => {
  const d = percentToDecimal(p);
  return (answer: string): string | undefined => {
    if (answer === percentOf(part, p)) {
      return `Тут відомо не число, а ${p}% числа. Щоб знайти все число, треба ділити: ${part} : ${d}`;
    }
    if (answer === divide(part, String(p))) return `${part} : ${p} — це лише 1% числа; помнож ще на 100`;
    return differsByComma(answer, whole, 4) ? `Перевір кому: ${p}% = ${d}, ділимо на ${d}` : undefined;
  };
};

function quickWay(part: string, p: Percent, whole: string): string | null {
  switch (Number(p)) {
    case 50: return `50% — половина числа, тому число вдвічі більше: ${part} · 2 = ${whole}`;
    case 25: return `25% — чверть числа: ${part} · 4 = ${whole}`;
    case 10: return `10% — десята частина: ${part} · 10 = ${whole}`;
    case 20: return `20% — п’ята частина: ${part} · 5 = ${whole}`;
    case 1: return `1% — сота частина: ${part} · 100 = ${whole}`;
    default: return null;
  }
}

const WHOLE_LEAD = "Відома частина числа — шукаємо все число";

function wholeDraft(whole: string, p: Percent): Draft {
  const part = percentOf(whole, p);
  const d = percentToDecimal(p);
  const one = shift(whole, -2);
  const quick = quickWay(part, p, whole);
  return {
    prompt: "Знайди число",
    question: `${p}% числа = ${part}`,
    lead: WHOLE_LEAD,
    expected: whole,
    explanation:
      "Щоб знайти число за його відсотком, запишемо відсотки десятковим дробом і поділимо на нього відому частину",
    solution: [
      line(`${p}% = ${d}; \u00a0${part} : ${d} = ${whole}`),
      note(`Інакше: 1% числа — це ${part} : ${p} = ${one}; усе число (100%) — ${one} · 100 = ${whole}`),
      ...(quick ? [note(quick)] : []),
      note(`Перевірка: ${whole} · ${d} = ${part}`),
    ],
    hint: `Поділи ${part} на ${d}`,
    diagnose: diagnoseWhole(whole, part, p),
  };
}

function partDraft(n: string, p: Percent): Draft {
  const expected = percentOf(n, p);
  const d = percentToDecimal(p);
  return {
    prompt: "Знайди відсоток від числа",
    question: `${p}% від ${n}`,
    lead: "Відоме число — шукаємо його частину",
    expected,
    explanation: "Щоб знайти відсоток від числа, запишемо відсотки десятковим дробом і помножимо на нього число",
    solution: [line(`${p}% = ${d}; \u00a0${n} · ${d} = ${expected}`)],
    hint: `Помнож ${n} на ${d}`,
    diagnose(answer) {
      if (answer === wholeFrom(n, p)) {
        return `Тут відоме саме число — треба знайти його частину, тобто множити: ${n} · ${d}`;
      }
      return differsByComma(answer, expected, 4) ? `Перевір кому: ${p}% = ${d}` : undefined;
    },
  };
}

interface WholeOptions {
  /** Найбільше цифр після коми у відсотку від числа */
  partPlaces?: number;
  /** Число з десятими */
  tenths?: boolean;
  /** Числа, кратні step */
  step?: number;
}

/** Підбирає число від min до max (з кроком step — від min·step до max·step). */
function randomWhole(p: Percent, min: number, max: number, options: WholeOptions = {}): string | null {
  const { partPlaces = 0, tenths = false, step = 1 } = options;
  for (let i = 0; i < 500; i++) {
    const n = tenths ? fromScaled(randomInt(min * 10, max * 10), 1) : String(randomInt(min, max) * step);
    if (places(percentOf(n, p)) <= partPlaces) return n;
  }
  return null;
}

const MEDIUM = [30, 40, 60, 75, 15, 5, 2, 4, 80, 90, 35, 45];
const HARD = [12, 7, 36, 64, 150, 120, 200, 250, 3, 8, 95, 110];
/** Крок числа, за якого відсоток від нього цілий. */
const EASY_STEP = { 10: 10, 50: 2, 25: 4, 20: 5, 1: 100 };

function baseDraft(level: Level): Draft {
  if (level === 1) {
    const p = pick([10, 50, 25, 20, 1] as const);
    return wholeDraft(randomWhole(p, 2, p === 1 ? 9 : 60, { step: EASY_STEP[p] })!, p);
  }
  if (level === 2) return withBase(MEDIUM, (p) => randomWhole(p, 2, 60, { step: 10 }), wholeDraft);
  if (level === 3) {
    for (;;) {
      const p = pick(HARD);
      const n = chance(0.5)
        ? randomWhole(p, 10, 400, { partPlaces: 2 })
        : randomWhole(p, 1, 40, { partPlaces: 2, tenths: true });
      // Частіше даємо завдання з комою.
      if (n && (places(percentOf(n, p)) + places(n) > 0 || chance(0.3))) return wholeDraft(n, p);
    }
  }
  if (randomInt(0, 1) === 0) {
    return withBase(
      ["12,5", "2,5", "0,5", "7,5", "37,5", "1,5", "0,2"],
      (p) => randomWhole(p, 4, 200, { partPlaces: 2, step: pick([4, 8, 10]) }),
      wholeDraft,
    );
  }
  for (;;) {
    const m = String(randomInt(2, 30) * 10);
    const q = pick([10, 20, 25, 30, 40, 50, 60]);
    const part = percentOf(m, q);
    const p = pick([10, 15, 20, 25, 30, 40, 60, 75]);
    const whole = wholeFrom(part, p);
    if (!whole || places(whole) > 1 || places(part)) continue;
    const d = percentToDecimal(p);
    return {
      prompt: "Знайди число",
      question: `${p}% числа = ${q}% від ${m}`,
      lead: WHOLE_LEAD,
      expected: whole,
      explanation: `Спершу знайдемо ${q}% від ${m}, потім — число, ${p}% якого дорівнюють результату`,
      solution: [
        line(`1) ${m} · ${percentToDecimal(q)} = ${part}`),
        line(`2) ${part} : ${d} = ${whole}`),
        note(`Перевірка: ${whole} · ${d} = ${part}`),
      ],
      hint: `Спершу обчисли ${q}% від ${m}`,
      diagnose: diagnoseWhole(whole, part, p),
    };
  }
}

/** Обирає відсоток і число до нього, доки пара не підійде. */
function withBase<P extends Percent>(percents: P[], choose: (p: P) => string | null, make: (n: string, p: P) => Draft): Draft {
  for (;;) {
    const p = pick(percents);
    const n = choose(p);
    if (n) return make(n, p);
  }
}

function mixDraft(level: Level): Draft {
  const make = chance(0.5) ? partDraft : wholeDraft;
  if (level === 1) {
    const p = pick([10, 50, 25, 20] as const);
    return make(String(EASY_STEP[p] * randomInt(2, 40)), p);
  }
  if (level === 2) return withBase(MEDIUM, (p) => randomWhole(p, 2, 60, { step: 10 }), make);
  if (level === 3) return withBase(HARD, (p) => randomWhole(p, 10, 300, { partPlaces: 2 }), make);
  return twoPercentsDraft(make === partDraft);
}

/** Від одного відсотка числа перейти до іншого через саме число. */
function twoPercentsDraft(fromP: boolean): Draft {
  for (;;) {
    const p = pick([20, 25, 40, 50, 30, 60, 75]);
    const q = pick([10, 20, 25, 30, 40, 50, 15, 35]);
    const n = randomWhole(p, 4, 100, { step: 10 });
    if (!n || places(percentOf(n, q)) > 1) continue;
    const [known, wanted] = fromP ? [p, q] : [q, p];
    const part = percentOf(n, known);
    const expected = percentOf(n, wanted);
    const question = fromP
      ? `Знайди ${wanted}% від числа, ${known}% якого дорівнюють ${part}.`
      : `${known}% числа дорівнюють ${part}. Знайди ${wanted}% цього числа.`;
    const traps: Trap[] = [[n, `${n} — це саме число, а треба ще знайти ${wanted}% від нього`]];
    return {
      ...storyFields(question, expected),
      prompt: "Розв’яжи",
      lead: STORY_LEAD,
      explanation: fromP
        ? "Спершу знайдемо число за його відсотком, потім — відсоток від нього"
        : `Спершу знайдемо число, потім — ${wanted}% від нього`,
      solution: [
        line(`1) ${part} : ${percentToDecimal(known)} = ${n} — число`),
        line(`2) ${n} · ${percentToDecimal(wanted)} = ${expected}`),
      ],
      hint: "Спершу знайди саме число",
      diagnose: orComma(expected, (answer) => findTrap(traps, answer)),
    };
  }
}

/* ---------- задачі ---------- */

interface Template {
  text: (part: string, p: number) => string;
  unit: string;
  /** Межі шуканого числа; якщо є step, то в кроках */
  range: [min: number, max: number];
  percents?: number[];
  step?: number;
}

const TEMPLATES: Template[] = [
  { text: (a, p) => `Оля прочитала ${pages(a)}, що становить ${p}% книжки. Скільки сторінок у книжці?`, unit: "", range: [60, 400] },
  {
    text: (a, p) => `У класі ${a} ${plural(a, ["дівчина", "дівчини", "дівчат"])}, що становить ${p}% усіх учнів. Скільки учнів у класі?`,
    unit: "",
    range: [20, 36],
    percents: [25, 40, 50, 60, 45, 48, 52, 55, 75],
  },
  {
    text: (a, p) => `Під час розпродажу ціну велосипеда знизили на ${a} грн, що становить ${p}% його ціни. Скільки коштував велосипед?`,
    unit: "грн",
    range: [10, 80],
    percents: [10, 15, 20, 25, 30, 40],
    step: 100,
  },
  { text: (a, p) => `Туристи пройшли ${a} км, що становить ${p}% маршруту. Яка довжина маршруту?`, unit: "км", range: [20, 120] },
  {
    text: (a, p) => `Банк нарахував за рік ${a} грн, що становить ${p}% вкладу. Скільки гривень поклали в банк?`,
    unit: "грн",
    range: [10, 100],
    percents: [5, 6, 8, 10, 12, 15],
    step: 100,
  },
  { text: (a, p) => `Пшеницею засіяли ${a} га, що становить ${p}% площі поля. Яка площа поля?`, unit: "га", range: [40, 500] },
  {
    text: (a, p) => `У кавуні ${a} кг води, що становить ${p}% його маси. Яка маса кавуна?`,
    unit: "кг",
    range: [4, 12],
    percents: [90, 92, 94, 95, 96],
  },
  {
    text: (a, p) => `Яблуні становлять ${p}% усіх дерев саду — це ${a} ${plural(a, ["дерево", "дерева", "дерев"])}. Скільки дерев у саду?`,
    unit: "",
    range: [40, 300],
  },
];

function oneStepStory(level: Level): DecimalDraft {
  for (;;) {
    const { text, unit, range: [min, max], percents, step } = pick(TEMPLATES);
    const p = pick(
      percents ?? (level === 1 ? [10, 20, 25, 50, 30, 40, 60, 75] : [15, 35, 45, 65, 85, 12, 5, 8, 24, 36, 92, 64]),
    );
    const partPlaces = level > 1 && (unit === "кг" || unit === "км") ? 1 : 0;
    const whole = randomWhole(p, min, max, { partPlaces, step });
    if (!whole) continue;
    const part = percentOf(whole, p);
    const d = percentToDecimal(p);
    const after = unit && ` ${unit}`;
    return {
      ...storyFields(text(part, p), whole, unit),
      prompt: "Розв’яжи задачу",
      explanation: `Відомо ${p}% величини — це ${part}${after}. Треба знайти всю величину (100%): ділимо на ${d}`,
      solution: [
        line(`${part} : ${d} = ${whole}${unit && ` (${unit})`}`),
        note(`Перевірка: ${whole} · ${d} = ${part}. Відповідь: ${whole}${after}`),
      ],
      hint: `${part} — це ${p}% усієї величини`,
      diagnose: diagnoseWhole(whole, part, p),
    };
  }
}

/** Відома частина — не ті відсотки, що названі в умові: після знижки 20% лишається 80%. */
function twoStepStory(): DecimalDraft {
  const type = randomInt(0, 4);
  for (;;) {
    if (type === 0) {
      const p = pick([10, 15, 20, 25, 30, 40]);
      const old = String(randomInt(10, 300) * 10);
      const q = 100 - p;
      const price = percentOf(old, q);
      if (places(price)) continue;
      return storyDraft({
        question: `Після знижки на ${p}% куртка коштує ${price} грн. Скільки коштувала куртка до знижки?`,
        expected: old,
        unit: "грн",
        steps: [
          `100% − ${p}% = ${q}% — стільки від старої ціни становить нова ціна`,
          `${price} : ${percentToDecimal(q)} = ${old} (грн) — стара ціна`,
        ],
        hint: `${price} грн — це ${q}% старої ціни`,
        traps: [
          [add(price, percentOf(price, p)), `Знижку рахували від старої ціни, а не від нової: ${price} грн — це ${q}% старої ціни`],
          [wholeFrom(price, p), `${price} грн — це не ${p}%, а ${q}% старої ціни`],
        ],
      });
    }
    if (type === 1) {
      const p = pick([5, 10, 15, 20, 25]);
      const old = String(randomInt(4, 90) * 20);
      const q = 100 + p;
      const price = percentOf(old, q);
      if (places(price)) continue;
      return storyDraft({
        question: `Після підвищення ціни на ${p}% квиток коштує ${price} грн. Скільки коштував квиток раніше?`,
        expected: old,
        unit: "грн",
        steps: [
          `100% + ${p}% = ${q}% — стільки від старої ціни становить нова ціна`,
          `${price} : ${percentToDecimal(q)} = ${old} (грн) — стара ціна`,
        ],
        hint: `${price} грн — це ${q}% старої ціни`,
        traps: [
          [subtract(price, percentOf(price, p)), `Підвищення рахували від старої ціни: ${price} грн — це ${q}% старої ціни`],
        ],
      });
    }
    if (type === 2) {
      const p = pick([15, 20, 25, 35, 40, 45, 60, 65, 75]);
      const total = String(randomInt(8, 48) * 10);
      const q = 100 - p;
      const left = percentOf(total, q);
      if (places(left)) continue;
      return storyDraft({
        question: `Петрик прочитав ${p}% книжки, і йому залишилось прочитати ${pages(left)}. Скільки сторінок у книжці?`,
        expected: total,
        steps: [
          `100% − ${p}% = ${q}% — стільки книжки залишилось`,
          `${left} : ${percentToDecimal(q)} = ${total} (стор.) — уся книжка`,
        ],
        hint: `${left} сторінок — це ${q}% книжки`,
        traps: [[wholeFrom(left, p), `${left} сторінок — це ті, що залишились, тобто ${q}%, а не ${p}%`]],
      });
    }
    if (type === 3) {
      const p = pick([40, 45, 48, 52, 55, 60]);
      const total = String(randomInt(20, 36));
      const q = 100 - p;
      const boys = percentOf(total, q);
      if (places(boys) || places(percentOf(total, p))) continue;
      return storyDraft({
        question: `У класі ${boys} ${plural(boys, ["хлопець", "хлопці", "хлопців"])}, а дівчата становлять ${p}% усіх учнів. Скільки учнів у класі?`,
        expected: total,
        steps: [`100% − ${p}% = ${q}% — частка хлопців`, `${boys} : ${percentToDecimal(q)} = ${total} — усього учнів`],
        hint: `${boys} хлопців — це ${q}% учнів`,
        traps: [[wholeFrom(boys, p), `${p}% — це дівчата, а хлопці становлять ${q}%`]],
      });
    }
    const p = pick([5, 8, 10, 12, 15]);
    const deposit = String(randomInt(5, 100) * 100);
    const q = 100 + p;
    const total = percentOf(deposit, q);
    return storyDraft({
      question: `Через рік на рахунку в банку стало ${total} грн. Банк нараховує ${p}% річних. Скільки гривень поклали в банк?`,
      expected: deposit,
      unit: "грн",
      steps: [
        `100% + ${p}% = ${q}% — стільки від вкладу стало на рахунку`,
        `${total} : ${percentToDecimal(q)} = ${deposit} (грн) — вклад`,
      ],
      hint: `${total} грн — це ${q}% вкладу`,
      traps: [
        [subtract(total, percentOf(total, p)), `Відсотки нараховують на вклад, а не на суму через рік: ${total} грн — це ${q}% вкладу`],
      ],
    });
  }
}

function severalStepStory(): DecimalDraft {
  const type = randomInt(0, 3);
  for (;;) {
    if (type === 0) {
      const p = pick([20, 25, 30, 35, 40]);
      const q = pick([25, 30, 35, 40, 45]);
      const passed = p + q;
      const rest = 100 - passed;
      const total = String(randomInt(2, 40) * 20);
      const left = percentOf(total, rest);
      if (places(left)) continue;
      return storyDraft({
        question: `Першого дня туристи пройшли ${p}% маршруту, другого — ${q}%, і їм залишилось пройти ${left} км. Яка довжина маршруту?`,
        expected: total,
        unit: "км",
        steps: [
          `${p}% + ${q}% = ${passed}% — пройшли за два дні`,
          `100% − ${passed}% = ${rest}% — залишилось`,
          `${left} : ${percentToDecimal(rest)} = ${total} (км) — увесь маршрут`,
        ],
        hint: `${left} км — це ${rest}% маршруту`,
        traps: [[wholeFrom(left, passed), `${left} км — це залишок, тобто ${rest}% маршруту, а не ${passed}%`]],
      });
    }
    if (type === 1) {
      const p = pick([20, 25, 40, 50]);
      const q = pick([20, 25, 40, 50, 60]);
      const total = String(randomInt(2, 25) * 40);
      const first = percentOf(total, p);
      const rest = subtract(total, first);
      const second = percentOf(rest, q);
      if (places(first) || places(second)) continue;
      const left = subtract(rest, second);
      const restPercent = 100 - p;
      return storyDraft({
        question: `Першого дня Марійка прочитала ${p}% книжки, другого — ${q}% решти, і їй залишилось прочитати ${pages(left)}. Скільки сторінок у книжці?`,
        expected: total,
        steps: [
          `${left} сторінок — це ${100 - q}% решти, тому решта: ${left} : ${percentToDecimal(100 - q)} = ${rest} (стор.)`,
          `Решта — це 100% − ${p}% = ${restPercent}% книжки`,
          `${rest} : ${percentToDecimal(restPercent)} = ${total} (стор.) — уся книжка`,
        ],
        hint: "Спершу знайди решту після першого дня: залишок — це частина решти",
        traps: [[rest, `${rest} — це лише решта після першого дня, тобто ${restPercent}% книжки`]],
      });
    }
    if (type === 2) {
      const p = pick([10, 20, 25, 50]);
      const start = String(randomInt(2, 40) * 100);
      const raised = add(start, percentOf(start, p));
      const price = subtract(raised, percentOf(raised, p));
      if (places(price) > 2) continue;
      return storyDraft({
        question: `Ціну товару спочатку підвищили на ${p}%, а потім нову ціну знизили на ${p}%. Тепер товар коштує ${price} грн. Скільки він коштував спочатку?`,
        expected: start,
        unit: "грн",
        steps: [
          `Після знижки ціна становить ${100 - p}% підвищеної: ${price} : ${percentToDecimal(100 - p)} = ${raised} (грн) — підвищена ціна`,
          `Підвищена ціна — це ${100 + p}% початкової: ${raised} : ${percentToDecimal(100 + p)} = ${start} (грн)`,
        ],
        hint: "Іди від кінця: спершу знайди ціну після підвищення",
        traps: [[price, "Ціна не повернулась до початкової: знижку рахували від більшої ціни"]],
      });
    }
    const p = pick([15, 20, 25, 30, 35, 40, 45]);
    const mass = String(randomInt(2, 30) * 20);
    const zinc = 100 - p;
    const gap = zinc - p;
    const difference = percentOf(mass, gap);
    if (places(difference)) continue;
    return storyDraft({
      question: `Сплав містить ${p}% міді, решта — цинк. Цинку в сплаві на ${difference} г більше, ніж міді. Яка маса сплаву?`,
      expected: mass,
      unit: "г",
      steps: [
        `100% − ${p}% = ${zinc}% — цинку`,
        `${zinc}% − ${p}% = ${gap}% — на стільки відсотків цинку більше`,
        `${difference} : ${percentToDecimal(gap)} = ${mass} (г) — маса сплаву`,
      ],
      hint: `${difference} г — це різниця відсотків цинку і міді`,
      traps: [
        [wholeFrom(difference, p), `${difference} г — це не мідь, а різниця між цинком і міддю: ${zinc}% − ${p}% = ${gap}%`],
      ],
    });
  }
}

function storyTaskDraft(level: Level): Draft {
  const draft = level <= 2 ? oneStepStory(level) : level === 3 ? twoStepStory() : severalStepStory();
  return { ...draft, lead: STORY_LEAD, diagnose: orComma(draft.expected, draft.diagnose) };
}

/* ---------- тренажер ---------- */

const DRAFTS: Record<string, (level: Level) => Draft> = { base: baseDraft, mix: mixDraft, word: storyTaskDraft };

const trainer: Trainer = {
  storageKey: "chyslo-vids-v1",
  grade: 5,
  subject: "математика",
  title: "Знаходження числа за його відсотком",
  intro:
    "Знаходження числа за його відсотком, розрізнення двох типів задач, текстові задачі. " +
    "Кому вводь кнопкою «,» або клавішею з крапкою чи комою, Enter — перевірити.",
  modes: [
    { id: "base", label: "Число за відсотком" },
    { id: "mix", label: "Відсоток чи число?" },
    { id: "word", label: "Задачі" },
    { id: "all", label: "Змішано" },
  ],
  defaultMode: "base",
  examples: {
    1: "10% числа = 7; 50% числа = 18; 25% числа = 9; задачі в одну дію",
    2: "30% числа = 36; 15% числа = 9; відсоток чи число?",
    3: "12% числа = 4,2; 150% числа = 63; ціна до знижки; скільки учнів у класі",
    4: "12,5% числа = 9; 30% числа = 20% від 150; залишок після двох днів; сплав",
  },
  rules: (
    <>
      <div className="f">Щоб знайти <b>число за його відсотком</b>, запиши відсотки десятковим дробом і <b>поділи</b> на нього відому частину: 30% числа дорівнюють 36, тоді число = 36 : 0,3 = 120.</div>
      <div className="f">Інакше — через 1%: 30% числа = 36, тоді 1% = 36 : 30 = 1,2, а все число (100%) = 1,2 · 100 = 120.</div>
      <div className="f">Не плутай: <b>відсоток від числа</b> — множимо (30% від 120 = 120 · 0,3 = 36); <b>число за відсотком</b> — ділимо (36 : 0,3 = 120). Перевірка: знайди відсоток від отриманого числа.</div>
      <p className="note">Корисно пам’ятати: якщо 50% — це a, то число 2a; 25% — 4a; 10% — 10a; 20% — 5a; 1% — 100a. Після знижки на 20% нова ціна — це 80% старої; після підвищення на 15% — 115%.</p>
    </>
  ),
  generate(level, mode) {
    const { lead, ...draft } = DRAFTS[mode === "all" ? pick(["base", "mix", "word"]) : mode]!(level);
    return decimalTask(draft, { lead, placeholder: "число", invalid: "Запиши число, наприклад 36 або 2,5" });
  },
  recordToMarkup: plainToMarkup,
};

export default trainer;
