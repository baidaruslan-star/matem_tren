import type { ReactElement, ReactNode } from "react";
import type { SolutionLine } from "./solution";
import type { StepByStep } from "./steps";

export type Level = 1 | 2 | 3 | 4;
export const LEVELS: Level[] = [1, 2, 3, 4];
export const LEVEL_NAMES: Record<Level, string> = { 1: "Початковий", 2: "Середній", 3: "Достатній", 4: "Високий" };

/** Клітинки мішаного числа: ціла частина, чисельник, знаменник. */
export type Field = "w" | "n" | "d";
export type FieldValues = Record<Field, string>;

export type Verdict =
  | { result: "right"; message?: string }
  | { result: "wrong"; message: string }
  /** Відповідь неповна або не в тому вигляді: помилку не рахуємо, даємо виправити. */
  | { result: "retry"; message: string; focus?: Field };

/** Вибір одного з варіантів; перевіряється одразу після натискання. */
export interface ChoiceAnswer {
  type: "choice";
  /** key — напис на кнопці (або назва малюнка), shortcuts — клавіші клавіатури для цього варіанта */
  options: { key: string; name?: string; shortcuts?: string; picture?: ReactElement }[];
  /** Кнопки з текстом, а не зі знаками */
  wide?: boolean;
  placeholder: string;
  /** Що показати в полі відповіді після вибору */
  display: (key: string) => string;
  check: (key: string) => Verdict;
}

/** Число з комою. */
export interface DecimalAnswer {
  type: "decimal";
  /** Текст перед полем: "=", "$x$ =" або порожньо */
  prefix: string;
  /** Текст після поля: "%", "грн" */
  suffix: string;
  placeholder: string;
  /** Клавіша «−» замість «Стерти все» */
  minus: boolean;
  check: (text: string) => Verdict;
}

/** Ціле число. */
export interface IntegerAnswer {
  type: "integer";
  prefix: string;
  suffix: string;
  placeholder: string;
  maxDigits: number;
  /** Клавіша «−» замість «Стерти все» */
  signed?: boolean;
  check: (value: number) => Verdict;
}

/** Число з клітинками: "= 2 3/5". */
export interface FractionAnswer {
  type: "fraction";
  /** Текст перед клітинками, типово "=" */
  prefix?: string;
  suffix?: string;
  /** Чи можна поставити перед числом «−» */
  signed?: boolean;
  fields: Field[];
  /** Клітинка, з якої починає учень; типово перша */
  start?: Field;
  /** Заповнені наперед клітинки */
  preset?: Partial<FieldValues>;
  maxDigits: number;
  check: (values: FieldValues, negative: boolean) => Verdict;
}

/** Одне або кілька чисел, кожне у своєму полі: "x = 2, y = −1/2". Дріб вводять через «/». */
export interface NumbersAnswer {
  type: "numbers";
  /** before — розмітка перед полем; next — напис на клавіші переходу з цього поля */
  fields: { before: string; next?: string }[];
  /** Розмітка після останнього поля */
  after?: string;
  check: (texts: string[]) => Verdict;
}

/** Клавіша на екранній клавіатурі. */
export interface PadKey {
  key: string;
  /** Напис у розмітці, якщо він не збігається з key */
  label?: string;
  name?: string;
  /** Скільки стовпчиків займає */
  span?: number;
  /** Клавіша-відповідь («Коренів немає») замінює все введене; це її текст у полі відповіді */
  whole?: string;
  disabled?: boolean;
}
export interface TextKeypad {
  columns: number;
  keys: PadKey[];
  /** Додаткові клавіші клавіатури: символ → key */
  keyboard?: Record<string, string>;
}

/** Вираз, проміжок, кілька чисел через «;». */
export interface TextAnswer {
  type: "text";
  prefix?: string;
  placeholder: string;
  keypad: TextKeypad;
  /** Букви, які можуть бути у відповіді */
  letters?: string[];
  /** Готові відповіді, які перевіряються одразу: «Коренів немає» */
  shortcuts?: { key: string; label: string }[];
  maxLength: number;
  /** Нестандартна реакція на клавішу; null — звичайна */
  edit?: (text: string, key: string) => string | null;
  /** Як показати введене; у тексті може бути CARET */
  toMarkup: (text: string) => string;
  /** Малюнок відповіді під полем */
  preview?: (text: string) => ReactElement;
  check: (text: string) => Verdict;
}

/** Правила однієї теми тренажера. */
export interface Topic {
  title: string;
  rules: string[];
  /** Правила — це план дій: нумеруємо їх */
  isPlan?: boolean;
}

/** Завдання. Усі тексти, крім record, у розмітці з lib/formula.ts. */
export interface Task {
  /** Що зробити: "Порівняй" */
  prompt: string;
  question: string;
  /** story — текстова задача, words — число словами, picture — підпис до малюнка */
  layout?: "story" | "words" | "picture";
  picture?: ReactElement;
  /** Підказка під полем, поки учень не відповів */
  lead: string;
  /** Текст кнопки «Підказка» */
  hint: string;
  /** Пояснення та сам розв'язок */
  explanation?: string;
  solution: SolutionLine[];
  /** Запис для історії у localStorage; на розмітку його перетворює Trainer.recordToMarkup */
  record: string;
  answer: ChoiceAnswer | DecimalAnswer | IntegerAnswer | FractionAnswer | TextAnswer | NumbersAnswer;
  /** Умова під питанням: "якщо x > 0" */
  condition?: string;
  /** Тема, правила якої показуємо; потрібна, якщо в тренажера є topics */
  topic?: string;
  /** Те саме завдання за кроками */
  steps?: StepByStep;
  /** Розв'язок показуємо і після правильної відповіді */
  explainsRight?: boolean;
}

export interface Trainer {
  /** Ключ localStorage. Не змінювати: під ним збережено прогрес учнів. */
  storageKey: string;
  grade: number;
  subject: string;
  title: string;
  intro: ReactNode;
  modes: { id: string; label: string }[];
  defaultMode: string;
  /** Для тренажера, у якому розв'язують за кроками: напис на кнопці, що вимикає кроки */
  withoutSteps?: string;
  /** Приклади завдань кожного рівня */
  examples: Record<Level, string> | ((level: Level, mode: string) => string);
  /** Правила або однакові для всього тренажера, або свої в кожної теми */
  rules?: ReactNode;
  topics?: Record<string, Topic>;
  /** Скільки разів можна помилитися, перш ніж з'явиться розв'язок; типово 1 */
  attempts?: number;
  generate: (level: Level, mode: string) => Task;
  /** Перетворює record на розмітку */
  recordToMarkup: (record: string) => string;
}
