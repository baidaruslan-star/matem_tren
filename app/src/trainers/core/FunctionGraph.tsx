import type { ReactElement } from "react";
import { evaluate, num, parse } from "./expression";

/** Лінія на площині: графік формули від x або готовий контур у координатах площини. */
export interface Curve {
  formula?: string;
  /** Контур: отримує перетворення координат площини в координати малюнка */
  path?: (x: (x: number) => number, y: (y: number) => number) => string;
  style?: "main" | "second" | "faded";
}
type Range = [from: number, to: number];
export type Point = [x: number, y: number];

export interface FunctionGraphProps {
  curves: Curve[];
  points?: Point[];
  xRange?: Range;
  yRange?: Range;
  xTicks?: number[];
  yTicks?: number[];
  /** Малий графік серед варіантів відповіді: підписані лише одиниці */
  mini?: boolean;
  label?: string;
}

const UNIT = 24;
const PADDING = 10;
const STEPS_PER_UNIT = 50;
const range = ([from, to]: Range) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const inner = ([from, to]: Range) => range([from + 1, to - 1]).filter((n) => n);

export function FunctionGraph({
  curves, points = [], xRange = [-6, 6], yRange = [-6, 6], mini = false,
  xTicks = mini ? [1] : inner(xRange), yTicks = mini ? [1] : inner(yRange), label = "Графік функції",
}: FunctionGraphProps) {
  const [left, right] = xRange;
  const [low, high] = yRange;
  const X = (x: number) => Number(((x - left) * UNIT + PADDING).toFixed(1));
  const Y = (y: number) => Number(((high - y) * UNIT + PADDING).toFixed(1));

  /** Ламана через багато точок графіка; рветься там, де функції немає або вона за межами сітки */
  function trace(formula: string): string {
    const expression = parse(formula);
    let path = "";
    let isDrawing = false;
    for (let i = 0; i <= (right - left) * STEPS_PER_UNIT; i++) {
      const x = left + i / STEPS_PER_UNIT;
      const y = evaluate(expression, { x }) ?? NaN;
      const isVisible = y >= low - 0.05 && y <= high + 0.05;
      if (isVisible) path += `${isDrawing ? "L" : "M"}${X(x)} ${Y(y)}`;
      isDrawing = isVisible;
    }
    return path;
  }

  return (
    <svg
      className={mini ? "chart mini" : "chart"}
      viewBox={`0 0 ${(right - left) * UNIT + 2 * PADDING} ${(high - low) * UNIT + 2 * PADDING}`}
      role="img"
      aria-label={label}
    >
      <path className="cells" d={range(xRange).map((x) => `M${X(x)} ${Y(high)}V${Y(low)}`).join("") + range(yRange).map((y) => `M${X(left)} ${Y(y)}H${X(right)}`).join("")} />
      <path className="axes" d={`M${X(left)} ${Y(0)}H${X(right) + 5}m-7 -4l7 4l-7 4M${X(0)} ${Y(low)}V${Y(high) - 5}m-4 7l4 -7l4 7`} />
      {xTicks.map((x) => <text key={x} x={X(x)} y={Y(0) + (mini ? 21 : 14)}>{num(x)}</text>)}
      {yTicks.map((y) => <text key={y} className="side" x={X(0) - 5} y={Y(y) + (mini ? 7 : 4)}>{num(y)}</text>)}
      <text className="name" x={X(right) - 3} y={Y(0) - 8}>x</text>
      <text className="name" x={X(0) + 12} y={Y(high) + 8}>y</text>
      {curves.map(({ formula, path, style = "main" }, i) => (
        <path key={i} className={`curve ${style}`} d={formula === undefined ? path!(X, Y) : trace(formula)} />
      ))}
      {points.map(([x, y]) => <circle key={`${x};${y}`} cx={X(x)} cy={Y(y)} r="5" />)}
    </svg>
  );
}

/** Графік формули; faded — базовий графік поруч */
export const plot = (formula: string, { mini, faded }: { mini?: boolean; faded?: string } = {}): ReactElement => (
  <FunctionGraph mini={mini} curves={[...(faded ? [{ formula: faded, style: "faded" as const }] : []), { formula }]} />
);
