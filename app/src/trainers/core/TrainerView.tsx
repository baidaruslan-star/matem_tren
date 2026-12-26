import { useEffect, useEffectEvent, useState, type MouseEvent, type ReactNode } from "react";
import { Formula } from "../../components/Formula";
import { AnswerBox, Keypad } from "./AnswerBox";
import { fromKeyboard } from "./input";
import { SolutionLines } from "./solution";
import { LEVEL_NAMES, LEVELS, type Trainer } from "./types";
import { useTrainer } from "./useTrainer";
import "../../styles/trainer.css";

/** Після кліку мишкою забирає фокус із кнопки, щоб Enter перевіряв відповідь, а не натискав її знову. */
const click = (action: () => void) => (e: MouseEvent<HTMLButtonElement>) => {
  if (e.detail) e.currentTarget.blur();
  action();
};

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return <button className="chip" type="button" aria-pressed={active} onClick={click(onClick)}>{children}</button>;
}

const percent = (ok: number, bad: number) => (ok + bad ? `${Math.round((ok / (ok + bad)) * 100)}%` : null);

function ResetButton({ onReset }: { onReset: () => void }) {
  const [asked, setAsked] = useState(false);
  return (
    <button
      className="link"
      type="button"
      onClick={click(() => {
        if (asked) onReset();
        setAsked(!asked);
      })}
    >
      {asked ? "Точно скинути? Натисни ще раз" : "Скинути весь прогрес"}
    </button>
  );
}

export function TrainerView({ trainer }: { trainer: Trainer }) {
  const { progress, round, session, ...actions } = useTrainer(trainer);
  const { task } = round;

  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = fromKeyboard(task.answer, e);
    if (!key) return;
    // На інших кнопках і посиланнях Enter, пробіл і Tab працюють звичайно.
    const control = e.target instanceof Element ? e.target.closest("a, button") : null;
    if (control && !control.closest(".ans, .pad") && ["Enter", " ", "Tab"].includes(e.key)) return;
    if (actions.pressKey(key)) e.preventDefault();
    else if (e.key === "Enter" || e.key === " " || e.key === "Backspace") e.preventDefault();
  });

  useEffect(() => {
    const listener = (e: KeyboardEvent) => onKeyDown(e);
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, []);

  const stats = [
    [session.ok, "правильно"],
    [session.bad, "помилок"],
    [percent(session.ok, session.bad) ?? "–", "точність"],
    [progress.best, "рекорд серії"],
  ];

  return (
    <main className="trainer">
      <h1>{trainer.title}</h1>
      <p className="sub">Тренажер, {trainer.grade} клас, {trainer.subject}. {trainer.intro}</p>

      <section className="panel" aria-label="Налаштування">
        <div className="row" role="group" aria-label="Рівень">
          <span className="lab">Рівень</span>
          {LEVELS.map((level) => (
            <Chip key={level} active={progress.level === level} onClick={() => actions.setLevel(level)}>
              {LEVEL_NAMES[level]}
            </Chip>
          ))}
        </div>
        <div className="row" role="group" aria-label="Тип завдань">
          <span className="lab">Тип</span>
          {trainer.modes.map(({ id, label }) => (
            <Chip key={id} active={progress.mode === id} onClick={() => actions.setMode(id)}>{label}</Chip>
          ))}
        </div>
        <p className="lvex">Приклади рівня: <Formula>{trainer.examples[progress.level]}</Formula></p>
      </section>

      <section className="panel" aria-label="Завдання">
        <div className="pills">
          <span className="pill">Серія: <b>{session.streak}</b></span>
          <span className="pill">{LEVEL_NAMES[progress.level]} рівень</span>
        </div>
        <div className="prompt">{task.prompt}</div>
        <div className={`question ${task.layout ?? ""}`}><Formula>{task.question}</Formula>{task.picture}</div>
        <AnswerBox task={task} input={round.input} result={round.result} onInput={actions.setInput} />
        <div className="message" role="status"><Formula>{round.message}</Formula></div>
        {round.solutionShown && (
          <div className="solution">
            {task.explanation && <div className="why"><Formula>{task.explanation}</Formula></div>}
            <SolutionLines lines={task.solution} />
          </div>
        )}
        <Keypad task={task} finished={round.result === "wrong"} onPress={actions.pressKey} />
        <div className="tools">
          <button className="btn ghost sm" type="button" onClick={click(actions.hint)}>Підказка</button>
          <button className="btn ghost sm" type="button" onClick={click(actions.showSolution)}>Показати розв’язок</button>
          <button className="btn ghost sm" type="button" onClick={click(actions.skip)}>Наступне</button>
        </div>
      </section>

      <section className="panel" aria-label="Правила">
        <h2 className="part">Правила</h2>
        {trainer.rules}
      </section>

      <section className="panel" aria-label="Мої успіхи">
        <h2 className="part">Мої успіхи</h2>
        <div className="stats">
          {stats.map(([value, label]) => <div key={label}><b>{value}</b><small>{label}</small></div>)}
        </div>
        <div className="bars">
          {LEVELS.map((level) => {
            const { ok, bad } = progress.lv[level];
            const p = percent(ok, bad);
            return (
              <div className="bar" key={level}>
                <span>{LEVEL_NAMES[level]}</span>
                <i><i style={{ width: p ?? 0 }} /></i>
                <span>{p ?? "—"}</span>
              </div>
            );
          })}
        </div>
        <ul className="hist">
          {progress.hist.map((h, i) => (
            <li key={i}>
              <span className={h.y ? "y" : "n"} aria-label={h.y ? "правильно" : "помилка"}>{h.y ? "✓" : "✗"}</span>
              <span><Formula>{trainer.recordToMarkup(h.t)}</Formula></span>
            </li>
          ))}
        </ul>
        <ResetButton onReset={actions.reset} />
      </section>
    </main>
  );
}
