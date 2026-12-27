import { bestScores, byName, type AttemptRow, type Student } from "./grades";
import { taskPoints } from "./scoring";
import type { MathTest } from "./testSchema";

/** Рівні 12-бальної шкали: 0 — початковий (до 3), 3 — високий (10–12) */
export const scoreLevel = (score: number) => (score < 4 ? 0 : score < 7 ? 1 : score < 10 ? 2 : 3);

export const average = (values: number[]): number | null =>
  values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;

export const formatAverage = (value: number | null) => (value === null ? "–" : value.toFixed(1).replace(".", ","));

/** Перша спроба кожного учня: вона найточніше показує, що було незрозуміло. */
export function firstAttempts(attempts: AttemptRow[]): AttemptRow[] {
  const first = new Map<string, AttemptRow>();
  for (const a of attempts) {
    const key = `${a.student_id} ${a.test_id}`;
    const old = first.get(key);
    if (!old || a.finished_at < old.finished_at) first.set(key, a);
  }
  return [...first.values()];
}

export interface StudentStats {
  student: Student;
  /** Середнє найкращих балів; null, якщо учень нічого не здав */
  average: number | null;
  tests: number;
  attempts: number;
  last: string | null;
}

export function studentStats(student: Student, attempts: AttemptRow[]): StudentStats {
  const own = attempts.filter((a) => a.student_id === student.id);
  const best = [...bestScores(own).values()];
  return {
    student,
    average: average(best),
    tests: best.length,
    attempts: own.length,
    last: own.reduce<string | null>((last, a) => (last && last > a.finished_at ? last : a.finished_at), null),
  };
}

export interface TestStats {
  id: string;
  topic: string;
  /** Середній бал перших спроб */
  first: number;
  /** Середнє найкращих балів */
  best: number;
  /** Учні групи, які ще не здавали */
  missing: Student[];
  passed: number;
}

/** Тести, які здавала група, від найважчого за першою спробою. */
export function testStats(members: Student[], attempts: AttemptRow[]): TestStats[] {
  const ids = new Set(members.map((s) => s.id));
  const own = attempts.filter((a) => ids.has(a.student_id));
  const byTest = new Map<string, AttemptRow[]>();
  for (const a of own) byTest.set(a.test_id, [...(byTest.get(a.test_id) ?? []), a]);
  return [...byTest].map(([id, rows]) => {
    const students = new Set(rows.map((a) => a.student_id));
    return {
      id,
      topic: rows[0]!.topic,
      first: average(firstAttempts(rows).map((a) => a.score))!,
      best: average([...students].map((s) => Math.max(...rows.filter((a) => a.student_id === s).map((a) => a.score))))!,
      missing: members.filter((s) => !students.has(s.id)).sort(byName),
      passed: students.size,
    };
  }).sort((a, b) => a.first - b.first || a.topic.localeCompare(b.topic, "uk"));
}

const WEEK = 7 * 86_400_000;

export interface Overview {
  members: number;
  active: number;
  average: number | null;
  week: number;
  /** Ще не здали жодного тесту */
  idle: Student[];
  /** Середній бал на початковому рівні */
  low: StudentStats[];
  tests: TestStats[];
}

export function overview(members: Student[], attempts: AttemptRow[], now: number): Overview {
  const stats = members.map((s) => studentStats(s, attempts)).sort((a, b) => byName(a.student, b.student));
  const active = stats.filter((s) => s.average !== null);
  const ids = new Set(members.map((s) => s.id));
  return {
    members: members.length,
    active: active.length,
    average: average(active.map((s) => s.average!)),
    week: attempts.filter((a) => ids.has(a.student_id) && now - Date.parse(a.finished_at) < WEEK).length,
    idle: stats.filter((s) => s.average === null).map((s) => s.student),
    low: active.filter((s) => scoreLevel(s.average!) === 0).sort((a, b) => a.average! - b.average!),
    tests: testStats(members, attempts),
  };
}

export interface TaskStats {
  number: number;
  /** Частка здобутих балів у перших спробах, від 0 до 1 */
  success: number;
}

/** Завдання тесту від найважчого. attempts — спроби лише цього тесту. */
export function taskStats(test: MathTest, attempts: AttemptRow[]): { tasks: TaskStats[]; count: number } {
  const total = test.tasks.reduce((n, t) => n + taskPoints(t), 0);
  // Якщо кількість балів у тесті змінили, старі спроби не можна розкласти за завданнями.
  const first = firstAttempts(attempts).filter((a) => a.points.length === total);
  if (!first.length) return { tasks: [], count: 0 };
  let from = 0;
  const tasks = test.tasks.map((task, i) => {
    const to = from + taskPoints(task);
    const success = average(first.flatMap((a) => a.points.slice(from, to)))!;
    from = to;
    return { number: i + 1, success };
  });
  return { tasks: tasks.sort((a, b) => a.success - b.success || a.number - b.number), count: first.length };
}
