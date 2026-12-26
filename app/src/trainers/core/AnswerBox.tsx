import { Fragment } from "react";
import { Formula } from "../../components/Formula";
import { CARET, CLEAR, COMMA, ERASE, MINUS, NEXT, OK, PREVIOUS, SLASH, type Input } from "./input";
import { groupDigits } from "./numbers";
import type { ChoiceAnswer, DecimalAnswer, Field, FractionAnswer, NumbersAnswer, PadKey, Task, TextAnswer } from "./types";

const FIELD_NAMES: Record<Field, string> = { w: "Ціла частина", n: "Чисельник", d: "Знаменник" };
const KEY_NAMES: Record<string, string> = {
  [ERASE]: "Стерти", [PREVIOUS]: "Попереднє поле", [NEXT]: "Наступне поле",
  [CLEAR]: "Стерти все", [COMMA]: "Кома", [SLASH]: "Дріб", [MINUS]: "Мінус",
};
const FRACTION_KEYS = ["7", "8", "9", "0", ERASE, "4", "5", "6", PREVIOUS, NEXT, "1", "2", "3", OK];
const SIGNED_FRACTION_KEYS = [...FRACTION_KEYS.slice(0, -1), MINUS, OK];
const INTEGER_KEYS = ["7", "8", "9", "0", ERASE, "4", "5", "6", CLEAR, "1", "2", "3", OK];
const decimalKeys = ({ minus }: DecimalAnswer) =>
  ["7", "8", "9", "0", ERASE, "4", "5", "6", COMMA, minus ? MINUS : CLEAR, "1", "2", "3", OK];

function keypadKeys(answer: Exclude<Task["answer"], { type: "choice" } | TextAnswer | NumbersAnswer>): string[] {
  switch (answer.type) {
    case "decimal": return decimalKeys(answer);
    case "integer": return answer.signed ? INTEGER_KEYS.map((key) => (key === CLEAR ? MINUS : key)) : INTEGER_KEYS;
    case "fraction": return answer.signed ? SIGNED_FRACTION_KEYS : FRACTION_KEYS;
  }
}
/** Клавіші завширшки у дві звичайні */
const isWide = (answer: Task["answer"], key: string) =>
  (key === OK && !(answer.type === "fraction" && answer.signed)) || ((key === CLEAR || key === MINUS) && answer.type === "integer");

/** Напис словами дрібніший, щоб уміститися на клавіші */
const isWords = (label: string) => /[а-яіїєґ]{4}/i.test(label);
const keyClass = (key: string) => `k${key === OK ? " enter" : /^\d$/.test(key) ? "" : " op"}`;

function KeyButton({ button, onPress }: { button: PadKey; onPress: (key: string) => void }) {
  const { key, label = key, name = KEY_NAMES[key], span, disabled } = button;
  return (
    <button
      className={keyClass(key) + (isWords(label) ? " text" : "")}
      style={span ? { gridColumn: `span ${span}` } : undefined}
      type="button"
      aria-label={name}
      disabled={disabled}
      onClick={() => onPress(key)}
    >
      <Formula>{label}</Formula>
    </button>
  );
}

const NUMBER_KEYS: PadKey[] = ["7", "8", "9", ERASE, CLEAR, "4", "5", "6", COMMA, MINUS, "1", "2", "3", "0", SLASH].map((key) => ({ key }));

function NumbersKeypad({ answer, active, onPress }: { answer: NumbersAnswer; active: number; onPress: (key: string) => void }) {
  const { next } = answer.fields[active]!;
  const last: PadKey[] = next ? [{ key: NEXT, label: next, span: 2 }, { key: OK, span: 3 }] : [{ key: OK, span: 5 }];
  return <div className="pad">{[...NUMBER_KEYS, ...last].map((button) => <KeyButton key={button.key} button={button} onPress={onPress} />)}</div>;
}

type NumbersInput = Extract<Input, { type: "numbers" }>;

function NumberFields({ answer, input, locked, onInput }: {
  answer: NumbersAnswer;
  input: NumbersInput;
  locked: boolean;
  onInput: (input: Input) => void;
}) {
  return (
    <>
      {answer.fields.map(({ before }, i) => {
        const text = input.texts[i]!;
        return (
          <Fragment key={i}>
            <span className="eqs"><Formula>{before}</Formula></span>
            <button
              className={`fld${!locked && input.active === i ? " act" : ""}`}
              type="button"
              aria-label={text || "порожньо"}
              onClick={() => onInput({ ...input, active: i })}
            >
              {text ? <Formula>{text.replace(/(\d+)\/(\d*)/, (_, n, d) => `{${n}/${d || "\u00a0"}}`)}</Formula> : <span className="ph">?</span>}
            </button>
          </Fragment>
        );
      })}
      {answer.after && <span className="eqs"><Formula>{answer.after}</Formula></span>}
    </>
  );
}

