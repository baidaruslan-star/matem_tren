import { useState } from "react";
import { isAnswered, openAnswerMarkup } from "../lib/draft";
import type { Answer } from "../lib/scoring";
import { taskPoints } from "../lib/scoring";
import { shuffledIndexes } from "../lib/shuffle";
import type { ChoiceTask, MatchingTask, OpenTask, Task } from "../lib/testSchema";
import { Formula } from "./Formula";

const LETTERS = "АБВГД";

interface Props<T extends Task> {
  task: T;
  number: number;
  /** Клавіатура з мінусом і скісною рискою; однакова для всіх полів тесту, щоб не підказувати відповідь */
  textKeyboard: boolean;
  answer: Answer;
  /** Бали після перевірки; undefined, поки тест триває */
  result?: number[];
  onAnswer: (answer: Answer) => void;
}

const mark = (point: number | undefined) => (point === undefined ? "" : point ? " ok" : " bad");

function Question({ task }: { task: Task }) {
  const points = taskPoints(task);
  return (
    <p>
      <Formula>{task.question}</Formula>{" "}
      <span className="pts">{points === 1 ? "1 бал" : `${points} бали`}</span>
    </p>
  );
}

function Choice({ task, number, answer, result, onAnswer }: Props<ChoiceTask>) {
  const [order] = useState(() => shuffledIndexes(task.options.length));
  return (
    <div className={`q${mark(result?.[0])}`} id={`task-${number}`}>
      <span className="num">{number}</span>
      <div className="body">
        <Question task={task} />
        {order.map((option, i) => (
          <label className={`opt${result && option === task.answer ? " right" : ""}`} key={option}>
            <input
              type="radio"
              name={`task-${number}`}
              checked={answer === option}
              disabled={!!result}
              onChange={() => onAnswer(option)}
            />
            <span>
              {LETTERS[i]}) <Formula>{task.options[option]!}</Formula>
            </span>
            {result && option === task.answer && <small>Правильна відповідь</small>}
          </label>
        ))}
        {result && !isAnswered(answer) && <p className="correct">Без відповіді.</p>}
      </div>
    </div>
  );
}

function Matching({ task, number, answer, result, onAnswer }: Props<MatchingTask>) {
  const selected = Array.isArray(answer) ? answer : task.rows.map(() => null);
  return (
    <div className="q" id={`task-${number}`}>
      <span className="num">{number}</span>
      <div className="body">
        <Question task={task} />
        <div className="key">
          {task.options.map((option, i) => (
            <span key={i}>
              {LETTERS[i]}) <Formula>{option}</Formula>
            </span>
          ))}
        </div>
        {task.rows.map((row, i) => (
          <div className={`mrow${mark(result?.[i])}`} key={i}>
            <span className="eq">
              {i + 1}) <Formula>{row.expression}</Formula>
            </span>
            <select
              aria-label={`Відповідь до пари ${i + 1}`}
              value={selected[i] ?? ""}
              disabled={!!result}
              onChange={(e) => {
                const value = e.target.value === "" ? null : Number(e.target.value);
                onAnswer(selected.map((old, k) => (k === i ? value : old)));
              }}
            >
              <option value="">Оберіть</option>
              {task.options.map((_, k) => (
                <option value={k} key={k}>{LETTERS[k]}</option>
              ))}
            </select>
            {result?.[i] === 0 && <span className="correct">Правильно: <b>{LETTERS[row.answer]}</b></span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function Open({ task, number, textKeyboard, answer, result, onAnswer }: Props<OpenTask>) {
  return (
    <div className={`q${mark(result?.[0])}`} id={`task-${number}`}>
      <span className="num">{number}</span>
      <div className="body">
        <Question task={task} />
        <input
          type="text"
          inputMode={textKeyboard ? "text" : "decimal"}
          placeholder={task.placeholder ?? "Відповідь"}
          autoComplete="off"
          aria-label={`Відповідь до завдання ${number}`}
          value={typeof answer === "string" ? answer : ""}
          disabled={!!result}
          onChange={(e) => onAnswer(e.target.value)}
        />
        {result?.[0] === 0 && (
          <p className="correct">Правильна відповідь: <b><Formula>{openAnswerMarkup(task.answer)}</Formula></b></p>
        )}
      </div>
    </div>
  );
}

export function TaskCard({ task, ...rest }: Props<Task>) {
  switch (task.type) {
    case "choice":
      return <Choice task={task} {...rest} />;
    case "matching":
      return <Matching task={task} {...rest} />;
    case "open":
      return <Open task={task} {...rest} />;
  }
}
