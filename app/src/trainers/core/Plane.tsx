/** Координатна площина від −7 до 7 з прямими й точками. */
export interface PlaneLine {
  /** y = slope · x + shift */
  slope: number;
  shift: number;
}
interface PlaneProps {
  lines: PlaneLine[];
  points?: { x: number; y: number; name: string }[];
}

const RANGE = 7;
const UNIT = 21;
const CENTER = RANGE * UNIT + 12;
const X = (x: number) => CENTER + x * UNIT;
const Y = (y: number) => CENTER - y * UNIT;
const TICKS = Array.from({ length: 2 * RANGE + 1 }, (_, i) => i - RANGE);

export function Plane({ lines, points = [] }: PlaneProps) {
  const size = 2 * CENTER;
  return (
    <svg className="plane" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Координатна площина з графіком">
      {TICKS.map((i) => (
        <g key={i} className="grid">
          <line x1={X(i)} y1={Y(-RANGE)} x2={X(i)} y2={Y(RANGE)} />
          <line x1={X(-RANGE)} y1={Y(i)} x2={X(RANGE)} y2={Y(i)} />
        </g>
      ))}
      <g className="axis">
        <line x1={X(-RANGE) - 6} y1={Y(0)} x2={X(RANGE) + 8} y2={Y(0)} />
        <line x1={X(0)} y1={Y(-RANGE) + 6} x2={X(0)} y2={Y(RANGE) - 8} />
        <line x1={X(1)} y1={Y(0) - 3} x2={X(1)} y2={Y(0) + 3} />
        <line x1={X(0) - 3} y1={Y(1)} x2={X(0) + 3} y2={Y(1)} />
      </g>
      <path className="arrow" d={`M${X(RANGE) + 12} ${Y(0)} l-9 -4 v8 z`} />
      <path className="arrow" d={`M${X(0)} ${Y(RANGE) - 12} l-4 9 h8 z`} />
      <text className="name" x={X(RANGE) + 2} y={Y(0) + 17}>x</text>
      <text className="name" x={X(0) + 8} y={Y(RANGE) - 2}>y</text>
      <text x={X(0) - 12} y={Y(0) + 15}>O</text>
      <text x={X(1) - 3} y={Y(0) + 15}>1</text>
      <text x={X(0) - 12} y={Y(1) + 4}>1</text>
      {/* вкладений svg обрізає пряму за межами сітки */}
      <svg x={X(-RANGE)} y={Y(RANGE)} width={2 * RANGE * UNIT} height={2 * RANGE * UNIT} viewBox={`${X(-RANGE)} ${Y(RANGE)} ${2 * RANGE * UNIT} ${2 * RANGE * UNIT}`}>
        {lines.map(({ slope, shift }, i) => {
          const end = RANGE + 1;
          return <line key={i} className={`graph graph-${i + 1}`} x1={X(-end)} y1={Y(shift - slope * end)} x2={X(end)} y2={Y(shift + slope * end)} />;
        })}
      </svg>
      {points.map(({ x, y, name }) => (
        <g key={name}>
          <circle className="point" cx={X(x)} cy={Y(y)} r="4" />
          <text className="point-name" x={X(x) + 6} y={Y(y) - 6}>{name}</text>
        </g>
      ))}
    </svg>
  );
}
