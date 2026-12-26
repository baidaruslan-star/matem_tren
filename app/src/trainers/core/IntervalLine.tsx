import type { End, Interval } from "./interval";

export const WIDTH = 440;
const LEFT = 8;
const RIGHT = WIDTH - 22;
const isSame = (a: End, b: End) => Math.abs(a.value - b.value) < 1e-9;

/** Розставляє кінці проміжків на прямій на однакових відстанях */
export function placeEnds(candidates: (End | null | undefined)[]) {
  const ends: End[] = [];
  for (const e of candidates) if (e && !ends.some((other) => isSame(other, e))) ends.push(e);
  ends.sort((a, b) => a.value - b.value);
  const x = (e: End) => 30 + ((WIDTH - 70) * (ends.findIndex((other) => isSame(other, e)) + 1)) / (ends.length + 1);
  return { ends, x, bounds: ({ low, high }: Interval): [number, number] => [low ? x(low) : LEFT, high ? x(high) : RIGHT] };
}

export const Axis = ({ y, variable }: { y: number; variable: string }) => (
  <>
    <path className="axis" d={`M${LEFT - 4} ${y}H${WIDTH - 8}m-8 -5l8 5l-8 5`} />
    <text className="name" x={WIDTH - 10} y={y - 10}>{variable}</text>
  </>
);

/** Точка з підписом: зафарбована, якщо входить у проміжок */
export function EndMark({ end, x, y, isIncluded }: { end: End; x: number; y: number; isIncluded: boolean }) {
  const fraction = /^(−?)(\d+)\/(\d+)$/.exec(end.text);
  return (
    <>
      <circle className={isIncluded ? "included" : "excluded"} cx={x} cy={y} r="5.5" />
      {fraction ? (
        <>
          <text x={x} y={y + 22}>{fraction[2]}</text>
          <path className="axis" d={`M${x - 9} ${y + 27}h18`} />
          <text x={x} y={y + 43}>{fraction[3]}</text>
          {fraction[1] && <text x={x - 17} y={y + 32}>−</text>}
        </>
      ) : (
        <text x={x} y={y + 25}>{end.text}</text>
      )}
    </>
  );
}

const STEP = 9;
/** Штрихування над прямою; у другого проміжку воно вище й нахилене в інший бік */
export function hatching([from, to]: [number, number], y: number, isSecond: boolean): string {
  let path = "";
  for (let x = from + 3; x < to - 1; x += STEP) {
    const share = Math.min(1, (isSecond ? x - from : to - x) / 10);
    const height = isSecond ? Math.min(30, x - from + 30) : Math.min(22, to - x);
    path += `M${x} ${y}l${(isSecond ? -10 : 10) * share} ${-height * share}`;
  }
  return path;
}

/** Проміжки на числовій прямій; result — їх спільна частина */
export function IntervalLine({ intervals, result, variable = "x" }: {
  intervals: (Interval | null)[];
  result?: Interval | null;
  variable?: string;
}) {
  const y = 52;
  const shown = [...intervals, result].filter((i) => !!i);
  const { ends, x, bounds } = placeEnds(shown.flatMap((i) => [i.low, i.high]));
  const isIncluded = (e: End) => {
    const owner = shown.find((i) => (i.low && isSame(i.low, e)) || (i.high && isSame(i.high, e)))!;
    return owner.low && isSame(owner.low, e) ? owner.hasLow : owner.hasHigh;
  };
  return (
    <svg className="interval-line" viewBox={`0 0 ${WIDTH} 100`} role="img" aria-label="Числова пряма">
      {intervals.map((i, index) => i && <path key={index} className={index ? "hatch second" : "hatch"} d={hatching(bounds(i), y, index > 0)} />)}
      <Axis y={y} variable={variable} />
      {result && <path className="result" d={`M${bounds(result)[0]} ${y}H${bounds(result)[1]}`} />}
      {ends.map((e) => <EndMark key={e.text} end={e} x={x(e)} y={y} isIncluded={isIncluded(e)} />)}
    </svg>
  );
}
