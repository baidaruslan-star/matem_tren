import type { Draft } from "./expressionTask";
import { NONE } from "./expressionTask";
import { ALL, checkInterval, intervalMarkup, isAll, readInterval, type ExpectedInterval, type Interval } from "./interval";
import { IntervalLine } from "./IntervalLine";
import type { Verdict } from "./types";
import { right, wrong } from "./verdict";

/** Відповідь «Будь-яке число» */
export const ANY = "∀";
export const NONE_BUTTON = { key: NONE, label: "Розв'язків немає" };
export const ANY_BUTTON = { key: ANY, label: "Будь-яке число" };

export interface IntervalOptions extends ExpectedInterval {
  letters?: string[];
  /** Чи є кнопка «Розв'язків немає» */
  canBeEmpty?: boolean;
}

/** Перевіряє натиснуту кнопку «Розв'язків немає» або «Будь-яке число» */
export const checkSpecial = (button: string, answer: { isEmpty: boolean; isAll: boolean }): Verdict =>
  button === NONE
    ? answer.isEmpty ? right : wrong("Розв'язки існують")
    : answer.isAll ? right : wrong("Підходять не всі числа");

const isCorrect = ({ low, high }: Interval) => !low || !high || low.value < high.value;

/** Проміжок або нерівність; під полем показуємо відповідь на числовій прямій */
export const intervalAnswer = ({ letters = ["x"], canBeEmpty = false, ...expected }: IntervalOptions): Draft["answer"] => ({
  type: "text",
  placeholder: "( … ; … ]",
  letters,
  shortcuts: canBeEmpty ? [NONE_BUTTON, ANY_BUTTON] : [ANY_BUTTON],
  toMarkup: intervalMarkup,
  preview(text) {
    const typed = text === ANY ? ALL : readInterval(text);
    return <IntervalLine intervals={typed && isCorrect(typed) ? [typed] : []} variable={letters[0]} />;
  },
  check(text) {
    const { answer } = expected;
    if (text === NONE || text === ANY) return checkSpecial(text, { isEmpty: !answer, isAll: !!answer && isAll(answer) });
    return checkInterval(text, expected);
  },
});
