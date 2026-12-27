import { FunctionGraph, type Curve, type Point } from "./FunctionGraph";
import { num } from "./expression";
import { pick, randomInt, randomNonZero, until } from "./random";

/** Плавний графік «від руки» для читання властивостей функції: усі важливі точки цілі. */
export interface RandomCurve {
  /** Вузли: кінці, екстремуми й нулі зліва направо */
  nodes: Point[];
  from: number;
  to: number;
  extremes: Point[];
  zeros: number[];
  /** Проміжки зростання і спадання */
  monotone: { low: number; high: number; isGrowing: boolean }[];
  /** Проміжки знакосталості */
  signs: { low: number; high: number; hasLow: boolean; hasHigh: boolean; isPositive: boolean }[];
  min: number;
  max: number;
}

/** Нахили у вузлах: між сусідніми вузлами крива строго монотонна */
function slopes(nodes: Point[]): number[] {
  const steep = nodes.slice(1).map(([x, y], i) => (y - nodes[i]![1]) / (x - nodes[i]![0]));
  return nodes.map((_, i) => {
    const [before, after] = [steep[i - 1], steep[i]];
    if (before === undefined) return after! * 1.3;
    if (after === undefined) return before * 1.3;
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
}

const smooth = (nodes: Point[]): Curve => ({
  path(X, Y) {
    const slope = slopes(nodes);
    return nodes
      .map(([x, y], i) => {
        if (!i) return `M${X(x)} ${Y(y)}`;
        const [x0, y0] = nodes[i - 1]!;
        const h = (x - x0) / 3;
        return `C${X(x0 + h)} ${Y(y0 + slope[i - 1]! * h)} ${X(x - h)} ${Y(y - slope[i]! * h)} ${X(x)} ${Y(y)}`;
      })
      .join("");
  },
});

/** Графік кривої; level — горизонтальна пряма y = level */
export function CurveGraph({ curve: { nodes }, level }: { curve: RandomCurve; level?: number }) {
  return (
    <FunctionGraph
      curves={[...(level === undefined ? [] : [{ formula: num(level), style: "second" as const }]), smooth(nodes)]}
      points={[nodes[0]!, nodes.at(-1)!]}
    />
  );
}

/** Крива з extremeCount точками екстремуму і хоча б одним нулем */
export const randomCurve = (extremeCount: number): RandomCurve =>
  until(() => {
    const [from, to] = [-randomInt(4, 6), randomInt(4, 6)];
    const inside = Array.from({ length: extremeCount }, () => randomInt(from + 2, to - 2)).sort((a, b) => a - b);
    const xs = [from, ...inside, to];
    if (xs.some((x, i) => i && x - xs[i - 1]! < 2)) return null;
    let direction = pick([1, -1]);
    const ys = [randomNonZero(-4, 4)];
    while (ys.length < xs.length) {
      ys.push(ys.at(-1)! + direction * randomInt(2, 7));
      direction = -direction;
    }
    if (ys.some((y) => !y || Math.abs(y) > 5) || new Set(ys).size < ys.length) return null;

    const nodes: Point[] = [];
    const zeros: number[] = [];
    const monotone: RandomCurve["monotone"] = [];
    xs.forEach((x, i) => {
      const y = ys[i]!;
      if (i) {
        const [x0, y0] = [xs[i - 1]!, ys[i - 1]!];
        monotone.push({ low: x0, high: x, isGrowing: y > y0 });
        if (y * y0 < 0) {
          const zero = Math.min(x - 1, Math.max(x0 + 1, Math.round(x0 + ((x - x0) * y0) / (y0 - y))));
          zeros.push(zero);
          nodes.push([zero, 0]);
        }
      }
      nodes.push([x, y]);
    });
    if (!zeros.length) return null;
    const cuts = [from, ...zeros, to];
    const signs = cuts.slice(1).map((high, i) => ({
      low: cuts[i]!,
      high,
      hasLow: i === 0,
      hasHigh: i === cuts.length - 2,
      isPositive: (i % 2 === 0) === ys[0]! > 0,
    }));
    const extremes = inside.map((x, i): Point => [x, ys[i + 1]!]);
    return { nodes, from, to, extremes, zeros, monotone, signs, min: Math.min(...ys), max: Math.max(...ys) };
  });
