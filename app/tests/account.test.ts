import { expect, it } from "vitest";
import { toCsv } from "../src/lib/csv";
import { buildMatrix, type AttemptRow } from "../src/lib/grades";
import { isInAppBrowser, splitName } from "../src/lib/people";
import { parseRoute } from "../src/lib/route";
import { readAll } from "../src/services/groups";

it("адреси", () => {
  expect(parseRoute("")).toEqual({ page: "home" });
  expect(parseRoute("#/test/8/kvadratni-koreni")).toEqual({ page: "test", id: "8/kvadratni-koreni" });
  expect(parseRoute("#/join/abc123")).toEqual({ page: "join", id: "abc123" });
  expect(parseRoute("#/teacher")).toEqual({ page: "teacher" });
  expect(parseRoute("#/teacher/group/7")).toEqual({ page: "group", id: "7" });
  expect(parseRoute("#/teacher/group/7/student/9")).toEqual({ page: "group", id: "7", student: "9" });
  expect(parseRoute("#/owner/teacher/7")).toEqual({ page: "owner-teacher", id: "7" });
  expect(parseRoute("#/teacher/щось")).toEqual({ page: "home" });
});
it("CSV: формули знешкоджено, лапки й роздільники екрановано", () => {
  expect(toCsv([["=1+1", 'а"б', "в;г", 5, null], ["-x", "звичайний"]]))
    .toBe("\uFEFF'=1+1;\"а\"\"б\";\"в;г\";5;\r\n'-x;звичайний");
});
it("таблиця оцінок: перший і найкращий бал, кількість спроб, учні без спроб", () => {
  const student = (id: string, last_name: string) => ({ id, last_name, first_name: "І", group_id: "g" });
  const attempt = (student_id: string, test_id: string, score: number, finished_at = "2") =>
    ({ student_id, test_id, topic: test_id, grade: 8, score, finished_at }) as AttemptRow;
  const { tests, rows } = buildMatrix(
    [student("1", "Яременко"), student("2", "Іваненко")],
    [attempt("1", "б", 5), attempt("1", "б", 9), attempt("1", "б", 7, "1"), attempt("1", "а", 0)],
  );
  expect(tests.map((t) => t.id)).toEqual(["а", "б"]);
  expect(rows.map((r) => [r.student.last_name, r.cells])).toEqual([
    ["Іваненко", [null, null]],
    ["Яременко", [{ best: 0, first: 0, count: 1 }, { best: 9, first: 7, count: 3 }]],
  ]);
});
it("ім'я з Google", () => {
  expect(splitName(" Леся  Українка ")).toEqual({ first_name: "Леся", last_name: "Українка" });
  expect(splitName("")).toEqual({ first_name: "", last_name: "" });
});
it("вбудовані браузери", () => {
  const safari = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
  expect(isInAppBrowser(safari)).toBe(false);
  expect(isInAppBrowser(safari.replace(/ Version.*/, " Mobile/15E148"))).toBe(true);
  expect(isInAppBrowser("Mozilla/5.0 (Linux; Android 15; K; wv) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36")).toBe(true);
  expect(isInAppBrowser("Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36")).toBe(false);
});
it("читає більше ніж одну сторінку рядків", async () => {
  const all = Array.from({ length: 2300 }, (_, i) => i);
  const rows = await readAll(() => ({ range: async (a: number, b: number) => ({ data: all.slice(a, b + 1), error: null }) }));
  expect(rows).toEqual(all);
});
