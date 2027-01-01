import { useState } from "react";
import { unanswered, type Draft } from "../lib/draft";
import { pluralPoints, taskPoints } from "../lib/scoring";
import type { MathTest, Task } from "../lib/testSchema";

const rules = (openPoints: number): Record<Task["type"], string> => ({
  choice: "одна правильна відповідь (по 1 балу).",
  matching: "у кожній парі обери відповідь із запропонованих варіантів (по 1 балу за пару).",
  open: `впиши відповідь (по ${openPoints} ${openPoints === 1 ? "балу" : "бали"}). Від’ємне число записуй зі знаком «−», десятковий дріб через кому, мішане число через пробіл: 2 1/3. Рівні числа зараховуються однаково (0,5 і 1/2), якщо в умові не сказано, як записати відповідь.`,
});

function describeRules(test: MathTest) {
  const RULES = rules(Math.max(...test.tasks.map((t) => (t.type === "open" ? taskPoints(t) : 1))));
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
  /** Варіант наступної спроби, від 0 */
  variant: number;
  /** Скільки всього варіантів */
  variants: number;
  /** Розпочатий раніше тест */
  draft: Draft | null;
  onContinue: (draft: Draft) => void;
  onStart: () => void;
}

export function StartForm({ test, note, variant, variants, draft, onContinue, onStart }: Props) {
  const total = test.tasks.reduce((n, t) => n + taskPoints(t), 0);
  // Час читаємо один раз: сторінка не мусить оновлюватися щосекунди.
  const [openedAt] = useState(() => Date.now());
  if (draft) {
    const isOver = openedAt - draft.startedAt >= test.minutes * 60_000;
    return (
      <div className="panel stack">
        <h2 className="part">Тест не завершено</h2>
        <p>
          Відповіді збережено: {test.tasks.length - unanswered(test, draft.answers).length} з {test.tasks.length}.{" "}
          {isOver ? "Час уже вийшов, але збережене можна здати." : "Час іде далі."}
        </p>
        <p>{note}</p>
        <div className="inline">
          <button className="btn" type="button" onClick={() => onContinue(draft)}>{isOver ? "Здати збережене" : "Продовжити тест"}</button>
          <button className="btn ghost" type="button" onClick={onStart}>Почати заново</button>
        </div>
      </div>
    );
  }
  return (
    <div className="panel stack">
      <ul className="rules">
        {describeRules(test).map((rule) => <li key={rule}>{rule}</li>)}
        <li>Разом {total} {pluralPoints(total)}{total !== 12 && ", результат буде переведено в 12-бальну оцінку"}. Тест можна проходити скільки завгодно разів.</li>
        {variants > 1 && <li>Зараз буде варіант {variant + 1}. Після кожної зданої спроби варіант змінюється.</li>}
      </ul>
      <p>{note}</p>
      <div><button className="btn" type="button" onClick={onStart}>Почати тест</button></div>
    </div>
  );
}
