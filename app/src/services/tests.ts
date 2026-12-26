import type { MathTest } from "../lib/testSchema";

// Єдине місце, яке знає, звідки беруться завдання. Якщо з'явиться бекенд, зміниться лише цей файл.
const PREFIX = "../../../content/tests/";
const files = import.meta.glob<MathTest>("../../../content/tests/**/*.json", { import: "default" });

const idFromPath = (path: string) => path.slice(PREFIX.length, -".json".length);

/** Ідентифікатори тестів, наприклад "8/kvadratni-koreni". */
export const testIds: string[] = Object.keys(files).map(idFromPath).sort();

export async function loadTest(id: string): Promise<MathTest | null> {
  const load = testIds.includes(id) ? files[`${PREFIX}${id}.json`] : undefined;
  return load ? load() : null;
}
