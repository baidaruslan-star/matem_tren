import { evaluate, isClose, num, parse } from "./expression";
import { NONE, type Draft } from "./expressionTask";
import { intervalMarkup, readEnd } from "./interval";
import { checkSpecial, NONE_BUTTON } from "./intervalAnswer";
import type { Verdict } from "./types";
import { retry, right, wrong } from "./verdict";

/** Розв'язок системи з двома змінними */
export type Pair = [x: number, y: number];

const isSamePair = (p: Pair, q: Pair) => isClose(p[0], q[0]) && isClose(p[1], q[1]);
const includesPair = (pairs: Pair[], pair: Pair) => pairs.some((other) => isSamePair(pair, other));
export const uniquePairs = (pairs: Pair[]) => pairs.filter((p, i) => pairs.findIndex((other) => isSamePair(other, p)) === i);

/** "($2$; $−3$); ($1$; $4$)" для textMarkup */
export const pairText = ([x, y]: Pair) => `($${num(x)}$; $${num(y)}$)`;
export const pairsText = (pairs: Pair[]) => (pairs.length ? pairs.map(pairText).join("; ") : "розв'язків немає");

/** Чи справджує пара рівняння "x² + y = 7" */
export function satisfies(equation: string, [x, y]: Pair): boolean {
  const [left, right] = equation.split(" = ").map((side) => evaluate(parse(side), { x, y }));
  return left !== null && right !== null && isClose(left!, right!);
}

function readPairs(text: string): Pair[] | Verdict {
  const withBrackets = /^[^();]+;[^();]+$/.test(text) ? `(${text})` : text;
  if (!/^(\([^();]+;[^();]+\)([;,](?=\()|$|(?=\()))+$/.test(withBrackets)) return retry("Запиши пари так: (2; 3); (−1; 4)");
  const pairs: Pair[] = [];
  for (const [, first, second] of withBrackets.matchAll(/\(([^;]+);([^)]+)\)/g)) {
    const [x, y] = [readEnd(first!), readEnd(second!)];
    if (!x || !y) return retry("Не можу прочитати число. Приклад запису: (2; 3); (−1; 4)");
    pairs.push([x.value, y.value]);
  }
  return uniquePairs(pairs);
}

function checkPairs(text: string, solutions: Pair[], equations: string[]): Verdict {
  const typed = readPairs(text);
  if (!Array.isArray(typed)) return typed;
  const mistake = typed.find((pair) => !includesPair(solutions, pair));
  if (!mistake) {
    if (typed.length === solutions.length) return right;
    return wrong(typed.length > 1 ? "Ці пари правильні, але є ще розв'язки" : "Ця пара правильна, але є ще розв'язки");
  }
  const [x, y] = mistake;
  const name = `Пара (${num(x)}; ${num(y)})`;
  if (includesPair(solutions, [y, x])) return wrong(`${name}: перевір порядок. Спочатку пишемо x, потім y`);
  const [fitsFirst, fitsSecond] = equations.map((equation) => satisfies(equation, mistake));
  const failed = fitsFirst ? "друге рівняння" : fitsSecond ? "перше рівняння" : "жодне рівняння";
  return wrong(`${name} не задовольняє ${failed}`);
}

/** Усі розв'язки системи: "(2; 3); (−1; 4)" у будь-якому порядку */
export const pairsAnswer = (solutions: Pair[], equations: string[]): Draft["answer"] => ({
  type: "text",
  placeholder: "(x; y); …",
  shortcuts: [NONE_BUTTON],
  // рядок можна переносити лише між парами
  toMarkup: (text) => (text.match(/\([^()]*\)?[;,]?|[^()]+/g) ?? []).map(intervalMarkup).join("\u200b"),
  check: (text) =>
    text === NONE
      ? checkSpecial(text, { isEmpty: !solutions.length, isAll: false })
      : checkPairs(text, solutions, equations),
});
