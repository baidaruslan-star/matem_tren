import { useEffect, useState } from "react";
import { FiguresContext, Formula } from "../components/Formula";
import { Quiz } from "../components/Quiz";
import { StartForm } from "../components/StartForm";
import { loadTest } from "../services/tests";
import { useLoaded } from "./useLoaded";

export function TestPage({ id }: { id: string }) {
  const state = useLoaded(() => loadTest(id));
  const [student, setStudent] = useState({ surname: "", name: "", cls: "" });
  const [attempt, setAttempt] = useState(0);
  const [running, setRunning] = useState(false);

  const title = typeof state === "object" ? `${state.test.title}, ${state.test.grade} клас` : "Тести з математики";
  useEffect(() => {
    document.title = title;
  }, [title]);

  if (state === "loading") return <p role="status">Завантажую тест…</p>;
  if (state === "missing") return <p role="alert">Такого тесту немає.</p>;
  if (state === "failed") return <p role="alert">Не вдалося завантажити тест. Перевір інтернет і онови сторінку.</p>;

  const { test, figures } = state;
  return (
    <main>
      <h1>{test.title}</h1>
      <p className="sub">
        {test.grade} клас, {test.subject.toLowerCase()}. {test.description && <Formula>{test.description}</Formula>}{" "}
        Завдань: {test.tasks.length}, час: {test.minutes} хв.
      </p>
      <FiguresContext value={figures}>
        {running ? (
          <Quiz
            key={attempt}
            test={test}
            student={student}
            attempt={attempt}
            onRestart={() => setRunning(false)}
          />
        ) : (
          <StartForm
            test={test}
            student={student}
            onStudent={setStudent}
            onStart={() => {
              setAttempt((n) => n + 1);
              setRunning(true);
            }}
          />
        )}
      </FiguresContext>
    </main>
  );
}
