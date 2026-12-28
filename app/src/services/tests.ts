import { figureIds } from "../lib/formula";
import type { MathTest, Task } from "../lib/testSchema";
import { allVariants } from "../lib/variants";

// Єдине місце, яке знає, звідки беруться завдання. Якщо з'явиться бекенд, зміниться лише цей файл.
const TESTS = "../../../content/tests/";
const FIGURES = "../../../content/figures/";
const tests = import.meta.glob<MathTest>("../../../content/tests/**/*.json", { import: "default" });
const figures = import.meta.glob<string>("../../../content/figures/**/*.svg", { import: "default", query: "?raw" });

export interface LoadedTest {
  test: MathTest;
  /** Вміст SVG за ідентифікатором малюнка */
  figures: Record<string, string>;
}

export function taskTexts(task: Task): string[] {
  switch (task.type) {
    case "choice":
      return [task.question, ...task.options];
    case "matching":
      return [task.question, ...task.options, ...task.rows.map((r) => r.expression)];
    case "open":
      return [task.question];
  }
}

/** id, наприклад "8/kvadratni-koreni". */
export async function loadTest(id: string): Promise<LoadedTest | null> {
  const key = `${TESTS}${id}.json`;
  if (!Object.hasOwn(tests, key)) return null;
  const test = await tests[key]!();
  const ids = [...new Set(allVariants(test).flatMap((v) => v.tasks).flatMap(taskTexts).flatMap(figureIds))];
  const loaded = await Promise.all(
    ids.map(async (figure) => [figure, (await figures[`${FIGURES}${figure}.svg`]?.()) ?? ""] as const),
  );
  return { test, figures: Object.fromEntries(loaded) };
}
