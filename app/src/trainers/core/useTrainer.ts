import { useEffect, useEffectEvent, useState } from "react";
import { check, emptyInput, OK, press, type Input } from "./input";
import { emptyProgress, parseProgress, recordAnswer, type Progress } from "./progress";
import { pick } from "./random";
import type { Level, Task, Trainer } from "./types";

const PRAISE = ["Чудово!", "Правильно!", "Супер!", "Молодець!", "Так тримати!"];
const NEXT_DELAY = 1100;

interface Round {
  task: Task;
  input: Input;
  message: string;
  /** Результат перевірки; null, поки учень відповідає */
  result: "right" | "wrong" | null;
  /** Учень скористався підказкою: відповідь не йде в статистику */
  helped: boolean;
  solutionShown: boolean;
}

const newRound = (task: Task): Round => ({
  task,
  input: emptyInput(task.answer),
  message: task.lead,
  result: null,
  helped: false,
  solutionShown: false,
});

function read(trainer: Trainer): Progress {
  let json: string | null = null;
  try {
    json = localStorage.getItem(trainer.storageKey);
  } catch {
    // сховище недоступне
  }
  return parseProgress(json, trainer.modes.map((m) => m.id), trainer.defaultMode);
}

export function useTrainer(trainer: Trainer) {
  const [progress, setProgress] = useState(() => read(trainer));
  const [round, setRound] = useState(() => newRound(trainer.generate(progress.level, progress.mode)));
  const [session, setSession] = useState({ ok: 0, bad: 0, streak: 0 });

  function save(next: Progress) {
    setProgress(next);
    try {
      localStorage.setItem(trainer.storageKey, JSON.stringify(next));
    } catch {
      // сховище недоступне
    }
  }

  const next = ({ level, mode }: Pick<Progress, "level" | "mode"> = progress) =>
    setRound(newRound(trainer.generate(level, mode)));

  function submit(input: Input) {
    const verdict = check(round.task.answer, input);
    if (!verdict) return;
    if (verdict.result === "retry") {
      const focused = verdict.focus && input.type === "fraction" ? { ...input, active: verdict.focus } : input;
      setRound({ ...round, input: focused, message: verdict.message });
      return;
    }
    const right = verdict.result === "right";
    const { helped } = round;
    const streak = helped ? session.streak : right ? session.streak + 1 : 0;
    if (!helped) setSession({ ok: session.ok + (right ? 1 : 0), bad: session.bad + (right ? 0 : 1), streak });
    save(recordAnswer(progress, right, helped, streak, round.task.record));

    let message = "Правильно! Наступне — вже без підказки";
    if (verdict.result === "wrong") message = verdict.message;
    else if (!helped) message = pick(PRAISE) + (streak >= 5 && streak % 5 === 0 ? ` Серія ${streak}!` : "");
    setRound({ ...round, input, message, result: verdict.result, solutionShown: round.solutionShown || !right });
  }

  /** Повертає true, якщо клавіша щось зробила. */
  function pressKey(key: string): boolean {
    if (round.result) {
      if (key === OK) next();
      return key === OK;
    }
    const pressed = press(round.task.answer, round.input, key);
    if (!pressed) return false;
    if (pressed.submit) submit(pressed.input);
    else setRound({ ...round, input: pressed.input });
    return true;
  }

  // Після правильної відповіді наступне завдання з'являється саме.
  const autoNext = useEffectEvent(() => next());
  useEffect(() => {
    if (round.result !== "right") return;
    const id = setTimeout(() => autoNext(), NEXT_DELAY);
    return () => clearTimeout(id);
  }, [round.result, round.task]);

  return {
    progress,
    round,
    session,
    pressKey,
    skip: () => next(),
    setInput: (input: Input) => !round.result && setRound({ ...round, input }),
    setLevel(level: Level) {
      save({ ...progress, level });
      setSession({ ...session, streak: 0 });
      next({ level, mode: progress.mode });
    },
    setMode(mode: string) {
      save({ ...progress, mode });
      next({ level: progress.level, mode });
    },
    hint: () => !round.result && setRound({ ...round, helped: true, message: round.task.hint }),
    showSolution() {
      if (round.result) return;
      setSession({ ...session, streak: 0 });
      setRound({
        ...round,
        helped: true,
        solutionShown: true,
        message: "Розбери розв’язок і спробуй записати відповідь сам",
      });
    },
    reset() {
      const { level, mode } = progress;
      save({ ...emptyProgress(mode), level });
      setSession({ ok: 0, bad: 0, streak: 0 });
    },
  };
}
