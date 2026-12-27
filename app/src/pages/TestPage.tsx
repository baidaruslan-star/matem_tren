import { useEffect, useState } from "react";
import catalog from "virtual:catalog";
import { FiguresContext, Formula } from "../components/Formula";
import { Gate, JoinByCode } from "../components/Gate";
import { Quiz } from "../components/Quiz";
import { StartForm } from "../components/StartForm";
import { parseDraft, type Draft } from "../lib/draft";
import { fullName } from "../lib/people";
import type { Profile } from "../services/auth";
import { readDraft } from "../services/drafts";
import { rememberRecent } from "../services/recent";
import { loadTest } from "../services/tests";
import { useLoaded } from "./useLoaded";

export function TestPage({ id }: { id: string }) {
  const state = useLoaded(() => loadTest(id));
  // Хто почав тест. Поки тест триває, вихід в іншій вкладці його не перериває.
  const [running, setRunning] = useState<{ profile: Profile; draft: Draft } | null>(null);

  const title = typeof state === "object" ? `${state.test.title}, ${state.test.grade} клас` : "Тести з математики";
  useEffect(() => {
    document.title = title;
  }, [title]);

  if (state === "loading") return <p role="status">Завантажую тест…</p>;
  if (state === "missing") return <p role="alert">Такого тесту немає.</p>;
  if (state === "failed") return <p role="alert">Не вдалося завантажити тест. Перевір інтернет і онови сторінку.</p>;

  const { test, figures } = state;
  function start(profile: Profile, draft: Draft) {
    rememberRecent(`#/test/${id}`);
    setRunning({ profile, draft });
  }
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
            key={running.draft.id}
            id={id}
            test={test}
            profile={running.profile}
            draft={running.draft}
            practice={catalog.find((item) => item.href === `#/test/${id}`)?.practice}
            onRestart={() => setRunning(null)}
          />
        ) : (
          <Gate reason="Увійди, щоб пройти тест: результат побачиш ти і твій вчитель.">
            {(profile) =>
              profile.role === "student" && !profile.group ? (
                <div className="panel"><JoinByCode /></div>
              ) : (
                <StartForm
                  test={test}
                  note={
                    profile.group
                      ? `${fullName(profile)}, ${profile.group.class_name}. Результат отримає ${profile.group.teacher}.`
                      : "Ти проходиш тест як вчитель: результат не збережеться."
                  }
                  draft={parseDraft(readDraft(profile.id, id), test)}
                  onContinue={(draft) => start(profile, draft)}
                  onStart={() => start(profile, { id: crypto.randomUUID(), startedAt: Date.now(), answers: [] })}
                />
              )
            }
          </Gate>
        )}
      </FiguresContext>
    </main>
  );
}
