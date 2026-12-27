import type { ReactElement } from "react";
import { contains, evaluate, isClose, parse, partsOf, textMarkup, typedMarkup, type Expression, type Values } from "./expression";
import { gcd } from "./numbers";
import { pick } from "./random";
import { line } from "./solution";
import type { ChoiceAnswer, Level, Task, TextAnswer, Topic, Trainer, Verdict } from "./types";
import { retry, right, wrong } from "./verdict";

/** Завдання, у яких відповідь — вираз. Тексти пишемо для textMarkup: "Підстав $x = −3$". */

type Keyboard = Pick<TextAnswer, "keypad" | "maxLength" | "edit">;
export interface Draft {
  prompt: string;
  question: string;
  hint: string;
  solution: (string | ReactElement)[];
  answer: ChoiceAnswer | Omit<TextAnswer, "keypad" | "maxLength">;
  /** Умова під питанням */
  condition?: string;
  picture?: ReactElement;
  /** Як записати завдання в історії, якщо не питанням */
  record?: string;
  layout?: Task["layout"];
}

/* ---------- відповіді ---------- */

export const NONE = "∅";
/** Типова помилка: значення й порада */
export type Trap = [answer: string, message: string];

export interface Expected {
  answers: string[];
  /** Кілька чисел через «;» */
  several?: boolean;
  /** Чого ще бракує запису з правильним значенням: "скороти дріб"; null — нічого */
  isUnfinished: (typed: string, answer: string) => string | null;
  /** Значення букв, для яких порівнюємо вирази */
  samples?: Values[];
  traps?: Trap[];
}

const cannotRead = retry("Не можу прочитати запис. Перевір дужки і знаки");

export function checkExpression(text: string, { answers, several, isUnfinished, samples = [{}], traps = [] }: Expected): Verdict {
  const valuesOf = (source: string) => {
    const e = parse(source);
    return samples.map((values) => evaluate(e, values));
  };
  const typed = several ? text.split(";").filter(Boolean) : [text];
  if (!several && text.includes(";")) return retry("Тут одна відповідь");
  const typedValues = typed.map(valuesOf);
  if (!typed.length || typedValues.some((values) => values.includes(null))) return cannotRead;

  const isSame = (i: number, answer: string) => {
    const expected = valuesOf(answer);
    return typedValues[i]!.every((v, j) => isClose(v!, expected[j]!));
  };
  const found = answers.map((answer) => typed.find((_, i) => isSame(i, answer)));
  const areAllRight = typed.every((_, i) => answers.some((answer) => isSame(i, answer)));
  if (areAllRight) {
    if (found.includes(undefined)) return wrong("Це правильно, але є ще одне число");
    const advice = found.map((t, i) => isUnfinished(t!, answers[i]!)).find((a) => a !== null);
    return advice ? retry(`Значення правильне, але ${advice}`) : right;
  }
  const trap = traps.find(([value]) => typed.some((_, i) => isSame(i, value)));
  if (trap) return wrong(textMarkup(trap[1]));
  return wrong(several && found.some((t) => t !== undefined) ? "Одне число правильне, інше перевір ще раз" : "Не зовсім");
}

/** Число має бути обчислене: ціле, десяткове або нескоротний дріб */
export function isUnfinishedNumber(typed: string): string | null {
  const m = /^−?(?:\d+(?:,\d+)?|(\d+)\/\(?(\d+)\)?)$/.exec(typed);
  if (!m) return typed.includes("√") ? "обчисли корінь" : "обчисли до кінця";
  return isReducible(m[1], m[2]) ? "скороти дріб" : null;
}
export const isReducible = (top?: string, bottom?: string) =>
  bottom !== undefined && (bottom === "1" || gcd(Number(top), Number(bottom)) > 1);

type NumberOptions = { traps?: Trap[]; placeholder?: string };

/** Одне число */
export const number = (answer: string, { traps, placeholder = "число" }: NumberOptions = {}): Draft["answer"] => ({
  type: "text",
  placeholder,
  toMarkup: typedMarkup,
  check: (text) => checkExpression(text, { answers: [answer], isUnfinished: isUnfinishedNumber, traps }),
});
/** Кілька чисел через «;» у будь-якому порядку */
export const numbers = (answers: string[], { traps, placeholder = "числа через ;" }: NumberOptions = {}): Draft["answer"] => ({
  type: "text",
  placeholder,
  toMarkup: typedMarkup,
  check: (text) => checkExpression(text, { answers, several: true, isUnfinished: isUnfinishedNumber, traps }),
});

/** Значення для порівняння виразів із буквами; negative — перша буква від'ємна (друга — різних знаків) */
export const letterSamples = ([first, second]: string[], negative = false): Values[] =>
  [[1.7, 3.1], [2.9, 0.6], [7.3, 5.2]].map(([a, b], i) => ({
    ...(first && { [first]: negative ? -a! : a! }),
    ...(second && { [second]: negative && i === 1 ? -b! : b! }),
  }));

/** Вибір одного з варіантів; варіанти — тексти для textMarkup */
export const choice = (options: string[], answer: string): ChoiceAnswer => ({
  type: "choice",
  options: options.map((key, i) => ({ key: textMarkup(key), shortcuts: /^[<=>]$/.test(key) ? key : String(i + 1) })),
  wide: !/^[<=>≤≥]$/.test(options[0]!),
  placeholder: "вибери відповідь",
  display: (key) => key,
  check: (key) => (key === textMarkup(answer) ? right : wrong("Не зовсім")),
});

