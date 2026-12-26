import { Formula } from "../../components/Formula";
import { CLEAR, COMMA, ERASE, MINUS, NEXT, OK, PREVIOUS, type Input } from "./input";
import { groupDigits } from "./numbers";
import type { DecimalAnswer, Field, FractionAnswer, Task } from "./types";

const FIELD_NAMES: Record<Field, string> = { w: "Ціла частина", n: "Чисельник", d: "Знаменник" };
const KEY_NAMES: Record<string, string> = {
  [ERASE]: "Стерти", [PREVIOUS]: "Попереднє поле", [NEXT]: "Наступне поле",
  [CLEAR]: "Стерти все", [COMMA]: "Кома", [MINUS]: "Мінус",
};
const FRACTION_KEYS = ["7", "8", "9", "0", ERASE, "4", "5", "6", PREVIOUS, NEXT, "1", "2", "3", OK];
const SIGNED_FRACTION_KEYS = [...FRACTION_KEYS.slice(0, -1), MINUS, OK];
const INTEGER_KEYS = ["7", "8", "9", "0", ERASE, "4", "5", "6", CLEAR, "1", "2", "3", OK];
const decimalKeys = ({ minus }: DecimalAnswer) =>
  ["7", "8", "9", "0", ERASE, "4", "5", "6", COMMA, minus ? MINUS : CLEAR, "1", "2", "3", OK];

function keypadKeys(answer: Exclude<Task["answer"], { type: "choice" }>): string[] {
  switch (answer.type) {
    case "decimal": return decimalKeys(answer);
    case "integer": return INTEGER_KEYS;
    case "fraction": return answer.signed ? SIGNED_FRACTION_KEYS : FRACTION_KEYS;
  }
}
/** Клавіші завширшки у дві звичайні */
const isWide = (answer: Task["answer"], key: string) =>
  (key === OK && !(answer.type === "fraction" && answer.signed)) || (key === CLEAR && answer.type === "integer");

type FractionInput = Extract<Input, { type: "fraction" }>;

function FractionFields({ answer, input, locked, onInput }: {
  answer: FractionAnswer;
  input: FractionInput;
  locked: boolean;
  onInput: (input: Input) => void;
}) {
  const cell = (field: Field) => !answer.fields.includes(field) ? <b>{input.values[field]}</b> : (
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
      <span className="eqs"><Formula>{answer.prefix ?? "="}</Formula></span>
      {input.negative && <span>{MINUS}</span>}
      {answer.fields.includes("w") && cell("w")}
      {answer.fields.some((f) => f !== "w") && <span className="fr"><span>{cell("n")}</span><span>{cell("d")}</span></span>}
      {answer.suffix && <span className="unit">{answer.suffix}</span>}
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
      {answer.type === "decimal" && input.type === "decimal" && (
        <span>
          {answer.prefix && <span className="pre"><Formula>{answer.prefix}</Formula></span>}
          {input.text || <span className="ph">{answer.placeholder}</span>}
          {!result && <span className="caret" aria-hidden="true" />}
          {answer.suffix && <span className="pre">{"\u00a0"}{answer.suffix}</span>}
        </span>
      )}
      {answer.type === "integer" && input.type === "integer" && (
        <span>
          {answer.prefix && <span className="pre"><Formula>{answer.prefix}</Formula></span>}
          {input.text ? groupDigits(input.text) : <span className="ph">{answer.placeholder}</span>}
          {!result && <span className="caret" aria-hidden="true" />}
          {answer.suffix && <span className="pre">{"\u00a0"}{answer.suffix}</span>}
        </span>
      )}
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
      <div className={`pad choice${answer.wide ? " wide" : ""}`}>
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
      {keypadKeys(answer).map((key) => (
        <button
          className={`k${key === OK ? " enter" : /^\d$/.test(key) ? "" : " op"}${isWide(answer, key) ? " wide" : ""}`}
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
