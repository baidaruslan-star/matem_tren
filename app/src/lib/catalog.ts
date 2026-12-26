import type { MathTest } from "./testSchema";

export interface CatalogItem {
  grade: number;
  subject: MathTest["subject"];
  title: string;
  description?: string;
  trainer: boolean;
  /** Куди веде картка; без адреси показуємо «Скоро буде» */
  href?: string;
}

export interface Filters {
  query: string;
  grade: number | null;
  trainers: boolean;
  subject: MathTest["subject"] | null;
}

export const NO_FILTERS: Filters = { query: "", grade: null, trainers: false, subject: null };

export function filterCatalog(items: CatalogItem[], { query, grade, trainers, subject }: Filters) {
  const q = query.trim().toLowerCase();
  return items.filter(
    (item) =>
      (grade === null || (item.grade === grade && item.trainer === trainers)) &&
      (subject === null || item.subject === subject) &&
      (!q || [item.title, item.subject, item.description ?? ""].some((s) => s.toLowerCase().includes(q))),
  );
}
