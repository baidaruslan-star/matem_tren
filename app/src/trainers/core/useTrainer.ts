import { useEffect, useEffectEvent, useState } from "react";
import { check, emptyInput, OK, press, type Input } from "./input";
import { emptyProgress, parseProgress, recordAnswer, type Progress } from "./progress";
import { pick } from "./random";
import type { Step, StepDone } from "./steps";
import type { Level, Task, Trainer } from "./types";
import { SEE_SOLUTION } from "./verdict";

const PRAISE = ["Чудово!", "Правильно!", "Супер!", "Молодець!", "Так тримати!"];
const NEXT_DELAY = 1100;
const PRESS_OK = " Enter / ОК — далі";

const asSentence = (text: string) => (/[.?!]$/.test(text) ? text : `${text}.`);

/** Скільки разів можна помилитися в одному кроці */
const STEP_ATTEMPTS = 2;

/** Покрокове розв'язування */
interface Solving {
  /** null, коли всі кроки виконано */
  step: Step | null;
  number: number;
  /** Записане на дошці; isShown — правильний запис показав тренажер */
  board: { lines: string[]; isShown: boolean }[];
  mistakes: number;
  /** Показано правильний запис кроку, чекаємо на «ОК» */
  isRevealed: boolean;
}
const startStep = (step: Step | null): Omit<Solving, "number" | "board"> => ({ step, mistakes: 0, isRevealed: false });

interface Round {
  task: Task;
  input: Input;
  message: string;
  /** Результат перевірки; null, поки учень відповідає */
  result: "right" | "wrong" | null;
  /** Учень скористався підказкою: відповідь не йде в статистику */
  helped: boolean;
  /** Скільки разів учень помилився в цьому завданні */
  mistakes: number;
  solutionShown: boolean;
  /** null, якщо учень записує одразу відповідь */
  solving: Solving | null;
}
const answerOf = ({ task, solving }: Round) => solving?.step?.answer ?? task.answer;

