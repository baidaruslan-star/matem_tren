import { useEffect, useEffectEvent, type CSSProperties } from "react";
import "../styles/game.css";

const SIGNS = ["+", "−", "×", "÷", "=", "π", "√", "%"];
const DURATION = 4500;

interface Props {
  notice: { id: number; lines: string[] } | null;
  effects: boolean;
  onEnd: () => void;
}

/** Вітання зверху екрана. Не забирає фокус і не перехоплює натискань, щоб не заважати розв'язувати. */
export function Celebration({ notice, effects, onEnd }: Props) {
  const end = useEffectEvent(onEnd);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => end(), DURATION);
    return () => clearTimeout(timer);
  }, [notice]);

  return (
    <div className="celebration">
      <div role="status">
        {notice && (
          <div className="notice" key={notice.id}>
            {notice.lines.map((line) => <p key={line}>{line}</p>)}
          </div>
        )}
      </div>
      {notice && effects && (
        <div className="signs" aria-hidden="true" key={notice.id}>
          {Array.from({ length: 18 }, (_, i) => (
            <i key={i} style={{ "--x": `${(i * 37) % 100}%`, "--d": `${(i % 6) * 0.12}s`, "--hue": (i * 47) % 360 } as CSSProperties}>
              {SIGNS[i % SIGNS.length]}
            </i>
          ))}
        </div>
      )}
    </div>
  );
}
