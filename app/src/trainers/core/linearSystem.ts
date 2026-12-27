import { evaluate, isClose, num, parse, sumOf } from "./expression";

/** Лінійні рівняння з двома змінними. */

/** Номер змінної в парі */
export type Index = 0 | 1;
export const other = (i: Index): Index => (i ? 0 : 1);
export type Variables = readonly [string, string];

/** coefficients[0]·x + coefficients[1]·y = constant */
export interface LinearEquation {
  coefficients: readonly [number, number];
  constant: number;
}
export type LinearSystem = readonly [LinearEquation, LinearEquation];

export const equation = (a: number, b: number, constant: number): LinearEquation => ({ coefficients: [a, b], constant });
/** Рівняння з коефіцієнтами a, b, яке задовольняє пара */
export const through = (a: number, b: number, [x, y]: readonly [number, number]) => equation(a, b, a * x + b * y);
export const determinant = ([p, q]: LinearSystem) => p.coefficients[0] * q.coefficients[1] - q.coefficients[0] * p.coefficients[1];
export const multiply = ({ coefficients: [a, b], constant }: LinearEquation, k: number) => equation(a * k, b * k, constant * k);

/** Чи мають рівняння однакові розв'язки */
export const isEquivalent = (p: LinearEquation, q: LinearEquation) => {
  const [[a, b], [c, d]] = [p.coefficients, q.coefficients];
  return (a !== 0 || b !== 0) && isClose(a * d, b * c) && isClose(a * q.constant, p.constant * c) && isClose(b * q.constant, p.constant * d);
};

/** Рівняння k·v + c·w = n, де v — змінна з номером i */
export const byVariable = (i: Index, k: number, c: number, constant: number) =>
  i ? equation(c, k, constant) : equation(k, c, constant);

/* ---------- запис ---------- */

export const equationText = ({ coefficients: [a, b], constant }: LinearEquation, [x, y]: Variables) =>
  `${sumOf([a, x], [b, y])} = ${num(constant)}`;
export const systemText = (equations: string[]) => `⟦${equations.map((e) => `$${e}$`).join("|")}⟧`;

/* ---------- читання ---------- */

export interface LinearExpression {
  coefficients: [number, number];
  constant: number;
}
/** Коефіцієнти виразу "3(x − 2) + y"; null, якщо він не лінійний або його не можна прочитати */
export function readLinear(text: string, [x, y]: Variables): LinearExpression | null {
  const expression = parse(text);
  const at = (a: number, b: number) => evaluate(expression, { [x]: a, [y]: b });
  const constant = at(0, 0);
  const [atX, atY] = [at(1, 0), at(0, 1)];
  if (constant === null || atX === null || atY === null) return null;
  const [a, b] = [atX - constant, atY - constant];
  const isLinear = [[2, 3], [-5, 7]].every(([p, q]) => isClose(at(p!, q!)!, a * p! + b * q! + constant));
  const clean = (value: number) => (isClose(value, Math.round(value)) ? Math.round(value) : value);
  return isLinear ? { coefficients: [clean(a), clean(b)], constant: clean(constant) } : null;
}
export function readEquation(text: string, variables: Variables): LinearEquation | null {
  const sides = text.split("=").map((side) => side && readLinear(side, variables));
  const [left, right] = sides;
  if (sides.length !== 2 || !left || !right) return null;
  const [a, b] = ([0, 1] as const).map((i) => left.coefficients[i] - right.coefficients[i]);
  return equation(a!, b!, right.constant - left.constant);
}
