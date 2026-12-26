import { useEffect, useState } from "react";
import { Formula } from "../components/Formula";
import { Quiz } from "../components/Quiz";
import { StartForm } from "../components/StartForm";
import type { MathTest } from "../lib/testSchema";
import { loadTest } from "../services/tests";

type LoadState = MathTest | "loading" | "missing" | "failed";

export function TestPage({ id, homeUrl }: { id: string; homeUrl: string }) {
  const [test, setTest] = useState<LoadState>("loading");
  const [student, setStudent] = useState({ surname: "", name: "", cls: "" });
  const [attempt, setAttempt] = useState(0);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    let current = true;
    loadTest(id).then(
      (loaded) => current && setTest(loaded ?? "missing"),
      () => current && setTest("failed"),
    );
    return () => {
      current = false;
    };
  }, [id]);

  const title = typeof test === "object" ? `${test.title}, ${test.grade} клас` : "Тести з математики";
  useEffect(() => {
    document.title = title;
  }, [title]);

  if (test === "loading") return <p role="status">Завантажую тест…</p>;
  if (test === "missing") return <p role="alert">Такого тесту немає.</p>;
  if (test === "failed") return <p role="alert">Не вдалося завантажити тест. Перевір інтернет і онови сторінку.</p>;

  return (
    <main>
      <h1>{test.title}</h1>
      <p className="sub">
        {test.grade} клас, {test.subject.toLowerCase()}. <Formula>{test.description}</Formula>{" "}
        Завдань: {test.tasks.length}, час: {test.minutes} хв.
      </p>
      {running ? (
        <Quiz
          key={attempt}
          test={test}
          student={student}
          attempt={attempt}
          homeUrl={homeUrl}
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
    </main>
  );
}
