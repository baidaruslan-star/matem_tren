import type { MathTest, Task } from "./testSchema";

export const variantCount = (test: MathTest): number =>
  Math.max(...test.tasks.map((task) => 1 + (task.variants?.length ?? 0)));

function pickTask(task: Task, n: number): Task {
  const { variants = [], ...base } = task;
  const all = [{}, ...variants];
  return { ...base, ...all[n % all.length] } as Task;
}

/** Тест із числами варіанта n (від 0). Варіант 0 є основним, його отримує кожна перша спроба. */
export const pickVariant = (test: MathTest, n: number): MathTest =>
  ({ ...test, tasks: test.tasks.map((task) => pickTask(task, n)) });

export const allVariants = (test: MathTest): MathTest[] =>
  Array.from({ length: variantCount(test) }, (_, n) => pickVariant(test, n));