const newRound = (task: Task, withSteps: boolean): Round => ({
  task,
  solving: withSteps && task.steps ? { ...startStep(task.steps.first), number: 1, board: [] } : null,
  input: emptyInput((withSteps && task.steps?.first.answer) || task.answer),
  message: withSteps && task.steps ? "" : task.lead,
  result: null,
  helped: false,
  mistakes: 0,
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

export interface SolvedTask {
  level: Level;
  /** З першого разу й без підказок */
  clean: boolean;
  /** Поточна серія разом із цим завданням */
  series: number;
}

export function useTrainer(trainer: Trainer, onSolved: (task: SolvedTask) => void) {
  const [progress, setProgress] = useState(() => read(trainer));
  const [round, setRound] = useState(() => newRound(trainer.generate(progress.level, progress.mode), progress.way !== "ans"));
  const [session, setSession] = useState({ ok: 0, bad: 0, streak: 0 });

  function save(next: Progress) {
    setProgress(next);
    try {
      localStorage.setItem(trainer.storageKey, JSON.stringify(next));
    } catch {
      // сховище недоступне
    }
  }

  /** Нове завдання, за можливості не таке, як щойно було. */
  function generate(level: Level, mode: string): Task {
    let task = trainer.generate(level, mode);
    for (let i = 0; i < 7 && trainer.attempts && task.question === round.task.question; i++) task = trainer.generate(level, mode);
    return task;
  }
  const next = ({ level, mode, way }: Pick<Progress, "level" | "mode" | "way"> = progress) =>
    setRound(newRound(generate(level, mode), way !== "ans"));

  /** У статистику йде лише перша відповідь на завдання. */
  function record(right: boolean) {
    if (round.mistakes) return;
    const { helped } = round;
    const streak = helped ? session.streak : right ? session.streak + 1 : 0;
    if (!helped) setSession({ ok: session.ok + (right ? 1 : 0), bad: session.bad + (right ? 0 : 1), streak });
    save(recordAnswer(progress, right, helped, streak, round.task.record));
  }
  /** Завдання доведено до правильної відповіді, хай і не з першого разу. */
  function solved() {
    const clean = !round.mistakes && !round.helped;
    onSolved({ level: progress.level, clean, series: clean ? session.streak + 1 : 0 });
  }
  function praise(): string {
    if (round.mistakes) return "Правильно! Наступне спробуй без помилок і підказок";
    if (round.helped) return "Правильно! Наступне — вже без підказки";
    const streak = session.streak + 1;
    return pick(PRAISE) + (streak >= 5 && streak % 5 === 0 ? ` Серія ${streak}!` : "");
  }

  /** Записує виконаний крок на дошку й переходить до наступного */
  function advance(solving: Solving, { lines, next: step, count = 1 }: StepDone, isShown: boolean) {
    const done = { ...startStep(step), number: solving.number + count, board: [...solving.board, { lines, isShown }] };
    if (step) {
      setRound({ ...round, solving: done, input: emptyInput(step.answer), message: isShown ? "" : "Правильно!" });
      return;
    }
    record(true);
    solved();
    setRound({
      ...round,
      solving: done,
      input: { type: "text", text: round.task.steps!.answer },
      message: asSentence(praise()) + PRESS_OK,
      result: "right",
    });
  }
  function submitStep(solving: Solving, step: Step, input: Input) {
    const verdict = check(step.answer, input);
    if (!verdict || input.type !== "text") return;
    if (verdict.result === "right") return advance(solving, step.complete(input.text), false);
    if (verdict.result === "retry") return setRound({ ...round, input, message: verdict.message });
    record(false);
    const mistakes = solving.mistakes + 1;
    const isRevealed = mistakes >= STEP_ATTEMPTS;
    setRound({
      ...round,
      input,
      mistakes: round.mistakes + 1,
      solving: { ...solving, mistakes, isRevealed },
      message: isRevealed ? "Ось правильний запис. Enter / ОК — далі" : `${asSentence(verdict.message)} Спробуй ще раз`,
    });
  }

  function submit(input: Input) {
    if (round.solving?.step) return submitStep(round.solving, round.solving.step, input);
    const verdict = check(round.task.answer, input);
    if (!verdict) return;
    if (verdict.result === "retry") {
      const focused = verdict.focus && input.type === "fraction" ? { ...input, active: verdict.focus } : input;
      setRound({ ...round, input: focused, message: verdict.message });
      return;
    }
    const right = verdict.result === "right";
    record(right);
    if (right) solved();
    const mistakes = round.mistakes + (right ? 0 : 1);
    const { attempts = 1 } = trainer;
    if (!right && mistakes < attempts && round.task.answer.type !== "choice") {
      setRound({ ...round, input, mistakes, message: `${asSentence(verdict.message!)} Спробуй ще раз` });
      return;
    }

    let message = verdict.message ?? praise();
    if (verdict.message && !right && attempts > 1) message = `${asSentence(verdict.message)} ${SEE_SOLUTION}`;
    if (right && round.task.explainsRight) message = asSentence(message) + PRESS_OK;
    const solutionShown = round.solutionShown || !right || !!round.task.explainsRight;
    setRound({ ...round, input, mistakes, message, result: verdict.result, solutionShown });
  }

  /** Повертає true, якщо клавіша щось зробила. */
  function pressKey(key: string): boolean {
    if (round.result) {
      if (key === OK) next();
      return key === OK;
    }
    if (round.solving?.isRevealed) {
      const { step } = round.solving;
      if (key === OK) advance(round.solving, { ...step!.complete(step!.model.text), lines: step!.model.lines }, true);
      return key === OK;
    }
    const pressed = press(answerOf(round), round.input, key);
    if (!pressed) return false;
    if (pressed.submit) submit(pressed.input);
    else setRound({ ...round, input: pressed.input });
    return true;
  }

  // Після правильної відповіді наступне завдання з'являється саме, якщо не лишилося чого читати.
  const isWaiting = round.result === "wrong" || (round.result === "right" && (!!round.solving || !!round.task.explainsRight));
  const autoNext = useEffectEvent(() => next());
  useEffect(() => {
    if (round.result !== "right" || isWaiting) return;
    const id = setTimeout(() => autoNext(), NEXT_DELAY);
    return () => clearTimeout(id);
  }, [round.result, round.task, isWaiting]);

  return {
    progress,
    round,
    session,
    answer: answerOf(round),
    /** Завдання завершено, далі — за натисканням «ОК» */
    isWaiting,
    pressKey,
    skip: () => next(),
    setInput: (input: Input) => !round.result && setRound({ ...round, input }),
    setLevel(level: Level) {
      save({ ...progress, level });
      setSession({ ...session, streak: 0 });
      next({ ...progress, level });
    },
    setMode(mode: string) {
      save({ ...progress, mode });
      next({ ...progress, mode });
    },
    setWay(way: "steps" | "ans") {
      save({ ...progress, way });
      next({ ...progress, way });
    },
    hint() {
      if (round.result || round.solving?.isRevealed) return;
      setRound({ ...round, helped: true, message: round.solving?.step?.hint ?? round.task.hint });
    },
    showSolution() {
      const { solving } = round;
      if (round.result || solving?.isRevealed) return;
      setSession({ ...session, streak: 0 });
      if (solving) {
        const message = "Розбери цей крок. Enter / ОК — далі";
        setRound({ ...round, helped: true, solving: { ...solving, isRevealed: true }, message });
        return;
      }
      setRound({
        ...round,
        helped: true,
        solutionShown: true,
        message: "Розбери розв’язок і спробуй записати відповідь самостійно",
      });
    },
    reset() {
      const { level, mode, way } = progress;
      save({ ...emptyProgress(mode), level, ...(way && { way }) });
      setSession({ ok: 0, bad: 0, streak: 0 });
    },
  };
}
