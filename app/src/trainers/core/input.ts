import type { ChoiceAnswer, Field, FieldValues, FractionAnswer, Task } from "./types";

/** Те, що учень уже ввів. */
export type Input =
  | { type: "choice"; chosen: string | null }
  | { type: "fraction"; values: FieldValues; active: Field };

export const OK = "ОК";
export const ERASE = "⌫";
export const PREVIOUS = "←";
export const NEXT = "→";

export function emptyInput(answer: Task["answer"]): Input {
  return answer.type === "choice"
    ? { type: "choice", chosen: null }
    : { type: "fraction", values: { w: "", n: "", d: "", ...answer.preset }, active: answer.fields[0]! };
}

export interface PressResult {
  input: Input;
  submit?: boolean;
}

function pressChoice(answer: ChoiceAnswer, key: string): PressResult | null {
  return answer.options.some((o) => o.key === key)
    ? { input: { type: "choice", chosen: key }, submit: true }
    : null;
}

function pressFraction(
  { fields, maxDigits }: FractionAnswer,
  input: Extract<Input, { type: "fraction" }>,
  key: string,
): PressResult | null {
  const { values, active } = input;
  const position = fields.indexOf(active);
  const previous = fields[position - 1];
  const next = fields[position + 1];
  const set = (field: Field, value: string): PressResult => ({
    input: { ...input, active: field, values: { ...values, [field]: value } },
  });

  if (/^\d$/.test(key)) return set(active, (values[active] + key).slice(0, maxDigits));
  switch (key) {
    case ERASE:
      if (values[active]) return set(active, values[active].slice(0, -1));
      return previous ? set(previous, values[previous].slice(0, -1)) : null;
    case NEXT:
      return next ? { input: { ...input, active: next } } : null;
    case PREVIOUS:
      return previous ? { input: { ...input, active: previous } } : null;
    case OK:
      return { input, submit: true };
    default:
      return null;
  }
}

/** Реакція на клавішу; null, якщо вона тут нічого не робить. */
export function press(answer: Task["answer"], input: Input, key: string): PressResult | null {
  if (answer.type === "choice") return pressChoice(answer, key);
  return input.type === "fraction" ? pressFraction(answer, input, key) : null;
}

export function check(answer: Task["answer"], input: Input) {
  if (answer.type === "choice") return input.type === "choice" && input.chosen !== null ? answer.check(input.chosen) : null;
  return input.type === "fraction" ? answer.check(input.values) : null;
}

/** Клавіша фізичної клавіатури → клавіша тренажера. */
export function fromKeyboard({ key, shiftKey }: { key: string; shiftKey: boolean }): string | null {
  if (/^[\d<>=]$/.test(key)) return key;
  switch (key) {
    case "Enter": return OK;
    case "Backspace": return ERASE;
    case "Tab": return shiftKey ? PREVIOUS : NEXT;
    case "ArrowLeft": return PREVIOUS;
    case "ArrowRight": case "/": case " ": return NEXT;
    default: return null;
  }
}
