import { Fragment, useEffect, useEffectEvent, useRef, useState } from "react";
import { formatClock } from "../lib/format";
import { unanswered, type Draft } from "../lib/draft";
import { checkTest, pluralPoints } from "../lib/scoring";
import type { MathTest, Task } from "../lib/testSchema";
import type { Profile } from "../services/auth";
import { removeDraft, saveDraft, saveTaken } from "../services/drafts";
import { submitResult, type Attempt, type SubmitStatus } from "../services/results";
import { testStars } from "../lib/game";
import { useGame } from "../services/game";
import { Stars } from "./Stars";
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

/** Номери завдань, кожен веде до свого завдання. */
function TaskLinks({ numbers }: { numbers: number[] }) {
  const go = (n: number) =>
    document.getElementById(`task-${n}`)?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth",
      block: "center",
    });
  return (
    <span className="links">
      {numbers.map((n) => (
        <button key={n} type="button" aria-label={`До завдання ${n}`} onClick={() => go(n)}>{n}</button>
      ))}
    </span>
  );
}

interface Props {
  id: string;
  /** Тест із числами варіанта draft.variant */
  test: MathTest;
  profile: Profile;
  /** Новий або раніше розпочатий тест */
  draft: Draft;
  /** Скільки разів тест уже здано */
  taken: number;
  /** Адреса тренажера з цієї теми */
  practice?: string;
  onRestart: () => void;
}

/** Одна спроба. Для нової спроби компонент створюється заново (key={attempt}). */
export function Quiz({ id: testId, test, profile, draft, taken, practice, onRestart }: Props) {
  const maxSeconds = test.minutes * 60;
  const [start] = useState(() => new Date(draft.startedAt));
  const [left, setLeft] = useState(maxSeconds);
  const [answers, setAnswers] = useState(draft.answers);
  const [asked, setAsked] = useState(false);
  const [result, setResult] = useState<{ points: number[][]; auto: boolean; attempt: Attempt } | null>(null);
  const [status, setStatus] = useState<SubmitStatus | "sending" | "preview">("sending");
  const resultRef = useRef<HTMLDivElement>(null);
  const finishedRef = useRef(false);
  const game = useGame();
  const [gained, setGained] = useState(0);
  const finished = result !== null;

  function finish(auto: boolean) {
    if (finishedRef.current) return;
    finishedRef.current = true;
    const points = checkTest(test, answers);
    const end = new Date();
    const attempt: Attempt = {
      id: draft.id,
      testId,
      topic: test.topic ?? test.title,
      grade: test.grade,
      points: points.flat(),
      seconds: Math.min(maxSeconds, Math.max(0, Math.round((end.getTime() - start.getTime()) / 1000))),
      finishedAt: end.toISOString(),
    };
    removeDraft(profile.id, testId);
    // Відповіді зараз відкриються, тож наступна спроба буде з іншими числами.
    saveTaken(profile.id, testId, taken + 1);
    setResult({ points, auto, attempt });
    if (profile.role === "student") setGained(game.finished(attempt));
    send(attempt);
  }

  function send(attempt: Attempt) {
    if (profile.role === "teacher") return setStatus("preview");
    setStatus("sending");
    void submitResult(profile.id, attempt).then(setStatus);
  }

  // Відповіді переживають оновлення сторінки. Час при цьому йде далі.
  useEffect(() => {
    if (!finishedRef.current) saveDraft(profile.id, testId, { ...draft, answers });
  }, [profile.id, testId, draft, answers]);

  const tick = useEffectEvent(() => {
    const seconds = Math.max(0, maxSeconds - Math.floor((Date.now() - start.getTime()) / 1000));
    setLeft(seconds);
    if (seconds === 0) finish(true);
  });

  useEffect(() => {
    if (finished) return;
    tick(); // розпочатий раніше тест одразу показує справжній залишок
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
  const missing = unanswered(test, answers);
  const done = test.tasks.length - missing.length;
  const mistakes = result?.points.flatMap((p, i) => (p.includes(0) ? [i + 1] : [])) ?? [];
  let part = 0;

  return (
    <section>
      {!finished && <div className={`timer${left <= 300 ? " low" : ""}`}>
        <span>Виконано <b>{done}</b> з {test.tasks.length}</span>
        <span className="clock"><span>Залишилось </span><b>{formatClock(left)}</b></span>
        <progress max={test.tasks.length} value={done} aria-label="Виконано завдань" />
      </div>}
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
        asked && missing.length > 0 ? (
          <div className="panel stack confirm" role="alert">
            <p><b>Є завдання без відповіді.</b> Натисни на номер, щоб повернутися:</p>
            <TaskLinks numbers={missing} />
            <div className="inline">
              <button className="btn" type="button" onClick={() => setAsked(false)}>Продовжити тест</button>
              <button className="btn ghost" type="button" onClick={() => finish(false)}>Здати так</button>
            </div>
          </div>
        ) : (
          <div className="actions">
            <button className="btn" type="button" onClick={() => (missing.length ? setAsked(true) : finish(false))}>
              Завершити та відправити
            </button>
          </div>
        )
      ) : (
        <div className="panel result" ref={resultRef}>
          <p className="score">{score} з {total}</p>
          {profile.role === "student" && (
            <p className="won">
              <Stars count={testStars(score)} />
              {gained > 0 && <span className="gain">+{gained} досвіду</span>}
            </p>
          )}
          <p>
            Оцінка: {score} {pluralPoints(score)} за 12-бальною шкалою.
            {result.auto && " Час вичерпано, тест завершено автоматично."}
          </p>
          <p role="status">{STATUS[status]}</p>
          {mistakes.length > 0 && (
            <div className="review">
              <p>Переглянь помилки, там є правильні відповіді:</p>
              <TaskLinks numbers={mistakes} />
            </div>
          )}
          {mistakes.length > 0 && practice && (
            <p><a href={practice}>Потренуватися з цієї теми</a> і спробувати ще раз.</p>
          )}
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
