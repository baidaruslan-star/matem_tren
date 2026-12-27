import { legacyHtmlToMarkup } from "./legacyHistory";
import { LEVELS, type Level } from "./types";

// Формат, у якому прогрес зберігали старі тренажери: зміниться він, і учні втратять свої успіхи.
export interface Progress {
  level: Level;
  mode: string;
  /** Розв'язувати за кроками чи записувати лише відповідь; є тільки в тренажерах із кроками */
  way?: "steps" | "ans";
  /** Рекорд серії */
  best: number;
  lv: Record<Level, { ok: number; bad: number }>;
  /** Останні завдання: y — правильно, t — запис */
  hist: { y: boolean; t: string }[];
}

const HISTORY = 6;
const count = (value: unknown) => (typeof value === "number" && value >= 0 ? Math.floor(value) : 0);

const emptyLevels = () => Object.fromEntries(LEVELS.map((l) => [l, { ok: 0, bad: 0 }])) as Progress["lv"];

export const emptyProgress = (mode: string): Progress => ({ level: 1, mode, best: 0, lv: emptyLevels(), hist: [] });

/** Читає збережене; пошкоджені або невідомі поля замінює початковими. */
export function parseProgress(json: string | null, modes: string[], defaultMode: string): Progress {
  const progress = emptyProgress(defaultMode);
  let saved: Partial<Record<keyof Progress, unknown>> | null = null;
  try {
    saved = JSON.parse(json ?? "null");
  } catch {
    // пошкоджений запис
  }
  if (!saved || typeof saved !== "object") return progress;
  if (LEVELS.includes(saved.level as Level)) progress.level = saved.level as Level;
  if (modes.includes(saved.mode as string)) progress.mode = saved.mode as string;
  if (saved.way === "steps" || saved.way === "ans") progress.way = saved.way;
  progress.best = count(saved.best);
  const levels = saved.lv as Record<number, { ok?: unknown; bad?: unknown } | undefined> | undefined;
  for (const l of LEVELS) progress.lv[l] = { ok: count(levels?.[l]?.ok), bad: count(levels?.[l]?.bad) };
  if (Array.isArray(saved.hist)) {
    progress.hist = saved.hist
      .map((h) => ({ y: !!h?.y, t: typeof h?.h === "string" ? legacyHtmlToMarkup(h.h) : h?.t }))
      .filter((h) => typeof h.t === "string")
      .slice(0, HISTORY);
  }
  return progress;
}

/** Додає відповідь. Після підказки (helped) вона потрапляє лише в історію. */
export function recordAnswer(p: Progress, right: boolean, helped: boolean, streak: number, record: string): Progress {
  const level = p.lv[p.level];
  return {
    ...p,
    best: Math.max(p.best, streak),
    lv: helped
      ? p.lv
      : { ...p.lv, [p.level]: { ok: level.ok + (right ? 1 : 0), bad: level.bad + (right ? 0 : 1) } },
    hist: [{ y: right, t: record }, ...p.hist].slice(0, HISTORY),
  };
}