/** Вибір одного з малюнків */
export const pictureChoice = (pictures: ReactElement[], answer: number): ChoiceAnswer => ({
  type: "choice",
  options: pictures.map((picture, i) => ({ key: `Графік ${i + 1}`, shortcuts: String(i + 1), picture })),
  placeholder: "вибери графік",
  display: (key) => key,
  check: (key) => (key === `Графік ${answer + 1}` ? right : wrong("Не зовсім")),
});

/* ---------- чи спрощено вираз ---------- */

/** Чи ділиться n на квадрат, більший за 1 */
export function hasSquareFactor(n: number): boolean {
  for (let d = 2; d * d <= n; d++) if (n % (d * d) === 0) return true;
  return false;
}
export const isSquare = (n: number) => Number.isInteger(Math.sqrt(n));

const TAKE_OUT = "винеси множник з-під кореня";

function rootAdvice(body: Expression): string | null {
  const value = evaluate(body);
  if (value === null) {
    const factors = body.type === "chain" || body.type === "product" ? body.factors : [body];
    const canTakeOut = factors.some((f) => f.type === "power" || (f.type === "number" && hasSquareFactor(Number(f.text))));
    return canTakeOut ? TAKE_OUT : null;
  }
  if (!Number.isInteger(Number(value.toFixed(9)))) return "під коренем має лишитися ціле число";
  const n = Math.round(value);
  return isSquare(n) ? "обчисли корінь" : hasSquareFactor(n) ? TAKE_OUT : null;
}

function countSigns(text: string) {
  const count = (re: RegExp) => (text.match(re) ?? []).length;
  return { numbers: count(/\d+(,\d+)?/g), roots: count(/√/g), operations: count(/[+·/]|(?!^)−/g) };
}

/** Вираз має бути не довшим за відповідь, без квадратів під коренем і без кореня в знаменнику */
export function isUnfinishedExpression(typed: string, answer: string): string | null {
  const expected = countSigns(answer.replace(/\s/g, ""));
  let advice: string | null = null;
  for (const part of partsOf(parse(typed))) {
    if (part.type === "root") advice = rootAdvice(part.body) ?? advice;
    if (part.type === "power" && part.base.type === "group") advice = "розкрий дужки";
    if (part.type === "fraction") {
      if (contains(part.bottom, "root")) advice = "позбудься кореня в знаменнику";
      else if (!expected.operations) advice = "скороти дріб";
    }
  }
  if (advice) return advice;
  const actual = countSigns(typed);
  const isLonger = actual.roots > expected.roots || actual.numbers > expected.numbers || actual.operations > expected.operations;
  return isLonger ? "зведи подібні та спрости до кінця" : null;
}

/* ---------- тренажер із розділами ---------- */

export interface Section extends Topic {
  /** Напис на кнопці вибору */
  label: string;
  /** Приклади завдань кожного рівня */
  examples: [string, string, string, string];
  tasks: Record<Level, (() => Draft)[]>;
}

/** Довгі тексти показуємо дрібнішим шрифтом, ніж формули */
const layoutOf = (question: string): Task["layout"] =>
  /[а-яіїє]{3}/i.test(question.replace(/\$[^$]*\$/g, "")) ? (question.length > 90 ? "story" : "words") : undefined;

export function toTask(draft: Draft, keyboard: Keyboard, topic?: string): Task {
  const { prompt, question, hint, solution, answer, condition, picture, record = question, layout = layoutOf(question) } = draft;
  return {
    prompt: textMarkup(prompt),
    question: textMarkup(question),
    layout,
    picture,
    condition: condition && `якщо ${textMarkup(condition)}`,
    lead: "",
    hint: textMarkup(hint),
    solution: solution.map((part) => line(typeof part === "string" ? textMarkup(part) : part)),
    record,
    topic,
    answer: answer.type === "choice" ? answer : { ...keyboard, ...answer },
  };
}

const MIX = "mix";

type Info = Pick<Trainer, "storageKey" | "grade" | "subject" | "title" | "intro" | "defaultMode">;

/** Тренажер, у якому кожен розділ має свої завдання, правила й приклади. */
export function sectionTrainer(info: Info, keyboard: Keyboard, sections: Record<string, Section>): Trainer {
  const names = Object.keys(sections);
  return {
    ...info,
    attempts: 2,
    modes: [...names.map((id) => ({ id, label: sections[id]!.label })), { id: MIX, label: "Змішано" }],
    examples(level, mode) {
      const example = (name: string) => sections[name]!.examples[level - 1]!;
      const chosen = mode === MIX ? names.map((name) => example(name).split(/(?<=\$), (?=\$)/)[0]!) : [example(mode)];
      return chosen.map(textMarkup).join(", ");
    },
    topics: Object.fromEntries(names.map((name) => [name, { title: sections[name]!.title, rules: sections[name]!.rules.map(textMarkup) }])),
    generate(level, mode) {
      const topic = mode === MIX ? pick(names) : mode;
      return toTask(pick(sections[topic]!.tasks[level])(), keyboard, topic);
    },
    recordToMarkup: textMarkup,
  };
}

