import { useEffect, useState } from "react";
import catalog from "virtual:catalog";
import { FiguresContext, Formula } from "../components/Formula";
import { Gate, JoinByCode } from "../components/Gate";
import { Quiz } from "../components/Quiz";
import { StartForm } from "../components/StartForm";
import { parseDraft, type Draft } from "../lib/draft";
import { formatMinutes } from "../lib/format";
import { fullName } from "../lib/people";
import { pickVariant, variantCount } from "../lib/variants";
import type { Profile } from "../services/auth";
import { readDraft, readTaken } from "../services/drafts";
import { useGame } from "../services/game";
import { loadTest } from "../services/tests";
import { useLoaded } from "./useLoaded";

export function TestPage({ id }: { id: string }) {
  const state = useLoaded(() => loadTest(id));
  const game = useGame();
  // Хто почав тест. Поки тест триває, вихід в іншій вкладці його не перериває.
  const [running, setRunning] = useState<{ profile: Profile; draft: Draft; taken: number } | null>(null);

  const title = typeof state === "object" ? state.test.exam ? state.test.title : `${state.test.title}, ${state.test.grade} клас` : "Тести з математики";
  useEffect(() => {
    document.title = title;
  }, [title]);

  if (state === "loading") return <p role="status">Завантажую тест…</p>;
  if (state === "missing") return <p role="alert">Такого тесту немає.</p>;
  if (state === "failed") return <p role="alert">Не вдалося завантажити тест. Перевір інтернет і онови сторінку.</p>;

  const { test, figures } = state;
  const count = variantCount(test);
  // Базу питаємо про спроби з інших пристроїв, браузер пам'ятає і проби вчителя, і здане без інтернету.
  const takenBy = (profile: Profile) => Math.max(game.taken(id), readTaken(profile.id, id));
  const start = (profile: Profile, draft: Draft) => setRunning({ profile, draft, taken: takenBy(profile) });
  return (
    <main>
      <h1>{test.title}</h1>
      <p className="sub">
        {test.exam ?? `${test.grade} клас`}, {test.subject.toLowerCase()}. {test.description && <Formula>{test.description}</Formula>}{" "}
        Завдань: {test.tasks.length}, час: {formatMinutes(test.minutes)}.
        {running && count > 1 && ` Варіант ${running.draft.variant + 1}.`}
      </p>
      <FiguresContext value={figures}>
        {running ? (
          <Quiz
            key={running.draft.id}
            id={id}
            test={pickVariant(test, running.draft.variant)}
            taken={running.taken}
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
                  variant={takenBy(profile) % count}
                  variants={count}
                  onStart={() => start(profile, {
                    id: crypto.randomUUID(), startedAt: Date.now(), variant: takenBy(profile) % count, answers: [],
                  })}
                />
              )
            }
          </Gate>
        )}
      </FiguresContext>
    </main>
  );
}
