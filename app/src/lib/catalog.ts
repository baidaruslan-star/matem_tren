import type { MathTest } from "./testSchema";

export interface CatalogItem {
  grade: number;
  subject: MathTest["subject"];
  title: string;
  description?: string;
  trainer: boolean;
  /** Куди веде картка; без адреси показуємо «Скоро буде» */
  href?: string;
  /** Тренажер із цієї теми; лише в тестів */
  practice?: string;
}

export interface Filters {
  query: string;
  grade: number | null;
  trainers: boolean;
  subject: MathTest["subject"] | null;
}

export const NO_FILTERS: Filters = { query: "", grade: null, trainers: false, subject: null };

/** Пошук охоплює всі класи, тести й тренажери. Без пошуку показуємо один клас. */
export function filterCatalog(items: CatalogItem[], { query, grade, trainers, subject }: Filters) {
  const q = query.trim().toLowerCase();
  if (q) return items.filter((item) => [item.title, item.subject, item.description ?? ""].some((s) => s.toLowerCase().includes(q)));
  return items.filter(
    (item) => item.grade === grade && item.trainer === trainers && (subject === null || item.subject === subject),
  );
}

/** "8-А" → 8. Назву групи вчитель пише довільно, тож клас може не визначитися. */
export function gradeOfClass(name: string): number | null {
  const grade = Number(/^\s*(\d{1,2})(?!\d)/.exec(name)?.[1]);
  return grade >= 5 && grade <= 11 ? grade : null;
}
