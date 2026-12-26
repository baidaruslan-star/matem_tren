import { Formula } from "../../components/Formula";
import { ERASE, NEXT, OK, PREVIOUS, type Input } from "./input";
import type { Field, FractionAnswer, Task } from "./types";

const FIELD_NAMES: Record<Field, string> = { w: "Ціла частина", n: "Чисельник", d: "Знаменник" };
const KEY_NAMES: Record<string, string> = {
  [ERASE]: "Стерти", [PREVIOUS]: "Попереднє поле", [NEXT]: "Наступне поле",
};
const FRACTION_KEYS = ["7", "8", "9", "0", ERASE, "4", "5", "6", PREVIOUS, NEXT, "1", "2", "3", OK];

type FractionInput = Extract<Input, { type: "fraction" }>;

function FractionFields({ answer, input, locked, onInput }: {
  answer: FractionAnswer;
  input: FractionInput;
  locked: boolean;
  onInput: (input: Input) => void;
}) {
  const cell = (field: Field) => (
    <button
      className={`fld${!locked && input.active === field ? " act" : ""}`}
      type="button"
      aria-label={`${FIELD_NAMES[field]}: ${input.values[field] || "порожньо"}`}
      onClick={() => onInput({ ...input, active: field })}
    >
      {input.values[field] || "\u00a0"}
    </button>
  );
  return (
    <>
      <span className="eqs">=</span>
      {answer.fields.includes("w") && cell("w")}
      {answer.fields.includes("n") && <span className="fr"><span>{cell("n")}</span><span>{cell("d")}</span></span>}
    </>
  );
}

export function AnswerBox({ task, input, result, onInput }: {
  task: Task;
  input: Input;
  result: "right" | "wrong" | null;
  onInput: (input: Input) => void;
}) {
  const { answer } = task;
  const state = result === "right" ? " ok" : result === "wrong" ? " bad shake" : "";
  return (
    <div className={`ans${state}`}>
      {answer.type === "choice" && input.type === "choice" &&
        (input.chosen === null
          ? <span className="ph">{answer.placeholder}</span>
          : <span><Formula>{answer.display(input.chosen)}</Formula></span>)}
      {answer.type === "fraction" && input.type === "fraction" && (
        <FractionFields answer={answer} input={input} locked={result !== null} onInput={onInput} />
      )}
    </div>
  );
}

export function Keypad({ task, finished, onPress }: { task: Task; finished: boolean; onPress: (key: string) => void }) {
  const { answer } = task;
  if (answer.type === "choice") {
    return (
      <div className="pad choice">
        {finished ? (
          <button className="k enter" type="button" onClick={() => onPress(OK)}>Далі</button>
        ) : (
          answer.options.map(({ key, name }) => (
            <button className="k" type="button" key={key} aria-label={name} onClick={() => onPress(key)}>{key}</button>
          ))
        )}
      </div>
    );
  }
  return (
    <div className="pad">
      {FRACTION_KEYS.map((key) => (
        <button
          className={`k${key === OK ? " enter wide" : /^\d$/.test(key) ? "" : " op"}`}
          type="button"
          key={key}
          aria-label={KEY_NAMES[key]}
          onClick={() => onPress(key)}
        >
          {key}
        </button>
      ))}
    </div>
  );
}
