import { NO_FILTERS, type Filters } from "../lib/catalog";
import { readJson, writeJson } from "./storage";

const RECENT_KEY = "recent";
const CATALOG_KEY = "catalog";
const MAX_RECENT = 2;

/** Адреси тестів і тренажерів, які учень відкривав останніми, від найновішої. */
export function readRecent(): string[] {
  const saved = readJson(RECENT_KEY);
  return Array.isArray(saved) ? saved.filter((href) => typeof href === "string").slice(0, MAX_RECENT) : [];
}

export const rememberRecent = (href: string) =>
  writeJson(RECENT_KEY, [href, ...readRecent().filter((old) => old !== href)].slice(0, MAX_RECENT));

/** Обраний клас і розділ каталогу: учневі не треба щоразу обирати їх знову. */
export function readFilters(): Filters {
  const saved = readJson(CATALOG_KEY) as Partial<Filters> | null;
  const grade = saved?.grade;
  return {
    ...NO_FILTERS,
    grade: typeof grade === "number" && grade >= 5 && grade <= 11 ? grade : null,
    trainers: saved?.trainers === true,
  };
}

export const saveFilters = ({ grade, trainers }: Filters) => writeJson(CATALOG_KEY, { grade, trainers });
