import { bestScores, type AttemptRow } from "./grades";
import { LEVELS, type Level } from "../trainers/core/types";

// Гра окремо від оцінок: досвід, зірки й відзнаки не впливають на 12-бальну шкалу.

/** Скільки завдань на день треба розв'язати */
export const DAILY_GOAL = 10;

export const RANKS = [
  { name: "Новачок", from: 0 },
  { name: "Лічильник", from: 300 },
  { name: "Знавець", from: 1000 },
  { name: "Магістр", from: 2500 },
  { name: "Архімед", from: 6000 },
];

/** Те, що зберігає браузер: робота в тренажерах. Досвід за тести рахуємо зі спроб. */
export interface Game {
  xp: number;
  /** День "2026-01-31" → розв'язано завдань */
  days: Record<string, number>;
  /** id тренажера → правильні відповіді без підказок на кожному рівні */
  trainers: Record<string, Record<Level, number>>;
  /** Найдовша серія без помилок */
  series: number;
}

export type GameAttempt = Pick<AttemptRow, "id" | "test_id" | "score" | "finished_at">;

export interface Solved {
  trainer: string;
  level: Level;
  /** З першого разу й без підказок */
  clean: boolean;
  /** Поточна серія без помилок */
  series: number;
}

export const emptyGame = (): Game => ({ xp: 0, days: {}, trainers: {}, series: 0 });

const count = (value: unknown) => (typeof value === "number" && value > 0 && Number.isFinite(value) ? Math.floor(value) : 0);
const entries = (value: unknown) => (value && typeof value === "object" ? Object.entries(value as Record<string, unknown>) : []);
const byLevel = (value: (level: Level) => number) => Object.fromEntries(LEVELS.map((l) => [l, value(l)])) as Record<Level, number>;

export function parseGame(saved: unknown): Game {
  const game = saved as Partial<Record<keyof Game, unknown>> | null;
  return {
    xp: count(game?.xp),
    days: Object.fromEntries(entries(game?.days).filter(([day]) => /^\d{4}-\d\d-\d\d$/.test(day)).map(([day, n]) => [day, count(n)])),
    trainers: Object.fromEntries(
      entries(game?.trainers).map(([id, levels]) => [id, byLevel((l) => count((levels as Record<number, unknown> | null)?.[l]))]),
    ),
    series: count(game?.series),
  };
}

/** Додає до акаунта те, що учень розв'язав до входу. */
export function mergeGames(a: Game, b: Game): Game {
  const days = { ...a.days };
  for (const [day, n] of Object.entries(b.days)) days[day] = (days[day] ?? 0) + n;
  const trainers = { ...a.trainers };
  for (const [id, levels] of Object.entries(b.trainers)) trainers[id] = byLevel((l) => (trainers[id]?.[l] ?? 0) + levels[l]);
  return { xp: a.xp + b.xp, days, trainers, series: Math.max(a.series, b.series) };
}

/** Складніший рівень дає більше; за виправлену відповідь теж є трохи досвіду. */
export const solvedXp = ({ clean, level }: Solved) => (clean ? 5 + 5 * level : 3);

