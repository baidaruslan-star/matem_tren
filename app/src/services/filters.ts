import { NO_FILTERS, type Filters } from "../lib/catalog";
import { readJson, writeJson } from "./storage";

const CATALOG_KEY = "catalog";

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
