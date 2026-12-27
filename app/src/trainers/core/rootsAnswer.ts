import { CARET, ERASE, OK } from "./input";
import { plainToMarkup } from "./quadratic";
import type { PadKey, TextAnswer } from "./types";

/** Відповідь «Коренів немає» */
export const NO_ROOTS = "∅";
export const noRootsKey = (span: number, extra: Partial<PadKey> = {}): PadKey => ({
  key: NO_ROOTS, label: "Коренів немає", name: "Коренів немає", whole: "коренів немає", span, ...extra,
});

const NAMES: Record<string, string> = { "√": "корінь", "±": "плюс-мінус" };
/** Клавіші в ряд: "789√±" */
export const keys = (symbols: string): PadKey[] => [...symbols].map((key) => ({ key, name: NAMES[key] }));
export const enter = (span: number): PadKey[] => [{ key: OK, span }];
export const erase: PadKey = { key: ERASE };

export const ROOT_KEYBOARD = { v: "√", м: "√" };

/** Корені через «;»; format розставляє пробіли, дроби й «x =». */
export const rootsAnswer = (
  draft: Pick<TextAnswer, "placeholder" | "keypad" | "check" | "edit"> & { maxLength?: number },
  format: (text: string) => string,
): TextAnswer => ({
  type: "text",
  maxLength: 40,
  toMarkup(text) {
    const caret = text.endsWith(CARET) ? CARET : "";
    const typed = caret ? text.slice(0, -1) : text;
    return (typed && plainToMarkup(format(typed))) + caret;
  },
  ...draft,
  placeholder: plainToMarkup(draft.placeholder),
});
