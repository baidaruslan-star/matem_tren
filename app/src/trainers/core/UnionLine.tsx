import { Axis, EndMark, hatching, placeEnds, WIDTH } from "./IntervalLine";
import { includes, isPoint, type SignScheme, type Union } from "./intervalUnion";

/** Кілька проміжків і точок на одній числовій прямій */
export function UnionLine({ union, variable = "x" }: { union: Union; variable?: string }) {
  const y = 52;
  const { ends, x, bounds } = placeEnds(union.flatMap((i) => [i.low, i.high]));
  return (
    <svg className="interval-line" viewBox={`0 0 ${WIDTH} 100`} role="img" aria-label="Числова пряма">
      <path className="hatch" d={union.filter((i) => !isPoint(i)).map((i) => hatching(bounds(i), y, false)).join("")} />
      <Axis y={y} variable={variable} />
      {ends.map((e) => <EndMark key={e.text} end={e} x={x(e)} y={y} isIncluded={includes(union, e.value)} />)}
    </svg>
  );
}

const WAVE = 42;
const TAIL = 46;
/** Крива знаків: хвиля над прямою, де вираз додатний, і під нею, де від'ємний */
export function SignLine({ scheme: { factors, signs, solution }, variable = "x" }: { scheme: SignScheme; variable?: string }) {
  const y = 64;
  const { ends, x, bounds } = placeEnds(factors.map((f) => f.root));
  const [start, finish] = bounds({ low: null, high: null, hasLow: false, hasHigh: false });
  const count = factors.length;
  /** На множнику в парному степені крива лише торкається прямої */
  const tangent = (i: number, sign: number) => (factors[i]!.power % 2 ? sign * WAVE : 0);

  const waves = signs.map((sign, i) => {
    const [isFirst, isLast] = [i === 0, i === count];
    const from = isFirst ? start + 22 : x(factors[i - 1]!.root);
    const to = isLast ? finish - 14 : x(factors[i]!.root);
    const handles = [isFirst ? y - sign * 40 : y - tangent(i - 1, sign), isLast ? y - sign * 40 : y - tangent(i, sign)];
    return {
      sign,
      path: `M${from} ${isFirst ? y - sign * TAIL : y}C${from + 18} ${handles[0]} ${to - 18} ${handles[1]} ${to} ${isLast ? y - sign * TAIL : y}`,
      x: isFirst ? from + 12 : isLast ? to - 12 : (from + to) / 2,
      y: y - sign * (isFirst || isLast ? 18 : 45) + 7,
    };
  });
  if (!count) {
    // парабола не має спільних точок з прямою
    const sign = signs[0]!;
    waves[0] = { sign, path: `M110 ${y - 46 * sign}Q215 ${y + 18 * sign} 320 ${y - 46 * sign}`, x: 215, y: y - sign * 34 + 6 };
  }
  return (
    <svg className="interval-line" viewBox={`0 0 ${WIDTH} 120`} role="img" aria-label="Знаки виразу на числовій прямій">
      <Axis y={y} variable={variable} />
      {solution.filter((i) => !isPoint(i)).map((i) => {
        const [from, to] = bounds(i);
        return <path key={from} className="result" d={`M${from} ${y}H${to}`} />;
      })}
      {waves.map((wave, i) => <path key={i} className="signs" d={wave.path} />)}
      {waves.map((wave, i) => <text key={i} className="sign" x={wave.x} y={wave.y}>{wave.sign > 0 ? "+" : "−"}</text>)}
      {ends.map((e) => <EndMark key={e.text} end={e} x={x(e)} y={y} isIncluded={includes(solution, e.value)} />)}
    </svg>
  );
}
