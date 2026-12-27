import { Fragment, useEffect, useEffectEvent, useRef, useState } from "react";
import { formatClock } from "../lib/format";
import { checkTest, pluralPoints, type Answer } from "../lib/scoring";
import type { MathTest, Task } from "../lib/testSchema";
import type { Profile } from "../services/auth";
import { submitResult, type Attempt, type SubmitStatus } from "../services/results";
import { TaskCard } from "./TaskCard";

const PARTS: Record<Task["type"], string> = {
  choice: "Обери одну правильну відповідь",
  matching: "Установи відповідність",
  open: "Впиши відповідь",
};

const STATUS: Record<SubmitStatus | "sending" | "preview", string> = {
  sending: "Надсилаю результат…",
  sent: "Вчитель отримав результат.",
  failed: "Не вдалося надіслати результат. Він збережений у цьому браузері: перевір інтернет і надішли ще раз.",
  rejected: "Сервер не прийняв результат. Зроби знімок екрана й покажи вчителю.",
  preview: "Ти вчитель, тому результат не збережено.",
};

interface Props {
  id: string;
  test: MathTest;
  profile: Profile;
  onRestart: () => void;
}

/** Одна спроба. Для нової спроби компонент створюється заново (key={attempt}). */
export function Quiz({ id: testId, test, profile, onRestart }: Props) {
  const maxSeconds = test.minutes * 60;
  const [start] = useState(() => new Date());
  const [left, setLeft] = useState(maxSeconds);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [result, setResult] = useState<{ points: number[][]; auto: boolean; attempt: Attempt } | null>(null);
  const [status, setStatus] = useState<SubmitStatus | "sending" | "preview">("sending")
  const [attemptId] = useState(() => crypto.randomUUID());
  const resultRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false);
  const finished = result !== null;

  function finish(auto: boolean) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const points = checkTest(test, answers);
    const end = new Date();
    const attempt: Attempt = {
      id: attemptId,
      testId,
      topic: test.topic ?? test.title,
      grade: test.grade,
      points: points.flat(),
      seconds: Math.min(maxSeconds, Math.max(0, Math.round((end.getTime() - start.getTime()) / 1000))),
      finishedAt: end.toISOString(),
    };
    setResult({ points, auto, attempt });
    send(attempt);
  }

  function send(attempt: Attempt) {
    if (profile.role === "teacher") return setStatus("preview");
    setStatus("sending");
    void submitResult(profile.id, attempt).then(setStatus);
  }

  const tick = useEffectEvent(() => {
    const seconds = Math.max(0, maxSeconds - Math.floor((Date.now() - start.getTime()) / 1000));
    setLeft(seconds);
    if (seconds === 0) finish(true);
  });

  useEffect(() => {
    if (finished) return;
    const id = setInterval(() => tick(), 1000);
    return () => clearInterval(id);
  }, [finished]);

  useEffect(() => {
    // Фігурні дужки обов'язкові: у нових браузерах scrollTo повертає Promise,
    // а React прийняв би його за функцію очищення.
    window.scrollTo({ top: 0 });
  }, []);
  useEffect(() => {
    if (finished) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [finished]);

  const score = result?.points.flat().reduce((a, b) => a + b, 0) ?? 0;
  const total = result?.points.flat().length ?? 0;
  const textKeyboard = test.tasks.some((t) => t.type === "open" && !/^[\d.]+$/.test(String(t.answer)));
  let part = 0;

  return (
    <section>
      <div className={`timer${left <= 300 ? " low" : ""}`}>
        <span>Залишилось часу</span>
        <b>{formatClock(left)}</b>
      </div>
      {test.tasks.map((task, i) => (
        <Fragment key={i}>
          {task.type !== test.tasks[i - 1]?.type && (
            <h2 className="part">Частина {++part}. {PARTS[task.type]}</h2>
          )}
          <TaskCard
            task={task}
            number={i + 1}
            textKeyboard={textKeyboard}
            answer={answers[i]}
            result={result?.points[i]}
            onAnswer={(answer) =>
              setAnswers((old) => test.tasks.map((_, k) => (k === i ? answer : old[k])))
            }
          />
        </Fragment>
      ))}
      {!result ? (
        <div className="actions">
          <button className="btn" type="button" onClick={() => finish(false)}>Завершити та відправити</button>
        </div>
      ) : (
        <div className="panel result" ref={resultRef}>
          <p className="score">{score} з {total}</p>
          <p>
            Оцінка: {score} {pluralPoints(score)} за 12-бальною шкалою.
            {result.auto && " Час вичерпано, тест завершено автоматично."}
          </p>
          <p role="status">{STATUS[status]}</p>
          <div className="actions">
            {status === "failed" && (
              <button className="btn" type="button" onClick={() => send(result.attempt)}>Надіслати ще раз</button>
            )}
            <button className="btn ghost" type="button" onClick={onRestart}>Пройти ще раз</button>
            <a className="btn ghost" href="#/">На головну</a>
          </div>
        </div>
      )}
    </section>
  );
}
