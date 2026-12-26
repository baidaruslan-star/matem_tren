import { expect, it } from "vitest";
import { filterCatalog, NO_FILTERS, type CatalogItem } from "../src/lib/catalog";
import { plural } from "../src/lib/scoring";

const items: CatalogItem[] = [
  { grade: 7, subject: "Алгебра", title: "Одночлен", description: "Стандартний вигляд", trainer: false, href: "a" },
  { grade: 7, subject: "Алгебра", title: "Різниця квадратів", trainer: true, href: "b" },
  { grade: 8, subject: "Геометрія", title: "Площі фігур", trainer: false },
];
const titles = (change: object) => filterCatalog(items, { ...NO_FILTERS, ...change }).map((i) => i.title);

it("фільтри", () => {
  expect(titles({})).toHaveLength(3);
  expect(titles({ grade: 7 })).toEqual(["Одночлен"]);
  expect(titles({ grade: 7, trainers: true })).toEqual(["Різниця квадратів"]);
  expect(titles({ subject: "Геометрія" })).toEqual(["Площі фігур"]);
  expect(titles({ query: " СТАНДАРТНИЙ " })).toEqual(["Одночлен"]);
  expect(titles({ query: "немає" })).toEqual([]);
});
it("відмінювання", () => {
  const f = (n: number) => plural(n, ["тест", "тести", "тестів"]);
  expect([1, 2, 5, 11, 12, 21, 22, 112].map(f)).toEqual(
    ["тест", "тести", "тестів", "тестів", "тестів", "тест", "тести", "тестів"]);
});
