import { taskPoints } from "../lib/scoring";
import type { MathTest, Task } from "../lib/testSchema";

const RULES: Record<Task["type"], string> = {
  choice: "одна правильна відповідь (по 1 балу).",
  matching: "у кожній парі обери відповідь із запропонованих варіантів (по 1 балу за пару).",
  open: "впиши відповідь (по 1 балу). Від’ємне число записуй зі знаком «−», десятковий дріб через кому.",
};

function describeRules(test: MathTest) {
  return (Object.keys(RULES) as Task["type"][]).flatMap((type) => {
    const numbers = test.tasks.flatMap((t, i) => (t.type === type ? [i + 1] : []));
    if (!numbers.length) return [];
    const first = numbers[0]!;
    const last = numbers.at(-1)!;
    const consecutive = last - first === numbers.length - 1;
    const label = numbers.length === 1 ? `${first}` : consecutive ? `${first}–${last}` : numbers.join(", ");
    return [`Завдання ${label}: ${RULES[type]}`];
  });
}

interface Props {
  test: MathTest;
  /** Хто проходить і куди піде результат */
  note: string;
  onStart: () => void;
}

export function StartForm({ test, note, onStart }: Props) {
  const total = test.tasks.reduce((n, t) => n + taskPoints(t), 0);
  return (
    <div className="panel stack">
      <ul className="rules">
        {describeRules(test).map((rule) => <li key={rule}>{rule}</li>)}
        <li>Разом {total} балів. Тест можна проходити скільки завгодно разів.</li>
      </ul>
      <p>{note}</p>
      <div><button className="btn" type="button" onClick={onStart}>Почати тест</button></div>
    </div>
  );
}
