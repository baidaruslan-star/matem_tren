import { useState, type CSSProperties } from "react";
import { formatDateTime } from "../lib/format";
import type { AttemptRow } from "../lib/grades";

const MAX = 12;
const SHOWN = 20;
const day = (a: AttemptRow) => formatDateTime(new Date(a.finished_at)).slice(0, 10);

/** Бали учня за останніми спробами, від давнішої до новішої. Ті самі дані є в таблиці під графіком. */
export function ScoreChart({ attempts }: { attempts: AttemptRow[] }) {
  const [active, setActive] = useState<number | null>(null);
  const shown = [...attempts].sort((a, b) => a.finished_at.localeCompare(b.finished_at)).slice(-SHOWN);
  const x = (i: number) => (shown.length > 1 ? (i / (shown.length - 1)) * 100 : 50);
  const y = (score: number) => (1 - score / MAX) * 100;
  const point = active === null ? undefined : shown[active];
  return (
    <figure className="score-chart">
      <figcaption>Бали за спробами{attempts.length > SHOWN && `, останні ${SHOWN}`}</figcaption>
      <div className="plot">
        {[0, 6, 12].map((score) => <span className="grid-line" key={score} style={{ top: `${y(score)}%` }}><small>{score}</small></span>)}
        <div className="points">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={shown.map((a, i) => `${x(i)},${y(a.score)}`).join(" ")} vectorEffect="non-scaling-stroke" />
          </svg>
          {shown.map((a, i) => (
            <button
              key={a.id}
              type="button"
              style={{ left: `${x(i)}%`, top: `${y(a.score)}%` }}
              aria-label={`${day(a)}, ${a.topic}: ${a.score} з ${MAX}`}
              onPointerEnter={() => setActive(i)}
              onPointerLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            />
          ))}
          {point && (
            <div className="tip" aria-hidden="true" style={{ "--x": x(active!) / 100, top: `${y(point.score)}%` } as CSSProperties} data-below={point.score > 6 || undefined}>
              <b>{point.score} з {MAX}</b> {point.topic}<small>{day(point)}</small>
            </div>
          )}
        </div>
      </div>
      <div className="dates"><span>{day(shown[0]!)}</span>{shown.length > 1 && <span>{day(shown.at(-1)!)}</span>}</div>
    </figure>
  );
}
