import type { ChoiceAnswer, DecimalAnswer, Field, FieldValues, FractionAnswer, IntegerAnswer, Task } from "./types";

/** Те, що учень уже ввів. */
export type Input =
  | { type: "choice"; chosen: string | null }
  | { type: "decimal"; text: string }
  | { type: "integer"; text: string }
  | { type: "fraction"; negative: boolean; values: FieldValues; active: Field };

export const OK = "ОК";
export const ERASE = "⌫";
export const PREVIOUS = "←";
export const NEXT = "→";
export const COMMA = ",";
export const MINUS = "−";
export const CLEAR = "C";

const MAX_DECIMAL = 14;

export function emptyInput(answer: Task["answer"]): Input {
  switch (answer.type) {
    case "choice":
      return { type: "choice", chosen: null };
    case "decimal":
      return { type: "decimal", text: "" };
    case "integer":
      return { type: "integer", text: "" };
    case "fraction":
      return {
        type: "fraction",
        negative: false,
        values: { w: "", n: "", d: "", ...answer.preset },
        active: answer.start ?? answer.fields[0]!,
      };
  }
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

function pressDecimal(answer: DecimalAnswer, text: string, key: string): PressResult | null {
  const set = (next: string): PressResult => ({ input: { type: "decimal", text: next } });
  if (/^\d$/.test(key)) return text.length < MAX_DECIMAL ? set(text + key) : null;
  switch (key) {
    case COMMA:
      if (text.includes(COMMA)) return null;
      return set(text + (text === "" || text === MINUS ? "0," : ","));
    case MINUS:
      return answer.minus && !text ? set(MINUS) : null;
    case CLEAR:
      return answer.minus ? null : set("");
    case ERASE:
      return set(text.slice(0, -1));
    case OK:
      return { input: { type: "decimal", text }, submit: true };
    default:
      return null;
  }
}

function pressInteger({ maxDigits }: IntegerAnswer, text: string, key: string): PressResult | null {
  const set = (next: string): PressResult => ({ input: { type: "integer", text: next } });
  if (/^\d$/.test(key)) return text.length < maxDigits && text !== "0" ? set(text + key) : null;
  switch (key) {
    case CLEAR: return set("");
    case ERASE: return set(text.slice(0, -1));
    case OK: return { input: { type: "integer", text }, submit: true };
    default: return null;
  }
}

function pressFraction(
  { fields, maxDigits, signed }: FractionAnswer,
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
    case MINUS:
      return signed ? { input: { ...input, negative: !input.negative } } : null;
    case OK:
      return { input, submit: true };
    default:
      return null;
  }
}

/** Реакція на клавішу; null, якщо вона тут нічого не робить. */
export function press(answer: Task["answer"], input: Input, key: string): PressResult | null {
  if (answer.type === "choice") return pressChoice(answer, key);
  if (answer.type === "decimal") return input.type === "decimal" ? pressDecimal(answer, input.text, key) : null;
  if (answer.type === "integer") return input.type === "integer" ? pressInteger(answer, input.text, key) : null;
  return input.type === "fraction" ? pressFraction(answer, input, key) : null;
}

/** null, якщо перевіряти ще нічого. */
export function check(answer: Task["answer"], input: Input) {
  if (answer.type === "choice") return input.type === "choice" && input.chosen !== null ? answer.check(input.chosen) : null;
  if (answer.type === "decimal") return input.type === "decimal" && /\d/.test(input.text) ? answer.check(input.text) : null;
  if (answer.type === "integer") return input.type === "integer" && input.text ? answer.check(Number(input.text)) : null;
  return input.type === "fraction" ? answer.check(input.values, input.negative) : null;
}

/** Клавіша фізичної клавіатури → клавіша тренажера. */
export function fromKeyboard(answer: Task["answer"], { key, shiftKey }: { key: string; shiftKey: boolean }): string | null {
  if (answer.type === "choice") {
    const option = answer.options.find((o) => o.shortcuts?.includes(key));
    if (option) return option.key;
  }
  if (/^[\d<>=]$/.test(key)) return key;
  switch (key) {
    case "Enter": return OK;
    case "Backspace": return ERASE;
    case "Delete": case "Escape": return CLEAR;
    // «б» і «ю» — ті самі клавіші, що кома й крапка в англійській розкладці
    case ",": case ".": case "б": case "ю": return COMMA;
    case "-": case "−": return MINUS;
    case "Tab": return shiftKey ? PREVIOUS : NEXT;
    case "ArrowLeft": return PREVIOUS;
    case "ArrowRight": case "/": case " ": return NEXT;
    default: return null;
  }
}
