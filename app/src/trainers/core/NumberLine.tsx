interface NumberLineProps {
  from: number;
  to: number;
  /** На скільки частин поділено одиничний відрізок */
  parts: number;
  point: { value: number; name: string };
}

const WIDTH = 480;
const PADDING = 26;
const AXIS_Y = 52;

/** Координатна пряма з підписами 0 і 1 та однією точкою. */
export function NumberLine({ from, to, parts, point }: NumberLineProps) {
  const count = (to - from) * parts;
  const step = (WIDTH - 2 * PADDING) / count;
  const x = (value: number) => PADDING + (value - from) * parts * step;
  return (
    <svg className="number-line" viewBox={`0 0 ${WIDTH} 100`} role="img" aria-label="Координатна пряма">
      <line x1="6" y1={AXIS_Y} x2={WIDTH - 8} y2={AXIS_Y} className="axis" />
      <path d={`M${WIDTH - 4} ${AXIS_Y} l-14 -6 v12z`} className="arrow" />
      {Array.from({ length: count + 1 }, (_, i) => {
        const [half, name] = i % parts ? [6, "tick"] : [11, "tick major"];
        const at = PADDING + i * step;
        return <line key={i} x1={at} y1={AXIS_Y - half} x2={at} y2={AXIS_Y + half} className={name} />;
      })}
      {[0, 1].map((v) => <text key={v} x={x(v)} y="90" className="label">{v}</text>)}
      <circle cx={x(point.value)} cy={AXIS_Y} r="8" className="point" />
      <text x={x(point.value)} y="28" className="name">{point.name}</text>
      <text x={WIDTH - 14} y="82" className="label vx">x</text>
    </svg>
  );
}
