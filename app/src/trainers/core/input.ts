import type { ChoiceAnswer, DecimalAnswer, Field, FieldValues, FractionAnswer, IntegerAnswer, Task, TextAnswer } from "./types";

/** Те, що учень уже ввів. */
export type Input =
  | { type: "choice"; chosen: string | null }
  | { type: "decimal"; text: string }
  | { type: "integer"; text: string }
  | { type: "text"; text: string }
  | { type: "numbers"; texts: string[]; active: number }
  | { type: "fraction"; negative: boolean; values: FieldValues; active: Field };

export const OK = "ОК";
export const ERASE = "⌫";
export const PREVIOUS = "←";
export const NEXT = "→";
export const SLASH = "/";
export const COMMA = ",";
export const MINUS = "−";
export const CLEAR = "C";
/** Місце курсора в тексті відповіді */
export const CARET = "‸";
/** Наступна цифра стане показником степеня; стоїть лише в кінці тексту */
export const POWER = "^";
const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";

const MAX_DECIMAL = 14;
const MAX_NUMBER = 9;

export function emptyInput(answer: Task["answer"]): Input {
  switch (answer.type) {
    case "choice":
      return { type: "choice", chosen: null };
    case "decimal":
      return { type: "decimal", text: "" };
    case "integer":
      return { type: "integer", text: "" };
    case "text":
      return { type: "text", text: "" };
    case "numbers":
      return { type: "numbers", texts: answer.fields.map(() => ""), active: 0 };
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

function pressInteger({ maxDigits, signed }: IntegerAnswer, text: string, key: string): PressResult | null {
  const set = (next: string): PressResult => ({ input: { type: "integer", text: next } });
  if (/^\d$/.test(key)) return text.replace(MINUS, "").length < maxDigits && !/^−?0$/.test(text) ? set(text + key) : null;
  switch (key) {
    case MINUS: return signed && !text ? set(MINUS) : null;
    case CLEAR: return signed ? null : set("");
    case ERASE: return set(text.slice(0, -1));
    case OK: return { input: { type: "integer", text }, submit: true };
    default: return null;
  }
}

function pressNumbers(input: Extract<Input, { type: "numbers" }>, key: string): PressResult | null {
  const { texts, active } = input;
  const text = texts[active]!;
  const set = (next: string): PressResult => ({ input: { ...input, texts: texts.map((t, i) => (i === active ? next : t)) } });
  const goTo = (index: number): PressResult => ({ input: { ...input, active: index } });
  if (/^\d$/.test(key)) return text.replace(MINUS, "").length < MAX_NUMBER ? set(text + key) : null;
  switch (key) {
    case ERASE: return set(text.slice(0, -1));
    case CLEAR: return set("");
    case MINUS: return set(text.startsWith(MINUS) ? text.slice(1) : MINUS + text);
    case COMMA: return /[,/]/.test(text) ? null : set(text + (/\d$/.test(text) ? "," : "0,"));
    case SLASH: return /^−?\d+$/.test(text) ? set(text + SLASH) : null;
    case NEXT: return texts.length > 1 ? goTo((active + 1) % texts.length) : null;
    case PREVIOUS: return texts.length > 1 ? goTo((active || texts.length) - 1) : null;
    case OK: {
      const empty = texts.indexOf("");
      if (empty < 0) return { input, submit: true };
      return text ? goTo(empty) : null;
    }
    default: return null;
  }
}

function pressText(answer: TextAnswer, text: string, key: string): PressResult | null {
  const set = (next: string): PressResult => ({ input: { type: "text", text: next } });
  if (answer.shortcuts?.some((s) => s.key === key)) return { ...set(key), submit: true };
  const base = text.endsWith(POWER) ? text.slice(0, -1) : text;
  if (key === OK) return { ...set(base), submit: true };

  // Готову відповідь, яка виявилася неправильною, починаємо замінювати з чистого поля
  if (text && answer.shortcuts?.some((s) => s.key === text)) return pressText(answer, "", key);

  const button = answer.keypad.keys.find((k) => k.key === key);
  if (button?.disabled) return null;
  if (button?.whole) return set(key);
  if (answer.keypad.keys.some((k) => k.whole && k.key === text)) return key === ERASE ? set("") : pressText(answer, "", key);
  const edited = answer.edit?.(text, key);
  if (edited !== null && edited !== undefined) return set(edited);
  if (key === ERASE) return set(text.slice(0, -1));
  if (key === POWER) return set(base + POWER);
  const isTypedOnly = Object.values(answer.keypad.keyboard ?? {}).includes(key);
  if (!answer.letters?.includes(key) && !button && !isTypedOnly) return null;
  if (base.length >= answer.maxLength) return null;
  return set(base + (base !== text && /^\d$/.test(key) ? SUPERSCRIPTS[Number(key)]! : key));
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
  if (answer.type === "numbers") return input.type === "numbers" ? pressNumbers(input, key) : null;
  if (answer.type === "text") return input.type === "text" ? pressText(answer, input.text, key) : null;
  return input.type === "fraction" ? pressFraction(answer, input, key) : null;
}

/** null, якщо перевіряти ще нічого. */
export function check(answer: Task["answer"], input: Input) {
  if (answer.type === "choice") return input.type === "choice" && input.chosen !== null ? answer.check(input.chosen) : null;
  if (answer.type === "decimal") return input.type === "decimal" && /\d/.test(input.text) ? answer.check(input.text) : null;
  if (answer.type === "integer") return input.type === "integer" && /\d/.test(input.text) ? answer.check(Number(input.text.replace(MINUS, "-"))) : null;
  if (answer.type === "numbers") return input.type === "numbers" ? answer.check(input.texts) : null;
  if (answer.type === "text") {
    return input.type === "text" && input.text ? answer.check(input.text) : null;
  }
  return input.type === "fraction" ? answer.check(input.values, input.negative) : null;
}

const CYRILLIC: Record<string, string> = { х: "x", у: "y", а: "a", в: "b", с: "c", м: "m", п: "n", р: "p", к: "k", т: "t", и: "u" };

function fromKeyboardToText({ keypad, letters = [] }: TextAnswer, { key, code = "" }: KeyboardKey): string | null {
  switch (key) {
    case "Enter": return OK;
    case "Backspace": return ERASE;
    case POWER: return POWER;
  }
  const lower = key.toLowerCase();
  if (key.length > 1) return null;
  // Велику літеру вказують окремо, коли вона не збігається з малою: «Х» — це «[», а «х» — буква
  if (key !== lower && keypad.keyboard?.[key]) return keypad.keyboard[key];
  const has = (k: string) => keypad.keys.some((p) => p.key === k);
  const mapped = keypad.keyboard?.[key] ?? keypad.keyboard?.[lower];
  const letter = [lower, CYRILLIC[lower], code.replace(/^Key/, "").toLowerCase()].find((l) => l && letters.includes(l));
  if (letter) return letter;
  if (mapped) return mapped;
  if (has(key)) return key;
  const synonym = { "-": MINUS, ".": COMMA, ":": "/", "*": "·" }[key];
  return synonym && has(synonym) ? synonym : null;
}

interface KeyboardKey {
  key: string;
  shiftKey: boolean;
  /** Фізична клавіша: "KeyX" за будь-якої розкладки */
  code?: string;
}

/** Клавіша фізичної клавіатури → клавіша тренажера. */
export function fromKeyboard(answer: Task["answer"], event: KeyboardKey): string | null {
  if (answer.type === "text") return fromKeyboardToText(answer, event);
  const { key, shiftKey } = event;
  if (answer.type === "choice") {
    const option = answer.options.find((o) => o.shortcuts?.includes(key));
    if (option) return option.key;
  }
  if (/^[\d<>=]$/.test(key)) return key;
  if (answer.type === "numbers" && key === "/") return SLASH;
  if (answer.type === "numbers" && key === ";") return NEXT;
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
