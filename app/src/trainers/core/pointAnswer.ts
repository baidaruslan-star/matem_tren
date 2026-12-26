import { isClose, textMarkup, typedMarkup, type Values } from "./expression";
import { checkExpression, letterSamples, type Draft, type Trap } from "./expressionTask";
import { intervalMarkup, readEnd } from "./interval";
import type { Verdict } from "./types";
import { retry, right, wrong } from "./verdict";

export type PointTrap = [x: number, y: number, message: string];

interface PointMessages {
  cannotRead: string;
  onlyFirst: string;
  onlySecond: string;
}
const COORDINATES: PointMessages = {
  cannotRead: "Запиши координати так: (2; −3)",
  onlyFirst: "Абсциса правильна, перевір ординату",
  onlySecond: "Ордината правильна, перевір абсцису",
};
/** Коли пара чисел не завжди є точкою */
export const TWO_NUMBERS: PointMessages = {
  cannotRead: "Запиши два числа так: (2; −3)",
  onlyFirst: "Перше число правильне, перевір друге",
  onlySecond: "Друге число правильне, перевір перше",
};

/** Координати точки "(2; −3)"; дужки можна не писати */
export const pointAnswer = (x: number, y: number, traps: PointTrap[] = [], messages = COORDINATES): Draft["answer"] => ({
  type: "text",
  placeholder: "( … ; … )",
  toMarkup: intervalMarkup,
  check(text): Verdict {
    const [, first, second] = /^\(?([^();]+);([^();]+)\)?$/.exec(text) ?? [];
    const [a, b] = [readEnd(first ?? ""), readEnd(second ?? "")];
    if (!a || !b) return retry(messages.cannotRead);
    const [isFirstRight, isSecondRight] = [isClose(a.value, x), isClose(b.value, y)];
    if (isFirstRight && isSecondRight) return right;
    const trap = traps.find(([p, q]) => isClose(a.value, p) && isClose(b.value, q));
    if (trap) return wrong(textMarkup(trap[2]));
    return wrong(isFirstRight ? messages.onlyFirst : isSecondRight ? messages.onlySecond : "Не зовсім");
  },
});

interface FormulaOptions {
  letter?: string;
  placeholder?: string;
  samples?: Values[];
}
/** Формула з однією змінною у будь-якому вигляді */
export const formulaAnswer = (
  formula: string,
  traps: Trap[],
  { letter = "x", placeholder = "y = …", samples = letterSamples([letter]) }: FormulaOptions = {},
): Draft["answer"] => ({
  type: "text",
  placeholder,
  letters: [letter],
  toMarkup: typedMarkup,
  // 1/2(x + 1)²: дужки після дробу — це множник, а не частина знаменника
  edit: (text, key) => (/^[(x√]$/.test(key) && /\/\d+$/.test(text) ? `${text}·${key}` : null),
  check: (text) => checkExpression(text, { answers: [formula], isUnfinished: () => null, samples, traps }),
});
