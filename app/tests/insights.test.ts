import { expect, it } from "vitest";
import type { AttemptRow } from "../src/lib/grades";
import { formatAverage, overview, scoreLevel, studentStats, taskStats, testStats } from "../src/lib/insights";
import type { MathTest } from "../src/lib/testSchema";

const student = (id: string) => ({ id, last_name: id, first_name: "І", group_id: "g" });
const members = ["А", "Б", "В"].map(student);
const attempt = (student_id: string, test_id: string, score: number, day: number, points: number[] = []): AttemptRow =>
  ({ id: `${student_id}${test_id}${day}`, student_id, group_id: "g", test_id, topic: test_id, grade: 8, points, score, duration_s: 1, finished_at: `2026-03-${10 + day}T10:00:00+00:00` });
const attempts = [
  attempt("А", "t1", 10, 3), attempt("А", "t1", 4, 1), attempt("А", "t2", 6, 2),
  attempt("Б", "t1", 2, 9), attempt("колишній", "t1", 12, 9),
];

it("огляд групи", () => {
  const view = overview(members, attempts, Date.parse("2026-03-21T00:00:00Z"));
  expect(view).toMatchObject({ members: 3, active: 2, average: 5, week: 1 });
  expect(view.idle.map((s) => s.id)).toEqual(["В"]);
  expect(view.low.map((s) => s.student.id)).toEqual(["Б"]);
  expect(overview([], [], 0)).toMatchObject({ members: 0, average: null, tests: [] });
});
it("тести: середнє першої й найкращої спроби, хто не здав; колишні учні не враховані", () => {
  expect(testStats(members, attempts).map((t) => [t.id, t.first, t.best, t.passed, t.missing.map((s) => s.id)])).toEqual([
    ["t1", 3, 6, 2, ["В"]],
    ["t2", 6, 6, 1, ["Б", "В"]],
  ]);
});
it("учень", () => {
  expect(studentStats(members[0]!, attempts)).toMatchObject({ average: 8, tests: 2, attempts: 3, last: "2026-03-13T10:00:00+00:00" });
  expect(studentStats(members[2]!, attempts)).toMatchObject({ average: null, tests: 0, last: null });
  expect([formatAverage(7.25), formatAverage(null)]).toEqual(["7,3", "–"]);
  expect([0, 3.9, 4, 7, 10].map(scoreLevel)).toEqual([0, 0, 1, 2, 3]);
});
it("найважчі завдання рахуються за першою спробою", () => {
  const test = {
    tasks: [
      { type: "choice", question: "?", options: ["1", "2"], answer: 0 },
      { type: "matching", question: "?", options: ["1", "2"], rows: [{ expression: "a", answer: 0 }, { expression: "b", answer: 1 }] },
      { type: "open", question: "?", answer: "5" },
    ],
  } as unknown as MathTest;
  const rows = [
    attempt("А", "t", 2, 1, [1, 1, 0, 0]), attempt("А", "t", 4, 2, [1, 1, 1, 1]),
    attempt("Б", "t", 1, 1, [0, 1, 0, 0]), attempt("В", "t", 3, 1, [1, 1, 1]),
  ];
  expect(taskStats(test, rows)).toEqual({ count: 2, tasks: [{ number: 3, success: 0 }, { number: 1, success: 0.5 }, { number: 2, success: 0.5 }] });
  expect(taskStats(test, [])).toEqual({ count: 0, tasks: [] });
});
