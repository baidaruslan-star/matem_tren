import type { ReactElement, ReactNode } from "react";
import type { SolutionLine } from "./solution";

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
  /** key — напис на кнопці, shortcuts — клавіші клавіатури для цього варіанта */
  options: { key: string; name?: string; shortcuts?: string }[];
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

/** Невід'ємне ціле число. */
export interface IntegerAnswer {
  type: "integer";
  prefix: string;
  suffix: string;
  placeholder: string;
  maxDigits: number;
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
  answer: ChoiceAnswer | DecimalAnswer | IntegerAnswer | FractionAnswer;
}

export interface Trainer {
  /** Ключ localStorage. Не змінювати: під ним збережено прогрес учнів. */
  storageKey: string;
  grade: number;
  subject: string;
  title: string;
  intro: string;
  modes: { id: string; label: string }[];
  defaultMode: string;
  /** Приклади завдань кожного рівня */
  examples: Record<Level, string>;
  rules: ReactNode;
  generate: (level: Level, mode: string) => Task;
  /** Перетворює record на розмітку */
  recordToMarkup: (record: string) => string;
}
