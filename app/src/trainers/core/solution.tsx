import type { ReactElement } from "react";
import { Formula } from "../../components/Formula";

type Part = string | ReactElement;

/** Рядок розв'язку: тексти в розмітці формул і малюнки обчислень. */
export interface SolutionLine {
  muted: boolean;
  parts: Part[];
}

export const line = (...parts: Part[]): SolutionLine => ({ muted: false, parts });
/** Рядок-примітка: «Перевірка: …», «Відповідь: …». */
export const note = (...parts: Part[]): SolutionLine => ({ muted: true, parts });
/** Пояснення дрібнішим шрифтом усередині рядка. */
export const aside = (text: string) => <span className="nt"><Formula>{text}</Formula></span>;

/** Змінює тексти рядка, малюнки лишає як є. */
export const mapText = (l: SolutionLine, change: (text: string) => string): SolutionLine => ({
  ...l,
  parts: l.parts.map((p) => (typeof p === "string" ? change(p) : p)),
});

export function SolutionLines({ lines }: { lines: SolutionLine[] }) {
  return lines.map(({ muted, parts }, i) => (
    <div className={muted ? "ln nt" : "ln"} key={i}>
      {parts.map((part, j) => <span key={j}>{typeof part === "string" ? <Formula>{part}</Formula> : part}</span>)}
    </div>
  ));
}
