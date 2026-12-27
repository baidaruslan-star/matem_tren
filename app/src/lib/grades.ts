import { fullName, type Named } from "./people";

export interface AttemptRow {
  id: string;
  student_id: string;
  group_id: string;
  test_id: string;
  topic: string;
  grade: number;
  points: number[];
  score: number;
  duration_s: number;
  finished_at: string;
}

export interface Student extends Named {
  id: string;
  group_id: string | null;
}

export interface Cell {
  best: number;
  /** Бал першої спроби */
  first: number;
  count: number;
}

export interface Matrix {
  tests: { id: string; topic: string }[];
  rows: { student: Student; cells: (Cell | null)[] }[];
}

export const byName = (a: Named, b: Named) => fullName(a).localeCompare(fullName(b), "uk");

/** Таблиця «учень × тест»: перший і найкращий бал, кількість спроб. */
export function buildMatrix(students: Student[], attempts: AttemptRow[]): Matrix {
  const topics = new Map<string, { id: string; topic: string; grade: number }>();
  const cells = new Map<string, Cell & { at: string }>();
  for (const a of attempts) {
    topics.set(a.test_id, { id: a.test_id, topic: a.topic, grade: a.grade });
    const key = `${a.student_id} ${a.test_id}`;
    const old = cells.get(key);
    const isFirst = !old || a.finished_at < old.at;
    cells.set(key, {
      best: Math.max(old?.best ?? 0, a.score),
      first: isFirst ? a.score : old.first,
      at: isFirst ? a.finished_at : old.at,
      count: (old?.count ?? 0) + 1,
    });
  }
  const tests = [...topics.values()]
    .sort((a, b) => a.grade - b.grade || a.topic.localeCompare(b.topic, "uk"))
    .map(({ id, topic }) => ({ id, topic }));
  return {
    tests,
    rows: [...students].sort(byName).map((student) => ({
      student,
      cells: tests.map((t) => {
        const cell = cells.get(`${student.id} ${t.id}`);
        return cell ? { best: cell.best, first: cell.first, count: cell.count } : null;
      }),
    })),
  };
}

/** Найкращий бал за кожен тест */
export function bestScores(attempts: Pick<AttemptRow, "test_id" | "score">[]): Map<string, number> {
  const best = new Map<string, number>();
  for (const a of attempts) best.set(a.test_id, Math.max(best.get(a.test_id) ?? 0, a.score));
  return best;
}