function TextKeypad({ answer, onPress }: { answer: TextAnswer; onPress: (key: string) => void }) {
  const { columns, keys } = answer.keypad;
  return (
    <>
      {(answer.letters?.length || answer.shortcuts) && (
        <div className="letters">
          {answer.letters?.map((key) => <button className="k var" type="button" key={key} onClick={() => onPress(key)}>{key}</button>)}
          {answer.shortcuts?.map(({ key, label }) => (
            <button className="k word" type="button" key={key} onClick={() => onPress(key)}>{label}</button>
          ))}
        </div>
      )}
      <div className="pad" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>{keys.map((button) => <KeyButton key={button.key} button={button} onPress={onPress} />)}</div>
    </>
  );
}

function TextInput({ answer, text, locked }: { answer: TextAnswer; text: string; locked: boolean }) {
  const shortcut = answer.shortcuts?.find((s) => s.key === text);
  if (shortcut) return <span>{shortcut.label}</span>;
  const whole = answer.keypad.keys.find((k) => k.key === text)?.whole;
  if (whole) return <span>{whole}</span>;
  return (
    <span>
      {answer.prefix && <span className="pre"><Formula>{answer.prefix}</Formula></span>}
      {!text && <span className="ph"><Formula>{answer.placeholder}</Formula></span>}
      <Formula>{text || !locked ? answer.toMarkup(locked ? text : text + CARET) : ""}</Formula>
    </span>
  );
}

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

export function AnswerBox({ answer, input, result, onInput }: {
  answer: Task["answer"];
  input: Input;
  result: "right" | "wrong" | null;
  onInput: (input: Input) => void;
}) {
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
          {input.text ? input.text.replace(/\d+/, groupDigits) : <span className="ph">{answer.placeholder}</span>}
          {!result && <span className="caret" aria-hidden="true" />}
          {answer.suffix && <span className="pre">{"\u00a0"}{answer.suffix}</span>}
        </span>
      )}
      {answer.type === "numbers" && input.type === "numbers" && (
        <NumberFields answer={answer} input={input} locked={result !== null} onInput={onInput} />
      )}
      {answer.type === "text" && input.type === "text" && <TextInput answer={answer} text={input.text} locked={result !== null} />}
      {answer.type === "fraction" && input.type === "fraction" && (
        <FractionFields answer={answer} input={input} locked={result !== null} onInput={onInput} />
      )}
    </div>
  );
}

function ChoiceKeypad({ answer, input, finished, onPress }: {
  answer: ChoiceAnswer;
  input: Input;
  finished: boolean;
  onPress: (key: string) => void;
}) {
  const chosen = input.type === "choice" ? input.chosen : null;
  const next = <button className="k enter" type="button" onClick={() => onPress(OK)}>Далі</button>;
  if (answer.options.some((o) => o.picture)) {
    // Малюнки лишаємо й після відповіді, щоб порівняти свій вибір із правильним
    const mark = (key: string) => (chosen === null ? "" : answer.check(key).result === "right" ? " yes" : key === chosen ? " no" : "");
    return (
      <div className="pad pictures">
        {answer.options.map(({ key, picture }) => (
          <button className={`k${mark(key)}`} type="button" key={key} aria-label={key} disabled={chosen !== null} onClick={() => onPress(key)}>{picture}</button>
        ))}
        {finished && next}
      </div>
    );
  }
  return (
    <div className={`pad choice${answer.wide ? " wide" : ""}`}>
      {finished ? next : answer.options.map(({ key, name }) => (
        <button className="k" type="button" key={key} aria-label={name} onClick={() => onPress(key)}><Formula>{key}</Formula></button>
      ))}
    </div>
  );
}

export function Keypad({ answer, input, finished, onPress }: {
  answer: Task["answer"];
  input: Input;
  finished: boolean;
  onPress: (key: string) => void;
}) {
  if (answer.type === "choice") return <ChoiceKeypad answer={answer} input={input} finished={finished} onPress={onPress} />;
  if (answer.type === "numbers") {
    return <NumbersKeypad answer={answer} active={input.type === "numbers" ? input.active : 0} onPress={onPress} />;
  }
  if (answer.type === "text") return <TextKeypad answer={answer} onPress={onPress} />;
  return (
    <div className="pad">
      {keypadKeys(answer).map((key) => (
        <button
          className={`${keyClass(key)}${isWide(answer, key) ? " wide" : ""}`}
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