export function recordSolved(game: Game, solved: Solved, day: string): Game {
  const old = game.trainers[solved.trainer];
  return {
    xp: game.xp + solvedXp(solved),
    days: { ...game.days, [day]: (game.days[day] ?? 0) + 1 },
    trainers: solved.clean
      ? { ...game.trainers, [solved.trainer]: byLevel((l) => (old?.[l] ?? 0) + (l === solved.level ? 1 : 0)) }
      : game.trainers,
    series: solved.clean ? Math.max(game.series, solved.series) : game.series,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");
/** День за годинником учня */
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayNumber = (key: string) => Date.parse(key) / 86_400_000;

/** Серії днів із виконаною ціллю. Один пропущений день серію не перериває, але й не зараховується. */
export function dayStreaks(days: Record<string, number>, today: string): { current: number; best: number } {
  let run = 0;
  let best = 0;
  let last = -Infinity;
  for (const day of Object.keys(days).filter((d) => days[d]! >= DAILY_GOAL && d <= today).map(dayNumber).sort((a, b) => a - b)) {
    run = day - last <= 2 ? run + 1 : 1;
    best = Math.max(best, run);
    last = day;
  }
  return { current: dayNumber(today) - last <= 2 ? run : 0, best };
}

const threshold = (value: number, limits: number[]) => limits.filter((limit) => value >= limit).length;
export const testStars = (score: number) => threshold(score, [4, 7, 10]);
/** Завдання рівня n дає n очок, тож на складнішому рівні зірки ближчі. */
export const trainerStars = (levels: Record<Level, number>) =>
  threshold(LEVELS.reduce((sum, l) => sum + l * levels[l], 0), [10, 30, 60]);

export const TEST_XP = 10;

export interface Badge {
  id: string;
  /** Напис на значку */
  sign: string;
  name: string;
  how: string;
  earned: boolean;
}

export interface Summary {
  xp: number;
  /** Номер звання в RANKS */
  rank: number;
  today: number;
  streak: number;
  /** Адреса теми → зірки */
  stars: Record<string, number>;
  badges: Badge[];
}

/** grades — id наявних тестів, окремо для кожного класу */
export function summarize(game: Game, attempts: GameAttempt[], grades: string[][], today: string): Summary {
  const best = bestScores(attempts);
  const days = { ...game.days };
  const first = new Map<string, GameAttempt>();
  for (const a of attempts) {
    const day = dayKey(new Date(a.finished_at));
    days[day] = (days[day] ?? 0) + a.score;
    if (a.finished_at < (first.get(a.test_id)?.finished_at ?? "~")) first.set(a.test_id, a);
  }
  const streaks = dayStreaks(days, today);
  const xp = game.xp + [...best.values()].reduce((sum, score) => sum + score * TEST_XP, 0);
  const levels = Object.values(game.trainers);
  const solved = (level: Level) => levels.reduce((sum, l) => sum + l[level], 0);
  const passed = (id: string) => testStars(best.get(id) ?? 0) > 0;
  const badge = (id: string, sign: string, name: string, how: string, earned: boolean): Badge => ({ id, sign, name, how, earned });
  return {
    xp,
    rank: threshold(xp, RANKS.map((r) => r.from)) - 1,
    today: days[today] ?? 0,
    streak: streaks.current,
    stars: Object.fromEntries([
      ...[...best].map(([id, score]) => [`#/test/${id}`, testStars(score)]),
      ...Object.entries(game.trainers).map(([id, l]) => [`#/trainer/${id}`, trainerStars(l)]),
    ]),
    badges: [
      badge("start", "1", "Перший крок", "Розв’яжи перше завдання", xp > 0),
      badge("series10", "10", "Без помилок", "10 правильних відповідей поспіль у тренажері", game.series >= 10),
      badge("series25", "25", "Снайпер", "25 правильних відповідей поспіль у тренажері", game.series >= 25),
      badge("hundred", "100", "Сотня", "100 завдань у тренажерах без підказок", LEVELS.reduce((sum, l) => sum + solved(l), 0) >= 100),
      badge("high", "x²", "Висота", "10 завдань високого рівня", solved(4) >= 10),
      badge("explorer", "★", "Дослідник", "Зірка в п’яти тренажерах", levels.filter((l) => trainerStars(l) > 0).length >= 5),
      badge("days3", "3д", "Розгін", "Серія з 3 днів", streaks.best >= 3),
      badge("days7", "7д", "Тиждень", "Серія з 7 днів", streaks.best >= 7),
      badge("fixed", "↑", "Робота над помилками", "Покращ свій результат тесту", [...first].some(([id, a]) => best.get(id)! > a.score)),
      badge("perfect", "12", "Дванадцятка", "Набери 12 балів за тест", [...best.values()].some((score) => score >= 12)),
      badge("grade", "∀", "Усі теми класу", "Зірка за кожен тест свого класу", grades.some((ids) => ids.length > 0 && ids.every(passed))),
    ],
  };
}

/** Що святкувати після завдання чи тесту. */
export function achievements(before: Summary, after: Summary): string[] {
  const list: string[] = [];
  if (after.rank > before.rank) list.push(`Нове звання: ${RANKS[after.rank]!.name}!`);
  if (before.today < DAILY_GOAL && after.today >= DAILY_GOAL) list.push("Ціль на сьогодні виконано!");
  after.badges.forEach((badge, i) => {
    if (badge.earned && !before.badges[i]!.earned) list.push(`Відзнака «${badge.name}»`);
  });
  for (const [href, stars] of Object.entries(after.stars)) {
    if (href.startsWith("#/trainer/") && stars > (before.stars[href] ?? 0)) list.push(`Зірка за тему: ${stars} з 3`);
  }
  return list;
}
