import { useState, type FormEvent } from "react";
import { taskPoints } from "../lib/scoring";
import type { MathTest, Task } from "../lib/testSchema";
import type { Student } from "../services/results";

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
  student: Student;
  onStudent: (student: Student) => void;
  onStart: () => void;
}

export function StartForm({ test, student, onStudent, onStart }: Props) {
  const [error, setError] = useState("");
  const total = test.tasks.reduce((n, t) => n + taskPoints(t), 0);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (Object.values(student).some((v) => !v.trim())) {
      setError("Заповни прізвище, ім’я та клас.");
      return;
    }
    onStart();
  }

  const field = (key: keyof Student) => ({
    type: "text",
    value: student[key],
    onChange: (e: { target: { value: string } }) => onStudent({ ...student, [key]: e.target.value }),
  });

  return (
    <form className="panel" onSubmit={submit} noValidate>
      <ul className="rules">
        {describeRules(test).map((rule) => <li key={rule}>{rule}</li>)}
        <li>Разом {total} балів. Тест можна проходити скільки завгодно разів.</li>
      </ul>
      <div className="fields">
        <label className="f">Прізвище<input {...field("surname")} autoComplete="family-name" /></label>
        <label className="f">Ім’я<input {...field("name")} autoComplete="given-name" /></label>
        <label className="f">Клас<input {...field("cls")} placeholder={`${test.grade}-А`} /></label>
      </div>
      <button className="btn" type="submit">Почати тест</button>
      <p className="err" role="alert">{error}</p>
    </form>
  );
}
