import { inBrackets, num, plus, sumOf, times } from "./expression";
import { gcd } from "./numbers";
import type { Pair } from "./pairsAnswer";

/** Системи рівнянь другого степеня: лінійне рівняння ax + by = c і крива. */

/** Коефіцієнти біля x², xy, y², x, y */
export type CurveForm = [xx: number, xy: number, yy: number, x: number, y: number];
export const PRODUCT: CurveForm = [0, 1, 0, 0, 0];
export const CIRCLE: CurveForm = [1, 0, 1, 0, 0];

export const formText = ([xx, xy, yy, x, y]: CurveForm) => sumOf([xx, "x²"], [xy, "xy"], [yy, "y²"], [x, "x"], [y, "y"]);
export const formValue = ([xx, xy, yy, p, q]: CurveForm, [x, y]: Pair) => xx * x * x + xy * x * y + yy * y * y + p * x + q * y;
export const linearText = (a: number, b: number) => sumOf([a, "x"], [b, "y"]);
export const quadraticText = (a: number, b: number, c: number, variable = "x") => sumOf([a, `${variable}²`], [b, variable], [c, ""]);

/** Корені квадратного рівняння з раціональними коренями і запис розв'язання */
export function solveQuadratic(a0: number, b0: number, c0: number, variable = "x") {
  const divisor = gcd(gcd(a0, b0), c0) * Math.sign(a0);
  const [a, b, c] = [a0 / divisor, b0 / divisor, c0 / divisor];
  const equation = `$${quadraticText(a, b, c, variable)} = 0$`;
  const D = b * b - 4 * a * c;
  if (D < 0) {
    const formula = `D = $${inBrackets(b)}² − 4·${inBrackets(a)}·${inBrackets(c)} = ${num(D)}$, коренів немає`;
    return { roots: [], solution: [equation, formula] };
  }
  const roots = [(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)];
  if (!D) return { roots: [roots[0]!], solution: [equation, `Один корінь: $${variable} = ${num(roots[0]!)}$`] };
  return { roots, solution: [equation, `${variable}_{1} = $${num(roots[0]!)}$, ${variable}_{2} = $${num(roots[1]!)}$`] };
}

export interface Substitution {
  solutions: Pair[];
  /** Виражена змінна: "y = 5 − 2x" */
  expressed: string;
  solution: string[];
}
/** Спосіб підстановки для системи ax + by = c, форма = k; хоч один із коефіцієнтів a, b дорівнює ±1 */
export function substitute([a, b, c]: [number, number, number], form: CurveForm, k: number): Substitution {
  const expressesY = Math.abs(b) === 1;
  const [slope, free] = expressesY ? [-a / b, c / b] : [-b / a, c / a];
  const [kept, replaced] = expressesY ? ["x", "y"] : ["y", "x"];
  // після заміни місцями x та y завжди виражаємо «другу» змінну
  const [xx, xy, yy, x, y] = expressesY ? form : [form[2], form[1], form[0], form[4], form[3]];
  const { roots, solution } = solveQuadratic(
    xx + xy * slope + yy * slope * slope,
    xy * free + 2 * yy * slope * free + x + y * slope,
    yy * free * free + y * free - k,
    kept,
  );
  const values = roots.map((root) => slope * root + free);
  const expression = slope ? plus(times(slope, kept), free) : num(free);
  const text = formText(form);
  // число без дужок лише там, де перед ним немає множника
  const isBare = /^\d+$/.test(expression) && !/\d[a-z]/.test(text) && !text.includes("xy");
  return {
    solutions: roots.map((root, i) => (expressesY ? [root, values[i]!] : [values[i]!, root])),
    expressed: `${replaced} = ${expression}`,
    solution: [
      `З лінійного рівняння: $${replaced} = ${expression}$`,
      `Підставляємо: $${text.replaceAll(replaced!, isBare ? expression : `(${expression})`)} = ${num(k)}$`,
      ...solution,
      ...(roots.length ? [roots.map((root, i) => `якщо $${kept} = ${num(root)}$, то $${replaced} = ${num(values[i]!)}$`).join("; ")] : []),
    ],
  };
}
