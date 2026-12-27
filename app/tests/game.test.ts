import { expect, it } from "vitest";
import {
  achievements, dayKey, dayStreaks, emptyGame, mergeGames, parseGame, recordSolved, summarize, testStars, trainerStars,
  type Game, type GameAttempt, type Solved,
} from "../src/lib/game";

const DAY = "2026-03-02";
const task = (change: Partial<Solved> = {}): Solved => ({ trainer: "5/a", level: 1, clean: true, series: 1, ...change });
const solve = (n: number, change: Partial<Solved> = {}, game: Game = emptyGame()) =>
  Array.from({ length: n }).reduce<Game>((g) => recordSolved(g, task(change), DAY), game);
const attempt = (id: string, test_id: string, score: number, time = "10:00"): GameAttempt =>
  ({ id, test_id, score, finished_at: `${DAY}T${time}:00+00:00` });
const earned = (game: Game, attempts: GameAttempt[] = [], grades: string[][] = [["5/x", "5/y"]]) =>
  summarize(game, attempts, grades, DAY).badges.filter((b) => b.earned).map((b) => b.id);

it("досвід і зірки за тренажер", () => {
  const game = recordSolved(recordSolved(emptyGame(), task({ level: 4, series: 3 }), DAY), task({ clean: false, series: 0 }), DAY);
  expect(game).toEqual({ xp: 28, days: { [DAY]: 2 }, trainers: { "5/a": { 1: 0, 2: 0, 3: 0, 4: 1 } }, series: 3 });
  expect([9, 10, 30, 60].map((n) => trainerStars({ 1: n, 2: 0, 3: 0, 4: 0 }))).toEqual([0, 1, 2, 3]);
  expect(trainerStars({ 1: 0, 2: 0, 3: 0, 4: 15 })).toBe(3);
});
it("тест дає досвід лише за найкращий результат", () => {
  const s = summarize(emptyGame(), [attempt("1", "5/x", 5), attempt("2", "5/x", 9, "11:00"), attempt("3", "5/x", 2, "12:00")], [], DAY);
  expect([s.xp, s.today, s.stars["#/test/5/x"]]).toEqual([90, 16, 2]);
  expect([3, 4, 7, 10, 12].map(testStars)).toEqual([0, 1, 2, 3, 3]);
});
it("серія днів прощає один пропуск", () => {
  const days = (...list: string[]) => Object.fromEntries(list.map((d) => [d, 10]));
  expect(dayStreaks({}, DAY)).toEqual({ current: 0, best: 0 });
  // межа місяців; сьогоднішній день ще не виконано
  expect(dayStreaks(days("2026-02-26", "2026-02-28", "2026-03-01"), DAY)).toEqual({ current: 3, best: 3 });
  expect(dayStreaks(days("2026-02-25", "2026-02-26", "2026-02-27"), DAY)).toEqual({ current: 0, best: 3 });
  expect(dayStreaks(days("2026-02-25", "2026-02-28"), DAY).current).toBe(1);
  expect(dayStreaks({ [DAY]: 9 }, DAY).current).toBe(0);
});
it("відзнаки", () => {
  expect(earned(emptyGame())).toEqual([]);
  expect(earned(solve(1, { clean: false }))).toEqual(["start"]);
  expect(earned(solve(10, { level: 4, series: 10 }))).toEqual(["start", "series10", "high"]);
  expect(earned(emptyGame(), [attempt("1", "5/x", 4)])).toEqual(["start"]);
  expect(earned(emptyGame(), [attempt("2", "5/x", 12, "11:00"), attempt("1", "5/x", 4), attempt("3", "5/y", 4)]))
    .toEqual(["start", "fixed", "perfect", "grade"]);
  // гірша повторна спроба не є покращенням
  expect(earned(emptyGame(), [attempt("1", "5/x", 9), attempt("2", "5/x", 4, "11:00")])).toEqual(["start"]);
});
it("вітання лише за нове", () => {
  const view = (game: Game) => summarize(game, [], [], DAY);
  const nine = solve(9);
  expect(achievements(view(nine), view(solve(1, {}, nine)))).toEqual(["Ціль на сьогодні виконано!", "Зірка за тему: 1 з 3"]);
  expect(achievements(view(solve(10)), view(solve(11)))).toEqual([]);
  expect(achievements(view(solve(29)), view(solve(30)))).toEqual(["Нове звання: Лічильник!", "Зірка за тему: 2 з 3"]);
});
it("гостьова гра додається до акаунта", () => {
  const merged = mergeGames(solve(2, { series: 5 }), solve(3, { trainer: "6/b", level: 2 }));
  expect(merged).toEqual({ xp: 65, days: { [DAY]: 5 }, series: 5, trainers: { "5/a": { 1: 2, 2: 0, 3: 0, 4: 0 }, "6/b": { 1: 0, 2: 3, 3: 0, 4: 0 } } });
});
it("пошкоджене збереження не ламає гру", () => {
  for (const bad of [null, 5, "x", [], { xp: "9", days: 3, trainers: { a: null }, series: -1 }]) expect(parseGame(bad).xp).toBe(0);
  const game = solve(3);
  expect(parseGame(JSON.parse(JSON.stringify(game)))).toEqual(game);
  expect(parseGame({ days: { "зараз": 5, [DAY]: 2 } }).days).toEqual({ [DAY]: 2 });
  expect(dayKey(new Date(2026, 2, 2, 23, 59))).toBe(DAY);
});
