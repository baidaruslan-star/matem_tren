import { expect, it } from "vitest";
import { filterCatalog, gradeOfClass, NO_FILTERS, type CatalogItem } from "../src/lib/catalog";
import { plural } from "../src/lib/scoring";

const items: CatalogItem[] = [
  { grade: 7, subject: "Алгебра", title: "Одночлен", description: "Стандартний вигляд", trainer: false, href: "a" },
  { grade: 7, subject: "Алгебра", title: "Різниця квадратів", trainer: true, href: "b" },
  { grade: 8, subject: "Геометрія", title: "Площі фігур", trainer: false, href: "c" },
];
const titles = (change: object) => filterCatalog(items, { ...NO_FILTERS, ...change }).map((i) => i.title);

it("фільтри", () => {
  expect(titles({})).toEqual([]);
  expect(titles({ grade: 7 })).toEqual(["Одночлен"]);
  expect(titles({ grade: 7, trainers: true })).toEqual(["Різниця квадратів"]);
  expect(titles({ grade: 8, subject: "Геометрія" })).toEqual(["Площі фігур"]);
  expect(titles({ query: " СТАНДАРТНИЙ " })).toEqual(["Одночлен"]);
  expect(titles({ query: "немає" })).toEqual([]);
});
it("пошук охоплює всі класи й тренажери", () => {
  expect(titles({ grade: 8, query: "алгебра" })).toEqual(["Одночлен", "Різниця квадратів"]);
});
it("тест іспиту стоїть у своїй вкладці, а не в класі", () => {
  const exam: CatalogItem = { grade: 11, subject: "Математика", title: "НМТ", trainer: false, href: "x", exam: "НМТ-2026" };
  const own: CatalogItem = { grade: 11, subject: "Алгебра", title: "Логарифми", trainer: false, href: "y" };
  const find = (grade: 11 | "НМТ-2025" | "НМТ-2026") => filterCatalog([exam, own], { ...NO_FILTERS, grade }).map((i) => i.title);
  expect(find(11)).toEqual(["Логарифми"]);
  expect(find("НМТ-2026")).toEqual(["НМТ"]);
  expect(find("НМТ-2025")).toEqual([]);
});

it("клас із назви групи", () => {
  expect(["8-А", "11 клас", " 5б", "Гурток", "12-А", "2026"].map(gradeOfClass)).toEqual([8, 11, 5, null, null, null]);
});
it("відмінювання", () => {
  const f = (n: number) => plural(n, ["тест", "тести", "тестів"]);
  expect([1, 2, 5, 11, 12, 21, 22, 112].map(f)).toEqual(
    ["тест", "тести", "тестів", "тестів", "тестів", "тест", "тести", "тестів"]);
});
