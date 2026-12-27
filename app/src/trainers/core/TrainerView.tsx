import { useEffect, useEffectEvent, useState, type MouseEvent, type ReactNode } from "react";
import { Formula } from "../../components/Formula";
import { DAILY_GOAL, solvedXp } from "../../lib/game";
import { useGame } from "../../services/game";
import { AnswerBox, Keypad } from "./AnswerBox";
import { fromKeyboard } from "./input";
import { SolutionLines } from "./solution";
import { LEVEL_NAMES, LEVELS, type Topic, type Trainer } from "./types";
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

const Lines = ({ lines }: { lines: string[] }) => lines.map((text, i) => <div key={i}><Formula>{text}</Formula></div>);

/** current — пункт плану, який зараз виконує учень */
function Rules({ topic, current }: { topic: Topic; current?: number }) {
  const List = topic.isPlan ? "ol" : "ul";
  return (
    <List className="topic">
      {topic.rules.map((rule, i) => <li key={rule} aria-current={i === current ? "step" : undefined}><Formula>{rule}</Formula></li>)}
    </List>
  );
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

export function TrainerView({ id, trainer }: { id: string; trainer: Trainer }) {
  const { summary, solved } = useGame();
  const [gain, setGain] = useState({ n: 0, xp: 0 });
  const { progress, round, session, answer, isWaiting, ...actions } = useTrainer(trainer, (task) => {
    const event = { trainer: id, ...task };
    solved(event);
    setGain({ n: gain.n + 1, xp: solvedXp(event) });
  });
  const { task, solving } = round;
  const topic = task.topic ? trainer.topics?.[task.topic] : undefined;

  const onKeyDown = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = fromKeyboard(answer, e);
    if (!key) return;
    // На інших кнопках і посиланнях Enter, пробіл і Tab працюють звичайно.
    const control = e.target instanceof Element ? e.target.closest("a, button, summary") : null;
    if (control && !control.closest(".ans, .pad, .letters") && ["Enter", " ", "Tab"].includes(e.key)) return;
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
      <p className="sub">Тренажер, {trainer.grade} клас, {trainer.subject}.</p>

      <details className="panel settings">
        <summary>
          <span>{LEVEL_NAMES[progress.level]} рівень. {trainer.modes.find((m) => m.id === progress.mode)?.label}</span>
          <b>Змінити</b>
        </summary>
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
        {trainer.withoutSteps && (
          <div className="row" role="group" aria-label="Відповідь">
            <span className="lab">Відповідь</span>
            <Chip active={progress.way !== "ans"} onClick={() => actions.setWay("steps")}>За кроками</Chip>
            <Chip active={progress.way === "ans"} onClick={() => actions.setWay("ans")}>{trainer.withoutSteps}</Chip>
          </div>
        )}
        <p className="lvex">Приклади рівня: <Formula>{typeof trainer.examples === "function" ? trainer.examples(progress.level, progress.mode) : trainer.examples[progress.level]}</Formula></p>
      </details>

      <section className="panel" aria-label="Завдання">
        <div className="pills">
          <span className="pill">Серія: <b>{session.streak}</b></span>
          {summary && gain.n > 0 && <span className="gain" key={gain.n}>+{gain.xp} досвіду</span>}
          {summary && <span className="pill">Сьогодні: <b>{summary.today}</b> з {DAILY_GOAL}</span>}
          {solving?.step && <span className="pill">Крок {solving.number} з {task.steps!.total}</span>}
        </div>
        <div className="prompt"><Formula>{task.prompt}</Formula></div>
        <div className={solving?.board.length ? "stage" : undefined}>
          <div className={`question ${task.layout ?? ""}`}><Formula>{task.question}</Formula>{task.picture}</div>
          {solving && solving.board.length > 0 && (
            <ol className="board">
              {solving.board.map(({ lines, isShown }, i) => <li className={isShown ? "shown" : undefined} key={i}><Lines lines={lines} /></li>)}
              {!solving.step && <li className="conclusion"><Formula>{task.steps!.conclusion}</Formula></li>}
            </ol>
          )}
        </div>
        {task.condition && <div className="condition"><Formula>{task.condition}</Formula></div>}
        {solving?.step && <div className="step-prompt"><Formula>{solving.step.prompt}</Formula></div>}
        <AnswerBox
          answer={answer}
          input={round.input}
          result={solving?.isRevealed && solving.mistakes ? "wrong" : round.result}
          onInput={actions.setInput}
        />
        {answer.type === "text" && round.input.type === "text" && answer.preview?.(round.input.text)}
        <div className="message" role="status"><Formula>{round.message}</Formula></div>
        {round.solutionShown && (
          <div className="solution">
            {task.explanation && <div className="why"><Formula>{task.explanation}</Formula></div>}
            <SolutionLines lines={task.solution} />
          </div>
        )}
        {solving?.step && solving.isRevealed && <div className="solution"><Lines lines={solving.step.model.lines} /></div>}
        <Keypad answer={answer} input={round.input} finished={isWaiting} onPress={actions.pressKey} />
        <div className="tools">
          <button className="btn ghost sm" type="button" onClick={click(actions.hint)}>Підказка</button>
          <button className="btn ghost sm" type="button" onClick={click(actions.showSolution)}>{solving ? "Показати крок" : "Показати розв’язок"}</button>
          <button className="btn ghost sm" type="button" onClick={click(actions.skip)}>Наступне</button>
        </div>
      </section>

      <p className="sub">{trainer.intro}</p>

      <section className="panel" aria-label="Правила">
        <h2 className="part">{topic?.title ?? "Правила"}</h2>
        {topic ? <Rules topic={topic} current={solving?.step?.rule} /> : trainer.rules}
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
